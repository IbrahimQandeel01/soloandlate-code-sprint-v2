# Decision 002: Brand identity

**Context**: 2-hour deadline (ends 16:00). Reuse what we already built for Clear Mind instead of designing from scratch.

**Decision**
- Name: **Smart Registration Advisor**, the name in the official brief. Arabic: **المرشد الذكي للتسجيل**.
- Fonts: the same as Clear Mind (`Desktop/SAASs/clear-mind/brand`). **Nunito 900** (rounded) for display, **Inter** for body, **Rubik** for Arabic. Never letter-space Arabic; Arabic line height 1.3 display, 1.8 body.
- Spacing, radius, borders, control sizes: copied 1:1 from Clear Mind `tokens.css` (4px scale, radius 7–24px + pill, 48px controls, flat surfaces, hairline rings, almost no shadow).
- Color: Clear Mind neutrals + **pastel blue** as the one brand color:
  - `--brand` `#8EC5FF`: primary buttons (black text on it), highlights, mascot body
  - `--brand-tint` `#EAF4FF`: pale background behind brand areas, chat bubbles
  - `--brand-ink` `#1F5FA6`: the only blue allowed as text on white
  - status: success `#22C55E`, warning `#F97316`, danger `#EF4444` (rule violations)
- Mascot: **Cloudee** from Bible Strong Avatar Lab (avatars.bible-strong.app), body recolored to `--brand`. Rendered with `@bible-strong/avatar-react` (MIT), client component only. States: `idle` by default, `thinking` while the AI works.

**Why**: fastest path to a clean, consistent look; the fonts and spacing are already proven; one soft color keeps the page calm and readable.

Tokens: `media/brand/tokens.css`.
