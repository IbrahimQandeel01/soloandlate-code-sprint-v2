import { NextResponse } from "next/server";
import { getUser, isAdmin } from "@/lib/server/auth";

export async function GET() {
  const user = await getUser();
  return NextResponse.json({ user, isAdmin: isAdmin(user) });
}
