# Decision 009: landing page has one entry button

- Removed every "ابدأ مجاناً" button and the "free" wording (hero chip, hero note, CTA line, FAQ item, "حساب جديد مجاني" on login). We are not "free vs paid"; the tool simply is free.
- One entry button everywhere (header, hero, CTA, footer): "تسجيل الدخول" → `/login` for new visitors; "ادخل" → `/app` when the site remembers the user (valid session cookie, checked via `/api/auth/me`).
- Privacy and terms pages still say the service is free (legal text, unchanged).
