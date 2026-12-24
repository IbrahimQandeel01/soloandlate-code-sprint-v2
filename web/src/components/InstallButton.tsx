"use client";

import { useEffect, useState } from "react";

type PromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };
type Device = "android" | "ios" | "desktop";

function detect(): Device {
  const ua = navigator.userAgent;
  if (/android/i.test(ua)) return "android";
  if (/iphone|ipad|ipod/i.test(ua) || (/macintosh/i.test(ua) && navigator.maxTouchPoints > 1)) return "ios";
  return "desktop";
}

const HINT: Record<Device, string> = {
  desktop: "التطبيق للهاتف 📱 افتح هذا الموقع من متصفح Chrome على هاتفك الأندرويد، ثم اضغط «ثبّت التطبيق».",
  ios: "على الآيفون: اضغط زر المشاركة ⬆️ في Safari، ثم «إضافة إلى الشاشة الرئيسية».",
  android: "افتح قائمة Chrome ⋮ ثم اختر «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية».",
};

export default function InstallButton({ className = "btn btn-quiet" }: { className?: string }) {
  const [evt, setEvt] = useState<PromptEvent | null>(null);
  const [device, setDevice] = useState<Device | null>(null);
  const [installed, setInstalled] = useState(false);
  const [hint, setHint] = useState<string | null>(null);

  useEffect(() => {
    setDevice(detect());
    setInstalled(window.matchMedia("(display-mode: standalone)").matches);
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
    const onPrompt = (e: Event) => { e.preventDefault(); setEvt(e as PromptEvent); };
    const onInstalled = () => { setInstalled(true); setEvt(null); };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => { window.removeEventListener("beforeinstallprompt", onPrompt); window.removeEventListener("appinstalled", onInstalled); };
  }, []);

  if (!device || installed) return null;

  const onClick = async () => {
    if (device === "android" && evt) { await evt.prompt(); await evt.userChoice; setEvt(null); return; }
    setHint((h) => (h ? null : HINT[device]));
  };

  return (
    <div className="flex flex-col items-stretch">
      <button type="button" className={className} onClick={onClick}>📲 ثبّت التطبيق</button>
      {hint && (
        <div role="status" className="mt-2 max-w-xs rounded-xl border border-[var(--sr-line,#e5e7eb)] bg-white p-3 text-start text-sm leading-relaxed shadow-sm">
          {hint}
          <div className="text-faint mt-1 text-xs" dir="ltr">registration-advisor.netlify.app</div>
        </div>
      )}
    </div>
  );
}
