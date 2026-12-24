import { NextResponse } from "next/server";
import { rpc, setUser, type AppUser } from "@/lib/server/auth";

const USERNAME = /^[a-z0-9_]{3,24}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MSG: Record<string, string> = {
  username_taken: "اسم المستخدم مأخوذ، جرّب اسماً آخر.",
  email_taken: "هذا البريد مسجّل من قبل، سجّل الدخول بدلاً من ذلك.",
  weak_password: "كلمة السر ٨ أحرف على الأقل.",
};

export async function POST(req: Request) {
  const b = await req.json().catch(() => ({}));
  const username = String(b.username ?? "").trim().toLowerCase();
  const email = String(b.email ?? "").trim().toLowerCase();
  const password = String(b.password ?? "");
  if (!USERNAME.test(username)) return NextResponse.json({ error: "اسم المستخدم: ٣–٢٤ حرفاً إنجليزياً صغيراً أو أرقاماً أو _" }, { status: 400 });
  if (!EMAIL.test(email)) return NextResponse.json({ error: "البريد الإلكتروني غير صحيح." }, { status: 400 });
  if (password.length < 8) return NextResponse.json({ error: MSG.weak_password }, { status: 400 });
  try {
    const user = await rpc<AppUser>("app_signup", { p_username: username, p_email: email, p_password: password });
    await setUser(user);
    return NextResponse.json({ user });
  } catch (e) {
    const code = Object.keys(MSG).find((k) => (e as Error).message.includes(k));
    return NextResponse.json({ error: code ? MSG[code] : "تعذّر إنشاء الحساب الآن." }, { status: code ? 409 : 500 });
  }
}
