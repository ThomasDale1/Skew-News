# 004 — Clerk Authentication

## Task goal

Add Clerk authentication to the app: sign-in/sign-up via modal (no dedicated
`/sign-in`/`/sign-up` pages), a header account control, and an auth gate on the
`/news/[id]` details page that blurs the article body and the AI analysis sidebar for
signed-out visitors behind a "Sign in to view" overlay. The home page (`/`) stays fully
public. No database sync of Clerk users into Supabase — Clerk is only session/auth state,
there is no `users` table in the project's core table list.

## Skills read

- `.agents/skills/clerk/SKILL.md` (router) → routed to `clerk-setup` for install/wiring
  and `clerk-nextjs-patterns` for the Next.js 16 `proxy.ts` convention and
  `clerkMiddleware`/`auth()` usage.

## Existing code inspected

- `package.json` — no Clerk package installed yet; `next@16.3.2`, `react@19.2.8`, no
  `components.json` (no shadcn/ui installed, so no Clerk shadcn theme to apply).
- `.env.local` — already has `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` and `CLERK_SECRET_KEY`
  (dev keys). No `.env.example` exists yet in the repo.
- `app/layout.tsx` — Server Component, `<html><body><TopBar/><SiteHeader/><main>{children}</main><SiteFooter/></body></html>`.
- `components/layout/site-header.tsx` — Server Component with a static, non-functional
  "Login" button (`inline-flex rounded-md border border-text-primary px-3 py-2 text-body-sm
  font-medium text-text-primary sm:px-5`) and a "Subscribe" button next to it.
- `app/news/[id]/page.tsx` — Server Component (no `'use client'`), reads mock data via
  `getDetailArticle(id)` from `lib/mock-details.ts`. Per `003-news-details-page-ui.md`:
  "No Clerk auth guard on this route yet ... protecting `/news/[id]` is a separate future
  prompt" — this is that prompt.
- `components/details/bias-analysis-card.tsx`, `ai-summary-card.tsx`,
  `source-breakdown-card.tsx` — the three sidebar analysis cards, each
  `rounded-lg border border-border p-5`.
- `components/icons.tsx` — existing inline-SVG icon set (24×24 viewBox, `stroke="currentColor"`,
  `strokeWidth={2}`, round caps, `aria-hidden="true"`); no lock icon yet.
- `components/design-system/Button.tsx` — primary button style is
  `bg-text-primary text-bg-primary` (used as the reference for the overlay's Sign In button).
- `app/globals.css` — tokens used below: `--color-bg-primary: #ffffff`,
  `--color-border: #e5e7eb`, `--color-text-primary: #0d0d0f`,
  `--color-text-secondary: #6b7280`, `--radius-lg: 12px`, `--shadow-lg`.
- `node_modules/next/dist/docs/01-app/01-getting-started/16-proxy.md` and
  `.../03-api-reference/03-file-conventions/proxy.md` — confirmed for this installed
  Next 16.3.2: `middleware.ts` is renamed to `proxy.ts`; the exported function may be a
  default export or named `proxy`; `export const config = { matcher: [...] }` is unchanged.
  No `proxy.ts`/`middleware.ts` exists yet in this repo.
- No `app/api/`, no `lib/supabase/` exist yet — Supabase/Oxylabs/AI SDK work is out of
  scope for this prompt.

## Decisions and assumptions (agreed with user)

- **Route protection scope:** only `/news/[id]` is gated. The home page and everything
  else stay fully public. Gating is enforced at the page-content level (via `auth()` in
  the Server Component), not via `proxy.ts`/`auth.protect()` redirects — there is no
  dedicated sign-in page to redirect to, since sign-in is modal-only.
- **Sign-in/sign-up UI:** modal only (`<SignInButton mode="modal">`). No
  `app/sign-in/[[...sign-in]]` or `app/sign-up/[[...sign-up]]` routes are created.
- **No fixed post-auth redirect.** The modal returns the user to the page they were on;
  Clerk's `ClerkProvider` auto-refreshes the Next.js router on auth state changes, so the
  same Server Component re-renders in place once signed in — no navigation occurs.
- **No new env vars needed.** Because sign-in/up is modal-only with no forced redirect,
  `NEXT_PUBLIC_CLERK_SIGN_IN_URL`, `NEXT_PUBLIC_CLERK_SIGN_UP_URL`, and the
  `_*_FALLBACK_REDIRECT_URL` vars from the AGENTS.md env table are not set or used by this
  implementation. `.env.local` is not modified — the two existing keys are sufficient.
- **`.env.example` is created for the first time in this prompt**, documenting only the
  two Clerk vars that exist today. Rows for Supabase/Oxylabs/AI SDK vars are added by
  their own future prompts, not invented here.
- **Install manually, not via `clerk init`/`clerk link`.** The Clerk keys already exist in
  `.env.local`; the implementation session installs `@clerk/nextjs` with `npm install` and
  wires it up by hand rather than running interactive/CLI-login Clerk commands.
- **`@clerk/nextjs` current major (v7+)** — matches "default to current" for a new project
  per the `clerk` skill's version table.
- **News details gate covers the article body too** (not just the AI analysis): the
  Bias Distribution box and every body paragraph are blurred, in addition to the three
  sidebar cards (Bias Analysis, AI Summary, Source Breakdown). Only the breadcrumb, H1
  title, byline/action-icons row, and hero image + caption stay visible to signed-out
  visitors.
- **Related Stories and the newsletter banner are never gated** — both stay exactly where
  they render today, fully visible regardless of auth state.
- **Visual treatment: blur + overlay, not full removal.** The real DOM (blurred data) is
  what a signed-out user's browser receives — acceptable per user decision, since this
  page is still mock-data-only (no real Supabase analysis data exists yet to protect at
  this stage; this same gating pattern carries forward once section 20's real data lands).
- **Two independent lock panels**, not one overlay spanning the whole two-column grid: one
  over the left-column blurred block (bias box + body), one over the sidebar's blurred
  block. Simpler and avoids a single overlay having to center over two mismatched-height
  grid columns.
- **Locked content uses the native `inert` attribute** (supported by React 19) in addition
  to the blur, so blurred text is not keyboard-focusable, not selectable, and not exposed
  to assistive tech — the lock panel's own Sign In button is the only interactive element
  in that region.
- **No `'use client'` added to any first-party file.** `app/layout.tsx`,
  `components/layout/site-header.tsx`, `app/news/[id]/page.tsx`, and the new
  `components/details/locked-overlay.tsx` all stay Server Components; Clerk's
  `<ClerkProvider>`, `<SignedIn>`, `<SignedOut>`, `<SignInButton>`, and `<UserButton>` are
  pre-built Client Components that Next.js allows a Server Component to render directly.
- **Header:** the existing "Login" button's markup/classes are reused as the `<SignInButton
  mode="modal">` child (signed-out state); `<UserButton />` (default appearance, no
  size/theme customization) replaces it in the same position when signed in. The
  "Subscribe" button is untouched.
- **No org/billing/webhook features** — out of scope, not part of this build (AGENTS.md
  section 1 lists only "Clerk authentication").

## Files to create

| File | Purpose |
|------|---------|
| `proxy.ts` | Root-level Next.js 16 proxy file; installs `clerkMiddleware()` app-wide (no protected routes) |
| `.env.example` | First version of this file; documents the two Clerk env vars |
| `components/details/locked-overlay.tsx` | Shared lock-panel component (icon + copy + modal Sign In button) |

## Files to modify

| File | Change |
|------|--------|
| `package.json` / `package-lock.json` | Add `@clerk/nextjs` dependency |
| `app/layout.tsx` | Wrap the existing `<body>` content in `<ClerkProvider>` |
| `components/layout/site-header.tsx` | Replace the static "Login" button with `<SignedOut><SignInButton mode="modal">...</SignInButton></SignedOut>` + `<SignedIn><UserButton/></SignedIn>` |
| `app/news/[id]/page.tsx` | Read `auth()`; wrap the Bias Distribution box + body paragraphs, and the sidebar cards, each in a blurred+`inert` block with its own `LockedOverlay` when signed out |
| `components/icons.tsx` | Add `LockIcon` |

## Implementation requirements

### `proxy.ts` (project root, next to `app/`)

```ts
import { clerkMiddleware } from "@clerk/nextjs/server";

export default clerkMiddleware();

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};
```

No `auth.protect()` calls — this only makes `auth()` resolve correctly everywhere
downstream. Route-level gating happens in `app/news/[id]/page.tsx` instead.

### `.env.example`

```
# Clerk (see .agents/skills/clerk)
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=
CLERK_SECRET_KEY=
```

### `app/layout.tsx`

```tsx
import { ClerkProvider } from "@clerk/nextjs";
// ...existing imports unchanged

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${poppins.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        <ClerkProvider>
          <TopBar />
          <SiteHeader />
          <main className="flex-1">{children}</main>
          <SiteFooter />
        </ClerkProvider>
      </body>
    </html>
  );
}
```

### `components/layout/site-header.tsx`

Replace the existing:

```tsx
<button
  type="button"
  className="inline-flex rounded-md border border-text-primary px-3 py-2 text-body-sm font-medium text-text-primary sm:px-5"
>
  Login
</button>
```

with:

```tsx
import { SignedIn, SignedOut, SignInButton, UserButton } from "@clerk/nextjs";
// ...

<SignedOut>
  <SignInButton mode="modal">
    <button
      type="button"
      className="inline-flex rounded-md border border-text-primary px-3 py-2 text-body-sm font-medium text-text-primary sm:px-5"
    >
      Login
    </button>
  </SignInButton>
</SignedOut>
<SignedIn>
  <UserButton />
</SignedIn>
```

Everything else in the header (menu icon, nav links, Subscribe button) is unchanged.

### `components/icons.tsx` — add `LockIcon`

Follow the existing pattern exactly (`{...base}` spread, `className` prop,
`aria-hidden="true"`):

```tsx
export function LockIcon({ className }: IconProps) {
  return (
    <svg {...base} className={className} aria-hidden="true">
      <rect x="5" y="11" width="14" height="10" rx="2" />
      <path d="M8 11V7a4 4 0 0 1 8 0v4" />
    </svg>
  );
}
```

### `components/details/locked-overlay.tsx` (new)

```tsx
import { SignInButton } from "@clerk/nextjs";
import { LockIcon } from "@/components/icons";

export function LockedOverlay({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div className="absolute inset-x-0 top-8 z-10 flex justify-center px-4">
      <div className="w-full max-w-sm rounded-lg border border-border bg-bg-primary p-8 text-center shadow-lg">
        <LockIcon className="mx-auto h-8 w-8 text-text-secondary" />
        <p className="mt-4 text-h3 font-semibold text-text-primary">{title}</p>
        <p className="mt-2 text-body-sm text-text-secondary">{description}</p>
        <SignInButton mode="modal">
          <button
            type="button"
            className="mt-6 w-full rounded-md bg-text-primary px-6 py-2.5 text-body-sm font-medium text-bg-primary"
          >
            Sign In
          </button>
        </SignInButton>
      </div>
    </div>
  );
}
```

### `app/news/[id]/page.tsx`

Add the auth check and restructure the gated regions. Everything not shown below
(breadcrumb, title, byline/actions row, hero image/caption, Related Stories,
`<NewsletterBanner/>`) is unchanged from the current file.

```tsx
import { auth } from "@clerk/nextjs/server";
import { LockedOverlay } from "@/components/details/locked-overlay";
// ...existing imports unchanged

export default async function NewsDetailPage({ params }: PageProps<"/news/[id]">) {
  const { id } = await params;
  const article = getDetailArticle(id);
  if (!article) notFound();

  const { isAuthenticated } = await auth();
  const isLocked = !isAuthenticated;

  const related /* unchanged */ = /* ... */;

  return (
    <>
      <div className="mx-auto max-w-(--container-biasly) px-4 py-8 sm:px-6">
        <div className="lg:grid lg:grid-cols-[1fr_320px] lg:gap-8 xl:gap-12">
          <article className="min-w-0">
            {/* breadcrumb, h1, byline/actions row, hero figure — unchanged, always visible */}

            <div className="relative">
              <div
                className={isLocked ? "blur-sm select-none" : undefined}
                {...(isLocked ? { inert: true } : {})}
              >
                <div className="mb-8 rounded-lg border border-border p-4">
                  {/* Bias Distribution box — unchanged markup */}
                </div>

                {article.body.map((paragraph, i) => (
                  <p key={i} className="mb-5 text-body-lg leading-relaxed text-text-primary">
                    {paragraph}
                  </p>
                ))}
              </div>

              {isLocked && (
                <LockedOverlay
                  title="Sign in to read this article"
                  description="Create a free account to read the full article and see biasly's AI bias analysis."
                />
              )}
            </div>

            {related.length > 0 && (
              <section className="mt-10 border-t border-border pt-8">
                {/* Related Stories — unchanged, always visible */}
              </section>
            )}
          </article>

          <aside className="relative mt-8 lg:mt-0 lg:sticky lg:top-6 lg:self-start">
            <div
              className={isLocked ? "space-y-6 blur-sm select-none" : "space-y-6"}
              {...(isLocked ? { inert: true } : {})}
            >
              <BiasAnalysisCard /* unchanged props */ />
              <AiSummaryCard /* unchanged props */ />
              <SourceBreakdownCard /* unchanged props */ />
            </div>

            {isLocked && (
              <LockedOverlay
                title="Sign in to view the AI bias analysis"
                description="Create a free account to see biasly's sentiment, framing, and source breakdown for this article."
              />
            )}
          </aside>
        </div>
      </div>

      <NewsletterBanner />
    </>
  );
}
```

Notes:
- `aside`'s own `space-y-6` moves onto the new inner wrapper div (the `aside` element
  itself becomes `relative` and no longer needs `space-y-6` directly, since it now holds
  two children: the wrapper div and the conditional overlay).
- The `inert` attribute must actually be omitted (not `inert={false}`) when
  `isLocked` is false — use the conditional spread shown above rather than
  `inert={isLocked}`, to avoid React rendering a stray `inert="false"` attribute.
- `generateStaticParams` and `generateMetadata` are unchanged.

## Visual specification

- Lock panel: `rounded-lg border border-border bg-bg-primary p-8 shadow-lg`, centered
  horizontally, `max-w-sm`, positioned `absolute` `top-8` within its `relative` parent
  (near the top of the blurred block it covers, not vertically centered — the body block
  can be much taller than the viewport, so centering would push the CTA off-screen).
- Blur: Tailwind `blur-sm` on the gated wrapper div. If this reads as still too legible
  once real content is in place, a stronger `blur` is an acceptable adjustment during
  review — not a required pixel-exact value.
- Icon: `LockIcon` at `h-8 w-8 text-text-secondary`, centered above the heading.
- Heading: `text-h3 font-semibold text-text-primary`. Body copy: `text-body-sm
  text-text-secondary`. Button: full-width, `bg-text-primary text-bg-primary`, matching
  the existing primary button style from `components/design-system/Button.tsx`.
- Both lock panels use identical styling; only the `title`/`description` copy differs
  between the article-body panel and the sidebar panel.
- Responsive: at `< lg`, the article and sidebar stack (existing behavior unchanged), so
  the two lock panels stack too — one under the blurred body, one under the blurred
  sidebar block. No horizontal overflow at 320px–1920px.
- Header: `<UserButton/>` renders at its Clerk default size in the existing button's flex
  slot (`gap-2 sm:gap-3` row) — no custom sizing/appearance applied.

## Security requirements

- `CLERK_SECRET_KEY` is never referenced from a Client Component or sent to the browser —
  only used internally by `@clerk/nextjs/server` (`auth()`, `clerkMiddleware()`).
- The blurred content is real markup sent to the signed-out client (per the agreed
  blur-overlay approach) — acceptable now because it is static mock data with no real
  user or business data. Flag for re-confirmation once section 20 (real Supabase-backed
  analysis) lands, since blurring shifts from hiding placeholder text to hiding real
  scraped/analyzed content in the DOM.
- No new API routes, no service-role or admin-secret changes — this prompt only touches
  UI and the Clerk SDK wiring.

## Acceptance criteria

- [ ] `npm install` pulls in `@clerk/nextjs`; app builds and runs with no missing-package
      errors.
- [ ] Visiting any page with dev tools open shows no Clerk console errors about missing
      keys or missing `<ClerkProvider>`.
- [ ] Signed out, home page (`/`) renders exactly as before — fully public, no gating.
- [ ] Signed out, `/news/[id]` shows: breadcrumb, title, byline/actions, hero image +
      caption, all normally. Below that: the Bias Distribution box and every body
      paragraph are blurred with a "Sign in to read this article" lock panel; the sidebar
      cards are blurred with a "Sign in to view the AI bias analysis" lock panel. Related
      Stories and the newsletter banner render normally, not blurred.
- [ ] Blurred regions are not selectable (can't copy blurred text) and are skipped when
      tabbing through the page with the keyboard.
- [ ] Clicking "Login" in the header, or either lock panel's "Sign In" button, opens
      Clerk's modal sign-in/up flow (no navigation to a new URL).
- [ ] After completing sign-in in the modal, the header shows `<UserButton/>` instead of
      Login, and — if the user was on `/news/[id]` — that same page re-renders in place
      with both blurred regions unlocked, with no manual page refresh.
- [ ] Signed in, revisiting `/news/[id]` directly shows the full page unblurred
      immediately (no flash of locked content).
- [ ] Signing out via the `UserButton` menu re-locks `/news/[id]` on next render.
- [ ] `.env.example` exists with the two Clerk vars, both left blank (no real secret
      values committed).
- [ ] No TypeScript errors; no hydration errors in the browser console.

## Checks to run

```bash
npm run typecheck
npm run lint
npm run build
```

(`build` is required — `proxy.ts`, `app/layout.tsx`, and env/config are all changing.)

## Manual test steps

1. Confirm `.env.local` still has `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` and
   `CLERK_SECRET_KEY` set (already present).
2. Run `npm run dev`.
3. Open `http://localhost:3000` signed out — confirm the home page is unchanged and the
   header shows the "Login" button.
4. Click "Login" in the header — confirm Clerk's sign-in modal opens over the page (no
   URL change).
5. Close the modal. Click an article card to open `/news/[id]` — confirm the top of the
   page (breadcrumb/title/byline/hero image) renders normally, and below it the Bias
   Distribution box, body paragraphs, and the three sidebar cards are all blurred, each
   with its own "Sign in to..." lock panel.
6. Try to select/copy text inside a blurred paragraph, and try tabbing through the page
   with the keyboard — confirm the blurred content cannot be selected or focused.
7. Click "Sign In" on either lock panel, complete sign-up/sign-in in the modal — confirm
   the modal closes and, without a manual refresh, the same `/news/[id]` page now shows
   the full article body and all three sidebar cards unblurred, and the header now shows
   the `UserButton` avatar.
8. Reload `/news/[id]` directly while still signed in — confirm it loads fully unblurred
   immediately.
9. Open the `UserButton` menu and sign out — confirm the header reverts to "Login" and
   `/news/[id]` is blurred again on next visit.
10. Resize through 320px, 375px, 768px, 1024px, 1280px, 1920px on the gated `/news/[id]`
    page (signed out) — confirm no horizontal scroll and both lock panels stay readable
    and centered within their column.
11. Run the three checks in "Checks to run" and report their output.
