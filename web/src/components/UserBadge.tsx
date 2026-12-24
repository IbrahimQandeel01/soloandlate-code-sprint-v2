"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

/** Shows who is signed in, with a sign-out button; or a sign-in link. */
export default function UserBadge() {
  const [name, setName] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    fetch("/api/auth/me").then((r) => r.json()).then((j) => setName(j.user?.username ?? null)).catch(() => setName(null));
  }, []);
  if (name === undefined) return null;
  if (name === null) return <Link href="/login" className="btn btn-quiet text-sm">تسجيل الدخول</Link>;
  return (
    <div className="flex items-center gap-2 text-sm">
      <span className="chip bg-brand-tint text-brand-ink" dir="ltr">@{name}</span>
      <button className="text-muted hover:text-ink" onClick={async () => { await fetch("/api/auth/logout", { method: "POST" }); window.location.href = "/"; }}>خروج</button>
    </div>
  );
}
