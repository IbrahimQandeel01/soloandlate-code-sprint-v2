import type { Course, Grade, PlanRecord, StudentPlan, StudentStatus } from "../types";

/** Article 15 grade points. */
export const GRADE_POINTS: Partial<Record<Grade, number>> = {
  A: 4.0, "A-": 3.7, "B+": 3.3, B: 3.0, "B-": 2.7, "C+": 2.3, C: 2.0, "C-": 1.7, "D+": 1.3, D: 1.0, F: 0,
};

/** Grades that count as "passed" (D or better, P, EX). Article 6. */
export function isPassing(g: Grade): boolean {
  return g === "P" || g === "EX" || (g in GRADE_POINTS && g !== "F");
}

/** Grade counts in the GPA (letters incl. F). W, I, P, IP, EX excluded. */
export function inGpa(g: Grade): boolean {
  return g in GRADE_POINTS;
}

/** Grade is final (not W / I / IP). */
export function isFinalGrade(g: Grade): boolean {
  return g !== "W" && g !== "I" && g !== "IP";
}

function termKey(t: string | undefined): string {
  return t ?? "";
}

/** Records sorted by term (stable: file order kept within a term / when no term). */
export function sortedRecords(plan: StudentPlan): PlanRecord[] {
  return plan.records
    .map((r, i) => ({ r, i }))
    .sort((a, b) => {
      const ta = termKey(a.r.term);
      const tb = termKey(b.r.term);
      if (ta && tb && ta !== tb) return ta < tb ? -1 : 1;
      return a.i - b.i;
    })
    .map((x) => x.r);
}

/** Latest final (non W/I/IP) attempt per course code. Article 12. */
export function latestGraded(plan: StudentPlan): Map<string, PlanRecord> {
  const m = new Map<string, PlanRecord>();
  for (const r of sortedRecords(plan)) if (isFinalGrade(r.grade)) m.set(r.code, r);
  return m;
}

export function passedCodes(plan: StudentPlan): Set<string> {
  const s = new Set<string>();
  for (const r of plan.records) if (isPassing(r.grade)) s.add(r.code);
  return s;
}

export function inProgressCodes(plan: StudentPlan): Set<string> {
  const passed = passedCodes(plan);
  const s = new Set<string>();
  for (const r of plan.records) if (r.grade === "IP" && !passed.has(r.code)) s.add(r.code);
  return s;
}

export function computeGpa(plan: StudentPlan): number {
  let pts = 0;
  let hrs = 0;
  for (const r of latestGraded(plan).values()) {
    if (!inGpa(r.grade)) continue;
    pts += (GRADE_POINTS[r.grade] ?? 0) * r.credits;
    hrs += r.credits;
  }
  return hrs === 0 ? 0 : pts / hrs;
}

export function computeCompletedHours(plan: StudentPlan, catalog: Course[] = []): number {
  const byCode = new Map(catalog.map((c) => [c.code, c]));
  const counted = new Map<string, number>();
  for (const r of plan.records) {
    if (!isPassing(r.grade) || counted.has(r.code)) continue;
    counted.set(r.code, r.credits || byCode.get(r.code)?.credits || 0);
  }
  let total = 0;
  for (const v of counted.values()) total += v;
  return total;
}

export function maxHoursFor(status: Pick<StudentStatus, "gpa" | "onProbation">, advisorApproval?: boolean): number {
  if (status.onProbation) return 12; // Article 5
  if (advisorApproval && status.gpa >= 3.0) return 21; // Article 4
  return 18; // Article 4
}

export function computeStatus(plan: StudentPlan, catalog: Course[] = []): StudentStatus {
  const raw = computeGpa(plan);
  const gpa = Math.round(raw * 100) / 100;
  const completedHours = computeCompletedHours(plan, catalog);
  const hasGraded = [...latestGraded(plan).values()].some((r) => inGpa(r.grade));
  const onProbation = hasGraded && raw < 2.0;
  return {
    gpa,
    completedHours,
    onProbation,
    maxHours: maxHoursFor({ gpa, onProbation }),
    maxHard: onProbation ? 1 : 2,
  };
}
