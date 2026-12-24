# SoloAndLate — Smart Registration Advisor (المرشد الذكي للتسجيل)

Code Sprint v2. An AI registration advisor for the fictional Northfield University. It reads a student's plan from a PDF or an image, asks the student to confirm it, shows which courses are allowed or blocked (with the reason and the guide article for each), and builds up to 3 valid schedules from a request written in Arabic or English.

Live: https://registration-advisor.netlify.app

## Run it (5 steps)

1. Install Node 22, then `cd web && npm install`
2. `cp .env.example .env.local`, then fill in `GEMINI_API_KEY` (a free key from https://aistudio.google.com/apikey), `SESSION_SECRET` (any long random string) and `ADMIN_CODE`
3. `npm run dev`, then open http://localhost:3000
4. Upload `challenge/plans/s1001-plan.pdf` (or a `.png`), check the table, click **تأكيد البيانات**, then ask for a schedule in the chat
5. Tests: `npm test` (the rules engine: 9 rules, the 1-minute overlap, the s1001 GPA of 2.87 over 50 hours, probation)

Deploy: Netlify (`netlify.toml` at the root, base `web`). Set the same three variables in Netlify.

## Folders

`web/` app · `web/src/lib/engine/` rules engine + tests · `web/src/lib/server/` AI, redaction, session, semester storage · `challenge/` the original files (never edited) · `docs/` decisions and notes · `media/brand/` tokens and mascot

See [ARCHITECTURE.md](ARCHITECTURE.md).
