import { NextResponse, type NextRequest } from "next/server";
import { computeStatus, validateSchedule } from "@/lib/engine";
import { loadSemester } from "@/lib/server/semester";
import { readSession } from "@/lib/server/session";
import { getReview, samePicks } from "@/lib/server/reviews";

// Check a hand-made schedule: body { picks: [{ code, section }], reviewId? }.
// advisorApproval is never taken from the client: only an approved review of this same
// student (session) and these exact picks counts (Articles 4 and 18).
export async function POST(req: NextRequest) {
  const s = await readSession();
  if (!s) return NextResponse.json({ error: "ارفع خطتك وأكّدها أولاً" }, { status: 401 });
  const body = (await req.json()) as { picks?: { code: string; section: string }[]; reviewId?: string };
  const data = await loadSemester();
  const picks = (body.picks ?? []).slice(0, 15);
  const missing: string[] = [];
  const sections = picks.flatMap((p) => {
    const sec = data.sections.find((x) => x.code === p.code && x.section === String(p.section));
    if (!sec) {
      // Not offered (or wrong section): build a placeholder so R6 reports it.
      missing.push(`${p.code}/${p.section}`);
      return [{ term: data.term, code: p.code, name: p.code, credits: data.catalog.find((c) => c.code === p.code)?.credits ?? 3, section: String(p.section), meetings: [], seats: null }];
    }
    return [sec];
  });
  const status = computeStatus(s.plan, data.catalog);
  const review = body.reviewId ? await getReview(body.reviewId) : null;
  const mine = review && review.sessionId === s.id ? review : null;
  const advisorApproval = !!mine && mine.status === "approved" && samePicks(mine.picks, picks.map((p) => ({ code: p.code, section: String(p.section) })));
  const violations = validateSchedule(sections, s.plan, status, data, { advisorApproval });
  return NextResponse.json({ violations, sections, missing, status, review: mine ? { id: mine.id, status: mine.status, matches: samePicks(mine.picks, picks.map((p) => ({ code: p.code, section: String(p.section) }))) } : null });
}
