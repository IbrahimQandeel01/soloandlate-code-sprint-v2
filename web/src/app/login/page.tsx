"use client";

import { useState } from "react";
import Link from "next/link";
import Mascot, { type Mood } from "@/components/Mascot";
import GoogleButton from "@/components/GoogleButton";

async function call(url: string, body: object) {
  const r = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || "حدث خطأ، حاول مرة أخرى.");
  return j;
}

const USERNAME = /^[a-z0-9_]{3,24}$/;

export default function Login() {
  const [mode, setMode] = useState<"in" | "up">("in");
  const [id, setId] = useState(""); // email or username (sign in)
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [focus, setFocus] = useState<"" | "password" | "text">("");

  const mood: Mood = busy ? "thinking" : error ? "sad" : focus === "password" ? "shy" : focus === "text" ? "listening" : "happy";

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError("");
    try {
      if (mode === "in") await call("/api/auth/login", { identifier: id, password });
      else {
        if (!USERNAME.test(username.trim().toLowerCase())) throw new Error("اسم المستخدم: ٣–٢٤ حرفاً إنجليزياً صغيراً أو أرقاماً أو _");
        await call("/api/auth/signup", { username, email, password });
      }
      window.location.href = "/app";
    } catch (e) { setError((e as Error).message); setBusy(false); }
  }

  async function google(credential: string) {
    setBusy(true); setError("");
    try { await call("/api/auth/google", { credential }); window.location.href = "/app"; }
    catch (e) { setError((e as Error).message); setBusy(false); }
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
        <GoogleButton onCredential={google} />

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
