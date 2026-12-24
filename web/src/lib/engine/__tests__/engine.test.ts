import { describe, expect, it } from "vitest";
import type { Section } from "../../types";
import {
  buildSchedules,
  checkEligibility,
  computeStatus,
  parseCatalogCsv,
  parseTimetableCsv,
  sectionsOverlap,
  validateSchedule,
} from "../index";
import { loadData, read, S1001, S1003 } from "./fixtures";

const sec = (code: string, section: string, meetings: Section["meetings"], extra: Partial<Section> = {}): Section => ({
  term: "2026-2",
  code,
  name: code,
  credits: 3,
  section,
  meetings,
  seats: null,
  ...extra,
});

describe("csv", () => {
  it("parses both catalog formats", () => {
    const a = parseCatalogCsv(read("catalog.csv"));
    expect(a.ok).toBe(true);
    if (a.ok) {
      expect(a.courses.length).toBe(42);
      const tp = a.courses.find((c) => c.code === "1910011480")!;
      expect(tp.minCompletedHours).toBe(90);
      expect(tp.prerequisites).toEqual([]);
      expect(a.courses.find((c) => c.code === "1910011100")!.corequisites).toEqual(["1910011101"]);
    }
    const b = parseCatalogCsv(read("report-sample/catalog.csv"));
    expect(b.ok).toBe(true);
    if (b.ok) {
      expect(b.courses.length).toBe(61);
      expect(b.courses[0].corequisites).toEqual([]);
    }
  });
  it("parses both timetables", () => {
    const a = parseTimetableCsv(read("timetable_2026-2.csv"));
    expect(a.ok).toBe(true);
    if (a.ok) {
      expect(a.term).toBe("2026-2");
      expect(a.sections.length).toBe(283);
      const s = a.sections.find((x) => x.code === "1910011100" && x.section === "1")!;
      expect(s.meetings).toEqual([
        { day: "Sun", start: 690, end: 750 },
        { day: "Tue", start: 690, end: 750 },
        { day: "Thu", start: 690, end: 750 },
      ]);
    }
    const b = parseTimetableCsv(read("report-sample/timetable.csv"));
    expect(b.ok).toBe(true);
    if (b.ok) {
      expect(b.sections.length).toBe(11);
      expect(b.sections[0].meetings).toEqual([]);
      expect(b.sections[0].seats).toBeNull();
      expect(b.sections.find((s) => s.code === "7705051206")!.seats).toBe(0);
    }
  });
  it("rejects a timetable passed as catalog, a catalog passed as timetable, and garbage", () => {
    const a = parseCatalogCsv(read("timetable_2026-2.csv"));
    expect(a.ok).toBe(false);
    if (!a.ok) expect(a.errors[0]).toMatch(/timetable/i);
    const b = parseTimetableCsv(read("catalog.csv"));
    expect(b.ok).toBe(false);
    expect(parseCatalogCsv("hello world\nfoo bar").ok).toBe(false);
    expect(parseTimetableCsv("").ok).toBe(false);
    const c = parseCatalogCsv("code,name,difficulty\n1,x,3\n");
    expect(c.ok).toBe(false);
    if (!c.ok) expect(c.errors[0]).toContain("Missing required column: credits");
  });
});

describe("overlap", () => {
  it("1-minute overlap clashes, touching does not, no-time never clashes", () => {
    const a = sec("A", "1", [{ day: "Sun", start: 570, end: 630 }]);
    expect(sectionsOverlap(a, sec("B", "1", [{ day: "Sun", start: 629, end: 660 }]))).toBe(true);
    expect(sectionsOverlap(a, sec("B", "1", [{ day: "Sun", start: 630, end: 690 }]))).toBe(false);
    expect(sectionsOverlap(a, sec("B", "1", [{ day: "Mon", start: 570, end: 630 }]))).toBe(false);
    expect(sectionsOverlap(a, sec("B", "1", []))).toBe(false);
  });
});

describe("status", () => {
  it("s1001: GPA 2.87, 50 hours", () => {
    const data = loadData();
    const st = computeStatus(S1001, data.catalog);
    expect(st.gpa).toBe(2.87);
    expect(st.completedHours).toBe(50);
    expect(st.onProbation).toBe(false);
    expect(st.maxHours).toBe(18);
    expect(st.maxHard).toBe(2);
  });
  it("s1003: probation, 12h, 1 hard, Databases blocked by F in Data Structures", () => {
    const data = loadData();
    const st = computeStatus(S1003, data.catalog);
    expect(st.gpa).toBe(1.45);
    expect(st.completedHours).toBe(29);
    expect(st.onProbation).toBe(true);
    expect(st.maxHours).toBe(12);
    expect(st.maxHard).toBe(1);
    const e = checkEligibility("151002240", S1003, st, data);
    expect(e.allowed).toBe(false);
    expect(e.reasons.some((r) => r.rule === "R1" && r.en.includes("1910011250"))).toBe(true);
    // failed Data Structures: retake is fine by Art. 12 (no R7 block), but it is not offered this term (R6)
    const ds = checkEligibility("1910011250", S1003, st, data);
    expect(ds.allowed).toBe(false);
    expect(ds.reasons.some((r) => r.rule === "R6")).toBe(true);
    expect(ds.reasons.some((r) => r.rule === "R7" && r.en.includes("cannot"))).toBe(false);
  });
});

describe("eligibility", () => {
  it("s1001 retake / pass rules", () => {
    const data = loadData();
    const st = computeStatus(S1001, data.catalog);
    expect(checkEligibility("1910011250", S1001, st, data).allowed).toBe(false); // C+ passed
    expect(checkEligibility("151002240", S1001, st, data).allowed).toBe(true);
    expect(checkEligibility("1910011490", S1001, st, data).allowed).toBe(false); // 80CH
    expect(checkEligibility("9999", S1001, st, data).reasons[0].en).toMatch(/not in catalog/);
    const ip = { ...S1001, records: [...S1001.records, { code: "151002240", credits: 3, grade: "IP" as const }] };
    const e = checkEligibility("151002471", ip, st, data);
    expect(e.allowed).toBe(true);
    expect(e.conditional).toBe(true);
  });
});

describe("validateSchedule", () => {
  it("flags a bad schedule", () => {
    const data = loadData();
    const st = computeStatus(S1003, data.catalog);
    const secsOf = (c: string) => data.sections.filter((x) => x.code === c);
    const find = (c: string, s: string) => { const l = secsOf(c); if (!l.length) throw new Error("no " + c); return l[Number(s) - 1] ?? l[0]; };
    const bad: Section[] = [
      find("1910011100", "1"), // R7 (passed with C)
      find("1910011100", "2"), // R8
      { ...find("1910011110", "1"), seats: 0 }, // R5
      find("1910011212", "1"), // R2 (lab 1910011213 missing)
      find("151002240", "1"), // R1 (1910011250 = F), R2
      find("110102102", "1"), // hard, R1 (physics 1 not passed)
      sec("1910011250", "99", []), // R6 not offered, hard -> R9 (probation max 1)
    ];
    const v = validateSchedule(bad, S1003, st, data);
    const rules = new Set(v.map((x) => x.rule));
    for (const r of ["R1", "R2", "R4", "R5", "R6", "R7", "R8", "R9"]) expect(rules, r).toContain(r);
    // R3: an explicit clash
    const a = sec("1910011250", "1", [{ day: "Sun", start: 570, end: 630 }]);
    const b = sec("110101241", "1", [{ day: "Sun", start: 629, end: 690 }]);
    expect(validateSchedule([a, b], S1003, st, data).some((x) => x.rule === "R3")).toBe(true);
    for (const x of v) {
      expect(x.message_ar.length).toBeGreaterThan(0);
      expect(x.message_en.length).toBeGreaterThan(0);
      expect(x.codes.length).toBeGreaterThan(0);
    }
  });
});

describe("buildSchedules", () => {
  it("s1001 15h, no 8am, prefer Thu free", () => {
    const data = loadData();
    const st = computeStatus(S1001, data.catalog);
    const req = { targetHours: 15, earliestStart: 9 * 60, preferFreeDays: ["Thu" as const] };
    const t0 = Date.now();
    const { schedules, explanation } = buildSchedules(S1001, st, data, req);
    const ms = Date.now() - t0;
    expect(ms).toBeLessThan(2000);
    expect(schedules.length).toBeGreaterThan(0);
    for (const s of schedules) {
      expect(validateSchedule(s.sections, S1001, st, data, req)).toEqual([]);
      expect(s.totalHours).toBe(15);
      for (const x of s.sections) for (const m of x.meetings) expect(m.start).toBeGreaterThanOrEqual(540);
    }
    console.log(
      ms + "ms",
      JSON.stringify(schedules.map((s) => ({ c: s.sections.map((x) => `${x.code}/${x.section}`), u: s.unmetPreferences }))),
      JSON.stringify(explanation),
    );
  });
  it("s1003 probation schedules stay within 12h and 1 hard course", () => {
    const data = loadData();
    const st = computeStatus(S1003, data.catalog);
    const { schedules, explanation } = buildSchedules(S1003, st, data, { targetHours: 15 });
    expect(explanation.some((e) => e.en.includes("maximum is 12"))).toBe(true);
    for (const s of schedules) {
      expect(s.totalHours).toBeLessThanOrEqual(12);
      expect(s.hardCount).toBeLessThanOrEqual(1);
      expect(validateSchedule(s.sections, S1003, st, data)).toEqual([]);
    }
  });
});
