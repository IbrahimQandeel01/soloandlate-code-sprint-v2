import { NextResponse, type NextRequest } from "next/server";
import { loadSemester, resetSemester, saveSemester } from "@/lib/server/semester";

// J1: registrar uploads catalog + timetable (multipart). Protected by ADMIN_CODE when set.
export async function GET() {
  const d = await loadSemester();
  return NextResponse.json({
    term: d.term,
    courses: d.catalog.length,
    sections: d.sections.length,
    source: d.source,
    loadedAt: d.loadedAt,
  });
}

export async function POST(req: NextRequest) {
  const form = await req.formData();
  const code = process.env.ADMIN_CODE;
  if (code && form.get("adminCode") !== code) {
    return NextResponse.json({ ok: false, errors: ["رمز المسؤول غير صحيح / Wrong admin code"] }, { status: 401 });
  }
  if (form.get("reset") === "1") {
    await resetSemester();
    return NextResponse.json({ ok: true, reset: true });
  }
  const catalog = form.get("catalog");
  const timetable = form.get("timetable");
  if (!(catalog instanceof File) || !(timetable instanceof File)) {
    return NextResponse.json({ ok: false, errors: ["ارفع ملفّي الدليل والجدول (CSV) / Upload both CSV files"] }, { status: 400 });
  }
  if (catalog.size > 2_000_000 || timetable.size > 2_000_000) {
    return NextResponse.json({ ok: false, errors: ["الملف كبير جداً / File too large"] }, { status: 400 });
  }
  const res = await saveSemester(await catalog.text(), await timetable.text(), `${catalog.name} + ${timetable.name}`);
  if (!res.ok) return NextResponse.json({ ok: false, errors: res.errors }, { status: 400 });
  return NextResponse.json({ ok: true, term: res.data.term, courses: res.data.catalog.length, sections: res.data.sections.length });
}
