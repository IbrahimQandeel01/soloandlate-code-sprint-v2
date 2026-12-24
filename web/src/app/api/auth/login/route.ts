import { NextResponse } from "next/server";
import { rpc, setUser, type AppUser } from "@/lib/server/auth";

export async function POST(req: Request) {
  const { identifier, password } = await req.json().catch(() => ({}));
  if (typeof identifier !== "string" || typeof password !== "string" || !identifier || !password)
    return NextResponse.json({ error: "أدخل اسم المستخدم أو البريد وكلمة السر." }, { status: 400 });
  try {
    const user = await rpc<AppUser | null>("app_login", { p_identifier: identifier.trim(), p_password: password });
    if (!user) return NextResponse.json({ error: "اسم المستخدم أو كلمة السر غير صحيحة." }, { status: 401 });
    await setUser(user);
    return NextResponse.json({ user });
  } catch {
    return NextResponse.json({ error: "تعذّر تسجيل الدخول الآن، حاول بعد قليل." }, { status: 500 });
  }
}
