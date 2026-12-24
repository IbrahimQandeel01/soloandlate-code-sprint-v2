import { NextResponse, type NextRequest } from "next/server";
import { readSession } from "@/lib/server/session";

// Direct link to a plan. The server checks on every request that the plan belongs to
// the caller's own encrypted session; anyone else gets 403 (S3).
export async function GET(_req: NextRequest, ctx: RouteContext<"/api/plan/[id]">) {
  const { id } = await ctx.params;
  const s = await readSession();
  if (!s || s.id !== id) {
    return NextResponse.json({ error: "غير مسموح: هذه الخطة لا تخصّك / Forbidden: not your plan" }, { status: 403 });
  }
  return NextResponse.json({ id: s.id, records: s.plan.records });
}
