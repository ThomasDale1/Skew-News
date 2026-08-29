# 001 — Design System Theme (tokens + Poppins + showcase page)

## Task goal

Establish the biasly design-system foundation — design tokens (colors, typography
scale, spacing, border radius, shadows, grid) and the Poppins font — derived
pixel-accurately from the attached design-system reference sheet, **plus** a
`/design-system` showcase page that visually reproduces every panel of that reference
sheet using the real tokens, so the tokens can be visually validated against the
original image.

The showcase page is a dev-reference route, not a product page. It renders hardcoded
example content (no Supabase reads) purely to prove the tokens and a minimal set of
UI primitives look correct.

## Skills read

- No skill in the approved list (`clerk`, `supabase`, `web-scraper-api`, `ai-sdk`) applies
  to this task. Per `AGENTS.md` section 3, Tailwind/theme work uses existing project
  patterns, package docs, and `node_modules/next/dist/docs/` instead.
- Read `node_modules/next/dist/docs/01-app/01-getting-started/13-fonts.md` — confirms
  `next/font/google` usage with a `variable` option for CSS-variable-based fonts (matches
  the existing Geist setup being replaced).
- **Note:** `.agents/skills/next-best-practices`, `.agents/skills/tailwind`, and
  `.agents/skills/shadcn` do not exist in this repo. Official Tailwind v4 CSS-first
  conventions (`@theme inline` in `app/globals.css`) are used instead, matching the
  starter file already in place.
- No skill covers icon libraries. `lucide-react` is a plain npm dependency, added and
  used directly per the user's explicit choice (see Decisions below).

## Existing code inspected

- `app/globals.css` — Tailwind v4 starter: `@import "tailwindcss"`, a small `@theme
  inline` block mapping `--color-background`/`--color-foreground` to Geist fonts, and a
  `prefers-color-scheme: dark` override.
- `app/layout.tsx` — loads `Geist`/`Geist_Mono` via `next/font/google`, sets
  `--font-geist-sans`/`--font-geist-mono` on `<html>`, and has placeholder
  `metadata` (`"Create Next App"`).
- `app/page.tsx` — placeholder `Home` component, unrelated to this task.
- `package.json` — Next.js 16.3.2, Tailwind v4 (`@tailwindcss/postcss`), no shadcn/ui or
  other UI dependency installed yet.

## Decisions / assumptions

- **Scope (updated by user):** Theme/tokens **and** a `/design-system` showcase page that
  visually reproduces the reference sheet using those tokens, for visual validation.
- **Components:** Hand-roll UI primitives with Tailwind (not shadcn/ui components), per
  prior direction — the showcase page builds its own small Button, Chip, BiasMeter, and
  Card pieces directly with Tailwind classes rather than installing shadcn.
- **Icons (user decision):** Add `lucide-react` as a dependency and use it for every icon
  in the showcase's Icons panel and inside the Card Example (info icon, clock icon,
  bookmark icon). This sets the icon library for the rest of the app going forward, not
  just this page.
- Tailwind v4 is already configured (CSS-first via `@import "tailwindcss"` and `@theme
  inline`). Tokens are added through `@theme inline` in `app/globals.css`.
- The default Geist/Geist_Mono fonts are replaced by Poppins as the app's sans font.
  Geist_Mono is removed (design system specifies no mono font).
- The `prefers-color-scheme: dark` block is removed from `globals.css` — the design
  system defines a single light theme only.
- Token naming follows Tailwind v4 conventions so utilities are generated (e.g.
  `--color-*`, `--radius-*`, `--shadow-*`, `--spacing` base, `--text-*`). Custom semantic
  names map directly to the sheet labels.
- The showcase page uses hardcoded example content only (including the "Trump Sends Iran
  Revised Peace Proposal With Tougher Terms: Report" card example text/percentages shown
  on the sheet) — no Supabase reads, no data fetching, consistent with "UI must display
  stored data only" not applying here since this route isn't a product page.
- Placeholder card image: since no real scraped image exists yet, use a static image
  from `public/` (a solid-color/gradient placeholder committed to `public/`) rather than
  an external URL, to keep the page dependency-free and offline-safe.

## Files likely to change

- `app/globals.css` — replace starter tokens with the full biasly token set.
- `app/layout.tsx` — swap Geist fonts for Poppins via `next/font/google`; wire
  `--font-sans`; update `metadata` title/description to biasly.
- `app/design-system/page.tsx` — new showcase page, server component, renders all panels.
- `components/design-system/*.tsx` — small presentational pieces used only by the
  showcase page: `Button`, `Chip`, `BiasMeter`, `ArticleCardExample` (or inlined directly
  in `page.tsx` if simpler — implementer's call, keep it small).
- `public/placeholder-card.jpg` (or `.svg`) — new static placeholder image for the card
  example.
- `package.json` / `package-lock.json` — add `lucide-react` dependency.

No other files change.

## Token spec (source of truth = attached image)

### Colors

| Token | Hex | Tailwind var |
| --- | --- | --- |
| Text Primary | `#0D0D0F` | `--color-text-primary` |
| Text Secondary | `#6B7280` | `--color-text-secondary` |
| Surface | `#F6F6F6` | `--color-surface` |
| Left Bias | `#B42318` | `--color-bias-left` |
| Center | `#E5E7EB` | `--color-bias-center` |
| Right Bias | `#1D4ED8` | `--color-bias-right` |
| BG Primary | `#FFFFFF` | `--color-bg-primary` |
| BG Secondary | `#F0F0F0` | `--color-bg-secondary` |
| Border | `#E5E7EB` | `--color-border` |
| Divider | `#E5E7EB` | `--color-divider` |

Also set base `--background: #FFFFFF` / `--foreground: #0D0D0F` so `body` reads correctly.

### Typography — Poppins

| Style | Size | Weight | Line height | Tailwind var |
| --- | --- | --- | --- | --- |
| H1 | 32px | 700 Bold | 1.2 | `--text-h1` |
| H2 | 24px | 600 SemiBold | 1.3 | `--text-h2` |
| H3 | 20px | 600 SemiBold | 1.3 | `--text-h3` |
| H4 | 16px | 500 Medium | 1.4 | `--text-h4` |
| Body Large | 16px | 400 Regular | 1.6 | `--text-body-lg` |
| Body Medium | 14px | 400 Regular | 1.6 | `--text-body-md` |
| Body Small | 13px | 400 Regular | 1.6 | `--text-body-sm` |
| Caption | 11px | 400 Regular | 1.4 | `--text-caption` |

Use Tailwind v4 `--text-*` tokens with paired `--text-*--line-height` so
`text-h1` etc. emit size + line-height. Load Poppins weights 400/500/600/700.

### Spacing — 4px base

Scale values present on the sheet: `4, 8, 16, 24, 32, 40, 64` (px).
Set `--spacing: 4px` (Tailwind v4 base unit → `p-1`=4px, `p-2`=8px, `p-4`=16px,
`p-6`=24px, `p-8`=32px, `p-10`=40px, `p-16`=64px). No extra custom spacing tokens needed
since the listed values all fall on the 4px scale.

### Grid

- Container max width: `1280px` → `--container-biasly: 1280px` (or document as a layout
  constant comment).
- 12 columns, gutter `24px`, outer margin `24px`. Captured as CSS comments / a container
  token; no utility generation required for tokens-only scope.

### Border radius

| Token | Value | Tailwind var |
| --- | --- | --- |
| Small | 4px | `--radius-sm` |
| Medium | 8px | `--radius-md` |
| Large | 12px | `--radius-lg` |
| Full | 9999px | `--radius-full` |

### Shadows

| Token | Value | Tailwind var |
| --- | --- | --- |
| Small | `0px 1px 2px rgba(0,0,0,0.05)` | `--shadow-sm` |
| Medium | `0px 4px 12px rgba(0,0,0,0.08)` | `--shadow-md` |
| Large | `0px 12px 24px rgba(0,0,0,0.12)` | `--shadow-lg` |

## Implementation requirements

### Tokens + font

1. In `app/layout.tsx`, import `Poppins` from `next/font/google` with subset `latin`,
   weights `["400","500","600","700"]`, assigned to CSS variable `--font-poppins`. Remove
   Geist and Geist_Mono. Apply the variable on `<html>`. Update `metadata` to
   `{ title: "biasly", description: "Balanced news coverage, powered by AI." }`.
2. In `app/globals.css`, keep `@import "tailwindcss";`. Replace the `@theme inline` block
   with the full token set above, mapping `--font-sans: var(--font-poppins)`. Remove the
   dark-mode media query. Keep `body` using `--background`/`--foreground` and `font-sans`.
3. Use exact hex/px/line-height values from the image — no approximation.
4. Keep tokens readable and grouped by section with comments matching the sheet
   (Colors / Typography / Spacing / Radius / Shadows / Grid).

### `/design-system` showcase page

Build `app/design-system/page.tsx` as a static server component laid out as a responsive
grid of panels, mirroring the reference sheet's card-grid layout (each panel = a
`bg-bg-primary border border-border rounded-md p-6` box). Panels, in the same order as
the sheet:

1. **Brand** — "biasly" wordmark (bold, large) + "News" (secondary, regular weight)
   stacked as shown, plus the tagline "Balanced news coverage, powered by AI." in
   `text-body-md text-text-secondary`.
2. **Colors** — swatches grouped under three sub-headings (Primary, Semantic, Neutrals)
   exactly as laid out on the sheet: Primary = Text Primary / Text Secondary / Surface;
   Semantic = Left Bias / Center / Right Bias; Neutrals = BG Primary / BG Secondary /
   Border / Divider. Each swatch is a color square with its label and hex code beneath.
3. **Typography** — show "Poppins" as a large specimen line, then a table/list of every
   style (H1–H4, Body Large/Medium/Small, Caption) each rendered *at its own actual size,
   weight, and line-height* (not just described in text) next to its spec columns
   (style name, size, weight, line-height).
4. **UI Elements** —
   - **Buttons**: a 4-row × 4-column grid (rows: Primary / Secondary / Text; columns:
     Default / Hover / Outline / Disabled) — since this is a static reference sheet, each
     cell is a separate static button styled to represent that state (disabled uses
     `disabled` + reduced opacity; "hover" cell uses the hover classes applied at rest so
     the state is visible without interaction).
   - **Chip / Category**: a row of pill-shaped chips ("World Cup", "IPL",
     "Business & Markets", "More") using `rounded-full`, `bg-bg-secondary`, small `+`
     icon (lucide `Plus`) on the first three, sized per Body Small.
   - **Bias meter**: a 3-segment horizontal bar (Left / Center / Right) using
     `--color-bias-left` / `--color-bias-center` / `--color-bias-right`, with percentage
     labels inside each segment (example: 25% / 50% / 25%) and a 0%–100% scale row
     underneath, matching the sheet.
5. **Card example** — reproduce the sample article card: placeholder image (left, using
   the new `public/placeholder-card.jpg`) with a small circular info-icon badge
   (lucide `Info`) top-right of the image; category/region text row ("Politics ·
   United States") in caption style; H3 title ("Trump Sends Iran Revised Peace Proposal
   With Tougher Terms: Report"); body-small summary text; a bias meter row using the
   BiasMeter piece (25% / 50% / 49%); and a meta row with a clock icon + "2h ago" and a
   bookmark icon + "12 min read".
6. **Icons** — a grid of the icon set from the sheet (menu, search, bookmark, clock,
   info, share/upload, external-link, calendar, trending-up, tag, user, bell, sliders,
   check-circle, more-horizontal) from `lucide-react`, each at `h-5 w-5 strokeWidth={2}
   text-text-primary`, with the caption "Line style · 2px stroke · Rounded caps"
   underneath the grid.
7. **Spacing system** — render the 4/8/16/24/32/40/64px scale as a row of bars whose
   width equals each spacing value (e.g. `style={{ width: 'var(--spacing-value)' }}` or
   literal px), each labeled with its px value, under the heading "Consistent spacing
   scale based on 4px base unit".
8. **Grid system** — a 12-column visual (12 evenly spaced vertical bars inside a
   container) annotated with Container 1280px / Columns 12 / Gutter 24px / Margin 24px,
   matching the sheet's callout labels.
9. **Shadows** — three small white boxes demonstrating `shadow-sm` / `shadow-md` /
   `shadow-lg` with labels and their raw box-shadow values printed beneath each.
10. **Border radius** — four boxes demonstrating `rounded-sm` (4px) / `rounded-md` (8px)
    / `rounded-lg` (12px) / `rounded-full` (9999px), each labeled.
11. **Footer bar** — a full-width dark bar (`bg-text-primary text-bg-primary`) at the
    bottom of the page reproducing the sheet's footer: wordmark + tagline on the left,
    "Design System v1.0" + current build label in the middle, "Stay consistent. Stay
    unbiased." on the right.

Implementation notes:

- Use only the tokens defined in `app/globals.css` (via Tailwind utility classes that
  read them) — no ad-hoc hex values in the page itself, so the showcase doubles as proof
  the tokens work end-to-end.
- Keep every piece a plain function component; no client-side interactivity/state is
  needed since nothing on the page is dynamic (`"use client"` not required).
- This route is reachable at `/design-system` with no auth guard — it's a dev/QA aid, not
  a product page, and ships no sensitive data.

## Security requirements

None applicable — purely presentational, no data access. The showcase page reads no
Supabase data, calls no server actions, and requires no secrets. `lucide-react` is a
pure icon-rendering library with no network calls.

## Acceptance criteria

- `app/globals.css` defines every color, typography, radius, and shadow token from the
  image with exact values.
- Poppins loads via `next/font` and is the default sans font; no Geist/mono remains.
- Dark-mode block removed; single light theme.
- `/design-system` renders all 11 panels listed above, built entirely from the token
  utility classes (no hardcoded hex/px values bypassing the theme).
- Side-by-side with the reference image, each panel is visually recognizable as the same
  layout, colors, type sizes, and spacing (pixel-perfect is the goal; exact icon glyphs
  from lucide-react are an acceptable substitute for the sheet's hand-drawn icons as long
  as style — 2px stroke, rounded caps — matches).
- `npm run build` succeeds and `npm run lint` passes.
- Diff limited to: `app/globals.css`, `app/layout.tsx`, `app/design-system/page.tsx`,
  any small components under `components/design-system/`, one new placeholder image
  under `public/`, and the `lucide-react` dependency addition.

## Checks to run

- `npm run lint`
- `npm run build`

(Both exist in `package.json`. No `typecheck` script — `build` covers type errors.)

## Manual test steps after implementation

1. Run `npm install` (picks up the new `lucide-react` dependency).
2. Run `npm run dev` and open `http://localhost:3000/design-system`.
3. Compare each panel side-by-side against the attached reference image: Brand, Colors,
   Typography, UI Elements (buttons/chips/bias meter), Card Example, Icons, Spacing
   System, Grid System, Shadows, Border Radius, footer bar.
4. Confirm the page renders with Poppins (not the default browser sans font) — inspect
   computed `font-family` on `body` in devtools.
5. Confirm no console errors (missing fonts, missing image, etc.).
6. Confirm `npm run build` completes without type or lint errors.
