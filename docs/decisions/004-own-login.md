# Decision 004: our own login, Supabase only as the database

**Context**: the user wants login by username or email + password, and Google. No password reset or change.
Supabase Auth shows Supabase's domain on Google's consent screen unless you pay for a custom domain, and it redirects away from our page.

**Decision**
- Database: Supabase project `soloandlate-advisor` (ref `yspfyhiprmttmtdtwpfh`, eu-central-1). Table `app_users` (bcrypt hash via pgcrypto), `saved_schedules`.
- No Supabase Auth. Our server calls `app_signup` / `app_login` / `app_google` (SECURITY DEFINER). They refuse any caller without `APP_DB_KEY`, stored in `private.config`. The tables have RLS with no policies, so the public key reads nothing.
- Session: AES-GCM encrypted httpOnly cookie `sra_user` (14 days), same pattern as the plan cookie.
- Google: Google Identity Services button inside our page (popup). The server verifies Google's signed ID token (`jose`, Google JWKS, audience = our client ID). Only the public client ID is needed (`NEXT_PUBLIC_GOOGLE_CLIENT_ID`), no client secret.
- No password reset or change, by request.

Env: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `APP_DB_KEY`, `NEXT_PUBLIC_GOOGLE_CLIENT_ID`.
