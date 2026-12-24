"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase/client";

/** Shows who is signed in, with a sign-out button; or a sign-in link. */
export default function UserBadge() {
  const [name, setName] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    const sb = supabase();
    sb.auth.getUser().then(async ({ data }) => {
      if (!data.user) return setName(null);
      const { data: p } = await sb.from("profiles").select("username").eq("id", data.user.id).maybeSingle();
      setName(p?.username ?? data.user.email ?? "");
    });
  }, []);
  if (name === undefined) return null;
  if (name === null) return <Link href="/login" className="btn btn-quiet text-sm">تسجيل الدخول</Link>;
  return (
    <div className="flex items-center gap-2 text-sm">
      <span className="chip bg-brand-tint text-brand-ink" dir="ltr">@{name}</span>
      <button className="text-muted hover:text-ink" onClick={async () => { await supabase().auth.signOut(); window.location.href = "/"; }}>خروج</button>
    </div>
  );
}
