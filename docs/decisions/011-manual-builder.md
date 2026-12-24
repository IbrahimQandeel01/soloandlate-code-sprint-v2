# Decision 011: manual schedule builder (drag & drop) + PNG export

- New sidebar page **"🧩 صمّم جدولك بنفسك"** (`/app`, tab `builder`, `web/src/components/ScheduleBuilder.tsx`).
- Layout: rows = courses, columns = days (Sat–Thu; Friday shows only if a section meets on Friday). Each cell shows the class time; a footer row says "دوام" or "فاضي" per day, so the student sees free days at a glance.
- Add a course by **dragging** it from the course list onto the table, or the **＋** button (works on touch / keyboard). We pick a section with seats and no clash, and add the corequisite lab automatically (Article 8). The section can be changed from a dropdown in the row (full sections are disabled).
- Live hints: total hours, number of days, hard courses, red cells for time clashes. "✅ افحص بالقواعد" runs the same engine as `/api/validate` (all 9 rules).
- **Backup schedules**: tabs on top — new, "⧉ نسخة احتياطية" (copy), rename (double-click / ✎), delete. Saved in the browser (localStorage) only, no server storage.
- **PNG export**: drawn on a canvas, no new dependency.
- **From chat**: every AI schedule card has "✏️ عدّله يدوياً" → opens it in the builder as a new tab.
- New public endpoint `GET /api/sections` (semester sections + coreqs/difficulty; no student data).
- Why: lets the student work hands-on instead of only asking the AI, and tweak AI suggestions without retyping.
