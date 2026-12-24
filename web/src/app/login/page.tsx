"use client";

import { useState } from "react";
import Link from "next/link";
import Mascot, { type Mood } from "@/components/Mascot";
import { supabase } from "@/lib/supabase/client";

const USERNAME = /^[a-z0-9_]{3,24}$/;

export default function Login() {
  const [mode, setMode] = useState<"in" | "up">("in");
  const [id, setId] = useState(""); // email or username (sign in)
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(
    typeof window !== "undefined" && new URLSearchParams(window.location.search).get("error") ? "تعذّر الدخول بجوجل، حاول مرة أخرى." : "",
  );
  const [focus, setFocus] = useState<"" | "password" | "text">("");

  const mood: Mood = busy ? "thinking" : error ? "sad" : focus === "password" ? "shy" : focus === "text" ? "listening" : "happy";

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError("");
    const sb = supabase();
    try {
      if (mode === "in") {
        let loginEmail = id.trim();
        if (!loginEmail.includes("@")) {
          const { data } = await sb.rpc("email_for_username", { p_username: loginEmail.toLowerCase() });
          if (!data) throw new Error("اسم المستخدم أو كلمة السر غير صحيحة.");
          loginEmail = data as string;
        }
        const { error } = await sb.auth.signInWithPassword({ email: loginEmail, password });
        if (error) throw new Error("اسم المستخدم أو كلمة السر غير صحيحة.");
      } else {
        const u = username.trim().toLowerCase();
        if (!USERNAME.test(u)) throw new Error("اسم المستخدم: ٣–٢٤ حرفاً إنجليزياً صغيراً أو أرقاماً أو _");
        if (password.length < 8) throw new Error("كلمة السر ٨ أحرف على الأقل.");
        const { data: free } = await sb.rpc("username_available", { p_username: u });
        if (!free) throw new Error("اسم المستخدم مأخوذ، جرّب اسماً آخر.");
        const { data, error } = await sb.auth.signUp({ email: email.trim(), password, options: { data: { username: u } } });
        if (error) throw new Error(error.message);
        if (!data.session) throw new Error("تم إنشاء الحساب. افتح رسالة التأكيد في بريدك ثم سجّل الدخول.");
      }
      window.location.href = "/app";
    } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }

  async function google() {
    setBusy(true); setError("");
    const { error } = await supabase().auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/auth/callback?next=/app` },
    });
    if (error) { setError(error.message); setBusy(false); }
  }

  const f = { onFocus: () => setFocus("text"), onBlur: () => setFocus("") };

  return (
    <main className="mx-auto flex min-h-dvh max-w-[440px] flex-col justify-center gap-6 px-5 py-10">
      <Link href="/" className="flex flex-col items-center gap-2 text-center">
        <Mascot mood={mood} size={120} />
        <h1 className="display text-[28px]">{mode === "in" ? "أهلاً بعودتك" : "حساب جديد مجاني"}</h1>
        <p className="text-muted text-sm">المرشد الذكي للتسجيل · Smart Registration Advisor</p>
      </Link>

      <div className="card flex flex-col gap-4">
        <button type="button" onClick={google} disabled={busy} className="btn btn-quiet w-full justify-center" style={{ boxShadow: "var(--sr-ring)" }}>
          <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3 0 5.8 1.1 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3 0 5.8 1.1 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>
          المتابعة بحساب جوجل
        </button>

        <div className="flex items-center gap-3 text-faint text-xs"><span className="h-px flex-1 bg-line" />أو<span className="h-px flex-1 bg-line" /></div>

        <form onSubmit={submit} className="flex flex-col gap-3">
          {mode === "in" ? (
            <label className="flex flex-col gap-1 text-sm">البريد الإلكتروني أو اسم المستخدم
              <input className="input" dir="ltr" autoComplete="username" required value={id} onChange={(e) => setId(e.target.value)} {...f} />
            </label>
          ) : (
            <>
              <label className="flex flex-col gap-1 text-sm">اسم المستخدم
                <input className="input" dir="ltr" autoComplete="username" required value={username} onChange={(e) => setUsername(e.target.value)} placeholder="sara_99" {...f} />
              </label>
              <label className="flex flex-col gap-1 text-sm">البريد الإلكتروني
                <input className="input" dir="ltr" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} {...f} />
              </label>
            </>
          )}
          <label className="flex flex-col gap-1 text-sm">كلمة السر
            <input className="input" dir="ltr" type="password" autoComplete={mode === "in" ? "current-password" : "new-password"} required minLength={mode === "up" ? 8 : undefined}
              value={password} onChange={(e) => setPassword(e.target.value)} onFocus={() => setFocus("password")} onBlur={() => setFocus("")} />
          </label>
          {error && <p className="text-danger text-sm">⚠️ {error}</p>}
          <button className="btn w-full justify-center" disabled={busy}>{busy ? "لحظة…" : mode === "in" ? "تسجيل الدخول" : "إنشاء الحساب"}</button>
        </form>
      </div>

      <p className="text-center text-sm text-muted">
        {mode === "in" ? "ليس لديك حساب؟ " : "لديك حساب؟ "}
        <button type="button" className="text-brand-ink font-semibold" onClick={() => { setMode(mode === "in" ? "up" : "in"); setError(""); }}>
          {mode === "in" ? "أنشئ حساباً" : "سجّل الدخول"}
        </button>
      </p>
    </main>
  );
}
