# Decision 005: landing page, logo, living mascot

- `/` is a landing page (section flow inspired by semuai.com, original content, no pricing: the product is free). The tool moved to `/app`, login is `/login`.
- Logo and favicon: Cloudee's face as a static SVG (`media/brand/logo.svg`, `web/src/app/icon.svg`).
- Cloudee never freezes (`settleAfterMs=0`) and shows a mood per situation: reading while the AI works, sad on error, curious while reviewing, happy when the plan is saved, shy while typing a password, and so on.
