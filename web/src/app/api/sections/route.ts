import { NextResponse } from "next/server";
import { loadSemester } from "@/lib/server/semester";

// Manual builder: every offered section + the few catalog fields the builder needs.
// Public semester data only (no student data).
export async function GET() {
  const d = await loadSemester();
  const used = new Set(d.sections.map((s) => s.code));
  return NextResponse.json({
    term: d.term,
    sections: d.sections.map((s) => ({ code: s.code, name: s.name, credits: s.credits, section: s.section, meetings: s.meetings, seats: s.seats, room: s.room, instructor: s.instructor })),
    catalog: d.catalog.filter((c) => used.has(c.code)).map((c) => ({ code: c.code, corequisites: c.corequisites, difficulty: c.difficulty })),
  });
}
