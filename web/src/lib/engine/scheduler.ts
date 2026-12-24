import type {
  Day,
  Eligibility,
  Schedule,
  Section,
  SemesterData,
  StudentPlan,
  StudentRequest,
  StudentStatus,
} from "../types";
import { catalogMap, isHard, listEligibility, MIN_HOURS, sectionsOverlap, validateSchedule } from "./rules";
import { maxHoursFor, passedCodes } from "./status";

type Msg = { ar: string; en: string };

interface Option {
  sections: Section[];
}

interface Unit {
  codes: string[];
  credits: number;
  hard: number;
  year: number;
  wanted: boolean;
  conditional: boolean;
  options: Option[];
}

const DEFAULT_TARGET = 15;
const NODE_BUDGET = 200_000;
const MAX_CANDIDATES = 400;

function sectionOk(s: Section, req: StudentRequest): boolean {
  if (s.seats === 0) return false;
  for (const m of s.meetings) {
    if (req.earliestStart !== undefined && m.start < req.earliestStart) return false;
    if (req.blockedDays?.includes(m.day)) return false;
  }
  return true;
}

function cartesian(lists: Section[][]): Section[][] {
  let acc: Section[][] = [[]];
  for (const l of lists) {
    const next: Section[][] = [];
    for (const a of acc) for (const s of l) if (!a.some((x) => sectionsOverlap(x, s))) next.push([...a, s]);
    acc = next;
    if (acc.length > 60) acc = acc.slice(0, 60);
  }
  return acc;
}

function daysUsed(sections: Section[]): Set<Day> {
  const d = new Set<Day>();
  for (const s of sections) for (const m of s.meetings) d.add(m.day);
  return d;
}

export function buildSchedules(
  plan: StudentPlan,
  status: StudentStatus,
  data: Pick<SemesterData, "catalog" | "sections">,
  request: StudentRequest = {},
  max = 3,
): { schedules: Schedule[]; explanation: Msg[] } {
  const explanation: Msg[] = [];
  const cat = catalogMap(data);
  const passed = passedCodes(plan);
  const avoid = new Set(request.avoidCourses ?? []);
  const want = new Set(request.wantCourses ?? []);

  const elig = listEligibility(plan, status, data);
  const eligMap = new Map<string, Eligibility>(elig.map((e) => [e.code, e]));
  const usable = new Set(elig.filter((e) => e.allowed && !avoid.has(e.code)).map((e) => e.code));

  for (const w of want) {
    const e = eligMap.get(w);
    if (!e || !e.allowed) {
      const r = e?.reasons.find((x) => x.rule !== "INFO" && x.rule !== "R2" && x.rule !== "R9") ?? e?.reasons[0];
      explanation.push({
        ar: `لا يمكن تسجيل المادة المطلوبة ${w}: ${r?.ar ?? "غير مطروحة هذا الفصل"}`,
        en: `Requested course ${w} cannot be taken: ${r?.en ?? "not offered this term"}`,
      });
    }
  }

  // Build units: connected components over corequisite links among not-yet-passed courses.
  const done = new Set<string>();
  const units: Unit[] = [];
  for (const code of usable) {
    if (done.has(code)) continue;
    const comp = new Set<string>([code]);
    const stack = [code];
    let broken = false;
    while (stack.length) {
      const c = stack.pop()!;
      const course = cat.get(c);
      const linked = new Set<string>(course?.corequisites ?? []);
      // reverse links: courses that list c as corequisite
      for (const other of data.catalog) if (other.corequisites.includes(c)) linked.add(other.code);
      for (const l of linked) {
        if (passed.has(l) || comp.has(l)) continue;
        // a reverse link is only required when c itself lists l as coreq; otherwise optional — skip optional ones
        const required = course?.corequisites.includes(l) ?? false;
        if (!required) continue;
        if (!usable.has(l)) {
          broken = true;
          continue;
        }
        comp.add(l);
        stack.push(l);
      }
    }
    for (const c of comp) done.add(c);
    if (broken) {
      // Units are rebuilt per-code below if a sub-part can stand alone; simplest: skip and explain.
      for (const c of comp) done.delete(c);
      done.add(code);
      continue;
    }
    const codes = [...comp];
    const lists = codes.map((c) => data.sections.filter((s) => s.code === c && sectionOk(s, request)));
    if (lists.some((l) => l.length === 0)) continue;
    const pf = request.preferFreeDays ?? [];
    const options = cartesian(lists)
      .map((sections) => ({ sections }))
      .sort((a, b) => {
        const da = daysUsed(a.sections);
        const db = daysUsed(b.sections);
        return pf.filter((d) => da.has(d)).length - pf.filter((d) => db.has(d)).length || da.size - db.size;
      });
    if (!options.length) continue;
    const courses = codes.map((c) => cat.get(c)!);
    units.push({
      codes,
      credits: courses.reduce((s, c) => s + c.credits, 0),
      hard: courses.filter((c) => isHard(c)).length,
      year: Math.min(...courses.map((c) => c.year ?? 9)),
      wanted: codes.some((c) => want.has(c)),
      conditional: codes.some((c) => eligMap.get(c)?.conditional),
      options,
    });
  }
  // Remove duplicate units (same code set built from different starts)
  const seenUnit = new Set<string>();
  const uniq = units.filter((u) => {
    const k = [...u.codes].sort().join("+");
    if (seenUnit.has(k)) return false;
    seenUnit.add(k);
    return true;
  });
  // A code may appear in two units only if the components differ; drop units overlapping an earlier one.
  const used = new Set<string>();
  const finalUnits: Unit[] = [];
  uniq
    .sort(
      (a, b) =>
        Number(b.wanted) - Number(a.wanted) ||
        Number(a.conditional) - Number(b.conditional) ||
        a.year - b.year ||
        b.credits - a.credits,
    )
    .forEach((u) => {
      if (u.codes.some((c) => used.has(c))) return;
      u.codes.forEach((c) => used.add(c));
      finalUnits.push(u);
    });

  const legalMax = maxHoursFor(status, request.advisorApproval);
  let goal = request.targetHours ?? Math.min(DEFAULT_TARGET, legalMax);
  if (goal > legalMax) {
    explanation.push({
      ar: `طلبت ${goal} ساعة لكن الحد الأعلى المسموح لك ${legalMax} (المواد 4 و5)`,
      en: `You asked for ${goal} hours but your maximum is ${legalMax} (Articles 4, 5)`,
    });
    goal = legalMax;
  }
  if (goal < MIN_HOURS) {
    explanation.push({
      ar: `الحد الأدنى للعبء 12 ساعة (المادة 3)، لذلك تم البحث عن 12 ساعة`,
      en: `The minimum load is 12 hours (Article 3), so 12 hours were targeted`,
    });
    goal = MIN_HOURS;
  }

  // Backtracking search
  const n = finalUnits.length;
  const suffixCredits = new Array<number>(n + 1).fill(0);
  for (let i = n - 1; i >= 0; i--) suffixCredits[i] = suffixCredits[i + 1] + finalUnits[i].credits;
  let best = 0;
  let nodes = 0;
  const candidates: { sections: Section[]; hours: number }[] = [];
  const chosen: Section[] = [];

  const perSet = new Map<string, number>();
  const rec = (i: number, hours: number, hard: number) => {
    if (nodes++ > NODE_BUDGET) return;
    if (hours === goal || i >= n) {
      if (hours > best) {
        best = hours;
        candidates.length = 0;
        perSet.clear();
      }
      if (hours === best && hours > 0 && candidates.length < MAX_CANDIDATES) {
        const k = [...new Set(chosen.map((s) => s.code))].sort().join(",");
        const cnt = perSet.get(k) ?? 0;
        if (cnt < 6) {
          perSet.set(k, cnt + 1);
          candidates.push({ sections: [...chosen], hours });
        }
      }
      return;
    }
    if (hours + suffixCredits[i] < best) return;
    if (best === goal && candidates.length >= MAX_CANDIDATES) return;
    const u = finalUnits[i];
    if (hours + u.credits <= goal && hard + u.hard <= status.maxHard) {
      for (const opt of u.options) {
        if (opt.sections.some((s) => chosen.some((c) => sectionsOverlap(c, s)))) continue;
        chosen.push(...opt.sections);
        rec(i + 1, hours + u.credits, hard + u.hard);
        chosen.length -= opt.sections.length;
        if (nodes > NODE_BUDGET) return;
      }
    }
    rec(i + 1, hours, hard);
  };
  rec(0, 0, 0);

  if (best < goal) {
    explanation.push({
      ar: `أمكن جمع ${best} ساعة فقط بدلاً من ${goal} بسبب المتطلبات السابقة وتعارض المواعيد وقيود الوقت/الأيام وحد المواد الصعبة (${status.maxHard})`,
      en: `Only ${best} hours possible instead of ${goal} because of prerequisites, time clashes, your time/day limits and the hard-course limit (${status.maxHard})`,
    });
  }

  // Score
  const preferFree = request.preferFreeDays ?? [];
  const scored = candidates
    .map((c) => {
      const days = daysUsed(c.sections);
      const unmetDays = preferFree.filter((d) => days.has(d));
      const codes = [...new Set(c.sections.map((s) => s.code))];
      const wantHit = codes.filter((x) => want.has(x)).length;
      const yearSum = codes.reduce((s, x) => s + (cat.get(x)?.year ?? 5), 0) / Math.max(1, codes.length);
      const condCount = codes.filter((x) => eligMap.get(x)?.conditional).length;
      const score = -unmetDays.length * 100 + wantHit * 50 - condCount * 20 - yearSum * 5 - days.size;
      return { ...c, codes, unmetDays, score, condCount };
    })
    .filter((c) => validateSchedule(c.sections, plan, status, data, request).length === 0)
    .sort((a, b) => b.score - a.score);

  const picked: typeof scored = [];
  const keyOf = (c: (typeof scored)[number]) =>
    c.sections.map((s) => `${s.code}/${s.section}`).sort().join(",");
  const setOf = (c: (typeof scored)[number]) => [...c.codes].sort().join(",");
  const usedSets = new Set<string>();
  const usedKeys = new Set<string>();
  // First pass: distinct course sets
  for (const c of scored) {
    if (picked.length >= max) break;
    if (usedSets.has(setOf(c))) continue;
    usedSets.add(setOf(c));
    usedKeys.add(keyOf(c));
    picked.push(c);
  }
  for (const c of scored) {
    if (picked.length >= max) break;
    if (usedKeys.has(keyOf(c))) continue;
    usedKeys.add(keyOf(c));
    picked.push(c);
  }
  picked.sort((a, b) => b.score - a.score);

  const schedules: Schedule[] = picked.map((c) => {
    const unmet: string[] = [];
    for (const d of c.unmetDays) unmet.push(`free:${d}`);
    for (const w of want) if (!c.codes.includes(w)) unmet.push(`want:${w}`);
    return {
      sections: [...c.sections].sort((a, b) => a.code.localeCompare(b.code)),
      totalHours: c.hours,
      hardCount: c.codes.filter((x) => isHard(cat.get(x))).length,
      unmetPreferences: unmet,
      conditionalCodes: c.codes.filter((x) => eligMap.get(x)?.conditional),
    };
  });

  if (!schedules.length) {
    explanation.push({
      ar: "لم يتم العثور على جدول صالح ضمن القيود المطلوبة",
      en: "No valid schedule found under the given constraints",
    });
  } else if (preferFree.length && schedules.every((s) => s.unmetPreferences.some((p) => p.startsWith("free:")))) {
    explanation.push({
      ar: `تعذّر إبقاء الأيام المفضلة (${preferFree.join("، ")}) فارغة`,
      en: `Could not keep preferred days (${preferFree.join(", ")}) free`,
    });
  }
  if (schedules.some((s) => s.conditionalCodes.length)) {
    explanation.push({
      ar: "بعض المواد مشروطة بالنجاح في مواد قيد الدراسة حالياً (المادة 6)",
      en: "Some courses depend on passing courses currently in progress (Article 6)",
    });
  }
  return { schedules, explanation };
}

