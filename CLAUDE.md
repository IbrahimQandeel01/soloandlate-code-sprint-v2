# CLAUDE.md — SoloAndLate / Code Sprint v2

> Keep this file under 200 lines. Only what matters. Details live in `docs/decisions/`.

## Rules (always)
1. **No AI attribution in git**: never add Claude as co-author, never write "Generated with Claude Code" in commits or PRs.
2. **Explain like I'm 5**: short, simple Arabic, everyday examples.
3. **No code before brand**: no line of code until the brand identity is agreed (see decisions).
4. **Browser = Claude in Chrome** when the user says "use the browser".
5. **Log every decision**: a new numbered file in `docs/decisions/` + one line in its index + update "Status" below.
6. `challenge/` is read-only: original hackathon files.

## Team
- Name: **SoloAndLate** (one person, joined late).
- Repo (PRIVATE, keep private all contest): https://github.com/IbrahimQandeel01/soloandlate-code-sprint-v2 — branch `main`
- Event account `hackathonjo2026` is a collaborator. Hackathon Lens reads branches/commits/PRs; code excerpts go to OpenAI for judging → never commit secrets or real student data.
- Registration: https://hackathon-lens.web.app/register

## The challenge (short)
**DEADLINE: 16:00 today (2026-12-24). The last commit before 16:00 counts. Full brief + weights: `docs/notes/criteria.md`.** Deliver README.md (≤ 5 steps), ARCHITECTURE.md (1 page), a 4-min demo. No hard-coded answers; never edit `challenge/`.
AI registration assistant for the fictional "Northfield University":
- reads a student's plan (PDF / scanned image, sometimes Arabic numerals and Arabic letter grades)
- hides the name and student ID before any AI call (guide, Article 20)
- suggests a 2026-2 schedule that obeys every rule in `challenge/guide/registration-guide.md`
- answers rule questions from the guide only; if the guide has no answer → "contact the Admissions & Registration Department" (Article 19)

Key rules: load 12–18 hours; up to 21 with advisor approval if GPA ≥ 3.0; GPA < 2.0 → max 12 hours and at most one course of difficulty ≥ 4; at most two courses of difficulty ≥ 4; passing a prerequisite needs D or better (F/W/I don't count); register corequisites together (course + lab); no time clash; no full section; no retaking a course passed with C or better; `80CH`/`90CH` = completed hours.

## Stack (decided)
- Web: **Next.js** in `web/` · Hosting: **Netlify** (via MCP) · DB: **Supabase** (via MCP)
- Use subagents and the available MCPs/plugins.
- AI: Gemini (decision 003). Storage: encrypted cookie + Netlify Blobs. Users: Supabase `soloandlate-advisor` (yspfyhiprmttmtdtwpfh), own login, no Supabase Auth (decision 004).
- Netlify site: registration-advisor (renamed from soloandlate-advisor, decision 009) (id 6bca4c33-3fc5-4a21-a0e5-f1d59463ed94) → https://registration-advisor.netlify.app

## Folders
`challenge/` originals · `web/` app · `supabase/` migrations · `ai/` prompts + evals · `data/` cleaned data · `scripts/` helpers · `docs/` decisions, notes, pitch · `media/` brand, images, video

## Status
- [x] Requirements read · [x] Folder structure · [x] Stack · [x] GitHub repo
- [x] Brand (decision 002: Nunito/Inter/Rubik + Clear Mind spacing, pastel blue #8EC5FF, mascot Cloudee) → `media/brand/tokens.css`
- [x] Build v1 (engine + tests, extract, chat, J1 upload) · [x] README + ARCHITECTURE
- [x] Live on Netlify (Git CD from main, plugin @netlify/plugin-nextjs) · [x] Gemini working (fallback: 3.5-flash-lite → 3.1-flash-lite → flash-lite-latest → 3.8-flash)
- [x] Verified: s1001 2.87/50h, s1002 3.45/79h, report-sample 2.83/110h, s1003 image 1.45/29h probation; no ID leaks
- [x] Own login (username/email + Google GIS), landing page `/`, tool at `/app`, logo favicon, living mascot (decisions 004–005)
- [x] Google sign-in live (client ID in Netlify, app published to production, tested by user)
- [x] Installable PWA (decision 006)
- [x] Plan attaches inside chat, courses locked until plan (decision 010)
- [x] Registrar page: drag & drop, centered upload button, admin frame (decision 008)
- [x] Landing: no "free" CTA; one button "تسجيل الدخول" or "ادخل" if remembered (decision 009)
- [x] Site URL without team name → registration-advisor.netlify.app (decision 009)
- [x] Manual schedule builder: drag & drop, backups, PNG, "edit manually" from chat (decision 011)
- [x] Advisor review (O2): student asks, admin approves, unlocks 19–21h (decision 012)
- [ ] Demo rehearsal (`docs/pitch/demo-script.md`) ← next
