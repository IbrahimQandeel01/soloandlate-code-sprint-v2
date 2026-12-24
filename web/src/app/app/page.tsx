"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Mascot from "@/components/Mascot";
import ImageRedactor from "@/components/ImageRedactor";
import InstallButton from "@/components/InstallButton";
import ScheduleBuilder, { sendToBuilder } from "@/components/ScheduleBuilder";
import type { Eligibility, Schedule, Section, StudentStatus, Violation } from "@/lib/types";

const GRADES = ["A", "A-", "B+", "B", "B-", "C+", "C", "C-", "D+", "D", "F", "W", "I", "P", "IP", "EX"];
const DAY_AR: Record<string, string> = { Sat: "السبت", Sun: "الأحد", Mon: "الاثنين", Tue: "الثلاثاء", Wed: "الأربعاء", Thu: "الخميس", Fri: "الجمعة" };
const fmt = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

interface Row { code: string; name: string; catalogName?: string | null; credits: number; grade: string; term: string; uncertain: boolean; note: string }
interface PlanSummary { id: string; status: StudentStatus; eligibility: Eligibility[]; statedGpa?: number; statedHours?: number; term: string }
interface ChatMsg { role: "me" | "bot"; text?: string; file?: string; data?: ChatReply }
interface Upload {
  file: File | null; rows: Row[] | null; sent: { kind: string; preview: string } | null; busy: boolean; origin: "plan" | "chat";
  setRows: (r: Row[]) => void; pick: (f: File | null, from: "plan" | "chat") => void; extract: (f: File | Blob, name: string, redacted: boolean) => void;
  confirm: () => Promise<PlanSummary | null>; cancel: () => void;
}
const isPlanFile = (f?: File | null) => !!f && (/\.(pdf|png|jpe?g|webp)$/i.test(f.name) || f.type === "application/pdf" || f.type.startsWith("image/"));
interface ChatReply {
  type: "answer" | "schedules" | "need_plan" | "chat";
  understood?: { summary_ar: string; summary_en: string; language: "ar" | "en"; intent: string };
  answer?: { found: boolean; answer: string; quotes: { article: string; text: string }[] };
  schedules?: Schedule[];
  explanation?: { ar: string; en: string }[];
  notes?: { ar: string; en: string }[];
  text?: string;
  error?: string;
}

async function post<T>(url: string, body: FormData | object): Promise<T> {
  const isForm = body instanceof FormData;
  let r: Response;
  try {
    r = await fetch(url, { method: "POST", body: isForm ? body : JSON.stringify(body), headers: isForm ? undefined : { "content-type": "application/json" } });
  } catch {
    throw new Error("في مشكلة بالاتصال بالإنترنت، تأكد منه وجرّب مرة ثانية.");
  }
  // A server timeout returns an HTML page, not JSON: show a plain sentence instead of a parse error.
  const j = await r.json().catch(() => ({ error: "تأخّر الرد هذه المرة، جرّب مرة ثانية بعد قليل." }));
  if (!r.ok) throw new Error(j.error || (j.errors && j.errors.join(" · ")) || r.statusText);
  return j as T;
}

export default function Home() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [rows, setRows] = useState<Row[] | null>(null);
  const [sent, setSent] = useState<{ kind: string; preview: string } | null>(null);
  const [meta, setMeta] = useState<{ statedGpa: number | null; statedHours: number | null; planHours: number | null }>({ statedGpa: null, statedHours: null, planHours: null });
  const [plan, setPlan] = useState<PlanSummary | null>(null);
  const [chatKey, setChatKey] = useState(0);
  const [admin, setAdmin] = useState(false);
  useEffect(() => { fetch("/api/auth/me").then((r) => r.json()).then((j) => setAdmin(!!j.isAdmin)).catch(() => {}); }, []);

  useEffect(() => {
    fetch("/api/plan").then(async (r) => r.ok && setPlan(await r.json()));
  }, []);

  async function extract(f: File | Blob, name: string, redacted: boolean) {
    setBusy(true); setError("");
    try {
      const fd = new FormData();
      fd.append("file", f instanceof File ? f : new File([f], name, { type: "image/png" }));
      if (redacted) fd.append("redacted", "1");
      const j = await post<{ records: Row[]; sentToModel: { kind: string; preview: string }; statedGpa: number | null; statedHours: number | null; planHours: number | null }>("/api/extract", fd);
      setRows(j.records);
      setSent(j.sentToModel);
      setMeta({ statedGpa: j.statedGpa, statedHours: j.statedHours, planHours: j.planHours });
    } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }

  const [origin, setOrigin] = useState<"plan" | "chat">("plan");
  function pick(f: File | null, from: "plan" | "chat" = "plan") {
    setOrigin(from); setFile(f); setRows(null); setSent(null); setError("");
    if (f && (f.type === "application/pdf" || f.name.toLowerCase().endsWith(".pdf"))) extract(f, f.name, false);
  }

  async function confirm(): Promise<PlanSummary | null> {
    if (!rows) return null;
    setBusy(true); setError("");
    try {
      const j = await post<PlanSummary>("/api/plan", {
        records: rows.map((r) => ({ code: r.code, credits: Number(r.credits), grade: r.grade, term: r.term })),
        statedGpa: meta.statedGpa, statedHours: meta.statedHours, planHours: meta.planHours,
      });
      setPlan(j); setRows(null); setFile(null);
      return j;
    } catch (e) { setError((e as Error).message); return null; } finally { setBusy(false); }
  }
  const upload: Upload = { file, rows, sent, busy, origin, setRows, pick, extract, confirm, cancel: () => { setFile(null); setRows(null); setSent(null); } };

  async function deletePlan() {
    await fetch("/api/plan", { method: "DELETE" });
    setPlan(null);
  }

  const [tab, setTab] = useState<Tab>("chat");
  const [navOpen, setNavOpen] = useState(false);
  const go = (t: Tab) => { setTab(t); setNavOpen(false); };
  const mood = busy ? "reading" : error ? "sad" : rows ? "curious" : plan ? "happy" : "idle";

  return (
    <div className="flex h-dvh overflow-hidden bg-[var(--sr-bg,#fff)]">
      {navOpen && <div className="fixed inset-0 z-30 bg-black/30 md:hidden" onClick={() => setNavOpen(false)} />}
      <aside className={`fixed inset-y-0 right-0 z-40 flex w-[264px] flex-col gap-1 border-l border-[var(--sr-line,#e5e7eb)] bg-[var(--sr-surface)] p-3 transition-transform md:static md:translate-x-0 ${navOpen ? "translate-x-0" : "translate-x-full"}`}>
        <Link href="/" className="mb-3 flex items-center gap-2 rounded-xl px-2 py-2 hover:bg-white">
          <Mascot mood={mood} size={36} />
          <div className="leading-tight"><div className="font-bold">المرشد الذكي</div><div className="text-faint text-xs">نورثفيلد · 2026-2</div></div>
        </Link>
        <button className="btn mb-2 w-full justify-center" onClick={() => { go("chat"); setChatKey((k) => k + 1); }}>＋ محادثة جديدة</button>
        <NavItem icon="💬" label="اسأل Cloudee" active={tab === "chat"} onClick={() => go("chat")} />
        <NavItem icon="📄" label={plan ? "خطتي ووضعي" : "ارفع خطتي"} active={tab === "plan"} onClick={() => go("plan")} badge={plan ? "✓" : undefined} />
        <NavItem icon="📚" label="المواد المتاحة" active={tab === "courses"} onClick={() => go("courses")} locked={!plan} hint="ارفع خطتك أولاً" />
        <NavItem icon="🧩" label="صمّم جدولك بنفسك" active={tab === "builder"} onClick={() => go("builder")} />
        <NavItem icon="✅" label="افحص جدولاً" active={tab === "validate"} onClick={() => go("validate")} />
        {admin && <NavItem icon="⚙️" label="مسؤول التسجيل" active={tab === "admin"} onClick={() => go("admin")} />}
        <div className="mt-auto flex flex-col gap-2">
          <InstallButton className="btn btn-quiet w-full justify-center" />
          <p className="text-faint px-2 text-[11px] leading-relaxed">اقتراحات فقط، ليست تسجيلاً · <Link className="underline" href="/privacy">الخصوصية</Link></p>
          <UserCard />
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center gap-3 border-b border-[var(--sr-line,#e5e7eb)] px-4 py-3 md:hidden">
          <button aria-label="القائمة" className="rounded-lg p-2 text-xl hover:bg-[var(--sr-surface)]" onClick={() => setNavOpen(true)}>☰</button>
          <b>المرشد الذكي للتسجيل</b>
        </header>
        {error && <div className="mx-4 mt-3 rounded-xl bg-[#FEF2F2] p-3 text-sm text-danger">⚠️ {error} <button className="underline" onClick={() => setError("")}>إغلاق</button></div>}

        <div className={tab === "chat" ? "flex min-h-0 flex-1 flex-col" : "hidden"}>
          <Chat key={chatKey} setBusy={setBusy} hasPlan={!!plan} upload={upload} onEdit={(name, picks) => { sendToBuilder(name, picks); go("builder"); }} />
        </div>
        {tab !== "chat" && (
          <main className="flex-1 overflow-y-auto">
            <div className={`mx-auto flex flex-col gap-6 px-5 py-8 ${tab === "builder" ? "max-w-[1280px]" : "max-w-[960px]"}`}>
              {tab === "plan" && (
                <>
                  <h1 className="display text-[28px]">{plan ? "خطتي ووضعي الأكاديمي" : "ارفع خطتك الدراسية"}</h1>
                  {!plan && !rows && (
                    <section className="card flex flex-col gap-4">
                      <p className="text-muted">🔒 نُخفي اسمك ورقمك الجامعي تلقائياً.</p>
                      <label className="flex cursor-pointer flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-[var(--sr-brand)] bg-white p-10 text-center hover:bg-[var(--sr-brand-tint)]">
                        <span className="text-4xl">📤</span>
                        <b>اضغط لاختيار ملف</b>
                        <span className="text-faint text-sm">PDF · PNG · JPG</span>
                        <input type="file" accept=".pdf,image/*" className="sr-only" onChange={(e) => pick(e.target.files?.[0] ?? null)} />
                      </label>
                      {file && origin === "chat" && <p className="text-muted text-sm">تكمل رفع الخطة داخل المحادثة. <button className="text-brand-ink underline" onClick={() => go("chat")}>اذهب للمحادثة</button></p>}
                      {file && <p className="text-sm">الملف: <b dir="ltr">{file.name}</b></p>}
                      {file && origin === "plan" && file.type.startsWith("image/") && <ImageRedactor file={file} onReady={(b) => extract(b, file.name, true)} />}
                      {busy && <p className="text-brand-ink">Cloudee يقرأ خطتك…</p>}
                    </section>
                  )}
                  {rows && origin === "plan" && <ReviewRows rows={rows} setRows={setRows} sent={sent} busy={busy} confirm={confirm} />}
                  {plan && <PlanStatus plan={plan} onDelete={deletePlan} onAsk={() => go("chat")} />}
                </>
              )}
              {tab === "courses" && (plan ? <><h1 className="display text-[28px]">المواد</h1><Courses plan={plan} /></> : <CoursesLocked onPick={(f) => { pick(f); go("plan"); }} />)}
              {tab === "builder" && <><div><h1 className="display text-[28px]">صمّم جدولك بنفسك</h1><p className="text-muted mt-1">اسحب المواد إلى الجدول، جرّب أكثر من جدول احتياطي، ونزّل كل واحد صورة PNG.</p></div><ScheduleBuilder eligibility={plan?.eligibility} hasPlan={!!plan} /></>}
              {tab === "validate" && <><h1 className="display text-[28px]">افحص جدولاً</h1><ValidateBox /></>}
              {tab === "admin" && admin && <><h1 className="display flex items-center gap-3 text-[28px]">لوحة مسؤول التسجيل <span className="chip bg-[var(--sr-brand-ink)] text-sm text-white">🛡️ أنت المسؤول</span></h1><AdminPanel /><AdvisorReviews /></>}
            </div>
          </main>
        )}
      </div>
    </div>
  );
}

type Tab = "chat" | "plan" | "courses" | "builder" | "validate" | "admin";
type OnEdit = (name: string, picks: { code: string; section: string }[]) => void;

function NavItem({ icon, label, active, onClick, locked, hint, badge }: { icon: string; label: string; active: boolean; onClick: () => void; locked?: boolean; hint?: string; badge?: string }) {
  return (
    <button onClick={onClick} aria-label={locked ? `${label} — مقفلة: ${hint}` : undefined}
      className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-right text-[15px] transition ${active ? "bg-white font-semibold shadow-sm" : "hover:bg-white/70"}`}>
      <span aria-hidden className={locked ? "opacity-40 grayscale" : ""}>{icon}</span>
      <span className="flex min-w-0 flex-1 flex-col leading-tight">
        <span className={locked ? "text-muted" : ""}>{label}</span>
        {locked && hint && <span className="text-faint text-[11px] font-normal">{hint}</span>}
      </span>
      {locked ? <span aria-hidden className="text-xs opacity-60">🔒</span> : badge && <span className="text-success text-xs">{badge}</span>}
    </button>
  );
}

function CoursesLocked({ onPick }: { onPick: (f: File) => void }) {
  return (
    <section className="card mx-auto flex w-full max-w-[560px] flex-col items-center gap-4 py-10 text-center">
      <Mascot mood="curious" size={88} />
      <h1 className="display text-[26px]">🔒 ارفع خطتك أولاً</h1>
      <p className="text-muted max-w-[420px]">حتى أعرف أي المواد <b className="text-ink">مسموحة لك</b> وأيها ممنوعة، أحتاج خطتك الدراسية. يكفي ملف PDF أو صورة، ونُخفي اسمك ورقمك تلقائياً.</p>
      <label className="btn cursor-pointer">
        📤 ارفع خطتي الآن
        <input type="file" accept=".pdf,image/*" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; if (f) onPick(f); }} />
      </label>
      <p className="text-faint text-xs">بعدها تظهر لك هنا كل المواد مع سبب منع كل مادة.</p>
    </section>
  );
}

function UserCard() {
  const [u, setU] = useState<{ username: string; display_name: string | null; avatar_url: string | null } | null | undefined>(undefined);
  const [adm, setAdm] = useState(false);
  useEffect(() => { fetch("/api/auth/me").then((r) => r.json()).then((j) => { setU(j.user ?? null); setAdm(!!j.isAdmin); }).catch(() => setU(null)); }, []);
  if (u === undefined) return <div className="h-12" />;
  if (u === null) return <Link href="/login" className="btn w-full justify-center">تسجيل الدخول</Link>;
  const name = u.display_name || u.username;
  return (
    <div className={`flex items-center gap-3 rounded-xl bg-white p-2 shadow-sm ${adm ? "ring-2 ring-[var(--sr-brand-ink)]" : ""}`}>
      {u.avatar_url ? <img src={u.avatar_url} alt="" className="h-9 w-9 rounded-full" referrerPolicy="no-referrer" />
        : <span className="grid h-9 w-9 place-items-center rounded-full bg-[var(--sr-brand)] font-bold">{name[0]?.toUpperCase()}</span>}
      <div className="min-w-0 flex-1 leading-tight"><div className="flex min-w-0 items-center gap-1.5 text-sm font-semibold"><span className="truncate">{name}</span>{adm && <span className="shrink-0 whitespace-nowrap rounded-full bg-[var(--sr-brand-ink)] px-2 py-0.5 text-[11px] font-semibold leading-none text-white">مسؤول</span>}</div><div className="text-faint truncate text-xs" dir="ltr">@{u.username}</div></div>
      <button className="text-muted rounded-lg px-2 py-1 text-xs hover:bg-[var(--sr-surface)]" onClick={async () => { await fetch("/api/auth/logout", { method: "POST" }); window.location.href = "/"; }}>خروج</button>
    </div>
  );
}

/** Short label for a long extraction note, so every flagged row doesn't repeat a whole sentence. */
function shortNote(note: string): string {
  if (!note) return "";
  if (/غير موجود في دليل/.test(note)) return "ليست في دليل المساقات";
  if (/إعفاء|معفى/.test(note)) return "إعفاء";
  return note.length > 28 ? `${note.slice(0, 26)}…` : note;
}

function ReviewRows({ rows, setRows, sent, busy, confirm }: { rows: Row[]; setRows: (r: Row[]) => void; sent: { kind: string; preview: string } | null; busy: boolean; confirm: () => void }) {
  const [onlyFlagged, setOnlyFlagged] = useState(false);
  const update = (i: number, patch: Partial<Row>) => setRows(rows.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const flagged = rows.filter((r) => r.uncertain).length;
  const hours = rows.reduce((s, r) => s + (Number(r.credits) || 0), 0);
  const shown = rows.map((r, i) => [r, i] as const).filter(([r]) => !onlyFlagged || r.uncertain);
  const addRow = () => setRows([...rows, { code: "", name: "", credits: 3, grade: "A", term: "", uncertain: true, note: "" }]);

  return (
    <section className="card flex flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-semibold">راجع بيانات خطتك</h2>
          <p className="text-muted mt-1 text-sm">تأكّد أن المواد والعلامات صحيحة، ثم اضغط «تأكيد البيانات».</p>
        </div>
        {rows.length > 0 && (
          <div className="flex flex-wrap gap-2 text-xs">
            <span className="rounded-full bg-white px-3 py-1.5"><b>{rows.length}</b> مادة</span>
            <span className="rounded-full bg-white px-3 py-1.5"><b>{hours}</b> ساعة</span>
            {flagged > 0 && <span className="rounded-full bg-[#FEF3C7] px-3 py-1.5 text-[#92400E]"><b>{flagged}</b> تحتاج نظرة</span>}
          </div>
        )}
      </div>

      {rows.length === 0 ? (
        <div className="rounded-[var(--sr-radius-md)] bg-white p-6 text-center text-sm leading-7">
          <p className="font-semibold">لم أستطع قراءة أي مادة من هذا الملف 😕</p>
          <p className="text-muted">تأكّد أنه خطة دراسية من جامعة نورثفيلد وأن الصفحة واضحة، أو أضف موادك يدوياً.</p>
        </div>
      ) : (
        <>
          {flagged > 0 && (
            <label className="flex cursor-pointer items-center gap-2 text-sm">
              <input type="checkbox" checked={onlyFlagged} onChange={(e) => setOnlyFlagged(e.target.checked)} />
              اعرض فقط المواد التي تحتاج نظرة
            </label>
          )}
          <div className="max-h-[55vh] overflow-auto rounded-[var(--sr-radius-md)] bg-white">
            <table className="w-full border-collapse text-sm">
              <thead className="sticky top-0 z-10 bg-white text-xs text-muted shadow-[0_1px_0_var(--sr-border,#E5E7EB)]">
                <tr>
                  <th className="p-3 text-right font-medium">المادة</th>
                  <th className="p-3 text-right font-medium">رقمها</th>
                  <th className="p-3 font-medium">الساعات</th>
                  <th className="p-3 font-medium">العلامة</th>
                  <th className="p-3 font-medium">الفصل</th>
                  <th className="p-3" />
                </tr>
              </thead>
              <tbody>
                {shown.map(([r, i]) => (
                  <tr key={i} className={`border-t border-[#F1F3F5] ${r.uncertain ? "bg-[#FFFBEB]" : i % 2 ? "bg-[#FAFBFC]" : ""}`}>
                    <td className="p-3 leading-6">
                      <div className="font-medium">{r.catalogName || r.name || <span className="text-faint">مادة جديدة</span>}</div>
                      {r.note && <div className="text-xs text-[#92400E]" title={r.note}>⚠ {shortNote(r.note)}</div>}
                    </td>
                    <td className="p-2"><input className="input h-9 w-36 font-mono tabular-nums" dir="ltr" value={r.code} onChange={(e) => update(i, { code: e.target.value.trim() })} /></td>
                    <td className="p-2 text-center"><input className="input h-9 w-16 text-center" type="number" value={r.credits} onChange={(e) => update(i, { credits: Number(e.target.value) })} /></td>
                    <td className="p-2 text-center">
                      <select className="input h-9 w-20" value={r.grade} onChange={(e) => update(i, { grade: e.target.value, uncertain: false })}>
                        {GRADES.map((g) => <option key={g} value={g}>{g === "IP" ? "تدرس" : g}</option>)}
                      </select>
                    </td>
                    <td className="whitespace-nowrap p-2 text-center tabular-nums text-muted" dir="ltr">{r.term}</td>
                    <td className="p-2 text-center"><button className="rounded-md px-2 py-1 text-faint hover:bg-[#FEE2E2] hover:text-[#991B1B]" title="حذف" aria-label="حذف" onClick={() => setRows(rows.filter((_, j) => j !== i))}>✕</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      <div className="flex flex-wrap gap-3">
        <button className="btn" onClick={confirm} disabled={busy || rows.length === 0}>تأكيد البيانات</button>
        <button className="btn btn-quiet" onClick={addRow}>إضافة مادة</button>
      </div>

      {sent && (
        <details className="text-sm">
          <summary className="cursor-pointer text-brand-ink">ماذا أُرسل للذكاء الاصطناعي؟</summary>
          <pre className="mt-2 max-h-60 overflow-auto whitespace-pre-wrap rounded-[var(--sr-radius-md)] bg-white p-3 text-xs" dir="auto">{sent.preview}</pre>
        </details>
      )}
    </section>
  );
}

function StatusCards({ s, plan }: { s: StudentStatus; plan: PlanSummary }) {
  const items: [string, string, string?][] = [
    ["المعدل التراكمي", s.gpa.toFixed(2), plan.statedGpa ? `الورقة: ${plan.statedGpa}` : undefined],
    ["الساعات المنجزة", String(s.completedHours), plan.statedHours ? `الورقة: ${plan.statedHours}` : undefined],
    ["الحد الأقصى هذا الفصل", `${s.maxHours} ساعة`],
    ["المواد الصعبة المسموحة", String(s.maxHard)],
  ];
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {items.map(([k, v, sub]) => (
        <div key={k} className="min-w-0 rounded-[var(--sr-radius-xl)] bg-white p-4" style={{ boxShadow: "var(--sr-ring)" }}>
          <div className="text-muted truncate text-xs">{k}</div>
          <div className="display whitespace-nowrap text-[26px] leading-tight">{v}</div>
          {sub && <div className="text-faint whitespace-nowrap text-xs">{sub}</div>}
        </div>
      ))}
      {s.onProbation && <div className="col-span-full rounded-[var(--sr-radius-lg)] bg-[#FEF2F2] p-3 text-sm text-danger">أنت تحت الإنذار الأكاديمي (المعدل أقل من 2.0): حتى 12 ساعة ومادة صعبة واحدة فقط — المادتان 5 و11.</div>}
    </div>
  );
}

function PlanStatus({ plan, onDelete, onAsk }: { plan: PlanSummary; onDelete: () => void; onAsk: () => void }) {
  return (
      <section className="card flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold">وضعك الأكاديمي</h2>
          <div className="flex gap-3 text-sm">
            <a className="text-brand-ink underline" href={`/api/plan/${plan.id}`} target="_blank">رابط خطتي</a>
            <button className="text-danger underline" onClick={() => confirm("حذف خطتك؟") && onDelete()}>احذف خطتي</button>
          </div>
        </div>
        <StatusCards s={plan.status} plan={plan} />
        <button className="btn self-start" onClick={onAsk}>💬 اطلب جدولك من Cloudee</button>
      </section>
  );
}

function Courses({ plan }: { plan: PlanSummary }) {
  const [filter, setFilter] = useState<"all" | "ok" | "no">("ok");
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<"name" | "credits" | "difficulty">("name");
  const [open, setOpen] = useState<string | null>(null);
  const okN = plan.eligibility.filter((e) => e.allowed).length;
  const list = plan.eligibility
    .filter((e) => (filter === "all" ? true : filter === "ok" ? e.allowed : !e.allowed))
    .filter((e) => !q.trim() || (e.name + " " + e.code).toLowerCase().includes(q.trim().toLowerCase()))
    .sort((a, b) => (sort === "name" ? a.name.localeCompare(b.name, "ar") : sort === "credits" ? b.credits - a.credits : b.difficulty - a.difficulty));
  const tabs: [typeof filter, string, number][] = [["ok", "مسموحة", okN], ["no", "ممنوعة", plan.eligibility.length - okN], ["all", "الكل", plan.eligibility.length]];
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex rounded-full bg-[var(--sr-surface)] p-1" role="tablist">
          {tabs.map(([k, label, n]) => (
            <button key={k} role="tab" aria-selected={filter === k} onClick={() => setFilter(k)}
              className={`rounded-full px-4 py-1.5 text-sm transition ${filter === k ? "bg-white font-semibold shadow-sm" : "text-muted hover:text-ink"}`}>
              {label} <span className="text-faint">{n}</span>
            </button>
          ))}
        </div>
        <input className="input h-10 flex-1" style={{ maxWidth: 280 }} placeholder="🔍 ابحث باسم المادة أو رقمها" value={q} onChange={(e) => setQ(e.target.value)} />
        <select className="input h-10" style={{ width: "auto" }} value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} aria-label="ترتيب">
          <option value="name">ترتيب: الاسم</option>
          <option value="credits">ترتيب: الساعات</option>
          <option value="difficulty">ترتيب: الصعوبة</option>
        </select>
      </div>
      {list.length === 0 && <p className="text-muted py-10 text-center">لا توجد مواد مطابقة.</p>}
      <div className="grid gap-3 sm:grid-cols-2">
        {list.map((e) => {
          const isOpen = open === e.code;
          return (
            <button key={e.code} onClick={() => setOpen(isOpen ? null : e.code)}
              className={`flex flex-col gap-2 rounded-2xl border bg-white p-4 text-right transition hover:shadow-sm ${e.allowed ? "border-[var(--sr-line,#e5e7eb)]" : "border-[#FECACA]"}`}>
              <div className="flex items-start gap-2">
                <span className={`mt-1 h-2.5 w-2.5 shrink-0 rounded-full ${e.allowed ? "bg-[#22C55E]" : "bg-[#EF4444]"}`} />
                <div className="min-w-0 flex-1">
                  <div className="font-semibold">{e.name}</div>
                  <div className="text-faint text-xs" dir="ltr" style={{ textAlign: "right" }}>{e.code}</div>
                </div>
                <span className="chip shrink-0 bg-[var(--sr-surface)] text-xs">{e.credits} س</span>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="text-muted">الصعوبة</span>
                <span className="flex gap-0.5" aria-label={`صعوبة ${e.difficulty} من 5`}>
                  {[1, 2, 3, 4, 5].map((i) => <span key={i} className={`h-1.5 w-4 rounded-full ${i <= e.difficulty ? (e.difficulty >= 4 ? "bg-[#F59E0B]" : "bg-[var(--sr-brand)]") : "bg-[#E5E7EB]"}`} />)}
                </span>
                {e.conditional && <span className="chip bg-brand-tint text-brand-ink">مشروط بالنجاح</span>}
              </div>
              {!e.allowed && !isOpen && e.reasons[0] && <p className="text-danger line-clamp-1 text-xs">{e.reasons[0].ar}</p>}
              {isOpen && (
                <ul className="flex flex-col gap-1 border-t border-[var(--sr-line,#e5e7eb)] pt-2 text-sm">
                  {e.reasons.map((r, i) => <li key={i} className="text-muted">• {r.ar} <span className="text-faint text-xs">({r.article})</span></li>)}
                </ul>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

const SUGGEST = [
  { t: "اقترح لي جدولاً", d: "بدي أسجّل 15 ساعة هالفصل، وما بدي محاضرات الساعة 8، والخميس فاضي إذا بتقدر" },
  { t: "كم ساعة أقدر أسجّل؟", d: "كم ساعة مسموح لي أسجّل هذا الفصل؟" },
  { t: "Prerequisites", d: "What happens if I fail a prerequisite?" },
  { t: "الإنذار الأكاديمي", d: "متى ينرفع الانذار الأكاديمي؟" },
];

function Chat({ setBusy, hasPlan, upload, onEdit }: { setBusy: (b: boolean) => void; hasPlan: boolean; upload: Upload; onEdit: OnEdit }) {
  const [msgs, setMsgs] = useState<ChatMsg[]>([]);
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);
  const [drag, setDrag] = useState(false);
  const [pending, setPending] = useState<string | null>(null); // question waiting for the plan
  const endRef = useRef<HTMLDivElement>(null);
  const taRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const inChat = upload.origin === "chat" && (!!upload.file || !!upload.rows);
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth" }); }, [msgs, loading, inChat, upload.rows, upload.busy]);
  useEffect(() => { const t = taRef.current; if (t) { t.style.height = "auto"; t.style.height = Math.min(t.scrollHeight, 220) + "px"; } }, [text]);
  async function send(override?: string) {
    const m = (override ?? text).trim();
    if (!m || loading) return;
    if (override === undefined) setText("");
    setMsgs((x) => [...x, { role: "me", text: m }]); setLoading(true); setBusy(true);
    try {
      const j = await post<ChatReply>("/api/chat", { message: m });
      if (j.type === "need_plan") setPending(m);
      setMsgs((x) => [...x, { role: "bot", data: j }]);
    } catch (e) {
      setMsgs((x) => [...x, { role: "bot", text: "⚠️ " + (e as Error).message }]);
    } finally { setLoading(false); setBusy(false); taRef.current?.focus(); }
  }
  function attach(f?: File | null) {
    if (!f) return;
    if (!isPlanFile(f)) { setMsgs((x) => [...x, { role: "bot", text: "هذا النوع من الملفات لا أقرؤه. أرسل خطتك PDF أو صورة (PNG/JPG)." }]); return; }
    setMsgs((x) => [...x, { role: "me", file: f.name }]);
    upload.pick(f, "chat");
  }
  async function confirmPlan() {
    const p = await upload.confirm();
    if (!p) return;
    const s = p.status;
    setMsgs((x) => [...x, { role: "bot", text: `✓ حفظت خطتك. معدلك ${s.gpa.toFixed(2)}، وأنجزت ${s.completedHours} ساعة، ويمكنك تسجيل حتى ${s.maxHours} ساعة هذا الفصل.${pending ? " الآن أكمل طلبك…" : " اسألني ما تريد."}` }]);
    if (pending) { const q = pending; setPending(null); send(q); }
  }
  const empty = msgs.length === 0 && !inChat;
  return (
    <div className="relative flex min-h-0 flex-1 flex-col"
      onDragOver={(e) => { if (e.dataTransfer.types.includes("Files")) { e.preventDefault(); setDrag(true); } }}
      onDragLeave={(e) => { if (e.currentTarget === e.target) setDrag(false); }}
      onDrop={(e) => { e.preventDefault(); setDrag(false); attach(e.dataTransfer.files?.[0]); }}>
      {drag && (
        <div className="pointer-events-none absolute inset-3 z-20 grid place-items-center rounded-3xl border-2 border-dashed border-[var(--sr-brand-ink)] bg-[var(--sr-brand-tint)]/90">
          <div className="text-center"><div className="text-5xl">📥</div><b>أفلت خطتك هنا</b><div className="text-muted text-sm">PDF · PNG · JPG</div></div>
        </div>
      )}
      <input ref={fileRef} type="file" accept=".pdf,image/*" className="sr-only" tabIndex={-1} onChange={(e) => { attach(e.target.files?.[0]); e.target.value = ""; }} />
      <div className="flex-1 overflow-y-auto">
        <div className="mx-auto flex w-full max-w-[820px] flex-col gap-5 px-4 py-6">
          {empty && (
            <div className="flex flex-col items-center gap-3 pt-[8vh] text-center">
              <Mascot mood="idle" size={96} />
              <h1 className="display text-[30px]">كيف أقدر أساعدك اليوم؟</h1>
              <p className="text-muted max-w-[520px]">اسأل عن قواعد التسجيل أو اطلب جدولك.</p>
              {!hasPlan && <button className="chip bg-brand-tint text-brand-ink" onClick={() => fileRef.current?.click()}>📎 أرفق خطتك هنا لجدول مخصّص</button>}
              <div className="mt-4 grid w-full gap-2 sm:grid-cols-2">
                {SUGGEST.map((s) => (
                  <button key={s.t} className="rounded-2xl border border-[var(--sr-line,#e5e7eb)] bg-white p-4 text-right transition hover:border-[var(--sr-brand)] hover:shadow-sm" onClick={() => send(s.d)}>
                    <div className="font-semibold">{s.t}</div><div className="text-faint mt-1 line-clamp-2 text-sm" dir="auto">{s.d}</div>
                  </button>
                ))}
              </div>
            </div>
          )}
          {msgs.map((m, i) => (m.role === "me" ? (
            m.file ? (
              <div key={i} className="flex max-w-[85%] items-center gap-2 self-start rounded-2xl border border-[var(--sr-line,#e5e7eb)] bg-white px-3 py-2 text-sm">
                <span className="text-xl">📄</span><span className="truncate" dir="ltr">{m.file}</span>
              </div>
            ) : (
              <div key={i} className="max-w-[85%] self-start whitespace-pre-wrap rounded-3xl bg-[var(--sr-brand-tint)] px-4 py-2.5" dir="auto">{m.text}</div>
            )
          ) : (
            <div key={i} className="flex gap-3">
              <div className="w-8 shrink-0">{i === msgs.length - 1 && !loading && !inChat && <Mascot mood="happy" size={32} />}</div>
              <div className="min-w-0 flex-1 pt-1">{m.text ? <p>{m.text}</p> : <Reply r={m.data!} onEdit={onEdit} onAttach={hasPlan || inChat ? undefined : () => fileRef.current?.click()} />}</div>
            </div>
          )))}
          {inChat && (
            <div className="flex gap-3">
              <div className="w-8 shrink-0"><Mascot mood={upload.busy ? "reading" : "curious"} size={32} /></div>
              <div className="min-w-0 flex-1 pt-1">
                {upload.busy && !upload.rows && <p className="text-brand-ink animate-pulse text-sm">Cloudee يقرأ خطتك…</p>}
                {!upload.busy && !upload.rows && upload.file?.type.startsWith("image/") && (
                  <div className="card"><ImageRedactor file={upload.file} onReady={(b) => upload.extract(b, upload.file!.name, true)} /></div>
                )}
                {upload.rows && <ReviewRows rows={upload.rows} setRows={upload.setRows} sent={upload.sent} busy={upload.busy} confirm={confirmPlan} />}
                {!upload.busy && <button className="text-faint mt-2 text-xs underline" onClick={upload.cancel}>إلغاء الرفع</button>}
              </div>
            </div>
          )}
          {loading && <div className="flex items-center gap-3"><Mascot mood="reading" size={32} /><span className="text-brand-ink animate-pulse text-sm">Cloudee يفكّر…</span></div>}
          <div ref={endRef} />
        </div>
      </div>
      <div className="px-4 pb-4">
        <form className="mx-auto w-full max-w-[820px]" onSubmit={(e) => { e.preventDefault(); send(); }}>
          <div className="flex items-end gap-2 rounded-[28px] border border-[var(--sr-line,#d1d5db)] bg-white p-2 shadow-[0_4px_24px_rgba(0,0,0,0.06)] focus-within:border-[var(--sr-brand)]">
            <button type="button" title={hasPlan ? "استبدل خطتك" : "أرفق خطتك (PDF أو صورة)"} aria-label="أرفق خطتك" onClick={() => fileRef.current?.click()} className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-xl hover:bg-[var(--sr-surface)]">📎</button>
            <textarea ref={taRef} rows={1} dir="auto" autoFocus value={text} aria-label="اكتب سؤالك"
              placeholder="اسأل Cloudee…"
              className="max-h-[220px] min-h-[48px] flex-1 resize-none bg-transparent px-2 py-3 text-[16px] outline-none"
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(); } }} />
            <button type="submit" aria-label="إرسال" disabled={loading || !text.trim()} className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[var(--sr-brand)] text-xl font-bold disabled:opacity-40">↑</button>
          </div>
          <p className="text-faint mt-2 text-center text-[11px]">{hasPlan ? "📄 خطتك مرفقة ✓ · " : ""}الإجابات من دليل التسجيل فقط</p>
        </form>
      </div>
    </div>
  );
}

function Reply({ r, onAttach, onEdit }: { r: ChatReply; onAttach?: () => void; onEdit?: OnEdit }) {
  const en = r.understood?.language === "en";
  const t = (x: { ar: string; en: string }) => (en ? x.en : x.ar);
  return (
    <div className="flex flex-col gap-3" dir={en ? "ltr" : "rtl"}>
      {r.understood && r.type !== "chat" && !(r.answer && !r.answer.found) && <p className="text-muted text-sm">🧠 {en ? "What I understood" : "فهمت طلبك هكذا"}: {en ? r.understood.summary_en : r.understood.summary_ar}</p>}
      {r.text && <p>{r.text}</p>}
      {r.type === "need_plan" && onAttach && <button className="btn self-start" onClick={onAttach}>📎 {en ? "Attach my plan here" : "أرفق خطتي هنا"}</button>}
      {r.notes?.map((n, i) => <p key={i} className="text-warning">⚠️ {t(n)}</p>)}
      {r.answer && (
        <>
          <p>{r.answer.answer}</p>
          {r.answer.quotes.map((q, i) => (
            <blockquote key={i} className="border-brand border-r-4 pr-3 text-sm" dir="rtl">«{q.text}» <span className="text-faint">— {q.article}</span></blockquote>
          ))}
        </>
      )}
      {r.explanation?.map((x, i) => <p key={i} className="text-sm">{t(x)}</p>)}
      {r.schedules?.map((s, i) => <ScheduleCard key={i} s={s} n={i + 1} en={en} onEdit={onEdit} />)}
      {r.type === "schedules" && r.schedules?.length === 0 && <p>{en ? "No valid schedule found with these constraints." : "لم أجد جدولاً صالحاً بهذه الشروط."}</p>}
    </div>
  );
}

function ScheduleCard({ s, n, en, onEdit }: { s: Schedule; n: number; en: boolean; onEdit?: OnEdit }) {
  const days = ["Sat", "Sun", "Mon", "Tue", "Wed", "Thu"];
  return (
    <div className="rounded-[var(--sr-radius-xl)] bg-surface p-4">
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <b>{en ? `Option ${n}` : `الخيار ${n}`}</b>
        <span className="chip bg-brand">{s.totalHours} {en ? "hours" : "ساعة"}</span>
        <span className="chip bg-white">{en ? "hard courses" : "مواد صعبة"}: {s.hardCount}</span>
        <span className="chip bg-[#DCFCE7] text-[#166534]">{en ? "passes all 9 rules" : "يلتزم بالقواعد التسع ✓"}</span>
        {s.unmetPreferences.map((u) => <span key={u} className="chip bg-[#FFF7ED] text-warning">{u}</span>)}
        {s.conditionalCodes.length > 0 && <span className="chip bg-brand-tint text-brand-ink">{en ? "conditional on passing current courses" : "مشروط بنجاحك في مواد تدرسها الآن"}</span>}
        {onEdit && <button className="btn btn-quiet ms-auto h-8 px-3 text-xs" onClick={() => onEdit(en ? `AI option ${n}` : `اقتراح Cloudee ${n}`, s.sections.map((x) => ({ code: x.code, section: x.section })))}>✏️ {en ? "Edit manually" : "عدّله يدوياً"}</button>}
      </div>
      <table className="w-full text-sm">
        <tbody>
          {s.sections.map((sec: Section) => (
            <tr key={sec.code + sec.section} className="border-line border-t">
              <td className="py-1">{sec.name}<div className="text-faint text-xs">{sec.code} · {en ? "section" : "شعبة"} {sec.section} · {sec.credits} {en ? "h" : "س"}</div></td>
              <td className="text-muted text-xs">{sec.meetings.length ? days.filter((d) => sec.meetings.some((m) => m.day === d)).map((d) => (en ? d : DAY_AR[d])).join("، ") + " " + fmt(sec.meetings[0].start) + "–" + fmt(sec.meetings[0].end) : en ? "no fixed time" : "بلا وقت محدد"}</td>
              <td className="text-faint text-xs">{sec.seats === null ? "" : `${sec.seats} ${en ? "seats" : "مقعد"}`}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ValidateBox() {
  const [text, setText] = useState("1910011100:1, 1910011100:2, 1910011101:4, 151002240:1");
  const [res, setRes] = useState<{ violations: Violation[]; missing: string[] } | null>(null);
  const [loading, setLoading] = useState(false);
  const picks = text.split(/[,،\n]/).map((x) => x.trim()).filter(Boolean).map((x) => { const [code, section] = x.split(/[:/ ]/); return { code, section: section || "1" }; });
  async function check() {
    setLoading(true);
    try { setRes(await post("/api/validate", { picks })); } finally { setLoading(false); }
  }
  return (
    <div className="flex flex-col gap-4">
      <section className="card flex flex-col gap-3">
        <label className="text-sm font-semibold" htmlFor="picks">المواد والشُّعب</label>
        <textarea id="picks" dir="ltr" rows={2} className="input min-h-[72px] resize-y py-3 font-mono text-sm" value={text} onChange={(e) => { setText(e.target.value); setRes(null); }} />
        <p className="text-faint text-xs">الصيغة: رقم المادة:الشعبة، مفصولة بفواصل</p>
        {picks.length > 0 && (
          <div className="flex flex-wrap gap-2" dir="ltr">
            {picks.map((p, i) => <span key={i} className="chip bg-white text-xs" style={{ boxShadow: "var(--sr-ring)" }}>{p.code} · <b>ش{p.section}</b></span>)}
          </div>
        )}
        <button className="btn self-start" onClick={check} disabled={loading || picks.length === 0}>{loading ? "جارٍ الفحص…" : "افحص الجدول"}</button>
      </section>
      {res && (res.violations.length === 0 && res.missing.length === 0 ? (
        <div className="flex items-center gap-3 rounded-2xl border border-[#BBF7D0] bg-[#F0FDF4] p-5">
          <span className="grid h-10 w-10 place-items-center rounded-full bg-[#22C55E] text-lg text-white">✓</span>
          <div><b className="text-[#166534]">الجدول صالح</b><div className="text-sm text-[#166534]">يلتزم بكل قواعد الدليل.</div></div>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <div className="flex items-center gap-3 rounded-2xl border border-[#FECACA] bg-[#FEF2F2] p-4">
            <span className="grid h-10 w-10 place-items-center rounded-full bg-[#EF4444] text-lg text-white">!</span>
            <b className="text-[#991B1B]">{res.violations.length + res.missing.length} {res.violations.length + res.missing.length === 1 ? "مشكلة" : "مشاكل"} في الجدول</b>
          </div>
          {res.missing.length > 0 && (
            <div className="rounded-2xl border border-[var(--sr-line,#e5e7eb)] bg-white p-4 text-sm">
              <b>غير موجودة في جدول الفصل:</b> <span dir="ltr">{res.missing.join("، ")}</span>
            </div>
          )}
          {res.violations.map((v, i) => (
            <div key={i} className="flex gap-3 rounded-2xl border border-[var(--sr-line,#e5e7eb)] bg-white p-4">
              <span className="mt-0.5 h-full w-1 shrink-0 self-stretch rounded-full bg-[#EF4444]" />
              <div className="flex-1">
                <p className="leading-relaxed">{v.message_ar}</p>
                <div className="mt-2 flex flex-wrap gap-2 text-xs">
                  <span className="chip bg-[var(--sr-surface)]">📖 {v.article}</span>
                  {v.codes.map((c) => <span key={c} className="chip bg-[var(--sr-surface)]" dir="ltr">{c}</span>)}
                </div>
              </div>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

function DropZone({ label, hint, file, onFile }: { label: string; hint: string; file: File | null; onFile: (f: File | null) => void }) {
  const [over, setOver] = useState(false);
  const ok = (f?: File) => !!f && /\.csv$/i.test(f.name);
  return (
    <label
      onDragOver={(e) => { e.preventDefault(); setOver(true); }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => { e.preventDefault(); setOver(false); const f = e.dataTransfer.files?.[0]; if (ok(f)) onFile(f!); }}
      className={`flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed p-6 text-center transition ${over ? "scale-[1.02] border-[var(--sr-brand-ink)] bg-[var(--sr-brand-tint)]" : file ? "border-[#22C55E] bg-[#F0FDF4]" : "border-[var(--sr-brand)] bg-white hover:bg-[var(--sr-brand-tint)]"}`}
    >
      <span className="text-4xl">{over ? "📥" : file ? "✅" : "📂"}</span>
      <b>{label}</b>
      {file ? (
        <span className="text-sm text-[#166534]" dir="ltr">{file.name}</span>
      ) : (
        <span className="text-muted text-sm">{over ? "أفلت الملف هنا" : <>اسحب ملف CSV وأفلته هنا<br />أو اضغط للاختيار</>}</span>
      )}
      <span className="text-faint text-xs">{hint}</span>
      <input type="file" accept=".csv,text/csv" className="sr-only" onChange={(e) => onFile(e.target.files?.[0] ?? null)} />
    </label>
  );
}

function AdminPanel() {
  const [info, setInfo] = useState<{ term: string; courses: number; sections: number; source: string } | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [catalog, setCatalog] = useState<File | null>(null);
  const [timetable, setTimetable] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const load = () => fetch("/api/semester").then(async (r) => setInfo(await r.json()));
  useEffect(() => { load(); }, []);
  async function upload() {
    if (!catalog || !timetable) return;
    setMsg(null); setLoading(true);
    const fd = new FormData(); fd.append("catalog", catalog); fd.append("timetable", timetable);
    try {
      const j = await post<{ courses: number; sections: number }>("/api/semester", fd);
      setMsg({ ok: true, text: `تم قبول الملفين: ${j.courses} مادة و${j.sections} شعبة.` }); load();
    } catch (err) { setMsg({ ok: false, text: "رُفض الملف: " + (err as Error).message }); }
    finally { setLoading(false); }
  }
  return (
    <section className="flex flex-col gap-5 rounded-[var(--sr-radius-3xl)] border-2 border-[var(--sr-brand-ink)] bg-[var(--sr-surface)] p-6 shadow-[0_0_0_6px_var(--sr-brand-tint)]">
      <div className="flex flex-wrap items-center gap-3">
        <span className="grid h-11 w-11 place-items-center rounded-full bg-[var(--sr-brand-ink)] text-xl text-white">🛡️</span>
        <div className="flex-1 leading-tight">
          <b className="text-brand-ink">وضع المسؤول</b>
          <div className="text-muted text-sm">أنت مسؤول التسجيل — التغييرات هنا تظهر لكل الطلاب.</div>
        </div>
        <span className="chip bg-[var(--sr-brand-ink)] text-white">Admin</span>
      </div>
      {info && (
        <div className="flex flex-wrap gap-2 text-sm">
          <span className="chip bg-white">الفصل {info.term}</span>
          <span className="chip bg-white">{info.courses} مادة</span>
          <span className="chip bg-white">{info.sections} شعبة</span>
          <span className="chip bg-white">المصدر: {info.source}</span>
        </div>
      )}
      <p className="font-semibold">رفع بيانات الفصل</p>
      <div className="grid gap-4 md:grid-cols-2">
        <DropZone label="دليل المساقات" hint="catalog.csv" file={catalog} onFile={(f) => { setCatalog(f); setMsg(null); }} />
        <DropZone label="جدول الفصل" hint="timetable.csv" file={timetable} onFile={(f) => { setTimetable(f); setMsg(null); }} />
      </div>
      <button className="btn h-12 w-full justify-center self-center text-center text-base shadow-sm md:w-72" onClick={upload} disabled={!catalog || !timetable || loading}>
        {loading ? "جارٍ الفحص…" : "⬆️ رفع وفحص"}
      </button>
      {!catalog || !timetable ? <p className="text-faint -mt-3 text-center text-xs">أضف الملفين أولاً</p> : null}
      {msg && (
        <div className={`rounded-2xl border p-4 text-sm ${msg.ok ? "border-[#BBF7D0] bg-[#F0FDF4] text-[#166534]" : "border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]"}`}>
          {msg.ok ? "✓ " : "✕ "}{msg.text}
        </div>
      )}
    </section>
  );
}

// Article 18: the advisor sees only schedules students chose to send (no names, no IDs).
function AdvisorReviews() {
  const [list, setList] = useState<{ id: string; picks: { code: string; section: string }[]; hours: number; gpa: number; completedHours: number; status: string; createdAt: string }[]>([]);
  const load = () => fetch("/api/review").then((r) => r.json()).then((j) => setList(j.reviews ?? [])).catch(() => {});
  useEffect(() => { load(); }, []);
  async function decide(id: string, status: "approved" | "rejected") {
    await fetch("/api/review", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ id, status }) });
    load();
  }
  return (
    <section className="card flex flex-col gap-3 p-6">
      <div className="flex items-center gap-2"><h2 className="display flex-1 text-xl">🧑‍🏫 طلبات مراجعة المرشد</h2><button className="btn btn-quiet h-8 px-3 text-sm" onClick={load}>تحديث</button></div>
      <p className="text-muted text-sm">تظهر هنا فقط الجداول التي أرسلها الطالب بنفسه، بلا اسم ولا رقم جامعي (المادة 18). الموافقة لازمة فقط لأكثر من 18 ساعة، وبمعدل 3.0 أو أكثر (المادة 4).</p>
      {!list.length && <p className="text-faint text-sm">لا توجد طلبات.</p>}
      {list.map((r) => (
        <div key={r.id} className="flex flex-wrap items-center gap-2 rounded-xl border border-[var(--sr-line,#e5e7eb)] p-3 text-sm">
          <span className="chip bg-brand">{r.hours} ساعة</span>
          <span className="chip bg-[var(--sr-surface)]">المعدل {r.gpa.toFixed(2)}</span>
          <span className="chip bg-[var(--sr-surface)]">أنجز {r.completedHours} ساعة</span>
          <span className="flex-1 font-mono text-xs">{r.picks.map((p) => `${p.code}/${p.section}`).join(" · ")}</span>
          {r.status === "pending" ? (<>
            <button className="btn h-8 px-3 text-sm" onClick={() => decide(r.id, "approved")}>موافقة</button>
            <button className="btn btn-quiet h-8 px-3 text-sm" onClick={() => decide(r.id, "rejected")}>رفض</button>
          </>) : <b>{r.status === "approved" ? "✓ موافَق" : "✗ مرفوض"}</b>}
        </div>
      ))}
    </section>
  );
}
