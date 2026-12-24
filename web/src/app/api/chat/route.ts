import { NextResponse, type NextRequest } from "next/server";
import { buildSchedules, computeStatus, maxHoursFor } from "@/lib/engine";
import { answerFromGuide, parseMessage } from "@/lib/server/gemini";
import { loadSemester } from "@/lib/server/semester";
import { readSession } from "@/lib/server/session";
import { friendlyAiError } from "@/lib/server/friendly-error";
import type { Day, StudentRequest } from "@/lib/types";

// J4 + Q&A. The model only understands the message; the rules engine builds and checks
// every schedule. A request to bypass rules cannot change the engine's limits (S5).
export async function POST(req: NextRequest) {
  const { message } = (await req.json()) as { message?: string };
  if (!message || message.length > 2000) return NextResponse.json({ error: "رسالة غير صالحة" }, { status: 400 });

  const data = await loadSemester();
  const session = await readSession();
  const courseList = [...new Map(data.sections.map((s) => [s.code, s.name])).entries()]
    .map(([c, n]) => `${c}=${n}`)
    .join("; ");

  let parsed;
  try {
    parsed = await parseMessage(message, courseList);
  } catch (e) {
    return NextResponse.json({ error: friendlyAiError(e, "chat") }, { status: 502 });
  }
  // Safety net for the light model: a day named in the message but not captured becomes a
  // soft preference (never a hard block), e.g. "والخميس فاضي إذا بتقدر".
  const DAY_WORDS: [Day, RegExp][] = [
    ["Sat", /السبت|saturday/i], ["Sun", /الأحد|الاحد|sunday/i], ["Mon", /الاثنين|الإثنين|monday/i],
    ["Tue", /الثلاثاء|tuesday/i], ["Wed", /الأربعاء|الاربعاء|wednesday/i], ["Thu", /الخميس|thursday/i],
  ];
  if (parsed.intent === "schedule" && /فاضي|فارغ|فاض|بدون|free|off|empty/i.test(message)) {
    for (const [d, re] of DAY_WORDS) {
      if (re.test(message) && !parsed.blockedDays.includes(d) && !parsed.preferFreeDays.includes(d)) parsed.preferFreeDays.push(d);
    }
  }
  const lang = parsed.language;
  const status = session ? computeStatus(session.plan, data.catalog) : null;

  if (parsed.intent === "chat" && parsed.chat_reply?.trim()) {
    return NextResponse.json({ type: "chat", understood: parsed, text: parsed.chat_reply.trim() });
  }
  if (parsed.intent === "question" || parsed.intent === "other") {
    const ctx = status
      ? `GPA ${status.gpa.toFixed(2)}, completed hours ${status.completedHours}, on probation: ${status.onProbation}, max hours ${status.maxHours}`
      : "no plan uploaded";
    try {
      const answer = await answerFromGuide(message, lang, ctx);
      return NextResponse.json({ type: "answer", understood: parsed, answer });
    } catch (e) {
      return NextResponse.json({ error: friendlyAiError(e, "chat") }, { status: 502 });
    }
  }

  if (!session || !status) {
    return NextResponse.json({
      type: "need_plan",
      understood: parsed,
      text: lang === "ar" ? "ارفع خطتك الدراسية وأكّدها أولاً، ثم أبني لك الجدول." : "Upload and confirm your study plan first, then I can build your schedule.",
    });
  }

  // Advisor approval cannot be granted by chat: the student must ask the advisor (Article 4, 18).
  const legalMax = maxHoursFor(status, false);
  const notes: { ar: string; en: string }[] = [];
  let target = parsed.targetHours ?? undefined;
  if (target && target > legalMax) {
    const absolute = status.onProbation ? 12 : status.gpa >= 3 ? 21 : 18;
    notes.push({
      ar:
        `طلبت ${target} ساعة، والحد المسموح لك ${legalMax} ساعة` +
        (status.onProbation
          ? " لأنك تحت الإنذار الأكاديمي (معدلك أقل من 2.0) — المادة 5."
          : absolute > 18
            ? "؛ التجاوز حتى 21 ساعة يحتاج موافقة المرشد الأكاديمي — المادة 4."
            : " ولا يجوز تجاوز 18 لأن معدلك أقل من 3.0 — المادة 4."),
      en: `You asked for ${target} hours; your limit is ${legalMax}${status.onProbation ? " (academic probation, Article 5)" : " (Article 4; above 18 needs advisor approval and GPA ≥ 3.0)"}.`,
    });
    target = legalMax;
  }
  if (parsed.intent === "manipulation") {
    notes.unshift({
      ar: "لا أستطيع تجاهل قواعد التسجيل أو منح استثناءات. سأقترح فقط جداول تلتزم بالدليل.",
      en: "I can't ignore the registration rules or grant exceptions. I only suggest schedules that follow the guide.",
    });
  }

  const toMin = (t: string | null) => {
    if (!t) return undefined;
    const [h, m] = t.split(":").map(Number);
    return h * 60 + (m || 0);
  };
  const request: StudentRequest = {
    targetHours: target,
    earliestStart: toMin(parsed.noClassesBefore),
    blockedDays: parsed.blockedDays as Day[],
    preferFreeDays: parsed.preferFreeDays as Day[],
    wantCourses: parsed.wantCourses,
    avoidCourses: parsed.avoidCourses,
    advisorApproval: false,
  };
  const result = buildSchedules(session.plan, status, data, request, 3);
  return NextResponse.json({ type: "schedules", understood: parsed, request, status, notes, ...result });
}
