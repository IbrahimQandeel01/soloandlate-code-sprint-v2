"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import Mascot, { type Mood } from "@/components/Mascot";
import InstallButton from "@/components/InstallButton";

const NAV = [
  { href: "#how", label: "كيف يعمل" },
  { href: "#features", label: "المزايا" },
  { href: "#privacy", label: "الخصوصية" },
  { href: "#faq", label: "أسئلة شائعة" },
];

const STEPS: { mood: Mood; title: string; text: string }[] = [
  { mood: "uploading", title: "ارفع خطتك", text: "ملف PDF أو صورة ممسوحة لخطتك الدراسية. الأرقام العربية والتقديرات العربية مقبولة." },
  { mood: "approving", title: "نخفي هويتك", text: "نحذف اسمك ورقمك الجامعي قبل أي اتصال بالذكاء الاصطناعي." },
  { mood: "thinking", title: "نبني جدولك", text: "جدول للفصل 2026-2 يلتزم بكل مادة في دليل التسجيل." },
  { mood: "listening", title: "اسأل عن أي قاعدة", text: "إجابات من الدليل فقط، مع رقم المادة التي تستند إليها." },
];

const FEATURES: { mood: Mood; title: string; text: string }[] = [
  { mood: "reading", title: "يقرأ أي خطة", text: "PDF نصي أو صورة مصوّرة بالهاتف، بالعربية أو الإنجليزية." },
  { mood: "working", title: "عبء ساعات صحيح", text: "12 إلى 18 ساعة، حتى 21 بموافقة المرشد إذا كان المعدل 3.0 فأكثر." },
  { mood: "searching", title: "متطلبات سابقة ومتزامنة", text: "لا مادة قبل متطلبها، والمادة تُسجَّل مع مختبرها معاً." },
  { mood: "curious", title: "بلا تعارض وبلا شُعب ممتلئة", text: "يفحص الأوقات والمقاعد المتاحة لكل شعبة." },
  { mood: "waiting", title: "يحترم الإنذار الأكاديمي", text: "معدل أقل من 2.0؟ حد أقصى 12 ساعة ومادة صعبة واحدة فقط." },
  { mood: "writing", title: "يشرح كل قرار", text: "لماذا اختيرت هذه المادة ولماذا استُبعدت تلك، بلغة بسيطة." },
];

const COMPARE = {
  without: [
    "تقرأ دليل التسجيل كاملاً وحدك",
    "تكتشف تعارض الأوقات بعد التسجيل",
    "تنسى أن المادة تحتاج مختبرها",
    "تسجل مادة ممتلئة وتعيد المحاولة",
    "ترسل بياناتك الشخصية لأدوات عامة",
  ],
  with: [
    "القواعد مطبقة تلقائياً من الدليل",
    "جدول بلا تعارض من أول مرة",
    "المتطلبات المتزامنة تُضاف معاً",
    "الشعب الممتلئة مستبعدة مسبقاً",
    "اسمك ورقمك مخفيان قبل أي ذكاء اصطناعي",
  ],
};

const SAMPLES = [
  { load: "15 ساعة", gpa: "2.87", note: "سنة ثانية · عبء عادي" },
  { load: "18 ساعة", gpa: "3.45", note: "سنة ثالثة · حد أعلى" },
  { load: "12 ساعة", gpa: "1.45", note: "إنذار أكاديمي · مادة صعبة واحدة" },
];

const LIMITS = [
  "لا يسجّل المواد نيابة عنك في نظام الجامعة.",
  "لا يخترع قواعد غير موجودة في دليل التسجيل.",
  "لا يحتفظ باسمك أو رقمك الجامعي.",
  "لا يغني عن موافقة مرشدك حين يطلبها الدليل.",
];

const FAQ = [
  { q: "ما الملفات المقبولة؟", a: "PDF أو صورة (JPG / PNG) لخطتك الدراسية أو كشف علاماتك." },
  { q: "هل تصل بياناتي إلى الذكاء الاصطناعي؟", a: "نخفي الاسم والرقم الجامعي أولاً، ثم نرسل المواد والعلامات فقط." },
  { q: "ماذا لو سألت سؤالاً ليس في الدليل؟", a: "سيقول لك بصراحة: تواصل مع دائرة القبول والتسجيل." },
  { q: "هل يمكنني تجاوز 18 ساعة؟", a: "حتى 21 ساعة بموافقة المرشد إذا كان معدلك 3.0 فأكثر، والمساعد يذكّرك بذلك." },
  { q: "هل أحتاج حساباً؟", a: "يمكنك تسجيل الدخول باسم المستخدم أو البريد أو حساب جوجل لحفظ عملك." },
];

export default function Landing() {
  // Remembered user (valid session cookie) -> "ادخل" straight to the tool; otherwise "تسجيل الدخول".
  const [signedIn, setSignedIn] = useState(false);
  useEffect(() => { fetch("/api/auth/me").then((r) => r.json()).then((j) => setSignedIn(!!j.user)).catch(() => {}); }, []);
  const enter = signedIn ? { href: "/app", label: "ادخل" } : { href: "/login", label: "تسجيل الدخول" };
  const [heroMood, setHeroMood] = useState<Mood>("happy");
  const hover = (m: Mood) => ({ onMouseEnter: () => setHeroMood(m), onMouseLeave: () => setHeroMood("happy") });

  return (
    <div className="lp">
      {/* Nav */}
      <header className="lp-nav">
        <div className="lp-wrap flex items-center gap-4 h-16">
          <Link href="/" className="flex items-center gap-2 shrink-0">
            <Mascot mood="logo" size={36} followPointer={false} />
            <span className="display text-lg">المرشد الذكي</span>
          </Link>
          <nav className="hidden md:flex items-center gap-5 text-sm text-muted ms-4">
            {NAV.map((n) => (
              <a key={n.href} href={n.href} className="hover:text-ink">{n.label}</a>
            ))}
          </nav>
          <div className="ms-auto flex items-center gap-2">
            <Link href={enter.href} className="btn lp-btn-sm">{enter.label}</Link>
          </div>
        </div>
      </header>

      <main>
        {/* Hero */}
        <section className="lp-wrap lp-hero">
          <div className="flex-1 text-center md:text-start">
            <span className="chip bg-brand-tint text-brand-ink">جامعة نورثفيلد</span>
            <h1 className="display lp-h1 mt-4">جدولك القادم،<br />جاهز وصحيح من أول مرة</h1>
            <p className="text-muted mt-4 max-w-xl mx-auto md:mx-0">
              ارفع خطتك الدراسية، ويقترح لك المرشد الذكي جدول الفصل 2026-2 ملتزماً بكل قواعد دليل التسجيل، ويجيب عن أسئلتك من الدليل فقط.
            </p>
            <p className="text-faint text-sm mt-1" dir="ltr">Smart Registration Advisor — upload your plan, get a rule-perfect schedule.</p>
            <div className="flex flex-wrap gap-3 mt-6 justify-center md:justify-start">
              <Link href={enter.href} className="btn">{enter.label}</Link>
              <a href="#how" className="btn btn-quiet">كيف يعمل؟</a>
              <InstallButton />
            </div>
            <p className="text-faint text-xs mt-3">اسمك ورقمك محميّان</p>
          </div>
          <div className="lp-hero-art">
            <Mascot mood={heroMood} size={260} />
          </div>
        </section>

        {/* Trust strip */}
        <section className="lp-wrap">
          <div className="lp-strip">
            <span className="text-faint text-sm">يقرأ ويعمل مع</span>
            {["ملفات PDF", "صور ممسوحة", "أرقام عربية", "تقديرات عربية", "Gemini AI"].map((t) => (
              <span key={t} className="font-semibold text-muted">{t}</span>
            ))}
          </div>
        </section>

        {/* Showcase */}
        <section className="lp-wrap lp-sec">
          <h2 className="display lp-h2 text-center">جداول حقيقية لحالات مختلفة</h2>
          <p className="text-muted text-center mt-2">أمثلة من طلاب تجريبيين (بيانات وهمية).</p>
          <div className="grid gap-4 md:grid-cols-3 mt-8">
            {SAMPLES.map((s, i) => (
              <div key={i} className="card lp-card" {...hover(i === 2 ? "sad" : "proud")}>
                <div className="flex items-center justify-between">
                  <span className="display text-2xl">{s.load}</span>
                  <span className="chip bg-brand-tint text-brand-ink">المعدل {s.gpa}</span>
                </div>
                <p className="text-muted text-sm mt-3">{s.note}</p>
                <div className="lp-mini-week mt-4" aria-hidden>
                  {Array.from({ length: 10 }).map((_, k) => (
                    <span key={k} className={(k + i) % 3 === 0 ? "on" : ""} />
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Compare */}
        <section className="lp-wrap lp-sec">
          <h2 className="display lp-h2 text-center">التسجيل بالطريقة القديمة، أم مع المرشد؟</h2>
          <div className="grid gap-4 md:grid-cols-2 mt-8">
            <div className="card lp-card" {...hover("confused")}>
              <h3 className="font-semibold">وحدك مع الدليل</h3>
              <ul className="mt-3 space-y-2 text-muted text-sm">
                {COMPARE.without.map((t) => <li key={t}>✕ {t}</li>)}
              </ul>
            </div>
            <div className="card lp-card lp-card-brand" {...hover("excited")}>
              <h3 className="font-semibold">مع المرشد الذكي</h3>
              <ul className="mt-3 space-y-2 text-sm">
                {COMPARE.with.map((t) => <li key={t}>✓ {t}</li>)}
              </ul>
            </div>
          </div>
        </section>

        {/* How it works */}
        <section id="how" className="lp-wrap lp-sec">
          <h2 className="display lp-h2 text-center">كيف يعمل؟ أربع خطوات</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 mt-8">
            {STEPS.map((s, i) => (
              <div key={s.title} className="card lp-card text-center" {...hover(s.mood)}>
                <div className="flex justify-center"><Mascot mood={s.mood} size={88} followPointer={false} /></div>
                <span className="lp-num">{i + 1}</span>
                <h3 className="font-semibold mt-2">{s.title}</h3>
                <p className="text-muted text-sm mt-1">{s.text}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Features */}
        <section id="features" className="lp-wrap lp-sec">
          <h2 className="display lp-h2 text-center">كل قاعدة في الدليل، مطبّقة</h2>
          <p className="text-muted text-center mt-2">مرّر فوق أي بطاقة لترى مزاج Cloudee يتغير.</p>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 mt-8">
            {FEATURES.map((f) => (
              <div key={f.title} className="card lp-card flex gap-4 items-start" {...hover(f.mood)}>
                <Mascot mood={f.mood} size={64} followPointer={false} />
                <div>
                  <h3 className="font-semibold">{f.title}</h3>
                  <p className="text-muted text-sm mt-1">{f.text}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Privacy */}
        <section id="privacy" className="lp-wrap lp-sec">
          <div className="card lp-privacy" {...hover("approving")}>
            <Mascot mood="approving" size={120} followPointer={false} />
            <div>
              <h2 className="display lp-h2">خصوصيتك أولاً</h2>
              <ul className="mt-3 space-y-2 text-muted">
                <li>• نخفي اسمك ورقمك الجامعي قبل الذكاء الاصطناعي.</li>
                <li>• في الصور، نغطيهما قبل الإرسال.</li>
                <li>• لا نبيع بياناتك.</li>
              </ul>
            </div>
          </div>
        </section>

        {/* Limits */}
        <section className="lp-wrap lp-sec">
          <h2 className="display lp-h2 text-center">ما لا يفعله المرشد</h2>
          <div className="grid gap-3 sm:grid-cols-2 mt-8 max-w-3xl mx-auto">
            {LIMITS.map((t) => (
              <div key={t} className="lp-limit" {...hover("humming")}>{t}</div>
            ))}
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="lp-wrap lp-sec max-w-3xl">
          <h2 className="display lp-h2 text-center">أسئلة شائعة</h2>
          <div className="mt-8 space-y-3">
            {FAQ.map((f) => (
              <details key={f.q} className="lp-faq" onToggle={(e) => (e.currentTarget.open ? setHeroMood("listening") : null)}>
                <summary className="font-semibold">{f.q}</summary>
                <p className="text-muted mt-2">{f.a}</p>
              </details>
            ))}
          </div>
        </section>

        {/* CTA */}
        <section className="lp-wrap lp-sec">
          <div className="lp-cta">
            <div className="grid place-items-center rounded-full bg-white" style={{ width: 176, height: 176, boxShadow: "0 8px 24px rgba(0,0,0,0.08)" }}><Mascot mood="celebrate" size={140} /></div>
            <h2 className="display lp-h2 mt-2">جاهز لجدول بلا أخطاء؟</h2>
            <p className="mt-2">دقيقتان فقط.</p>
            <div className="flex flex-wrap gap-3 mt-6 justify-center">
              <Link href={enter.href} className="btn lp-btn-dark">{enter.label}</Link>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="lp-footer">
        <div className="lp-wrap grid gap-6 md:grid-cols-4 py-10 text-sm">
          <div className="md:col-span-2">
            <div className="flex items-center gap-2">
              <Mascot mood="logo" size={28} followPointer={false} />
              <span className="display">المرشد الذكي للتسجيل</span>
            </div>
            <p className="text-muted mt-2 max-w-sm">مساعد تسجيل مواد بالذكاء الاصطناعي لجامعة نورثفيلد (جامعة خيالية). من فريق SoloAndLate.</p>
          </div>
          <div>
            <h4 className="font-semibold">المنتج</h4>
            <ul className="mt-2 space-y-1 text-muted">
              <li><Link href="/app">ابدأ الآن</Link></li>
              <li><a href="#features">المزايا</a></li>
              <li><a href="#how">كيف يعمل</a></li>
            </ul>
          </div>
          <div>
            <h4 className="font-semibold">مساعدة</h4>
            <ul className="mt-2 space-y-1 text-muted">
              <li><a href="#faq">أسئلة شائعة</a></li>
              <li><a href="#privacy">الخصوصية</a></li>
              <li><Link href={enter.href}>{enter.label}</Link></li>
            </ul>
          </div>
        </div>
        <div className="lp-wrap text-faint text-xs pb-8">© 2026 SoloAndLate · Code Sprint v2</div>
      </footer>
    </div>
  );
}
