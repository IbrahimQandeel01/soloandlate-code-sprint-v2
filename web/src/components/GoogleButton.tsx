"use client";

import { useEffect, useRef } from "react";

declare global {
  interface Window {
    google?: { accounts: { id: {
      initialize: (o: { client_id: string; callback: (r: { credential: string }) => void; ux_mode?: string; use_fedcm_for_prompt?: boolean }) => void;
      renderButton: (el: HTMLElement, o: Record<string, unknown>) => void;
    } } };
  }
}

/** Google's own "Sign in with Google" button, rendered in our page (popup, no redirect). */
export default function GoogleButton({ onCredential }: { onCredential: (credential: string) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const cb = useRef(onCredential);
  cb.current = onCredential;
  const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;

  useEffect(() => {
    if (!clientId) return;
    const draw = () => {
      if (!window.google || !ref.current) return;
      window.google.accounts.id.initialize({ client_id: clientId, callback: (r) => cb.current(r.credential), ux_mode: "popup" });
      window.google.accounts.id.renderButton(ref.current, {
        theme: "outline", size: "large", shape: "pill", text: "continue_with", locale: "ar", width: Math.min(360, ref.current.offsetWidth || 360),
      });
    };
    if (window.google) return draw();
    let s = document.querySelector<HTMLScriptElement>('script[src="https://accounts.google.com/gsi/client"]');
    if (!s) {
      s = document.createElement("script");
      s.src = "https://accounts.google.com/gsi/client";
      s.async = true;
      document.head.appendChild(s);
    }
    s.addEventListener("load", draw);
    return () => s?.removeEventListener("load", draw);
  }, [clientId]);

  if (!clientId) return <p className="text-center text-xs text-faint">تسجيل الدخول بجوجل قريباً.</p>;
  return <div ref={ref} className="flex min-h-[44px] w-full justify-center" />;
}
