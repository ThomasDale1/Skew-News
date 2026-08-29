# 003 — News Details Page UI

## Task goal

Implement a **pixel-accurate** `/news/[id]` article details page from the attached
screenshot, using the design-system tokens from `001-design-system-theme.md` and the
home-page conventions from `002-home-page-ui.md`. Mock data only — no Supabase, no
Clerk. Layout: left main content column + right sticky sidebar on desktop, single
column on mobile, with the same full-breakpoint rigor as the home page (320px →
ultrawide).

This step also extends the home page's mock data from 12 to 18 articles (see
"Home page grid" below) so every card and every related-story link on the site
resolves to a real detail page — no `notFound()` results anywhere in this pass.

## Skills read

- No skill in the approved list (`clerk`, `supabase`, `web-scraper-api`, `ai-sdk`)
  applies — pure presentational UI with mock data, per AGENTS.md section 3.
- `node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/dynamic-routes.md`
  — confirmed for the installed Next 16.3.2: `params` is `Promise<{ id: string }>`,
  must `await params`, and the `PageProps<'/route'>` helper type is available for
  typing page props.

## Existing code inspected

- `app/page.tsx` — home grid using `mockArticles`, renders `<ArticleCard>`.
- `app/layout.tsx` — `TopBar + SiteHeader + <main>{children}</main> + SiteFooter`.
- `lib/types.ts` — `HomeArticle` (flat `left/center/right/sources` fields, no nested
  bias object).
- `lib/mock-articles.ts` — exports `mockArticles: HomeArticle[]`, 12 entries,
  `imageSeed` field (not `imageUrl`) used with `picsum.photos`.
- `components/article-card.tsx` — links to `/news/${article.id}` (route not built yet).
- `components/bias-meter.tsx` — `BiasMeter({ left, center, right })`, 3-segment bar,
  reused as-is for the inline "Bias Distribution" bar on the details page.
- `components/icons.tsx` — existing inline-SVG icon set (24×24 viewBox, stroke-based,
  `strokeWidth={2}`, round caps); needs three new icons.
- `components/layout/site-header.tsx`, `site-footer.tsx`, `top-bar.tsx`, `category-bar.tsx`
  — already in root layout / home page, no changes needed.
- `next.config.ts` — `picsum.photos` already allowed in `remotePatterns`.
- `app/globals.css` — full token set (colors, typography, spacing, radius, shadows,
  `--container-biasly: 1280px`) already defined, reused as-is.
- No `app/news/`, no `lib/supabase/`, no Clerk/`proxy.ts` exist yet in this repo.

## Decisions and assumptions (agreed with user)

- **Mock data only.** No Supabase reads at this step — matches the project's current
  stage (only steps 001/002 have shipped).
- **All 18 articles get full detail pages** (the original 12 + 6 new Iran/Trump-themed
  ones described below) — no dead links and no `notFound()` results in this pass. The
  route's `notFound()` path still exists in code (for truly unknown ids typed into the
  URL) but every id reachable from the UI resolves.
- **6 new mock articles added to `mockArticles`** for the screenshot's "Related Stories"
  content (Iran/nuclear-diplomacy themed). They appear on the home grid too (12 → 18
  cards) per user decision.
- **Byline format:** `By {author} · {publishedDate} · {readTime}` (middle dot, matching
  the existing breadcrumb style).
- **`trump-iran-peace-proposal` is authored to pixel-match the screenshot exactly**
  (byline, 8 body paragraphs, bias distribution, sidebar Bias Analysis / AI Summary /
  Source Breakdown content, 6 related stories). One factual correction to the screenshot
  source text: "Netanyaku" → "Netanyahu" (spelling fix, not a content change).
- **The other 17 articles (11 pre-existing + 6 new) get lighter, rule-generated content**
  rather than hand-transcribed screenshot text (none of them appear in the screenshot) —
  exact metadata (title/category/location/date/read time/bias/image) is specified below;
  body/summary/source-list prose follows a stated authoring rule (same latitude already
  used in `002-home-page-ui.md`, which invented 11 of 12 card titles/content beyond the
  one screenshot-shown card).
- **`author` for all 17 non-hero articles is `"Staff Reporter"`** (no invented byline
  names beyond the screenshot's "David Morgan").
- **Action buttons are static/non-functional:** Save (bookmark), Share, More (···),
  "How We Analyze Bias", "Provide Feedback", "View All Sources", and the newsletter
  signup. No `'use client'` anywhere on this page — every element is inert markup with
  no handlers (plain `<button type="button">` with no `onClick`; the newsletter signup
  is a plain `<div>`, not a `<form>`, so there is no native GET-submit page reload).
- The ⓘ icons next to card headers are static (no tooltip/popover behavior).
- No Clerk auth guard on this route yet — Clerk isn't set up in the live project;
  protecting `/news/[id]` is a separate future prompt.
- `generateStaticParams` pre-renders all 18 ids.

## New types (extend `lib/types.ts`)

```ts
export type SourceEntry = {
  name: string;
  bias: "left" | "center" | "right";
};

export type RelatedStory = {
  id: string;
  category: string;
  location: string;
  title: string;
  imageSeed: string;
  publishedDate: string; // e.g. "May 29, 2026"
  readTime: string; // e.g. "8 min read"
};

export type DetailArticle = {
  id: string;
  category: string;
  location: string;
  title: string;
  author: string;
  publishedDate: string;
  readTime: string;
  imageSeed: string;
  imageCaption: string;
  left: number;
  center: number;
  right: number;
  sources: number;
  body: string[]; // paragraphs
  overallBiasLabel: "left" | "center" | "right";
  overallBiasPercent: number;
  summary: string[]; // AI Summary bullets
  summaryDate: string; // e.g. "Generated May 31, 2026"
  summaryReadTime: string; // e.g. "3 min read"
  sourceList: SourceEntry[]; // Source Breakdown "Top Sources"
  relatedIds: string[];
};
```

`overallBiasLabel`/`overallBiasPercent` are always derived from whichever of
`left`/`center`/`right` is highest for that article (e.g. trump-iran: 20/31/49 →
`{ label: "right", percent: 49 }`).

## Home page grid: 6 new mock articles

Add these to `mockArticles` in `lib/mock-articles.ts` (appended after the existing 12,
so the home grid becomes 18 cards). Bias/source values below are original (not shown in
the screenshot's card grid, since these ids weren't part of the original 12):

| id | category | location | title | imageSeed | left/center/right | sources |
|---|---|---|---|---|---|---|
| `iran-will-not-negotiate-maximum-pressure` | World | Middle East | Iran Says It Will Not Negotiate Under 'Maximum Pressure' | biasly-13 | 35/30/35 | 9 |
| `bipartisan-group-urges-diplomacy-iran` | Politics | United States | Bipartisan Group Urges Diplomacy With Iran | biasly-14 | 30/50/20 | 6 |
| `us-sanctions-iranian-entities-nuclear` | Politics | United States | US Sanctions More Iranian Entities Over Nuclear Program | biasly-15 | 15/30/55 | 8 |
| `iran-nuclear-deal-2015-explainer` | Science | Nuclear Policy | What's in the 2015 Iran Nuclear Deal? | biasly-16 | 25/55/20 | 5 |
| `oman-hosts-us-iran-nuclear-talks` | World | Middle East | Oman Hosts Another Round of US-Iran Nuclear Talks | biasly-17 | 20/45/35 | 7 |
| `israel-red-line-iranian-nuclear-program` | World | Middle East | Israel Reaffirms Red Line Over Iranian Nuclear Program | biasly-18 | 15/25/60 | 10 |

## New file: `lib/mock-details.ts`

Exports `mockDetailArticles: Record<string, DetailArticle>` (18 entries) and
`getDetailArticle(id: string): DetailArticle | undefined`.

### Entry 1 of 18 — `trump-iran-peace-proposal` (exact, screenshot-matched)

```
category: "Politics", location: "United States"
author: "David Morgan", publishedDate: "May 31, 2026", readTime: "12 min read"
imageSeed: "biasly-01" (same as home card)
imageCaption: "President Donald Trump in the Cabinet Room at the White House,
  Washington, D.C., May 30, 2026. Photo: Andrew Harnik/Getty Images"
left: 20, center: 31, right: 49, sources: 12
overallBiasLabel: "right", overallBiasPercent: 49
```

`body` (8 paragraphs, verbatim from the screenshot except the Netanyahu spelling fix):

1. "The Trump administration has sent Iran a revised nuclear deal proposal that includes tougher terms on uranium enrichment and stronger verification measures, according to a report published Saturday."
2. "The new proposal, delivered through intermediaries in Oman, requires Iran to halt all uranium enrichment on its soil and ship its stockpile of enriched uranium out of the country. It also demands unrestricted access for international inspectors to all Iranian nuclear facilities, including military sites."
3. "\"This is a take-it-or-leave-it proposal,\" a senior administration official told the Wall Street Journal. \"The President wants a deal, but he will not accept a weak agreement that puts America or our allies at risk.\""
4. "Iran has not yet officially responded to the proposal. However, Iranian Foreign Minister Hossein Amir-Abdollahian said last week that any deal must respect Iran's right to peaceful nuclear energy and include the lifting of all U.S. sanctions."
5. "The revised proposal comes after several rounds of indirect talks between U.S. and Iranian officials failed to produce a breakthrough. The Trump administration has warned that if diplomacy fails, it is prepared to take other action to prevent Iran from obtaining a nuclear weapon."
6. "European allies have urged both sides to continue negotiations. \"We believe diplomacy is still the best path forward,\" said a spokesperson for the EU's foreign policy chief."
7. "Israel, which has long opposed the 2015 nuclear deal with Iran, praised the Trump administration's tougher stance. \"This is the kind of leadership that was missing in the past,\" said Israeli Prime Minister Benjamin Netanyahu in a statement."
8. "The fate of the proposal now rests with Iran, as global attention remains focused on whether a new nuclear agreement can be reached—or if tensions will escalate further."

`summary` (5 bullets), `summaryDate: "Generated May 31, 2026"`, `summaryReadTime: "3 min read"`:

1. "The Trump administration has sent Iran a revised nuclear deal proposal with tougher terms, including a complete halt to uranium enrichment and the removal of enriched uranium stockpiles."
2. "The proposal also demands unrestricted inspector access to all nuclear sites, including military facilities."
3. "Iran has not responded officially but says any deal must respect its right to peaceful nuclear energy and include sanctions relief."
4. "The U.S. warns it is prepared to take other action if diplomacy fails, while European allies urge continued negotiations."
5. "Israel supports the tougher stance, praising the administration's determination to prevent Iran from acquiring nuclear weapons."

`sourceList` (8 entries, exact from screenshot):

```
Fox News → right
The Wall Street Journal → center
Reuters → center
BBC → center
CNN → left
The New York Times → center
The Washington Post → center
Newsmax → right
```

`relatedIds`: all 6 new Iran-cluster ids, in this order:
`["iran-will-not-negotiate-maximum-pressure", "bipartisan-group-urges-diplomacy-iran", "us-sanctions-iranian-entities-nuclear", "iran-nuclear-deal-2015-explainer", "oman-hosts-us-iran-nuclear-talks", "israel-red-line-iranian-nuclear-program"]`
(this is the only article showing 6 related stories, matching the screenshot's 2×3 grid).

### Entries 2–18 — metadata table + content-authoring rule

Exact metadata for the other 17 articles (11 pre-existing + 6 new Iran-cluster):

| id | publishedDate | readTime |
|---|---|---|
| `grapes-superfood-research` | May 30, 2026 | 6 min read |
| `cern-physics-standard-model` | May 29, 2026 | 7 min read |
| `brooklyn-rivera-dies-nicaragua` | May 28, 2026 | 5 min read |
| `un-security-council-lebanon` | May 30, 2026 | 6 min read |
| `oil-prices-opec-output` | May 29, 2026 | 4 min read |
| `spacex-starship-test-flight` | May 27, 2026 | 6 min read |
| `apple-ai-features` | May 26, 2026 | 5 min read |
| `2025-hottest-years-eu-climate` | May 25, 2026 | 6 min read |
| `fed-holds-rates-steady` | May 24, 2026 | 7 min read |
| `real-madrid-champions-league` | May 23, 2026 | 5 min read |
| `wildfires-evacuate-western-canada` | May 22, 2026 | 6 min read |
| `iran-will-not-negotiate-maximum-pressure` | May 29, 2026 | 8 min read |
| `bipartisan-group-urges-diplomacy-iran` | May 26, 2026 | 5 min read |
| `us-sanctions-iranian-entities-nuclear` | May 28, 2026 | 6 min read |
| `iran-nuclear-deal-2015-explainer` | May 25, 2026 | 10 min read |
| `oman-hosts-us-iran-nuclear-talks` | May 27, 2026 | 7 min read |
| `israel-red-line-iranian-nuclear-program` | May 24, 2026 | 6 min read |

For all 17: `author: "Staff Reporter"`, `imageSeed` = same seed as their `mockArticles`
entry, `imageCaption` = the article's own `title`, `left`/`center`/`right`/`sources` =
the values already in `mockArticles` (see table above for the 6 new ones; reuse existing
values for the 11 pre-existing ones), `overallBiasLabel`/`overallBiasPercent` derived
per the rule above, `summaryDate` = same as `publishedDate`, `summaryReadTime`: fixed
`"2 min read"`.

**Body content-authoring rule:** write 4 placeholder paragraphs (2–4 sentences each) of
plausible journalistic-style text consistent with the article's existing `title` and
`category`. This is non-factual mock content (same latitude already used for 11 of the
12 home-page article titles in `002-home-page-ui.md`) — invented text is expected and
does not need sign-off per paragraph.

**Summary content-authoring rule:** write 3 concise AI-summary bullets that plausibly
restate the headline.

**Source-list generation rule** (deterministic, so implementers don't have to invent
outlet names freely): use this fixed 12-outlet pool with fixed bias labels —

```
center: Reuters, Associated Press, BBC, The Wall Street Journal, Bloomberg
left:   NPR, The New York Times, The Guardian, CNN
right:  Fox News, Newsmax, New York Post
```

For each article, pick 4 outlets whose bias mix roughly mirrors that article's
`left`/`center`/`right` split (round each percentage to the nearest quarter of 4, e.g.
54% left / 28% center / 18% right → 2 left, 1 center, 1 right outlets). Select outlets
from the matching bias group in fixed pool order, rotating the starting index by the
article's position in `mockArticles` so consecutive articles don't repeat an identical
source list.

**`relatedIds` rule:**
- The 6 Iran-cluster articles: relate to each other. For each, list the other 5
  Iran-cluster ids in their table order, excluding self, capped at the first 4 —
  and always include `trump-iran-peace-proposal` as one of the 4 (drop the table's 4th
  entry if needed to make room). This keeps the Iran cluster and the hero article
  cross-linked.
- The 11 pre-existing articles: relate only within the original 12-article pool (never
  pull in the Iran-cluster ids, which are thematically unrelated to e.g. grapes or
  CERN). For each, pick the next 4 ids that follow it in the original `mockArticles`
  order (indices 0–11), wrapping around, excluding itself.

## Files to create

| File | Purpose |
|------|---------|
| `app/news/[id]/page.tsx` | Route page — async params, `notFound()`, two-column layout |
| `lib/mock-details.ts` | `mockDetailArticles` + `getDetailArticle(id)` |
| `components/details/bias-analysis-card.tsx` | Right sidebar "Bias Analysis" card |
| `components/details/ai-summary-card.tsx` | Right sidebar "AI Summary" card |
| `components/details/source-breakdown-card.tsx` | Right sidebar "Source Breakdown" card |
| `components/details/related-story-card.tsx` | Compact horizontal story card |
| `components/newsletter-banner.tsx` | "Stay Informed. Stay Balanced." CTA section |

## Files to modify

| File | Change |
|------|--------|
| `lib/types.ts` | Add `SourceEntry`, `RelatedStory`, `DetailArticle` |
| `lib/mock-articles.ts` | Append the 6 new Iran-cluster `HomeArticle` entries |
| `components/icons.tsx` | Add `BookmarkIcon`, `ShareIcon`, `MoreHorizontalIcon` |

## Implementation requirements

### `app/news/[id]/page.tsx`

```tsx
// Server Component, no 'use client'
export async function generateStaticParams() {
  return Object.keys(mockDetailArticles).map((id) => ({ id }));
}

export async function generateMetadata({ params }: PageProps<"/news/[id]">) {
  const { id } = await params;
  const article = getDetailArticle(id);
  return { title: article ? `${article.title} | biasly` : "biasly" };
}

export default async function NewsDetailPage({ params }: PageProps<"/news/[id]">) {
  const { id } = await params;
  const article = getDetailArticle(id);
  if (!article) notFound();
  // render layout
}
```

**Layout structure (desktop: side-by-side, mobile: stacked):**

```
<div class="mx-auto max-w-(--container-biasly) px-4 sm:px-6 py-8">
  <div class="lg:grid lg:grid-cols-[1fr_320px] lg:gap-8 xl:gap-12">
    <!-- LEFT: article content -->
    <article>
      breadcrumb · title · author meta · action buttons
      hero image (figure)
      bias distribution bar
      body paragraphs
      related stories section
    </article>

    <!-- RIGHT: sidebar (sticky) -->
    <aside class="mt-8 space-y-6 lg:mt-0 lg:sticky lg:top-6 lg:self-start">
      <BiasAnalysisCard ... />
      <AiSummaryCard ... />
      <SourceBreakdownCard ... />
    </aside>
  </div>
</div>

<NewsletterBanner />
```

### Breadcrumb
```
<p class="text-body-sm">
  <span class="text-text-primary">{category}</span>
  <span class="text-text-secondary"> · {location}</span>
</p>
```

### Title
`<h1 class="mt-2 mb-4 text-h1 font-bold leading-tight text-text-primary">`

### Author meta + actions row
```
<div class="mb-6 flex items-center justify-between gap-4 border-b border-border pb-4">
  <p class="text-body-sm text-text-secondary">
    By {author} · {publishedDate} · {readTime}
  </p>
  <div class="flex items-center gap-3 text-text-secondary">
    <button type="button" aria-label="Save"><BookmarkIcon className="h-5 w-5" /></button>
    <button type="button" aria-label="Share"><ShareIcon className="h-5 w-5" /></button>
    <button type="button" aria-label="More"><MoreHorizontalIcon className="h-5 w-5" /></button>
  </div>
</div>
```

### Hero image
```
<figure class="mb-6">
  <div class="relative aspect-video w-full overflow-hidden rounded-lg bg-surface">
    <Image
      src={`https://picsum.photos/seed/${article.imageSeed}/1200/700`}
      alt="" fill priority
      className="object-cover"
      sizes="(min-width: 1024px) 66vw, 100vw"
    />
  </div>
  <figcaption class="mt-2 text-caption text-text-secondary">{imageCaption}</figcaption>
</figure>
```

### Bias Distribution (below hero)
```
<div class="mb-8 rounded-lg border border-border p-4">
  <p class="mb-3 flex items-center gap-1.5 text-body-sm font-medium text-text-primary">
    Bias Distribution <InfoIcon className="h-4 w-4 text-text-secondary" />
  </p>
  <BiasMeter left={article.left} center={article.center} right={article.right} />
  <p class="mt-2 text-caption text-text-secondary">{article.sources} sources</p>
</div>
```

### Body paragraphs
```tsx
{article.body.map((para, i) => (
  <p key={i} class="mb-5 text-body-lg leading-relaxed text-text-primary">{para}</p>
))}
```

### Related Stories section
```
<section class="mt-10 border-t border-border pt-8">
  <h2 class="mb-5 text-h3 font-semibold text-text-primary">Related Stories</h2>
  <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
    {related.map((story) => <RelatedStoryCard key={story.id} story={story} />)}
  </div>
</section>
```
`related` = `article.relatedIds.map(getDetailArticle).filter(non-null)` mapped down to
the `RelatedStory` shape (id, category, location, title, imageSeed, publishedDate,
readTime).

### `components/details/related-story-card.tsx`

Horizontal card: small square thumbnail left (~80px), text right.
```
<Link href={`/news/${story.id}`} class="flex gap-3">
  <div class="relative h-20 w-20 shrink-0 overflow-hidden rounded-md bg-surface">
    <Image src={picsum(story.imageSeed, 200, 200)} alt="" fill class="object-cover" sizes="80px" />
  </div>
  <div class="flex flex-col justify-center gap-1 min-w-0">
    <p class="text-caption text-text-secondary truncate">{category} · {location}</p>
    <p class="text-body-sm font-semibold text-text-primary line-clamp-2">{title}</p>
    <p class="text-caption text-text-secondary">{publishedDate} · {readTime}</p>
  </div>
</Link>
```

### `components/details/bias-analysis-card.tsx`
```
<div class="space-y-4 rounded-lg border border-border p-5">
  header: "Bias Analysis" + InfoIcon (right)
  "Overall Bias" (text-body-sm text-text-secondary)
  "{Label} {percent}%" — text-h2 font-bold, colored:
    left → text-bias-left, right → text-bias-right, center → text-text-primary
  "Based on {sources} balanced sources" (text-caption text-text-secondary)

  <hr class="border-border" />

  bias bar row × 3 (Left/Center/Right)

  <button type="button" class="w-full rounded-md border border-border py-2.5 text-body-sm font-medium text-text-primary">
    How We Analyze Bias
  </button>
</div>
```

Bias bar row pattern (Left/Center/Right):
```
<div class="flex items-center gap-3">
  <span class="w-12 text-body-sm text-text-secondary">{Label}</span>
  <div class="h-2 flex-1 overflow-hidden rounded-full bg-surface">
    <div class="h-full rounded-full bg-bias-{left|center|right}" style={{ width: `${pct}%` }} />
  </div>
  <span class="w-8 text-right text-body-sm font-medium text-text-primary">{pct}%</span>
</div>
```

### `components/details/ai-summary-card.tsx`
```
<div class="space-y-4 rounded-lg border border-border p-5">
  header: "AI Summary" + InfoIcon
  "{summaryDate} · {summaryReadTime}" (text-caption text-text-secondary)

  <ul class="list-disc space-y-3 pl-4 text-body-sm text-text-primary">
    {summary.map((point, i) => <li key={i}>{point}</li>)}
  </ul>

  <p class="text-caption text-text-secondary">AI summaries can make mistakes.</p>
  <button type="button" class="w-full rounded-md border border-border py-2.5 text-body-sm font-medium text-text-primary">
    Provide Feedback
  </button>
</div>
```

### `components/details/source-breakdown-card.tsx`
```
<div class="space-y-4 rounded-lg border border-border p-5">
  header: "Source Breakdown" + InfoIcon
  "{sources} Total Sources" (text-body-sm text-text-secondary)

  count bar row × 3 (Left/Center/Right), same bar pattern as BiasAnalysisCard but
  right-hand label reads "{count} ({pct}%)" — count = round(sources * pct / 100)

  <hr class="border-border" />

  "Top Sources" (text-body-sm font-medium text-text-primary)
  <ul class="space-y-2">
    {sourceList.map((s) => (
      <li class="flex items-center justify-between text-body-sm">
        <span class="text-text-primary">{s.name}</span>
        <span class={
          s.bias === "left" ? "text-bias-left" :
          s.bias === "right" ? "text-bias-right" : "text-text-secondary"
        }>
          {capitalize(s.bias)}
        </span>
      </li>
    ))}
  </ul>

  <button type="button" class="w-full rounded-md border border-border py-2.5 text-body-sm font-medium text-text-primary">
    View All Sources
  </button>
</div>
```
Note: the source list row is plain colored text (name left, bias label right), **not**
a filled pill/chip — matches the screenshot exactly.

### `components/newsletter-banner.tsx`
```
<section class="bg-text-primary px-4 py-12 text-white">
  <div class="mx-auto flex max-w-(--container-biasly) flex-col items-center justify-between gap-6 sm:flex-row sm:gap-10">
    <div>
      <h2 class="text-h3 font-bold">Stay Informed. Stay Balanced.</h2>
      <p class="mt-1 text-body-sm text-white/70">
        Get the top stories and bias analysis delivered to your inbox.
      </p>
    </div>
    <div class="flex w-full max-w-sm items-center gap-2">
      <input
        type="email" placeholder="Enter your email"
        class="flex-1 rounded-md border border-white/20 bg-white/10 px-4 py-2.5 text-body-sm text-white placeholder:text-white/50 focus:outline-none focus:ring-2 focus:ring-white/30"
      />
      <button type="button" class="shrink-0 rounded-md bg-white px-5 py-2.5 text-body-sm font-semibold text-text-primary">
        Subscribe
      </button>
    </div>
  </div>
</section>
```
No `<form>` element (avoids a native GET-submit reload); this is a static visual
placeholder only, rendered above `<SiteFooter />` inside the page (not in the root
layout).

### New icons in `components/icons.tsx`

Follow the existing pattern exactly (`{...base}` spread, `className` prop, `aria-hidden="true"`):
- `BookmarkIcon` — bookmark outline (`<path d="M6 4h12v16l-6-4-6 4V4Z" />`)
- `ShareIcon` — share/upload arrow (circle nodes + connecting lines, matching the
  screenshot's share glyph)
- `MoreHorizontalIcon` — three horizontal dots (`<circle>` × 3 at cx 6/12/18, cy 12,
  r 1.5, `fill="currentColor"` `stroke="none"` for the dots only)

## Visual specification (from screenshot)

### Colors
- Overall bias label "Right 49%" → `text-bias-right` (#1d4ed8), bold, `text-h2` (24px)
- Left bias bar → `bg-bias-left` (#b42318, red)
- Center bias bar → `bg-bias-center` (#e5e7eb, gray)
- Right bias bar → `bg-bias-right` (#1d4ed8, blue)
- Source list bias label text → red/gray/blue by side (no chip background)
- Newsletter bg → `bg-text-primary` (#0d0d0f, same as site footer)

### Typography
- H1 title: `text-h1 font-bold` (32px)
- Section headings ("Related Stories", card titles): `text-h3 font-semibold` (20px)
- Body paragraphs: `text-body-lg` (16px, line-height 1.6)
- Author/meta text: `text-body-sm text-text-secondary`
- Card supporting text: `text-body-sm`
- Caption / source list: `text-caption` (11px)

### Spacing
- Page horizontal padding: `px-4 sm:px-6`, vertical: `py-8`
- Gap between main and sidebar: `gap-8 xl:gap-12`
- Card internal padding: `p-5`
- Paragraph spacing: `mb-5`

### Sidebar
- Width: `320px` fixed column on `lg+`
- Sticky: `lg:sticky lg:top-6 lg:self-start`
- Cards separated by `space-y-6`
- Mobile: renders below article body, full width

### Responsiveness
- `< lg` (< 1024px): single column — article then sidebar stacked
- `lg+` (≥ 1024px): two-column grid `[1fr_320px]`
- Related stories: `grid-cols-1 sm:grid-cols-2`
- No element may force horizontal scrolling at 320px, 375px, 768px, 1024px, 1280px, or
  ultrawide (e.g. 1920px) — same sweep as `002-home-page-ui.md`.

## Security requirements

- This page is UI/mock-only — no server secrets, no API calls, no user mutations.
- No `'use client'` anywhere on this page or its components.
- The newsletter signup and all sidebar buttons are inert markup (no `onClick`, no
  `<form>` submission) — purely visual per user decision.

## Acceptance criteria

- [ ] `http://localhost:3000/news/trump-iran-peace-proposal` renders the full details
      page matching the screenshot: breadcrumb, H1, byline + action icons, hero image +
      caption, bias distribution bar, 8 body paragraphs, 6 related stories, sidebar
      (Bias Analysis "Right 49%", AI Summary 5 bullets, Source Breakdown 8 sources),
      newsletter banner above the footer.
- [ ] All 18 mock ids (12 original + 6 new Iran-cluster) resolve to a real detail page —
      no `notFound()` triggered by any in-app link.
- [ ] Home page (`/`) shows 18 cards (12 original + 6 new Iran-cluster) in the existing
      responsive grid.
- [ ] Sidebar is sticky on desktop and stacks below the article on mobile.
- [ ] `BiasMeter` (existing component) is reused for the inline "Bias Distribution" bar.
- [ ] Source Breakdown "Top Sources" rows are plain colored text (no chip/pill
      background), colored red/gray/blue by bias.
- [ ] Related story cards link to `/news/{id}` and every linked id resolves.
- [ ] `http://localhost:3000/news/not-a-real-id` still calls `notFound()` (Next 404 page).
- [ ] No TypeScript errors; no hydration errors in the browser console.
- [ ] `next/image` used for all images; `priority` on the hero image only.
- [ ] No horizontal overflow at 320px, 375px, 768px, 1024px, 1280px, 1920px.

## Checks to run

```bash
npx tsc --noEmit
npm run lint
npm run build
```

## Manual test steps

1. Run `npm run dev`.
2. Open `http://localhost:3000` — confirm 18 cards render (up from 12).
3. Click the "Trump Sends Iran Revised Peace Proposal..." card — verify you reach
   `/news/trump-iran-peace-proposal` and it matches the screenshot section-by-section:
   breadcrumb → title → byline/actions → hero image+caption → bias distribution bar →
   8 paragraphs → 6 related stories → sidebar cards → newsletter banner.
4. Click each of the 6 related-story cards on that page — verify each opens a real
   detail page (no 404).
5. From the home page, click each of the 6 new Iran-cluster cards directly — verify
   each opens a real detail page with its own bias analysis / AI summary / source
   breakdown / 4 related stories.
6. Click a handful of the 11 pre-existing article cards (e.g. grapes, CERN, SpaceX) —
   verify each now opens a real detail page instead of 404ing.
7. Resize to desktop (≥ 1024px): confirm sidebar appears to the right, sticky while
   scrolling the article body.
8. Resize through 320px, 375px, 768px, 1024px, 1280px, 1920px: confirm no horizontal
   scrollbar and no clipped/overlapping elements at any width; sidebar stacks below
   the article below `lg`.
9. Open `http://localhost:3000/news/not-a-real-id` — verify the Next.js 404 page.
10. Confirm no console errors (missing image host, hydration mismatch, etc.).
