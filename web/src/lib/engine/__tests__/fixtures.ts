import fs from "node:fs";
import path from "node:path";
import type { Grade, PlanRecord, SemesterData, StudentPlan } from "../../types";
import { fillSectionsFromCatalog, parseCatalogCsv, parseTimetableCsv } from "../csv";

export const CHALLENGE = path.resolve(__dirname, "../../../../../challenge");
export const read = (p: string) => fs.readFileSync(path.join(CHALLENGE, p), "utf8");

export function loadData(catalogPath = "catalog.csv", ttPath = "timetable_2026-2.csv"): SemesterData {
  const c = parseCatalogCsv(read(catalogPath));
  const t = parseTimetableCsv(read(ttPath));
  if (!c.ok) throw new Error(c.errors.join("\n"));
  if (!t.ok) throw new Error(t.errors.join("\n"));
  return {
    term: t.term,
    catalog: c.courses,
    sections: fillSectionsFromCatalog(t.sections, c.courses),
    loadedAt: "test",
    source: "challenge",
  };
}

const rec = (term: string, code: string, credits: number, grade: Grade): PlanRecord => ({ term, code, credits, grade });

/** Transcribed from challenge/plans/s1001-plan.png (Sara). */
export const S1001: StudentPlan = {
  currentTerm: "2026-2",
  statedGpa: 2.87,
  statedHours: 50,
  planHours: 132,
  records: [
    rec("2024-1", "1910011100", 3, "B"),
    rec("2024-1", "1910011101", 1, "A-"),
    rec("2024-1", "121601101", 3, "B+"),
    rec("2024-1", "121602101", 3, "B"),
    rec("2024-1", "110101152", 3, "B-"),
    rec("2024-1", "110108101", 3, "C"),
    rec("2024-2", "1910011110", 3, "B"),
    rec("2024-2", "1910011111", 1, "A"),
    rec("2024-2", "1910011123", 3, "C+"),
    rec("2024-2", "110101102", 3, "F"),
    rec("2024-2", "110108103", 3, "B"),
    rec("2025-1", "1714041118", 3, "A"),
    rec("2025-1", "110101102", 3, "C"),
    rec("2025-1", "1910011250", 3, "C+"),
    rec("2025-1", "151003260", 3, "B+"),
    rec("2025-1", "1701081136", 3, "W"),
    rec("2026-1", "1714041117", 3, "A-"),
    rec("2026-1", "1910011240", 3, "C"),
    rec("2026-1", "1910011351", 3, "B-"),
    rec("2026-1", "1910011460", 3, "B"),
  ],
};

/** Transcribed from challenge/plans/s1003-plan.png (probation, GPA 1.45, 29h). */
export const S1003: StudentPlan = {
  currentTerm: "2026-2",
  statedGpa: 1.45,
  statedHours: 29,
  planHours: 132,
  records: [
    rec("2024-2", "1910011100", 3, "C"),
    rec("2024-2", "1910011101", 1, "B-"),
    rec("2024-2", "121601101", 3, "C"),
    rec("2024-2", "121602101", 3, "C-"),
    rec("2024-2", "110101152", 3, "D+"),
    rec("2025-1", "1910011110", 3, "D"),
    rec("2025-1", "1910011111", 1, "C+"),
    rec("2025-1", "110108101", 3, "F"),
    rec("2025-1", "1714041118", 3, "B"),
    rec("2025-2", "1910011123", 3, "D+"),
    rec("2025-2", "110108103", 3, "F"),
    rec("2025-2", "1714041117", 3, "B-"),
    rec("2026-1", "1910011250", 3, "F"),
    rec("2026-1", "151003260", 3, "C-"),
  ],
};
