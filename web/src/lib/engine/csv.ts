import Papa from "papaparse";
import type { Course, Day, Meeting, Section } from "../types";

export type CatalogParseResult =
  | { ok: true; courses: Course[]; warnings: string[] }
  | { ok: false; errors: string[] };

export type TimetableParseResult =
  | { ok: true; sections: Section[]; term: string; warnings: string[] }
  | { ok: false; errors: string[] };

type Row = Record<string, string>;

function parseRows(text: string): { headers: string[]; rows: Row[]; errors: string[] } {
  const clean = (text ?? "").replace(/^\uFEFF/, "");
  const res = Papa.parse<Row>(clean, {
    header: true,
    skipEmptyLines: "greedy",
    transformHeader: (h) => h.replace(/^\uFEFF/, "").trim().toLowerCase(),
    transform: (v) => (typeof v === "string" ? v.trim() : v),
  });
  const headers = (res.meta.fields ?? []).filter((h) => h !== "");
  const errors = res.errors
    .filter((e) => e.code !== "TooFewFields" && e.code !== "TooManyFields")
    .slice(0, 5)
    .map((e) => `CSV parse error${e.row !== undefined ? ` (row ${e.row + 2})` : ""}: ${e.message}`);
  return { headers, rows: res.data, errors };
}

function splitList(v: string | undefined): string[] {
  if (!v) return [];
  return v
    .split(/[|;،\s]+|,/)
    .map((s) => s.trim())
    .filter(Boolean);
}

const DAY_MAP: Record<string, Day> = {
  sat: "Sat", saturday: "Sat", "السبت": "Sat",
  sun: "Sun", sunday: "Sun", "الأحد": "Sun", "الاحد": "Sun",
  mon: "Mon", monday: "Mon", "الاثنين": "Mon", "الإثنين": "Mon",
  tue: "Tue", tuesday: "Tue", "الثلاثاء": "Tue",
  wed: "Wed", wednesday: "Wed", "الأربعاء": "Wed", "الاربعاء": "Wed",
  thu: "Thu", thursday: "Thu", "الخميس": "Thu",
  fri: "Fri", friday: "Fri", "الجمعة": "Fri",
};

export function parseDays(v: string | undefined): Day[] | null {
  if (!v) return [];
  const parts = v.split(/[|,;/\s]+/).map((s) => s.trim()).filter(Boolean);
  const out: Day[] = [];
  for (const p of parts) {
    const d = DAY_MAP[p.toLowerCase()];
    if (!d) return null;
    if (!out.includes(d)) out.push(d);
  }
  return out;
}

/** "HH:MM" -> minutes from midnight; "" -> undefined; invalid -> null. */
export function parseTime(v: string | undefined): number | undefined | null {
  if (!v) return undefined;
  const m = /^(\d{1,2}):(\d{2})$/.exec(v.trim());
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h > 23 || min > 59) return null;
  return h * 60 + min;
}

export function formatTime(min: number): string {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

function missingColumns(headers: string[], required: string[]): string[] {
  return required.filter((c) => !headers.includes(c));
}

export function parseCatalogCsv(text: string): CatalogParseResult {
  const { headers, rows, errors: parseErrors } = parseRows(text);
  if (headers.length === 0 || rows.length === 0) {
    return { ok: false, errors: ["The file is empty or is not a CSV / الملف فارغ أو ليس بصيغة CSV"] };
  }
  if (headers.includes("days") || headers.includes("start") || headers.includes("section")) {
    return {
      ok: false,
      errors: [
        "This looks like a timetable, not a course catalog (it has days/start/section columns). Upload it as the timetable. / هذا الملف يبدو جدولاً دراسياً وليس خطة مواد.",
      ],
    };
  }
  const missing = missingColumns(headers, ["code", "name", "credits", "difficulty"]);
  if (missing.length) {
    return {
      ok: false,
      errors: missing.map((c) => `Missing required column: ${c} / عمود مطلوب غير موجود: ${c}`),
    };
  }
  const errors: string[] = [...parseErrors];
  const warnings: string[] = [];
  const courses: Course[] = [];
  const seen = new Set<string>();
  rows.forEach((r, i) => {
    const line = i + 2;
    const code = (r.code ?? "").trim();
    if (!code) {
      errors.push(`Row ${line}: empty course code / السطر ${line}: رمز المادة فارغ`);
      return;
    }
    const credits = Number(r.credits);
    if (!Number.isFinite(credits) || credits < 0 || r.credits === "") {
      errors.push(`Row ${line} (${code}): invalid credits "${r.credits ?? ""}" / ساعات غير صالحة`);
      return;
    }
    let difficulty = Number(r.difficulty);
    if (r.difficulty === "" || r.difficulty === undefined || !Number.isFinite(difficulty)) {
      warnings.push(`Row ${line} (${code}): missing difficulty, assumed 3`);
      difficulty = 3;
    }
    if (seen.has(code)) {
      warnings.push(`Row ${line}: duplicate course code ${code} ignored`);
      return;
    }
    seen.add(code);
    const prereqs: string[] = [];
    let minCompletedHours: number | undefined;
    for (const p of splitList(r.prerequisites)) {
      const m = /^(\d+)\s*ch$/i.exec(p);
      if (m) minCompletedHours = Math.max(minCompletedHours ?? 0, Number(m[1]));
      else prereqs.push(p);
    }
    const yearNum = r.year !== undefined && r.year !== "" ? Number(r.year) : undefined;
    courses.push({
      code,
      name: r.name ?? "",
      credits,
      prerequisites: prereqs,
      ...(minCompletedHours !== undefined ? { minCompletedHours } : {}),
      corequisites: splitList(r.corequisites),
      difficulty,
      ...(yearNum !== undefined && Number.isFinite(yearNum) ? { year: yearNum } : {}),
      ...(r.notes ? { notes: r.notes } : {}),
    });
  });
  if (errors.length) return { ok: false, errors };
  if (courses.length === 0) return { ok: false, errors: ["No courses found / لا توجد مواد في الملف"] };
  return { ok: true, courses, warnings };
}

export function parseTimetableCsv(text: string): TimetableParseResult {
  const { headers, rows, errors: parseErrors } = parseRows(text);
  if (headers.length === 0 || rows.length === 0) {
    return { ok: false, errors: ["The file is empty or is not a CSV / الملف فارغ أو ليس بصيغة CSV"] };
  }
  if (
    !headers.includes("days") &&
    !headers.includes("start") &&
    (headers.includes("prerequisites") || headers.includes("difficulty"))
  ) {
    return {
      ok: false,
      errors: [
        "This looks like a course catalog, not a timetable (it has prerequisites/difficulty and no days/start columns). / هذا الملف يبدو خطة مواد وليس جدولاً دراسياً.",
      ],
    };
  }
  const missing = missingColumns(headers, ["code", "section", "days", "start", "end"]);
  if (missing.length) {
    return {
      ok: false,
      errors: missing.map((c) => `Missing required column: ${c} / عمود مطلوب غير موجود: ${c}`),
    };
  }
  const errors: string[] = [...parseErrors];
  const warnings: string[] = [];
  const sections: Section[] = [];
  const seen = new Set<string>();
  let term = "";
  rows.forEach((r, i) => {
    const line = i + 2;
    const code = (r.code ?? "").trim();
    if (!code) {
      errors.push(`Row ${line}: empty course code / السطر ${line}: رمز المادة فارغ`);
      return;
    }
    const sec = (r.section ?? "").trim() || "1";
    const days = parseDays(r.days);
    if (days === null) {
      errors.push(`Row ${line} (${code}): unknown days "${r.days}" / أيام غير معروفة`);
      return;
    }
    const start = parseTime(r.start);
    const end = parseTime(r.end);
    if (start === null || end === null) {
      errors.push(`Row ${line} (${code}): invalid time "${r.start}-${r.end}" (expected HH:MM)`);
      return;
    }
    let meetings: Meeting[] = [];
    if (days.length && start !== undefined && end !== undefined) {
      if (end <= start) {
        errors.push(`Row ${line} (${code}): end time is not after start time`);
        return;
      }
      meetings = days.map((day) => ({ day, start, end }));
    } else if (days.length || start !== undefined || end !== undefined) {
      warnings.push(`Row ${line} (${code}): incomplete time, treated as no fixed time`);
    }
    const rowTerm = (r.term ?? "").trim() || "2026-2";
    if (!term) term = rowTerm;
    const key = `${code}#${sec}`;
    if (seen.has(key)) {
      warnings.push(`Row ${line}: duplicate section ${code}/${sec} ignored`);
      return;
    }
    seen.add(key);
    let seats: number | null = null;
    if (r.seats !== undefined && r.seats !== "") {
      const s = Number(r.seats);
      if (Number.isFinite(s)) seats = s;
    }
    const credits = Number(r.credits);
    sections.push({
      term: rowTerm,
      code,
      name: r.name ?? "",
      credits: r.credits !== undefined && r.credits !== "" && Number.isFinite(credits) ? credits : 0,
      section: sec,
      meetings,
      ...(r.room ? { room: r.room } : {}),
      ...(r.instructor ? { instructor: r.instructor } : {}),
      seats,
    });
  });
  if (errors.length) return { ok: false, errors };
  if (sections.length === 0) return { ok: false, errors: ["No sections found / لا توجد شعب في الملف"] };
  return { ok: true, sections, term: term || "2026-2", warnings };
}

/** Fill missing names/credits from the catalog (catalog credits win when the timetable has none). */
export function fillSectionsFromCatalog(sections: Section[], catalog: Course[]): Section[] {
  const byCode = new Map(catalog.map((c) => [c.code, c]));
  return sections.map((s) => {
    const c = byCode.get(s.code);
    if (!c) return s;
    return { ...s, name: s.name || c.name, credits: s.credits || c.credits };
  });
}
