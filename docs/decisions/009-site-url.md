# Decision 009: site URL without the team name

- New URL: https://registration-advisor.netlify.app (old `soloandlate-advisor.netlify.app` no longer works; Netlify does not redirect a renamed site).
- Why: SoloAndLate is the team name, not the product name.
- Google sign-in: the new origin was added to the OAuth client's "Authorized JavaScript origins" before the rename, so login keeps working.
- Unchanged on purpose: Supabase project name, GitHub repo name, the team name on the landing footer. They are not part of the site URL.
