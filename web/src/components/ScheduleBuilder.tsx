"use client";

import { useEffect, useMemo, useState } from "react";
import type { Eligibility, Meeting, Violation } from "@/lib/types";

// Manual schedule builder: drag courses into a table (rows = courses, columns = days),
// keep several backup schedules, export each one as PNG. Saved in localStorage only.

const ALL_DAYS = ["Sat", "Sun", "Mon", "Tue", "Wed", "Thu", "Fri"] as const;
const DAY_AR: Record<string, string> = { Sat: "السبت", Sun: "الأحد", Mon: "الاثنين", Tue: "الثلاثاء", Wed: "الأربعاء", Thu: "الخميس", Fri: "الجمعة" };
const COLORS = ["#8EC5FF", "#FDBA74", "#86EFAC", "#C4B5FD", "#F9A8D4", "#FDE047", "#67E8F9", "#FCA5A5", "#A5B4FC", "#BEF264"];
const fmt = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
const KEY = "sr.builder.v1";

interface Sec { code: string; name: string; credits: number; section: string; meetings: Meeting[]; seats: number | null; room?: string; instructor?: string }
interface Cat { code: string; corequisites: string[]; difficulty: number }
interface Pick { code: string; section: string }
interface Sched { id: string; name: string; picks: Pick[] }
interface Store { active: string; list: Sched[] }

const uid = () => Math.random().toString(36).slice(2, 9);
function loadStore(): Store {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || "null") as Store | null;
    if (s?.list?.length) return s;
  } catch {}
  const first = { id: uid(), name: "جدولي 1", picks: [] };
  return { active: first.id, list: [first] };
}
function saveStore(s: Store) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch {} }

/** Called from the chat: put an AI schedule into the builder as a new tab. */
export function sendToBuilder(name: string, picks: Pick[]) {
  const s = loadStore();
  const blank = s.list.length === 1 && s.list[0].picks.length === 0;
  const item = { id: uid(), name, picks };
  const next = { active: item.id, list: blank ? [item] : [...s.list, item] };
  saveStore(next);
}

const overlap = (a: Meeting, b: Meeting) => a.day === b.day && a.start < b.end && b.start < a.end;

export default function ScheduleBuilder({ eligibility, hasPlan }: { eligibility?: Eligibility[]; hasPlan: boolean }) {
  const [data, setData] = useState<{ sections: Sec[]; catalog: Cat[]; term: string } | null>(null);
  const [store, setStore] = useState<Store | null>(() => (typeof window === "undefined" ? null : loadStore()));
  const [q, setQ] = useState("");
  const [onlyAllowed, setOnlyAllowed] = useState(true);
  const [over, setOver] = useState(false);
  const [toast, setToast] = useState("");
  const [renaming, setRenaming] = useState<string | null>(null);
  const [check, setCheck] = useState<{ violations: Violation[]; missing: string[]; review?: { status: string; matches: boolean } | null } | null>(null);
  // Article 18: advisor review requests, one per schedule tab (schedule id → review id).
  const [reviews, setReviews] = useState<Record<string, string>>(() => { try { return JSON.parse(localStorage.getItem("sra_reviews") || "{}"); } catch { return {}; } });
  useEffect(() => { try { localStorage.setItem("sra_reviews", JSON.stringify(reviews)); } catch {} }, [reviews]);
  const [checking, setChecking] = useState(false);

  useEffect(() => { fetch("/api/sections").then((r) => r.json()).then(setData).catch(() => setToast("تعذّر تحميل المواد")); }, []);
  useEffect(() => { if (store) saveStore(store); }, [store]);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(""), 2600); return () => clearTimeout(t); }, [toast]);

  // Friday only shows when a course actually meets on Friday (saves width).
  const DAYS = useMemo(() => ALL_DAYS.filter((d) => d !== "Fri" || (data?.sections ?? []).some((s) => s.meetings.some((m) => m.day === "Fri"))), [data]);
  const elig = useMemo(() => new Map((eligibility ?? []).map((e) => [e.code, e])), [eligibility]);
  const cat = useMemo(() => new Map((data?.catalog ?? []).map((c) => [c.code, c])), [data]);
  const byCode = useMemo(() => {
    const m = new Map<string, Sec[]>();
    for (const s of data?.sections ?? []) m.set(s.code, [...(m.get(s.code) ?? []), s]);
    return m;
  }, [data]);

  const active = store?.list.find((s) => s.id === store.active) ?? store?.list[0];
  const rows = (active?.picks ?? []).map((p) => byCode.get(p.code)?.find((s) => s.section === p.section)).filter(Boolean) as Sec[];
  const color = (code: string) => COLORS[(active?.picks.findIndex((p) => p.code === code) ?? 0) % COLORS.length];
  const clashes = new Set<string>();
  rows.forEach((a, i) => rows.forEach((b, j) => { if (i < j && a.meetings.some((m) => b.meetings.some((n) => overlap(m, n)))) { clashes.add(a.code); clashes.add(b.code); } }));
  const hours = rows.reduce((t, s) => t + s.credits, 0);
  const usedDays = DAYS.filter((d) => rows.some((s) => s.meetings.some((m) => m.day === d)));
  const hard = rows.filter((s) => (cat.get(s.code)?.difficulty ?? 0) >= 4).length;

  function update(picks: Pick[]) {
    setCheck(null);
    setStore((s) => s && { ...s, list: s.list.map((x) => (x.id === s.active ? { ...x, picks } : x)) });
  }
  function bestSection(code: string, taken: Sec[]) {
    const list = byCode.get(code) ?? [];
    const free = (s: Sec) => s.seats !== 0 && !taken.some((t) => t.meetings.some((m) => s.meetings.some((n) => overlap(m, n))));
    return list.find(free) ?? list.find((s) => s.seats !== 0) ?? list[0];
  }
  function add(code: string) {
    if (!active) return;
    if (active.picks.some((p) => p.code === code)) { setToast("المادة موجودة في الجدول"); return; }
    const taken = [...rows];
    const picks = [...active.picks];
    const added: string[] = [];
    for (const c of [code, ...(cat.get(code)?.corequisites ?? [])]) {
      if (picks.some((p) => p.code === c) || !byCode.has(c)) continue;
      const s = bestSection(c, taken);
      if (!s) continue;
      picks.push({ code: c, section: s.section }); taken.push(s); added.push(s.name);
    }
    update(picks);
    if (added.length > 1) setToast(`أضفت المتطلب المرافق معها: ${added.slice(1).join("، ")}`);
  }
  const remove = (code: string) => {
    const co = cat.get(code)?.corequisites ?? [];
    update(active!.picks.filter((p) => p.code !== code));
    const left = co.filter((c) => active!.picks.some((p) => p.code === c));
    if (left.length) setToast("تذكير: المادة والمختبر يُسجَّلان معاً (المادة 8)");
  };
  const setSection = (code: string, section: string) => update(active!.picks.map((p) => (p.code === code ? { ...p, section } : p)));

  function newSched(copy?: boolean) {
    if (!store || !active) return;
    const item = { id: uid(), name: copy ? `${active.name} (نسخة)` : `جدولي ${store.list.length + 1}`, picks: copy ? [...active.picks] : [] };
    setStore({ active: item.id, list: [...store.list, item] }); setCheck(null);
  }
  function delSched(id: string) {
    if (!store) return;
    const list = store.list.filter((s) => s.id !== id);
    if (!list.length) list.push({ id: uid(), name: "جدولي 1", picks: [] });
    setStore({ active: store.active === id ? list[0].id : store.active, list });
  }
  const rename = (id: string, name: string) => setStore((s) => s && { ...s, list: s.list.map((x) => (x.id === id ? { ...x, name: name.trim() || x.name } : x)) });

  async function validate() {
    if (!active) return;
    setChecking(true);
    try {
      const r = await fetch("/api/validate", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ picks: active.picks, reviewId: reviews[active.id] }) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error);
      setCheck(j);
    } catch (e) { setToast((e as Error).message || "تعذّر الفحص"); } finally { setChecking(false); }
  }

  async function askAdvisor() {
    if (!active) return;
    try {
      const r = await fetch("/api/review", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ picks: active.picks }) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error);
      setReviews((x) => ({ ...x, [active.id]: j.id }));
      setToast("📨 أُرسل جدولك للمرشد. افحص الجدول لاحقاً لترى الرد.");
    } catch (e) { setToast((e as Error).message || "تعذّر الإرسال"); }
  }

  // Course list (unique codes)
  const courses = [...byCode.entries()].map(([code, secs]) => ({ code, name: secs[0].name, credits: secs[0].credits, n: secs.length, e: elig.get(code) }))
    .filter((c) => !hasPlan || !onlyAllowed || c.e?.allowed !== false)
    .filter((c) => !q.trim() || (c.name + " " + c.code).toLowerCase().includes(q.trim().toLowerCase()))
    .sort((a, b) => a.name.localeCompare(b.name, "ar"));

  if (!store || !active) return null;

  return (
    <div className="flex flex-col gap-4">
      {/* Schedule tabs */}
      <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="جداولي">
        {store.list.map((s) => (
          <div key={s.id} className={`group flex items-center gap-1 rounded-full border px-1 py-1 transition ${s.id === active.id ? "border-[var(--sr-brand)] bg-[var(--sr-brand-tint)]" : "border-[var(--sr-line,#e5e7eb)] bg-white hover:bg-[var(--sr-surface)]"}`}>
            {renaming === s.id ? (
              <input autoFocus className="w-32 bg-transparent px-2 text-sm outline-none" defaultValue={s.name}
                onBlur={(e) => { rename(s.id, e.target.value); setRenaming(null); }}
                onKeyDown={(e) => { if (e.key === "Enter" || e.key === "Escape") (e.target as HTMLInputElement).blur(); }} />
            ) : (
              <button role="tab" aria-selected={s.id === active.id} className="px-3 text-sm font-semibold" title="انقر مرتين لإعادة التسمية"
                onClick={() => { setStore({ ...store, active: s.id }); setCheck(null); }} onDoubleClick={() => setRenaming(s.id)}>
                {s.name} <span className="text-faint font-normal">{s.picks.length}</span>
              </button>
            )}
            {s.id === active.id && <button aria-label="إعادة تسمية" title="إعادة تسمية" className="rounded-full px-1.5 text-xs hover:bg-white" onClick={() => setRenaming(s.id)}>✎</button>}
            <button aria-label={`حذف ${s.name}`} title="حذف" className="rounded-full px-1.5 text-xs text-faint hover:bg-white hover:text-danger" onClick={() => { if (s.picks.length === 0 || confirm(`حذف «${s.name}»؟`)) delSched(s.id); }}>✕</button>
          </div>
        ))}
        <button className="btn btn-quiet h-9 px-3 text-sm" onClick={() => newSched(false)}>＋ جدول جديد</button>
        <button className="btn btn-quiet h-9 px-3 text-sm" onClick={() => newSched(true)} title="نسخة احتياطية من الجدول الحالي">⧉ نسخة احتياطية</button>
      </div>

      <div className="grid gap-4 xl:grid-cols-[250px_1fr]">
        {/* Course palette */}
        <aside className="flex max-h-[36vh] flex-col gap-2 rounded-2xl border border-[var(--sr-line,#e5e7eb)] bg-white p-3 xl:sticky xl:top-4 xl:max-h-[75vh]">
          <b className="text-sm">المواد المتاحة <span className="text-faint font-normal">· اسحبها للجدول</span></b>
          <input className="input h-10" placeholder="🔍 ابحث بالاسم أو الرقم" value={q} onChange={(e) => setQ(e.target.value)} />
          {hasPlan ? (
            <label className="text-muted flex items-center gap-2 text-xs"><input type="checkbox" checked={onlyAllowed} onChange={(e) => setOnlyAllowed(e.target.checked)} /> المسموحة لي فقط</label>
          ) : <p className="text-faint text-xs">ارفع خطتك لنُظهر لك المسموح فقط.</p>}
          <div className="-mx-1 flex flex-col gap-1.5 overflow-y-auto px-1 pb-1">
            {!data && <p className="text-faint py-6 text-center text-sm">جارٍ التحميل…</p>}
            {courses.map((c) => {
              const inSched = active.picks.some((p) => p.code === c.code);
              const blocked = c.e && !c.e.allowed;
              return (
                <div key={c.code} draggable={!inSched}
                  onDragStart={(e) => { e.dataTransfer.setData("text/plain", c.code); e.dataTransfer.effectAllowed = "copy"; }}
                  className={`flex items-center gap-2 rounded-xl border p-2 text-sm transition ${inSched ? "border-transparent bg-[var(--sr-surface)] opacity-60" : "cursor-grab border-[var(--sr-line,#e5e7eb)] bg-white hover:border-[var(--sr-brand)] hover:shadow-sm active:cursor-grabbing"}`}
                  title={blocked ? c.e!.reasons[0]?.ar : undefined}>
                  <span className="text-faint select-none">⠿</span>
                  <span className={`h-2 w-2 shrink-0 rounded-full ${blocked ? "bg-[#EF4444]" : c.e ? "bg-[#22C55E]" : "bg-[#D1D5DB]"}`} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-semibold">{c.name}</div>
                    <div className="text-faint text-[11px]">{c.credits} س · {c.n} شعبة</div>
                  </div>
                  <button aria-label={`أضف ${c.name}`} disabled={inSched} onClick={() => add(c.code)}
                    className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-[var(--sr-brand-tint)] font-bold text-[var(--sr-brand-ink)] hover:bg-[var(--sr-brand)] disabled:opacity-40">{inSched ? "✓" : "+"}</button>
                </div>
              );
            })}
            {data && courses.length === 0 && <p className="text-faint py-6 text-center text-sm">لا توجد مواد مطابقة.</p>}
          </div>
        </aside>

        {/* Table */}
        <section className="flex min-w-0 flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="chip bg-brand">{hours} ساعة</span>
            <span className="chip bg-[var(--sr-surface)]">🗓️ دوام {usedDays.length} {usedDays.length === 1 ? "يوم" : "أيام"}</span>
            <span className={`chip ${hard > 2 ? "bg-[#FEF2F2] text-danger" : "bg-[var(--sr-surface)]"}`}>مواد صعبة: {hard}</span>
            {clashes.size > 0 && <span className="chip bg-[#FEF2F2] text-danger">⚠️ تعارض في الوقت</span>}
            {(hours > 0 && hours < 12) && <span className="chip bg-[#FFF7ED] text-warning">أقل من 12 ساعة</span>}
            <div className="ms-auto flex gap-2">
              <button className="btn btn-quiet h-9 px-3 text-sm" disabled={!rows.length || checking} onClick={validate} title={hasPlan ? "" : "ارفع خطتك أولاً"}>{checking ? "جارٍ الفحص…" : "✅ افحص بالقواعد"}</button>
              <button className="btn btn-quiet h-9 px-3 text-sm" disabled={!rows.length || !hasPlan} onClick={askAdvisor} title="اختياري — مطلوب فقط لأكثر من 18 ساعة (المادة 18)">🧑‍🏫 اطلب مراجعة المرشد</button>
              <button className="btn h-9 px-3 text-sm" disabled={!rows.length} onClick={() => exportPng(active.name, rows, color, clashes, hours, usedDays.length, DAYS, data?.term)}>⬇️ PNG</button>
            </div>
          </div>

          <div onDragOver={(e) => { e.preventDefault(); e.dataTransfer.dropEffect = "copy"; setOver(true); }} onDragLeave={() => setOver(false)}
            onDrop={(e) => { e.preventDefault(); setOver(false); const c = e.dataTransfer.getData("text/plain"); if (c) add(c); }}
            className={`overflow-x-auto rounded-2xl border-2 transition ${over ? "border-dashed border-[var(--sr-brand)] bg-[var(--sr-brand-tint)]" : "border-[var(--sr-line,#e5e7eb)] bg-white"}`}>
            <table className="w-full min-w-[560px] border-collapse text-sm">
              <thead>
                <tr className="bg-[var(--sr-surface)]">
                  <th className="w-[200px] p-2 text-right">المادة</th>
                  {DAYS.map((d) => <th key={d} className={`p-2 text-center font-semibold ${usedDays.includes(d) ? "" : "text-faint"}`}>{DAY_AR[d]}</th>)}
                  <th className="w-8" />
                </tr>
              </thead>
              <tbody>
                {rows.map((s) => {
                  const bad = clashes.has(s.code);
                  return (
                    <tr key={s.code} className="border-t border-[var(--sr-line,#e5e7eb)]">
                      <td className="p-2 align-middle">
                        <div className="flex items-start gap-2">
                          <span className="mt-1 h-8 w-1.5 shrink-0 rounded-full" style={{ background: color(s.code) }} />
                          <div className="min-w-0">
                            <div className="font-semibold leading-tight">{s.name}</div>
                            <select aria-label={`شعبة ${s.name}`} className="mt-1 rounded-lg border border-[var(--sr-line,#e5e7eb)] bg-white px-1 py-0.5 text-xs" value={s.section} onChange={(e) => setSection(s.code, e.target.value)}>
                              {(byCode.get(s.code) ?? []).map((o) => (
                                <option key={o.section} value={o.section} disabled={o.seats === 0}>
                                  ش{o.section} · {o.meetings.length ? `${o.meetings.map((m) => DAY_AR[m.day].slice(0, 3)).filter((v, i, a) => a.indexOf(v) === i).join("/")} ${fmt(o.meetings[0].start)}` : "بلا وقت"}{o.seats === 0 ? " · ممتلئة" : ""}
                                </option>
                              ))}
                            </select>
                            <span className="text-faint ms-2 text-[11px]">{s.credits} س</span>
                          </div>
                        </div>
                      </td>
                      {DAYS.map((d) => {
                        const ms = s.meetings.filter((m) => m.day === d);
                        const clash = ms.some((m) => rows.some((o) => o.code !== s.code && o.meetings.some((n) => overlap(m, n))));
                        return (
                          <td key={d} className="p-1 text-center align-middle">
                            {ms.map((m, i) => (
                              <div key={i} dir="ltr" className={`rounded-lg px-1 py-1.5 text-[11px] font-semibold ${clash ? "ring-2 ring-[#EF4444]" : ""}`} style={{ background: clash ? "#FEE2E2" : color(s.code) + "55" }}>
                                {fmt(m.start)}–{fmt(m.end)}
                              </div>
                            ))}
                          </td>
                        );
                      })}
                      <td className="p-1 text-center"><button aria-label={`احذف ${s.name}`} className={`rounded-full px-2 py-1 hover:bg-[#FEF2F2] hover:text-danger ${bad ? "text-danger" : "text-faint"}`} onClick={() => remove(s.code)}>✕</button></td>
                    </tr>
                  );
                })}
                {rows.length === 0 && (
                  <tr><td colSpan={DAYS.length + 2} className="p-12 text-center">
                    <div className="text-4xl">🧩</div>
                    <b className="mt-2 block">اسحب مادة إلى هنا</b>
                    <span className="text-faint text-sm">أو اضغط ＋ بجانبها. نختار لك شعبة بلا تعارض، وتقدر تغيّرها من القائمة.</span>
                  </td></tr>
                )}
              </tbody>
              {rows.length > 0 && (
                <tfoot>
                  <tr className="border-t-2 border-[var(--sr-line,#e5e7eb)] bg-[var(--sr-surface)] text-xs">
                    <td className="p-2 font-semibold">أيام الدوام</td>
                    {DAYS.map((d) => <td key={d} className="p-2 text-center">{usedDays.includes(d) ? <span className="font-bold text-[var(--sr-brand-ink)]">دوام</span> : <span className="text-faint">فاضي 😌</span>}</td>)}
                    <td />
                  </tr>
                </tfoot>
              )}
            </table>
          </div>

          {check?.review && (
            <p className="text-sm">🧑‍🏫 مراجعة المرشد: <b>{check.review.status === "approved" ? "موافَق ✓" : check.review.status === "rejected" ? "مرفوض" : "بانتظار الرد"}</b>
              {!check.review.matches && " — غيّرت الجدول بعد الطلب، فالموافقة لا تشمله. اطلب مراجعة جديدة."}</p>
          )}
          {check && (check.violations.length === 0 && check.missing.length === 0 ? (
            <div className="rounded-2xl border border-[#BBF7D0] bg-[#F0FDF4] p-4 text-[#166534]"><b>✓ الجدول صالح</b> — يلتزم بكل قواعد الدليل.</div>
          ) : (
            <div className="flex flex-col gap-2 rounded-2xl border border-[#FECACA] bg-[#FEF2F2] p-4">
              <b className="text-[#991B1B]">{check.violations.length + check.missing.length} ملاحظة على الجدول</b>
              {check.violations.map((v, i) => <p key={i} className="text-sm">• {v.message_ar} <span className="text-faint text-xs">({v.article})</span></p>)}
            </div>
          ))}
        </section>
      </div>

      {toast && <div role="status" className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-full bg-[var(--sr-brand-ink,#1e3a5f)] px-5 py-2.5 text-sm text-white shadow-lg">{toast}</div>}
    </div>
  );
}

// ---- PNG export (plain canvas, no dependency) ----
function exportPng(title: string, rows: Sec[], color: (c: string) => string, clashes: Set<string>, hours: number, days: number, DAYS: readonly string[], term?: string) {
  const font = getComputedStyle(document.body).fontFamily || "sans-serif";
  const W = 1400, nameW = 360, dayW = (W - 80 - nameW) / DAYS.length, rowH = 64, top = 150;
  const H = top + 48 + rows.length * rowH + 56 + 60;
  const cv = document.createElement("canvas");
  const k = 2; cv.width = W * k; cv.height = H * k;
  const c = cv.getContext("2d")!;
  c.scale(k, k);
  c.fillStyle = "#F5F9FF"; c.fillRect(0, 0, W, H);
  const round = (x: number, y: number, w: number, h: number, r: number, fill: string) => { c.beginPath(); c.roundRect(x, y, w, h, r); c.fillStyle = fill; c.fill(); };
  round(24, 24, W - 48, H - 48, 24, "#FFFFFF");
  c.direction = "rtl"; c.textBaseline = "middle";
  c.fillStyle = "#0F172A"; c.font = `800 34px ${font}`; c.textAlign = "right";
  c.fillText(title, W - 56, 72);
  c.fillStyle = "#64748B"; c.font = `500 18px ${font}`;
  c.fillText(`${hours} ساعة · دوام ${days} أيام${term ? ` · الفصل ${term}` : ""}${clashes.size ? " · ⚠️ يوجد تعارض" : ""}`, W - 56, 112);
  // header
  const x0 = W - 40; // right edge
  round(40, top, W - 80, 48, 12, "#EAF4FF");
  c.fillStyle = "#0F172A"; c.font = `700 18px ${font}`;
  c.fillText("المادة", x0 - 20, top + 24);
  c.textAlign = "center";
  DAYS.forEach((d, i) => c.fillText(DAY_AR[d], x0 - nameW - dayW * i - dayW / 2, top + 24));
  rows.forEach((s, r) => {
    const y = top + 48 + r * rowH;
    c.fillStyle = "#E5E7EB"; c.fillRect(40, y, W - 80, 1);
    round(x0 - 14, y + 14, 6, rowH - 28, 3, color(s.code));
    c.textAlign = "right"; c.fillStyle = "#0F172A"; c.font = `700 18px ${font}`;
    c.fillText(s.name.length > 30 ? s.name.slice(0, 29) + "…" : s.name, x0 - 30, y + 24);
    c.fillStyle = "#64748B"; c.font = `500 13px ${font}`;
    c.fillText(`${s.code} · شعبة ${s.section} · ${s.credits} س${s.instructor ? " · " + s.instructor.slice(0, 26) : ""}`, x0 - 30, y + 46);
    DAYS.forEach((d, i) => {
      const ms = s.meetings.filter((m) => m.day === d);
      ms.forEach((m, j) => {
        const cx = x0 - nameW - dayW * i - dayW / 2, bw = dayW - 16, bh = (rowH - 20) / ms.length;
        round(cx - bw / 2, y + 10 + j * bh, bw, bh - 2, 10, clashes.has(s.code) ? "#FECACA" : color(s.code) + "88");
        c.textAlign = "center"; c.fillStyle = "#0F172A"; c.font = `700 15px ${font}`; c.direction = "ltr";
        c.fillText(`${fmt(m.start)}–${fmt(m.end)}`, cx, y + 10 + j * bh + bh / 2);
        c.direction = "rtl";
      });
    });
  });
  const fy = top + 48 + rows.length * rowH;
  round(40, fy + 4, W - 80, 48, 12, "#F8FAFC");
  c.textAlign = "right"; c.fillStyle = "#334155"; c.font = `700 16px ${font}`;
  c.fillText("أيام الدوام", x0 - 20, fy + 28);
  c.textAlign = "center";
  DAYS.forEach((d, i) => {
    const used = rows.some((s) => s.meetings.some((m) => m.day === d));
    c.fillStyle = used ? "#1D4ED8" : "#94A3B8"; c.font = `${used ? 700 : 500} 15px ${font}`;
    c.fillText(used ? "دوام" : "فاضي", x0 - nameW - dayW * i - dayW / 2, fy + 28);
  });
  c.textAlign = "left"; c.direction = "ltr"; c.fillStyle = "#94A3B8"; c.font = `500 13px ${font}`;
  c.fillText("registration-advisor.netlify.app", 56, H - 46);
  const a = document.createElement("a");
  a.download = `${title.replace(/[\\/:*?"<>|]/g, "_")}.png`;
  a.href = cv.toDataURL("image/png");
  a.click();
}
