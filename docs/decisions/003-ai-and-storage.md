# Decision 003: AI = Gemini (free tier); storage = encrypted cookie + Netlify Blobs

- AI: Gemini `gemini-3.8-flash` through `@google/genai`, with the key in `GEMINI_API_KEY`. It reads PDF text and images, understands requests and answers from the guide. It never decides validity; the rules engine does.
- No OCR model: Gemini reads images. Identity is redacted before sending (text: removed by code; image: blacked out in the browser).
- Student plan: an AES-GCM encrypted httpOnly cookie, so each student only ever reaches their own data (S3, Article 20).
- Semester data (J1): Netlify Blobs, falling back to the official challenge files.
- Supabase was planned, then dropped for time (2h deadline). It is the next step if we need persistent multi-device sessions.
