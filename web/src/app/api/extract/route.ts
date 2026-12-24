import { NextResponse, type NextRequest } from "next/server";
import { extractText, getDocumentProxy } from "unpdf";
import { extractPlanFromImage, extractPlanFromText, MODEL_NAME } from "@/lib/server/gemini";
import { assertNoIdentity, redactPlanText } from "@/lib/server/redact";
import { friendlyAiError } from "@/lib/server/friendly-error";
import { loadSemester } from "@/lib/server/semester";

// J2: read the plan. PDF with text -> extract text in code, redact identity lines, send text.
// Image -> the browser already blacked out the identity area; we send only that image.
// Response includes exactly what was sent to the model (S4).
export async function POST(req: NextRequest) {
  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "no file" }, { status: 400 });
  if (file.size > 8_000_000) return NextResponse.json({ error: "الملف كبير جداً (الحد 8MB)" }, { status: 400 });
  const bytes = new Uint8Array(await file.arrayBuffer());

  try {
    let extracted;
    let sentToModel: { kind: "text" | "image"; preview: string };
    if (file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf")) {
      const pdf = await getDocumentProxy(bytes);
      const { text } = await extractText(pdf, { mergePages: true });
      const raw = Array.isArray(text) ? text.join("\n") : text;
      if (raw.replace(/\s/g, "").length < 40) {
        return NextResponse.json(
          { error: "هذا PDF ممسوح (صورة بلا نص). ارفعه كصورة PNG/JPG لنغطّي الاسم قبل القراءة. / Scanned PDF: upload it as an image." },
          { status: 422 },
        );
      }
      const { text: redacted } = redactPlanText(raw);
      assertNoIdentity(redacted);
      sentToModel = { kind: "text", preview: redacted };
      extracted = await extractPlanFromText(redacted);
    } else if (file.type.startsWith("image/")) {
      if (form.get("redacted") !== "1") {
        return NextResponse.json({ error: "يجب تغطية منطقة الاسم قبل الإرسال / Image must be redacted first" }, { status: 400 });
      }
      sentToModel = { kind: "image", preview: "(the blacked-out image shown on the page)" };
      extracted = await extractPlanFromImage(Buffer.from(bytes).toString("base64"), file.type);
    } else {
      return NextResponse.json({ error: "نوع الملف غير مدعوم: PDF أو صورة فقط / PDF or image only" }, { status: 415 });
    }

    // Match each course with the catalog; flag what does not match.
    const sem = await loadSemester();
    const byCode = new Map(sem.catalog.map((c) => [c.code, c]));
    const VALID = ["A", "A-", "B+", "B", "B-", "C+", "C", "C-", "D+", "D", "F", "W", "I", "P", "IP", "EX"];
    const records = extracted.records.map((r) => {
      const code = r.code.replace(/[Oo]/g, "0").replace(/\D/g, "");
      const cat = byCode.get(code);
      const notes = [r.note].filter(Boolean);
      let grade = r.grade.trim().toUpperCase();
      let gradeUnsure = false;
      if (grade === "A+") {
        grade = "A";
        gradeUnsure = true;
        notes.push("التقدير A+ غير موجود في سلّم الدليل (المادة 15)؛ اعتبرناه A — تأكد منه");
      } else if (!VALID.includes(grade)) {
        notes.push(`تقدير غير مفهوم «${r.grade}» — اختر التقدير الصحيح`);
        grade = "I";
        gradeUnsure = true;
      }
      if (!cat) notes.push("رقم المادة غير موجود في دليل المساقات — تأكد منه");
      else if (cat.credits !== r.credits) notes.push(`الساعات في الدليل ${cat.credits}`);
      return { ...r, code, grade, catalogName: cat?.name ?? null, uncertain: r.uncertain || !cat || gradeUnsure, note: notes.join(" · ") };
    });
    return NextResponse.json({ ...extracted, records, sentToModel, model: MODEL_NAME });
  } catch (e) {
    return NextResponse.json({ error: friendlyAiError(e, "extract") }, { status: 500 });
  }
}
