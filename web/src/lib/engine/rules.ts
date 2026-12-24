import type {
  Course,
  Eligibility,
  RuleId,
  Section,
  SemesterData,
  StudentPlan,
  StudentRequest,
  StudentStatus,
  Violation,
} from "../types";
import { GRADE_POINTS, inProgressCodes, latestGraded, maxHoursFor, passedCodes } from "./status";
import { formatTime } from "./csv";

export const MIN_HOURS = 12;
export const HARD_DIFFICULTY = 4;

export const ARTICLE: Record<RuleId, string> = {
  R1: "المادة 6",
  R2: "المادة 7",
  R3: "المادة 9",
  R4: "المواد 3 و4 و5",
  R5: "المادة 10",
  R6: "المادة 8",
  R7: "المادة 12",
  R8: "المادة 10",
  R9: "المادة 11",
};

type Reason = Eligibility["reasons"][number];

function reason(rule: RuleId | "INFO", article: string, ar: string, en: string): Reason {
  return { rule, article, ar, en };
}

export function catalogMap(data: Pick<SemesterData, "catalog">): Map<string, Course> {
  return new Map(data.catalog.map((c) => [c.code, c]));
}

export function offeredCodes(data: Pick<SemesterData, "sections">): Set<string> {
  return new Set(data.sections.map((s) => s.code));
}

function label(code: string, cat: Map<string, Course>): string {
  const c = cat.get(code);
  return c?.name ? `${code} (${c.name})` : code;
}

/** Grade < C may be retaken; >= C may not (Article 12). */
function passedWithCOrBetter(code: string, plan: StudentPlan): string | null {
  const last = latestGraded(plan).get(code);
  if (!last) return null;
  if (last.grade === "P" || last.grade === "EX") return last.grade;
  const pts = GRADE_POINTS[last.grade];
  if (pts !== undefined && pts >= 2.0) return last.grade;
  return null;
}

export function isHard(c: Course | undefined): boolean {
  return !!c && c.difficulty >= HARD_DIFFICULTY;
}

export function checkEligibility(
  code: string,
  plan: StudentPlan,
  status: StudentStatus,
  data: Pick<SemesterData, "catalog" | "sections">,
): Eligibility {
  const cat = catalogMap(data);
  const course = cat.get(code);
  const sec = data.sections.find((s) => s.code === code);
  const reasons: Reason[] = [];
  const base = {
    code,
    name: course?.name || sec?.name || code,
    credits: course?.credits ?? sec?.credits ?? 0,
    difficulty: course?.difficulty ?? 0,
  };
  if (!course) {
    return {
      ...base,
      allowed: false,
      reasons: [
        reason("INFO", "المادة 8", `المادة ${code} غير موجودة في الخطة/الكتالوج`, `Course ${code} is not in catalog`),
      ],
    };
  }
  let allowed = true;
  let conditional = false;

  // R6 offered (Art. 8)
  if (!sec) {
    allowed = false;
    reasons.push(
      reason("R6", ARTICLE.R6, `المادة ${code} غير مطروحة في هذا الفصل`, `${code} is not offered this term`),
    );
  }

  // R7 retake (Art. 12)
  const passedGrade = passedWithCOrBetter(code, plan);
  const inProg = inProgressCodes(plan);
  if (passedGrade) {
    allowed = false;
    reasons.push(
      reason(
        "R7",
        ARTICLE.R7,
        `نجحت في ${code} بتقدير ${passedGrade}، ولا يجوز إعادة مادة نجحت فيها بتقدير C أو أعلى`,
        `Already passed ${code} with ${passedGrade}; a course passed with C or better cannot be retaken`,
      ),
    );
  } else if (inProg.has(code)) {
    allowed = false;
    reasons.push(
      reason("INFO", ARTICLE.R7, `المادة ${code} قيد الدراسة حالياً`, `${code} is currently in progress`),
    );
  } else {
    const last = latestGraded(plan).get(code);
    if (last && GRADE_POINTS[last.grade] !== undefined) {
      reasons.push(
        reason(
          "R7",
          ARTICLE.R7,
          `إعادة لتحسين التقدير (التقدير السابق ${last.grade} أقل من C)`,
          `Retake allowed to improve the grade (previous ${last.grade} is below C)`,
        ),
      );
    }
  }

  // R1 prerequisites (Art. 6)
  const passed = passedCodes(plan);
  for (const p of course.prerequisites) {
    if (passed.has(p)) continue;
    if (inProg.has(p)) {
      conditional = true;
      reasons.push(
        reason(
          "R1",
          ARTICLE.R1,
          `المتطلب السابق ${label(p, cat)} قيد الدراسة؛ التسجيل مشروط بالنجاح فيه`,
          `Prerequisite ${p} is in progress; registration depends on passing it`,
        ),
      );
      continue;
    }
    allowed = false;
    const last = latestGraded(plan).get(p) ?? plan.records.find((r) => r.code === p);
    const why = last ? ` (${last.grade})` : "";
    reasons.push(
      reason(
        "R1",
        ARTICLE.R1,
        `لم تنجح في المتطلب السابق ${label(p, cat)}${why}؛ النجاح يتطلب D أو أعلى ولا تُحتسب F وW وI`,
        `Prerequisite ${p} not passed${why}; needs D or better (F, W, I do not count)`,
      ),
    );
  }
  if (course.minCompletedHours !== undefined && status.completedHours < course.minCompletedHours) {
    allowed = false;
    reasons.push(
      reason(
        "R1",
        ARTICLE.R1,
        `يشترط إنهاء ${course.minCompletedHours} ساعة معتمدة، وأنجزت ${status.completedHours}`,
        `Requires ${course.minCompletedHours} completed credit hours; you have ${status.completedHours}`,
      ),
    );
  }

  // Corequisites (info only; enforced on schedules)
  const needCoreq = course.corequisites.filter((c) => !passed.has(c));
  if (needCoreq.length) {
    reasons.push(
      reason(
        "R2",
        ARTICLE.R2,
        `يجب تسجيل المتطلب المتزامن ${needCoreq.join("، ")} في الفصل نفسه`,
        `Corequisite ${needCoreq.join(", ")} must be taken in the same term`,
      ),
    );
  }
  if (isHard(course)) {
    reasons.push(
      reason(
        "R9",
        ARTICLE.R9,
        `مادة صعبة (درجة ${course.difficulty})؛ الحد ${status.maxHard} في الفصل`,
        `Hard course (difficulty ${course.difficulty}); max ${status.maxHard} per term`,
      ),
    );
  }
  if (allowed && !conditional && reasons.every((r) => r.rule !== "R1")) {
    reasons.unshift(reason("INFO", ARTICLE.R1, "مستوفية للشروط", "Eligible: all conditions met"));
  }
  return { ...base, allowed, ...(conditional ? { conditional: true } : {}), reasons };
}

export function listEligibility(
  plan: StudentPlan,
  status: StudentStatus,
  data: Pick<SemesterData, "catalog" | "sections">,
): Eligibility[] {
  return [...offeredCodes(data)].map((c) => checkEligibility(c, plan, status, data));
}

export function sectionsOverlap(a: Section, b: Section): boolean {
  for (const m of a.meetings)
    for (const n of b.meetings) if (m.day === n.day && m.start < n.end && n.start < m.end) return true;
  return false;
}

function v(rule: RuleId, codes: string[], ar: string, en: string): Violation {
  return { rule, article: ARTICLE[rule], message_ar: ar, message_en: en, codes };
}

export function validateSchedule(
  sections: Section[],
  plan: StudentPlan,
  status: StudentStatus,
  data: Pick<SemesterData, "catalog" | "sections">,
  request?: StudentRequest,
): Violation[] {
  const out: Violation[] = [];
  const cat = catalogMap(data);
  const offered = offeredCodes(data);
  const passed = passedCodes(plan);
  const inProg = inProgressCodes(plan);
  const codes = [...new Set(sections.map((s) => s.code))];
  const codeSet = new Set(codes);

  // R8 one section per course
  for (const c of codes) {
    const secs = sections.filter((s) => s.code === c);
    if (secs.length > 1)
      out.push(
        v(
          "R8",
          [c],
          `لا يجوز التسجيل في أكثر من شعبة للمادة ${c} (الشعب ${secs.map((s) => s.section).join("، ")})`,
          `More than one section of ${c} (sections ${secs.map((s) => s.section).join(", ")})`,
        ),
      );
  }

  for (const c of codes) {
    const course = cat.get(c);
    // R6 offered
    const realSection = sections.find((s) => s.code === c)!;
    const existsInTimetable = data.sections.some((s) => s.code === c && s.section === realSection.section);
    if (!offered.has(c) || !existsInTimetable) {
      out.push(
        v(
          "R6",
          [c],
          `المادة ${c}${offered.has(c) ? ` (الشعبة ${realSection.section})` : ""} غير مطروحة في هذا الفصل`,
          `${c}${offered.has(c) ? ` section ${realSection.section}` : ""} is not offered this term`,
        ),
      );
    }
    if (!course) {
      out.push(v("R6", [c], `المادة ${c} غير موجودة في الكتالوج`, `${c} is not in catalog`));
      continue;
    }
    // R1 prerequisites
    for (const p of course.prerequisites) {
      if (passed.has(p) || inProg.has(p)) continue;
      out.push(
        v(
          "R1",
          [c, p],
          `المادة ${c} تتطلب النجاح في ${p} (D أو أعلى)`,
          `${c} requires passing prerequisite ${p} (D or better)`,
        ),
      );
    }
    if (course.minCompletedHours !== undefined && status.completedHours < course.minCompletedHours) {
      out.push(
        v(
          "R1",
          [c],
          `المادة ${c} تتطلب إنهاء ${course.minCompletedHours} ساعة (أنجزت ${status.completedHours})`,
          `${c} requires ${course.minCompletedHours} completed hours (you have ${status.completedHours})`,
        ),
      );
    }
    // R2 corequisites
    for (const co of course.corequisites) {
      if (passed.has(co) || codeSet.has(co)) continue;
      out.push(
        v(
          "R2",
          [c, co],
          `المادة ${c} تتطلب تسجيل المتطلب المتزامن ${co} في الفصل نفسه`,
          `${c} requires corequisite ${co} in the same schedule`,
        ),
      );
    }
    // R7 retake
    const g = passedWithCOrBetter(c, plan);
    if (g)
      out.push(
        v(
          "R7",
          [c],
          `نجحت في ${c} بتقدير ${g}؛ لا تجوز إعادة مادة بتقدير C أو أعلى`,
          `${c} already passed with ${g}; cannot retake a course passed with C or better`,
        ),
      );
  }

  // R5 seats
  for (const s of sections) {
    if (s.seats === 0)
      out.push(
        v("R5", [s.code], `الشعبة ${s.section} من المادة ${s.code} مكتملة`, `Section ${s.section} of ${s.code} is full`),
      );
  }

  // R3 time clashes
  for (let i = 0; i < sections.length; i++)
    for (let j = i + 1; j < sections.length; j++) {
      const a = sections[i];
      const b = sections[j];
      if (a.code === b.code && a.section === b.section) continue;
      if (sectionsOverlap(a, b)) {
        const m = a.meetings.find((x) => b.meetings.some((y) => y.day === x.day && x.start < y.end && y.start < x.end))!;
        out.push(
          v(
            "R3",
            [a.code, b.code],
            `تعارض في المواعيد بين ${a.code}/${a.section} و${b.code}/${b.section} يوم ${m.day} ${formatTime(m.start)}`,
            `Time clash between ${a.code}/${a.section} and ${b.code}/${b.section} on ${m.day} ${formatTime(m.start)}`,
          ),
        );
      }
    }

  // R4 load
  const hours = codes.reduce((sum, c) => {
    const s = sections.find((x) => x.code === c)!;
    return sum + (cat.get(c)?.credits ?? s.credits ?? 0);
  }, 0);
  const max = maxHoursFor(status, request?.advisorApproval);
  if (hours < MIN_HOURS)
    out.push(
      v("R4", codes, `مجموع الساعات ${hours} أقل من الحد الأدنى 12`, `Total ${hours} hours is below the minimum of 12`),
    );
  if (hours > max)
    out.push(
      v(
        "R4",
        codes,
        `مجموع الساعات ${hours} يتجاوز الحد الأعلى المسموح ${max}${status.onProbation ? " (إنذار أكاديمي)" : ""}`,
        `Total ${hours} hours exceeds your maximum of ${max}${status.onProbation ? " (academic probation)" : ""}`,
      ),
    );

  // R9 hard courses
  const hard = codes.filter((c) => isHard(cat.get(c)));
  if (hard.length > status.maxHard)
    out.push(
      v(
        "R9",
        hard,
        `الجدول يحتوي ${hard.length} مواد صعبة (${hard.join("، ")}) والحد ${status.maxHard}`,
        `Schedule has ${hard.length} hard courses (${hard.join(", ")}); max is ${status.maxHard}`,
      ),
    );
  return out;
}

export function scheduleHours(sections: Section[], catalog: Course[]): number {
  const cat = new Map(catalog.map((c) => [c.code, c]));
  const seen = new Set<string>();
  let h = 0;
  for (const s of sections) {
    if (seen.has(s.code)) continue;
    seen.add(s.code);
    h += cat.get(s.code)?.credits ?? s.credits ?? 0;
  }
  return h;
}
