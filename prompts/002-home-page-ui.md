# 002 — Home Page UI (with responsive hardening)

## Task goal

Implement a **pixel-accurate** biasly home page from the attached screenshot, using the
design-system theme tokens established in `001-design-system-theme.md`, and hardened to
render cleanly at every breakpoint from a small phone (~320px) to ultrawide. UI only, with
safe mock placeholder data — the scrape/analysis pipeline and Supabase are not built yet.

This prompt merges what would otherwise be two steps (initial build + a later responsive
pass) into one: the acceptance criteria below already include the full breakpoint sweep,
so there is no separate follow-up hardening prompt.

## Skills read

- No skill in the approved list (`clerk`, `supabase`, `web-scraper-api`, `ai-sdk`) applies
  to this task — it is pure presentational UI with mock data. Per AGENTS.md section 3,
  Tailwind work uses existing project patterns and `node_modules/next/dist/docs/` instead.
- `node_modules/next/dist/docs/01-app/03-api-reference/02-components/image.md` —
  confirmed `images.remotePatterns` object syntax (`{ protocol, hostname }`) for allowing
  an external image host, and that a first-hop-matched remote image is allowed to redirect
  internally without re-validating `remotePatterns` on the redirect target (relevant
  because `picsum.photos` redirects to its CDN).
- `.agents/skills/*` — none apply; no Clerk/Supabase/Oxylabs/AI-SDK code is touched.

## Existing code inspected

- `app/globals.css` — full design-system token set already defined (colors, type scale,
  spacing, radius, shadows, `--container-biasly: 1280px`) from step 001. Reused as-is, no
  new tokens added.
- `app/layout.tsx` — loads Poppins via `next/font/google`, sets `metadata.title: "biasly"`.
  Currently renders bare `{children}` with no shared chrome.
- `app/page.tsx` — placeholder `Home` component (`<div>Home</div>`), to be replaced.
- `components/design-system/*` (`Button.tsx`, `Chip.tsx`, `BiasMeter.tsx`,
  `ArticleCardExample.tsx`) — built for the `/design-system` showcase route only. Not
  reused directly by the home page (different card content/shape per the screenshot), but
  their Tailwind conventions (token class names, rounded-md, text-body-* sizes) are
  followed for consistency.
- `package.json` — `lucide-react` is already a dependency (added in step 001). Checked
  `node_modules/lucide-react` and confirmed it has generic icons (`menu`, `info`, `plus`,
  `chevron-down`, `chevron-right`, `globe`) but **no** brand/social icons (no
  instagram/youtube/linkedin/twitter files in the package) — so the footer's social icons
  cannot come from lucide-react.
- `next.config.ts` — default config, no `images.remotePatterns` yet.
- No `lib/`, no Supabase, no Clerk code exists yet in this repo.

## Decisions made (from user)

1. **Card content — follow the image exactly.** Card = image with circular "i" badge,
   `Category · Location`, title, a 3-segment bias meter (Left % / Center % / Right %, an
   aggregate source-distribution bar), and `N sources`. Do NOT add summary/sentiment/
   confidence to cards (those belong to the details page). Per AGENTS §9 the image is the
   visual source of truth; this overrides any differing field list from a future plan doc.
2. **Chrome — shared layout, visual-only.** `TopBar`, `SiteHeader` (nav + Login/Subscribe),
   and `SiteFooter` go in the root layout for reuse on the details page (built later).
   Login/Subscribe and the Light/Dark/Auto theme toggle are **static / non-functional**
   (Clerk auth and dark theme are out of scope for this prompt).
3. **Icons — hand-rolled, one file.** All icons (menu, info, plus, chevron-right,
   chevron-down, globe, and the X/LinkedIn/Instagram/YouTube footer glyphs) are inline SVGs
   in a single new `components/icons.tsx`, not `lucide-react` — kept consistent as one set
   since lucide-react lacks the brand icons needed for the footer, and mixing two icon
   sources for one page would be inconsistent. No new dependency added.
4. **Responsive scope is part of this prompt, not a follow-up.** Full breakpoint hardening
   (320px phone → ultrawide) is included in the acceptance criteria below.

## Assumptions (small, reversible)

- **Bias meter model:** the home meter shows aggregate Left/Center/Right source-distribution
  percentages, which differs from the per-article `biasLabel`/`biasScore` in the AGENTS
  data model (section 19). For this UI-only step it is mock-only; mapping to real
  `article_analyses` data happens in a later data-wiring prompt.
- **Category bar** (the chips row under the header) is home-page-specific, so it lives in
  `app/page.tsx`, not the shared layout.
- **Placeholder images** use `picsum.photos` (deterministic seed per card) via `next/image`;
  `next.config.ts` gets an `images.remotePatterns` entry for `picsum.photos`. Real
  `imageUrl`s replace these once Supabase-backed data is wired in.
- **Card links** point to `/news/[id]` (details route doesn't exist yet; links will 404
  until that page is built — intentional, semantic-ready).
- Mock article content mirrors the headlines/categories/percentages/source-counts visible
  in the attached screenshot as closely as practical (12 cards).

## Files likely to be created / modified

Created:
- `lib/types.ts` — `HomeArticle` display type.
- `lib/mock-articles.ts` — 12 mock articles matching the screenshot.
- `components/icons.tsx` — inline SVG icons (menu, info, plus, chevron-right,
  chevron-down, globe, x/linkedin/instagram/youtube).
- `components/layout/top-bar.tsx` — black utility bar.
- `components/layout/site-header.tsx` — logo, nav, Subscribe/Login.
- `components/layout/site-footer.tsx` — black footer.
- `components/category-bar.tsx` — horizontally-scrolling category chips.
- `components/bias-meter.tsx` — 3-segment Left/Center/Right bar.
- `components/article-card.tsx` — single news card.

Modified:
- `app/layout.tsx` — wrap children with `TopBar` + `SiteHeader` + `SiteFooter`.
- `app/page.tsx` — `CategoryBar` + "Top News" heading + responsive card grid.
- `next.config.ts` — add `images.remotePatterns` for `picsum.photos`.

No other files change.

## Visual interpretation (top → bottom)

1. **Top utility bar** — full-width, bg `#0D0D0F`, light text. Left: `Browser Extension`,
   `Theme:` with `Light` (active/white) `Dark` `Auto` (secondary). Right: `Monday, June 1,
   2026`, `Set Location`, globe icon + `International Edition` + chevron-down. ~44px tall,
   caption/body-sm text.
2. **Header** — white bg, bottom border `#E5E7EB`, container 1280px, ~64px tall. Left:
   menu (hamburger) icon + `biasly` wordmark (bold) with small `News`. Nav: `Home` (active —
   primary text + short underline), `For You` (small red dot), `Local`, `Blindspot`
   (secondary). Right: `Subscribe` (primary/black button) + `Login` (outline button).
3. **Category bar** — white bg, bottom border, horizontal scroll. Leading `+` chip, then
   pill chips: `World Cup +`, `IPL +`, `Social Media +`, `Business & Markets +`,
   `Health & Medicine +`, `Soccer +`, `Artificial Intelligence +`, `Arsenal FC +`,
   `Extreme Weather and Disasters +`; trailing chevron-right. Chips: surface bg, border,
   rounded-full, body-sm.
4. **Main** — container 1280px, side margins 24px. `Top News` heading (H2, bold). Grid of
   12 article cards.
5. **Card** — white bg, border `#E5E7EB`, rounded-lg, overflow-hidden. Image (≈16:10,
   `object-cover`) with a circular translucent "i" badge top-right. Padding 16px. Meta:
   `Category` (primary) ` · ` `Location` (secondary), body-sm. Title: 16px semibold, ~2–3
   lines, snug leading. Bias meter (below). `N sources` (secondary, body-sm).
6. **Bias meter** — full-width bar, rounded, 3 flex segments sized by percentage:
   Left = bg `#B42318` white text `L NN%`; Center = bg `#E5E7EB` primary text `Center NN%`;
   Right = bg `#1D4ED8` white text `Right NN%`. Labels caption, medium weight.
7. **Footer** — full-width, bg `#0D0D0F`, light text, generous vertical padding. Left:
   `biasly News` + `Balanced news coverage powered by AI.` Columns: **Company** (About,
   Careers, Press, Contact), **Help** (Help Center, Guides, Privacy Policy, Terms of
   Service), **Connect** (X, LinkedIn, Instagram, YouTube icons). Bottom divider +
   `© 2026 Biasly News. All rights reserved.` (caption, secondary).

## Layout / spacing

- Centered container `max-width: 1280px` (`--container-biasly`), horizontal padding 24px
  (`px-6`).
- Card grid: `grid-cols-1` (mobile) → `sm:grid-cols-2` → `lg:grid-cols-3`, gap 24px
  (`gap-6`). Section vertical padding `py-6 sm:py-8` (eased on mobile).
- Card internal padding 16px (`p-4`), gaps 8–12px between meta/title/meter/sources.

## Typography (step-001 tokens)

- Top bar / chips / meta / sources / footer links: `text-body-sm` (13px).
- Nav + buttons: `text-body-md` (14px), medium.
- Logo wordmark: ~`text-h3`/`text-h2` bold; `News` caption.
- "Top News": `text-h2` (24px) bold.
- Card title: `text-body-lg` (16px) `font-semibold`, `leading-snug`.
- Bias labels: `text-caption` (11px), medium.

## Color (step-001 tokens)

- Dark surfaces (top bar, footer): `bg-text-primary` (`#0D0D0F`) with white/`text-secondary`.
- Page bg white; cards `bg-bg-primary`; borders `border-border`/`divider`.
- Bias: `bg-bias-left`, `bg-bias-center`, `bg-bias-right`.
- Secondary text: `text-text-secondary`.

## Component requirements

- All components are RSC by default (no client interactivity needed; toggle/buttons are
  static). No `"use client"` unless required.
- Hand-rolled with Tailwind only (user decision). No shadcn, no new icon dependency.
- `BiasMeter` takes `{ left: number; center: number; right: number }` and renders
  proportional segments (sum ≈ 100).
- `ArticleCard` takes a `HomeArticle` and links to `/news/${id}`.

## Responsive behavior (full breakpoint sweep — required, not optional)

- Card grid: 1 col (mobile) / 2 (`sm`) / 3 (`lg`) by breakpoint.
- **Header (`site-header.tsx`)**: no overflow on small phones; tighter gaps on mobile
  (`gap-3 md:gap-6`), reduced horizontal padding if needed. Hide the **Subscribe** button
  below `sm` (keep **Login** as the primary visible action); both show from `sm` up.
  Slightly smaller button padding on mobile (`px-3 sm:px-5`). Hamburger + logo always
  visible; nav links (`Home`/`For You`/`Local`/`Blindspot`) hidden below `md`. Active
  "Home" underline stays aligned with the 64px header height.
- **Top bar (`top-bar.tsx`)**: progressive disclosure — hide the `Theme: …` group below
  `sm` (keep `International Edition`); keep the date hidden below `md`. Row never overflows
  (`justify-between`, allow truncation/shrink).
- **Category bar**: always horizontally scrollable (`overflow-x-auto`); hidden scrollbar is
  acceptable.
- **Footer**: 1 → 2 → 4 column flow (stacks on mobile, 2-up on `sm`, all 4 groups across on
  larger screens), comfortable gaps at every size.
- **Global**: no element may force horizontal scrolling at 320px. Bias meter labels use
  `truncate` where needed so long percentage labels can't force overflow.

## Security requirements

- Pure presentation. No scraping, no analysis, no AI/Oxylabs/Supabase calls, no secrets.
- Home page must not trigger or mutate any pipeline state (AGENTS §5/§20). Mock data is a
  static local import.

## Acceptance criteria

- Home page visually matches the screenshot (layout, spacing, type, colors, bias meter,
  chrome) within reasonable pixel tolerance, at desktop width.
- 12 cards render in a responsive 1/2/3-column grid.
- `TopBar` + `SiteHeader` + `SiteFooter` render from the shared layout (`app/layout.tsx`).
- No horizontal overflow at 320px, 375px, 768px, 1024px, 1280px, and ultrawide (e.g. 1920px).
- Header fits on a 320px-wide viewport with no clipped or overlapping elements.
- Top bar degrades gracefully (no overflow) on small screens per the rules above.
- Footer column flow is 1 / 2 / 4 as specified.
- No scraping/analysis/pipeline calls anywhere in the render path.
- `npm run lint` and `npm run build` pass.

## Checks to run

- `npm run lint`
- `npm run build`

## Manual test steps after implementation

1. Run `npm run dev` and open `http://localhost:3000`.
2. Compare against the attached screenshot at desktop width (top bar, header, category
   bar, 12-card grid, bias meters, footer).
3. Resize the browser (or use devtools device toolbar) through 320px, 375px, 768px,
   1024px, 1280px, and a wide/ultrawide size — confirm no horizontal scrollbar appears and
   no chrome element clips or overlaps at any of these widths.
4. Confirm the category bar scrolls horizontally when chips overflow the viewport.
5. Confirm card links point to `/news/<id>` (expected to 404 for now — the details route
   isn't built yet).
6. Confirm no console errors (missing image host, missing font, etc.).
