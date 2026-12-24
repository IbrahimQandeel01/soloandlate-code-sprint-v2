import { NextResponse, type NextRequest } from "next/server";
import { computeStatus } from "@/lib/engine";
import { getUser, isAdmin } from "@/lib/server/auth";
import { getReview, listReviews, saveReview, type Review } from "@/lib/server/reviews";
import { loadSemester } from "@/lib/server/semester";
import { readSession } from "@/lib/server/session";

// Student: POST { picks } → asks the advisor to review this schedule (Article 18).
export async function POST(req: NextRequest) {
  const s = await readSession();
  if (!s) return NextResponse.json({ error: "ارفع خطتك وأكّدها أولاً" }, { status: 401 });
  const body = (await req.json()) as { picks?: Review["picks"] };
  const picks = (body.picks ?? []).slice(0, 15).map((p) => ({ code: String(p.code), section: String(p.section) }));
  if (!picks.length) return NextResponse.json({ error: "الجدول فارغ" }, { status: 400 });
  const data = await loadSemester();
  const status = computeStatus(s.plan, data.catalog);
  const hours = picks.reduce((n, p) => n + (data.catalog.find((c) => c.code === p.code)?.credits ?? 0), 0);
  const r: Review = { id: crypto.randomUUID(), sessionId: s.id, picks, hours, gpa: status.gpa, completedHours: status.completedHours, status: "pending", createdAt: new Date().toISOString() };
  await saveReview(r);
  return NextResponse.json({ id: r.id, status: r.status });
}

// Advisor: list all requests. Student: ?id= returns only their own request.
export async function GET(req: NextRequest) {
  const id = req.nextUrl.searchParams.get("id");
  if (id) {
    const s = await readSession();
    const r = await getReview(id);
    if (!s || !r || r.sessionId !== s.id) return NextResponse.json({ error: "not found" }, { status: 404 });
    return NextResponse.json({ id: r.id, status: r.status });
  }
  if (!isAdmin(await getUser())) return NextResponse.json({ error: "للمرشد فقط" }, { status: 403 });
  const list = (await listReviews()).map(({ sessionId: _s, ...r }) => r);
  return NextResponse.json({ reviews: list });
}

// Advisor: PATCH { id, status: "approved" | "rejected" }.
export async function PATCH(req: NextRequest) {
  if (!isAdmin(await getUser())) return NextResponse.json({ error: "للمرشد فقط" }, { status: 403 });
  const body = (await req.json()) as { id?: string; status?: string };
  const r = body.id ? await getReview(body.id) : null;
  if (!r) return NextResponse.json({ error: "not found" }, { status: 404 });
  if (body.status !== "approved" && body.status !== "rejected") return NextResponse.json({ error: "bad status" }, { status: 400 });
  await saveReview({ ...r, status: body.status });
  return NextResponse.json({ ok: true });
}
