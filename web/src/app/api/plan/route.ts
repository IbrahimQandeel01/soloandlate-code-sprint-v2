import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { computeStatus, listEligibility } from "@/lib/engine";
import { loadSemester } from "@/lib/server/semester";
import { deleteSession, readSession, saveSession, SessionTooLargeError } from "@/lib/server/session";
import type { StudentPlan } from "@/lib/types";

const GRADES = ["A", "A-", "B+", "B", "B-", "C+", "C", "C-", "D+", "D", "F", "W", "I", "P", "IP", "EX"] as const;
const PlanSchema = z.object({
  records: z
    .array(z.object({ code: z.string().regex(/^\d{5,12}$/), credits: z.number().min(0).max(12), grade: z.enum(GRADES), term: z.string().max(20).optional() }))
    .max(120),
  statedGpa: z.number().min(0).max(4).nullable().optional(),
  statedHours: z.number().min(0).max(300).nullable().optional(),
  planHours: z.number().min(0).max(300).nullable().optional(),
});

async function summary(plan: StudentPlan, id: string) {
  const data = await loadSemester();
  const status = computeStatus(plan, data.catalog);
  const eligibility = listEligibility(plan, status, data);
  return { id, status, eligibility, statedGpa: plan.statedGpa, statedHours: plan.statedHours, term: data.term };
}

// The student confirmed the extracted plan (J2) -> store it (encrypted cookie) and return J3.
export async function POST(req: NextRequest) {
  const parsed = PlanSchema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "بيانات الخطة غير صالحة", issues: parsed.error.issues.slice(0, 5) }, { status: 400 });
  const p = parsed.data;
  const plan: StudentPlan = { records: p.records, statedGpa: p.statedGpa ?? undefined, statedHours: p.statedHours ?? undefined, planHours: p.planHours ?? undefined };
  let session;
  try {
    session = await saveSession(plan);
  } catch (e) {
    if (e instanceof SessionTooLargeError) return NextResponse.json({ error: e.message }, { status: 413 });
    throw e;
  }
  return NextResponse.json(await summary(plan, session.id));
}

export async function GET() {
  const s = await readSession();
  if (!s) return NextResponse.json({ error: "no plan" }, { status: 404 });
  return NextResponse.json(await summary(s.plan, s.id));
}

export async function DELETE() {
  await deleteSession();
  return NextResponse.json({ ok: true });
}
