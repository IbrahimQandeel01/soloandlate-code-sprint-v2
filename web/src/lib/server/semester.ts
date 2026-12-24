import { getStore } from "@netlify/blobs";
import { DEFAULT_CATALOG_CSV, DEFAULT_TIMETABLE_CSV } from "@/data/defaults";
import { parseCatalogCsv, parseTimetableCsv } from "@/lib/engine";
import type { SemesterData } from "@/lib/types";

// J1: the registrar uploads a catalog + timetable. Stored in Netlify Blobs so a new
// semester needs no code change. Falls back to memory locally, then to the official files.

let memory: { catalog: string; timetable: string; loadedAt: string; source: string } | null = null;
let cached: { data: SemesterData; at: number } | null = null;

// Blobs must never block a request: give up after 1.5s and use what we have.
function withTimeout<T>(p: Promise<T>, ms = 1500): Promise<T | null> {
  return Promise.race([p, new Promise<null>((r) => setTimeout(() => r(null), ms))]);
}

function store() {
  try {
    return getStore("semester");
  } catch {
    return null;
  }
}

export function buildSemester(catalogCsv: string, timetableCsv: string, source: string, loadedAt: string) {
  const errors: string[] = [];
  const cat = parseCatalogCsv(catalogCsv);
  const tt = parseTimetableCsv(timetableCsv);
  if (!cat.ok) errors.push(...cat.errors.map((e) => `catalog: ${e}`));
  if (!tt.ok) errors.push(...tt.errors.map((e) => `timetable: ${e}`));
  if (!cat.ok || !tt.ok) return { ok: false as const, errors };
  const byCode = new Map(cat.courses.map((c) => [c.code, c]));
  const sections = tt.sections.map((s) => ({
    ...s,
    name: s.name || byCode.get(s.code)?.name || s.code,
    credits: s.credits || byCode.get(s.code)?.credits || 0,
  }));
  const data: SemesterData = { term: tt.term, catalog: cat.courses, sections, loadedAt, source };
  return { ok: true as const, data };
}

export async function loadSemester(): Promise<SemesterData> {
  if (cached && Date.now() - cached.at < 30_000) return cached.data;
  const data = await loadSemesterUncached();
  cached = { data, at: Date.now() };
  return data;
}

async function loadSemesterUncached(): Promise<SemesterData> {
  let saved = memory;
  const s = store();
  if (s) {
    try {
      const v = (await withTimeout(s.get("current", { type: "json" }) as Promise<unknown>)) as typeof memory;
      if (v) saved = v;
    } catch {
      /* blobs not available locally */
    }
  }
  if (saved) {
    const built = buildSemester(saved.catalog, saved.timetable, saved.source, saved.loadedAt);
    if (built.ok) return built.data;
  }
  const built = buildSemester(DEFAULT_CATALOG_CSV, DEFAULT_TIMETABLE_CSV, "official challenge files", "built-in");
  if (!built.ok) throw new Error(built.errors.join("; "));
  return built.data;
}

export async function saveSemester(catalog: string, timetable: string, source: string) {
  const loadedAt = new Date().toISOString();
  const built = buildSemester(catalog, timetable, source, loadedAt);
  if (!built.ok) return built;
  const record = { catalog, timetable, loadedAt, source };
  memory = record;
  cached = { data: built.data, at: Date.now() };
  const s = store();
  if (s) {
    try {
      await withTimeout(s.setJSON("current", record), 4000);
    } catch {
      /* local dev: memory only */
    }
  }
  return built;
}

export async function resetSemester() {
  memory = null;
  cached = null;
  const s = store();
  if (s) {
    try {
      await withTimeout(s.delete("current"));
    } catch {
      /* ignore */
    }
  }
}
