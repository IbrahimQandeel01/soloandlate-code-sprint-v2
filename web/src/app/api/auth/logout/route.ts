import { NextResponse } from "next/server";
import { clearUser } from "@/lib/server/auth";

export async function POST() {
  await clearUser();
  return NextResponse.json({ ok: true });
}
