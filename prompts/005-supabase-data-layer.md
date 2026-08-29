# 005 — Supabase Database and Data Access

## Task goal

Stand up the Supabase database layer for Skew News: the core `sources`, `articles`,
`article_analyses`, and `logs` tables (`supabase/schema.sql`, applied manually by the user
in the Supabase Dashboard SQL Editor — this prompt does not run SQL against the live
project), a server-only typed data-access layer (`lib/supabase/`), and wiring of the home
page and news details page to that real data in place of the current mock data files.
`oxylabs_schedules` / `oxylabs_schedule_runs` and the pgvector `embedding` column are
explicitly out of scope (sections 18 and 20 — future prompts).

## Skills read

- `.agents/skills/supabase/SKILL.md` — RLS/security checklist (enable RLS on every table
  in `public`, no `SECURITY DEFINER`, service-role key never in browser code), the
  declarative-vs-imperative schema note (this project uses neither — see decisions below),
  and general Supabase conventions.

## Existing code inspected

- `package.json` — no `@supabase/supabase-js` installed yet. `@clerk/nextjs` already
  present (004 is implemented).
- `.env.local` — `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`,
  `SUPABASE_SERVICE_ROLE_KEY` already populated with a real Supabase project's values (a
  project already exists; only checked that the values are non-empty, not their contents).
- `.env.example` — currently only has the two Clerk vars.
- No `supabase/` directory, no `lib/supabase/` directory exist yet.
- `lib/types.ts`, `lib/mock-articles.ts`, `lib/mock-details.ts` — the current mock data
  models a **cross-outlet aggregate story** (one "article" = one story covered by N
  outlets, with a `sources` count and a `sourceList` of different outlets each tagged
  left/center/right). This does not match AGENTS.md section 7's real schema, which is one
  row per single scraped article from a single source, analyzed on its own. Resolved in
  "Decisions" below.
- `app/page.tsx` — Server Component, loops `mockArticles` into `<ArticleCard>` inside a
  `grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3`, no pagination.
- `app/news/[id]/page.tsx` — Server Component, already reads `auth()` from Clerk (004) and
  gates the body + sidebar behind `<LockedOverlay>` when signed out. Uses
  `generateStaticParams` (enumerates `Object.keys(mockDetailArticles)`) and
  `generateMetadata`, both synchronous over mock data today.
- `components/article-card.tsx` — image built from `imageSeed` via
  `https://picsum.photos/seed/${article.imageSeed}/800/500`; shows category/location,
  title, `<BiasMeter>`, and an "{N} sources" line.
- `components/bias-meter.tsx` — pure `left`/`center`/`right` percent bars, unchanged by
  this prompt.
- `components/category-bar.tsx` — static hardcoded chip list, not wired to any data source
  or filtering today; unchanged by this prompt.
- `components/details/bias-analysis-card.tsx` — `biasLabelColor`/`biasBarColor` maps only
  have `left`/`center`/`right` keys; shows "Based on {sources} balanced sources" under the
  overall label.
- `components/details/ai-summary-card.tsx` — renders `summary: string[]` as a bulleted
  `<ul>`, plus a fabricated `summaryReadTime`.
- `components/details/source-breakdown-card.tsx` — renders a `sources` total, three
  `CountBarRow`s computed as `Math.round((sources * percent) / 100)`, and a `sourceList`
  of `{name, bias}`.
- `components/details/related-story-card.tsx` — thumbnail + title + category/location +
  date/readTime; kept as-is, just fed real data.
- `app/globals.css` — design tokens confirmed: `--color-bias-left: #b42318`,
  `--color-bias-center: #e5e7eb`, `--color-bias-right: #1d4ed8`, `--color-text-secondary:
  #6b7280`, `--color-border: #e5e7eb`, `--radius-lg: 12px`, spacing/typography scale as
  documented in the file. No token exists yet for a 5th ("mixed") bias state.
- `next.config.ts` — `images.remotePatterns` already allows `picsum.photos`; seed
  `image_url` values reuse that host so no config change is needed.
- `prompts/001-004` — confirmed naming convention, prior visual tokens, and that 004
  (Clerk) is implemented and this prompt builds on top of its gating logic unchanged.

## Decisions and assumptions (agreed with user)

- **Table scope:** only `sources`, `articles`, `article_analyses`, `logs` in this prompt.
  `oxylabs_schedules`/`oxylabs_schedule_runs` are deferred to the Oxylabs Scheduler prompt,
  since their columns depend on the live Oxylabs Scheduler API docs fetched at that time.
- **Schema application is manual:** `supabase/schema.sql` is one hand-authored SQL file
  representing the full current schema, run by the user directly in the Supabase Dashboard
  → SQL Editor. No Supabase CLI, no `supabase/migrations/`, no declarative
  `supabase/schemas/` directory. This implementation session does not execute SQL against
  the live project.
- **Access model — service role only, everywhere:** a single server-only Supabase client
  (`lib/supabase/client.ts`, guarded with the `server-only` package) authenticated with
  `SUPABASE_SERVICE_ROLE_KEY`, used by every Server Component and future route handler. No
  anon-key client is created anywhere in the app. RLS is still enabled on all four tables
  (security checklist requirement for any exposed-schema table), with **no policies
  created** — `anon`/`authenticated` get zero access by default; `service_role` bypasses
  RLS entirely, which is sufficient since nothing else ever queries these tables.
- **UI is wired to real data now**, replacing `lib/mock-articles.ts` and
  `lib/mock-details.ts`, which are deleted.
- **Cross-outlet aggregate concepts are dropped**, since the real schema has one article
  per single source:
  - No more "{N} sources" count anywhere. `ArticleCard` shows the article's own single
    source name instead.
  - `source-breakdown-card.tsx` is renamed to `related-coverage-card.tsx`
    (`RelatedCoverageCard`) and repurposed: instead of a breakdown of outlets covering one
    story, it lists other recent articles in the same category, each with its own source
    name and its own `bias_label` — reusing the same category-based query as the "Related
    Stories" section below the article body. **Known interim overlap:** until pgvector
    similarity (section 20, future prompt) replaces the category-based query, the sidebar
    "Related Coverage" list and the "Related Stories" section can show the same articles.
    This is accepted as a temporary limitation, not something to solve here.
  - `AiSummaryCard` renders `article_analyses.summary` as a single paragraph (schema has
    one `text` column, not an array). The fabricated `summaryReadTime` metric is dropped;
    the metadata line shows the article's published date only.
- **`category`/`location` columns are added** to `articles` (nullable `text`), extending
  AGENTS.md section 7's column list, specifically to preserve the existing category/
  location badge in the UI. Both are `NULL` for all seed rows in this prompt — no
  categorization feature exists yet; a future prompt decides how these get populated from
  real scraping/analysis.
- **`author` and the fabricated `readTime` stat are dropped entirely** from the details
  page byline (`By {author} · {date} · {readTime}` → `{sourceName} · {publishedDate}`),
  since AGENTS.md section 7 has no `author` column for `articles` and no read-time concept
  exists anywhere in the real schema. This follows the same "drop what the schema doesn't
  back" pattern already agreed for sources-count/source-breakdown above, but was not asked
  about explicitly — flagging it here for your review before this prompt is approved.
- **Full section 19 UI compliance is added now** (not deferred): `sentiment_label`,
  `bias_label` (framing), and `confidence` are shown on `ArticleCard`; `framing_notes`,
  `loaded_terms`, and `disclaimer` are added to `BiasAnalysisCard`.
- **New color token for the 5th bias state:** `bias_label` is a 5-value enum
  (`left | center | right | mixed | unclear`), but the design system only has 3 bias
  colors. `unclear` reuses the existing `--color-text-secondary` gray (semantically "no
  clear signal", no new token needed). `mixed` gets one new token,
  `--color-bias-mixed: #7c3aed` (violet), added to `app/globals.css` next to the existing
  bias tokens, to stay visually distinct from `center`'s gray.
- **`raw_text` storage format:** paragraphs are stored joined by `\n\n` (double newline).
  The details page splits on `\n\n` to render each paragraph as its own `<p>`, preserving
  the current visual output exactly. This convention must be followed by whatever writes
  `raw_text` in the future (the scraping prompt) as well as by the seed data here.
- **`article_analyses` has no `embedding` column** and no vector index — added only once
  pgvector is enabled (section 20, future prompt).
- **Home page and article-detail queries require an existing analysis** (inner join to
  `article_analyses`), matching AGENTS.md section 18: "Articles only appear on the
  homepage after `analyzed_at` is set." An article with no analysis row is invisible to
  both `getHomeArticles` and `getArticleDetail` (the latter treats it as not-found → 404),
  even if it exists in `articles`.
- **`generateStaticParams` is removed** from `app/news/[id]/page.tsx`. Static
  pre-generation of one param per mock id doesn't fit a table that grows continuously via
  scraping; the route renders dynamically per request instead (it already does today,
  since it calls `auth()`). `generateMetadata` becomes async and queries the real title.
- **Seed data is included** in `supabase/schema.sql`: the 4 sources you chose (Reuters,
  AP, BBC, NPR) plus 6 sample articles (2 Politics, 2 Technology, 2 Science, so the
  category-based related-articles query has real results to show), each with exactly one
  `article_analyses` row reflecting that single article's own AI-estimated framing (not a
  cross-outlet aggregate). Seed articles use clearly-fake detail-page URLs under the real
  outlet domains (e.g. `https://www.reuters.com/world/us/skew-seed-1`) and picsum.photos
  images — this is placeholder dev/test data, expected to be superseded once the scraping
  prompt actually populates `articles`. Seed `article_analyses.model` is set to the literal
  string `'seed-data'` so these rows are unambiguously distinguishable from real future AI
  output during debugging.
- **Data-access layer includes write-side helpers not yet called by anything** —
  `existsUrls` (chunked ≤15 dedupe check per AGENTS.md section 9) and `insertArticle`
  (append-only) in `lib/supabase/queries/articles.ts`; `insertAnalysis` and
  `getPendingAnalysisArticles` (LEFT JOIN pending-detection per section 19) in
  `lib/supabase/queries/article-analyses.ts`; `insertLog`/`getRecentLogs` in
  `lib/supabase/queries/logs.ts`. These exist now as the shared, reusable Database layer
  (per AGENTS.md's Architecture section) so the future scraping/scheduler/AI-analysis
  prompts consume this layer instead of writing ad hoc Supabase calls inline. Nothing in
  this prompt's UI or tests exercises them yet.
- **`lib/supabase/types.ts` is hand-written**, not CLI-generated, matching
  `supabase/schema.sql` exactly, per AGENTS.md section 7's explicit instruction to keep
  the two in sync by hand.

## Files to create

| File | Purpose |
|------|---------|
| `supabase/schema.sql` | Full DDL for the 4 core tables, RLS enablement, and seed data |
| `lib/supabase/client.ts` | Server-only service-role Supabase client factory |
| `lib/supabase/types.ts` | Hand-written `Database` type matching `schema.sql` |
| `lib/supabase/queries/sources.ts` | `getActiveSources()` |
| `lib/supabase/queries/articles.ts` | `getHomeArticles`, `getArticleDetail`, `getRelatedArticlesByCategory`, `existsUrls`, `insertArticle` |
| `lib/supabase/queries/article-analyses.ts` | `insertAnalysis`, `getPendingAnalysisArticles` |
| `lib/supabase/queries/logs.ts` | `insertLog`, `getRecentLogs` |
| `components/details/related-coverage-card.tsx` | Replaces `source-breakdown-card.tsx` |

## Files to modify

| File | Change |
|------|--------|
| `package.json` / `package-lock.json` | Add `@supabase/supabase-js` and `server-only` |
| `.env.example` | Add the 3 Supabase env var rows |
| `app/globals.css` | Add `--color-bias-mixed: #7c3aed` |
| `lib/types.ts` | Replace mock-shaped types with real view-model types (below) |
| `app/page.tsx` | Query `getHomeArticles()` instead of `mockArticles` |
| `app/news/[id]/page.tsx` | Query `getArticleDetail`/`getRelatedArticlesByCategory`; drop `generateStaticParams`; async `generateMetadata`; drop author/readTime from byline |
| `components/article-card.tsx` | Real `image_url`, source name + date line, new sentiment/framing/confidence line |
| `components/details/bias-analysis-card.tsx` | 5-way color map, confidence line, Framing Notes, Loaded Terms, Disclaimer |
| `components/details/ai-summary-card.tsx` | Single-paragraph summary, drop `summaryReadTime` |

## Files to delete

- `lib/mock-articles.ts`
- `lib/mock-details.ts`
- `components/details/source-breakdown-card.tsx` (replaced by `related-coverage-card.tsx`)

## Implementation requirements

### `supabase/schema.sql`

```sql
-- Skew News core schema.
-- Apply manually: Supabase Dashboard → SQL Editor → paste and run this whole file.
-- oxylabs_schedules / oxylabs_schedule_runs: added by the Oxylabs Scheduler prompt.
-- article_analyses.embedding (pgvector): added once pgvector is enabled (future prompt).

create table if not exists sources (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  listing_url text not null unique,
  parser_strategy text,
  active boolean not null default true,
  logo_url text,
  created_at timestamptz not null default now()
);

create table if not exists articles (
  id uuid primary key default gen_random_uuid(),
  source_id uuid not null references sources(id),
  original_url text not null unique,
  canonical_url text not null unique,
  title text not null,
  category text,
  location text,
  image_url text not null,
  published_date timestamptz not null,
  raw_text text not null,
  scraped_at timestamptz not null default now(),
  analyzed_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists articles_source_id_idx on articles (source_id);
create index if not exists articles_published_date_idx on articles (published_date desc);
create index if not exists articles_category_idx on articles (category);

create table if not exists article_analyses (
  id uuid primary key default gen_random_uuid(),
  article_id uuid not null unique references articles(id),
  summary text not null,
  sentiment_score double precision not null
    check (sentiment_score >= -1 and sentiment_score <= 1),
  sentiment_label text not null
    check (sentiment_label in ('positive', 'neutral', 'negative')),
  bias_score double precision not null
    check (bias_score >= -1 and bias_score <= 1),
  bias_label text not null
    check (bias_label in ('left', 'center', 'right', 'mixed', 'unclear')),
  left_percentage smallint not null check (left_percentage between 0 and 100),
  center_percentage smallint not null check (center_percentage between 0 and 100),
  right_percentage smallint not null check (right_percentage between 0 and 100),
  confidence double precision not null check (confidence >= 0 and confidence <= 1),
  framing_notes text not null,
  loaded_terms text[] not null default '{}',
  disclaimer text not null,
  model text not null,
  created_at timestamptz not null default now(),
  constraint article_analyses_percentages_sum_100
    check (left_percentage + center_percentage + right_percentage = 100)
);

create table if not exists logs (
  id uuid primary key default gen_random_uuid(),
  type text not null check (type in ('scrape', 'analyze')),
  status text not null check (status in ('success', 'partial', 'failed')),
  summary jsonb not null default '{}'::jsonb,
  message text,
  created_at timestamptz not null default now()
);

create index if not exists logs_created_at_idx on logs (created_at desc);
create index if not exists logs_type_idx on logs (type);

-- RLS: enabled everywhere, no policies. Only the service_role key (used exclusively by
-- lib/supabase/client.ts, server-side only) can read or write any of these tables.
alter table sources enable row level security;
alter table articles enable row level security;
alter table article_analyses enable row level security;
alter table logs enable row level security;

-- Seed: sources
insert into sources (name, listing_url, active) values
  ('Reuters', 'https://www.reuters.com', true),
  ('Associated Press', 'https://apnews.com', true),
  ('BBC News', 'https://www.bbc.com/news', true),
  ('NPR', 'https://www.npr.org', true)
on conflict (listing_url) do nothing;

-- Seed: sample articles + analyses (dev/testing fixtures, not real scraped data)
with seed_sources as (
  select id, name from sources
  where listing_url in (
    'https://www.reuters.com', 'https://apnews.com',
    'https://www.bbc.com/news', 'https://www.npr.org'
  )
),
seed_articles as (
  insert into articles (
    source_id, original_url, canonical_url, title, category, location,
    image_url, published_date, raw_text
  )
  select s.id, v.original_url, v.original_url, v.title, v.category, v.location,
    v.image_url, v.published_date::timestamptz, v.raw_text
  from (values
    (
      'Reuters',
      'https://www.reuters.com/world/us/skew-seed-1',
      'Trump Sends Iran Revised Peace Proposal With Tougher Terms',
      'Politics', 'United States',
      'https://picsum.photos/seed/skew-01/1200/800',
      '2026-05-31',
      E'The Trump administration has sent Iran a revised nuclear deal proposal that includes tougher terms on uranium enrichment and stronger verification measures, according to a report published Saturday.\n\nThe new proposal, delivered through intermediaries in Oman, requires Iran to halt all uranium enrichment on its soil and ship its stockpile of enriched uranium out of the country. It also demands unrestricted access for international inspectors to all Iranian nuclear facilities, including military sites.\n\nIran has not yet officially responded to the proposal. Iranian officials have said any deal must respect the country''s right to peaceful nuclear energy and include the lifting of sanctions.\n\nEuropean allies have urged both sides to continue negotiations, saying diplomacy remains the best path forward.'
    ),
    (
      'Associated Press',
      'https://apnews.com/article/skew-seed-2',
      'Bipartisan Group Urges Diplomacy With Iran',
      'Politics', 'United States',
      'https://picsum.photos/seed/skew-02/1200/800',
      '2026-05-26',
      E'A bipartisan group of lawmakers is urging the administration to prioritize diplomacy in ongoing talks with Iran over its nuclear program.\n\nIn a joint statement, the lawmakers said a negotiated agreement remains the most durable path to preventing Iran from acquiring a nuclear weapon.\n\nThe group includes members from both parties who have previously supported different approaches to Iran policy.\n\nThe statement comes as the administration weighs its next steps following Iran''s response to a revised proposal.'
    ),
    (
      'BBC News',
      'https://www.bbc.com/news/skew-seed-3',
      'SpaceX Launches Starship Test Flight in Milestone for Mars Program',
      'Technology', 'United States',
      'https://picsum.photos/seed/skew-03/1200/800',
      '2026-05-27',
      E'SpaceX launched its latest Starship test flight Wednesday, marking a milestone in the company''s push toward a crewed mission to Mars.\n\nThe vehicle completed key flight objectives, including a controlled ascent and a successful separation of its booster stage, according to the company.\n\nSpaceX said data from the flight would inform design changes ahead of future test launches.\n\nThe mission is part of a broader development program that has drawn both government contracts and private investment.'
    ),
    (
      'NPR',
      'https://www.npr.org/skew-seed-4',
      'Apple Unveils AI-Powered Features Across iPhone, iPad and Mac',
      'Technology', 'United States',
      'https://picsum.photos/seed/skew-04/1200/800',
      '2026-05-26',
      E'Apple unveiled a suite of new AI-powered features across the iPhone, iPad, and Mac lineup during its latest product event.\n\nThe features include on-device generative tools for writing, image editing, and personalized assistant capabilities, the company said.\n\nApple emphasized that most processing would happen on-device, framing the update around privacy compared with cloud-based competitors.\n\nThe rollout is expected to arrive in a software update later this year, pending final testing.'
    ),
    (
      'Reuters',
      'https://www.reuters.com/science/skew-seed-5',
      'CERN Finds High-Significance Hint of Physics Beyond Standard Model',
      'Science', 'Switzerland',
      'https://picsum.photos/seed/skew-05/1200/800',
      '2026-05-29',
      E'Physicists at CERN say new data from the Large Hadron Collider shows a high-significance anomaly that could point to physics beyond the Standard Model.\n\nThe result, drawn from an analysis of particle collision data, has not yet reached the statistical threshold required to be classified as a formal discovery, researchers cautioned.\n\nIf confirmed by further experiments, the finding could open new avenues in the search for particles and forces not accounted for by current theory.\n\nThe collaboration plans additional data collection runs to determine whether the anomaly persists or fades with a larger sample size.'
    ),
    (
      'Associated Press',
      'https://apnews.com/article/skew-seed-6',
      '2025 on Track to Be Among Top 3 Hottest Years, EU Climate Service Says',
      'Science', 'Global',
      'https://picsum.photos/seed/skew-06/1200/800',
      '2026-05-25',
      E'2025 is on track to rank among the three hottest years on record, according to preliminary data from the EU''s climate monitoring service.\n\nScientists point to a combination of long-term warming trends and short-term weather patterns as contributing factors.\n\nThe findings continue a pattern observed over the past decade, with recent years consistently ranking among the warmest since record-keeping began.\n\nResearchers say the data underscores the urgency of emissions reduction efforts ahead of upcoming international climate talks.'
    )
  ) as v(source_name, original_url, title, category, location, image_url, published_date, raw_text)
  join seed_sources s on s.name = v.source_name
  on conflict (original_url) do nothing
  returning id, original_url
)
insert into article_analyses (
  article_id, summary, sentiment_score, sentiment_label, bias_score, bias_label,
  left_percentage, center_percentage, right_percentage, confidence,
  framing_notes, loaded_terms, disclaimer, model
)
select a.id, v.summary, v.sentiment_score, v.sentiment_label, v.bias_score, v.bias_label,
  v.left_percentage, v.center_percentage, v.right_percentage, v.confidence,
  v.framing_notes, v.loaded_terms, v.disclaimer, 'seed-data'
from (values
  (
    'https://www.reuters.com/world/us/skew-seed-1',
    'The Trump administration sent Iran a revised nuclear proposal with tougher enrichment and inspection terms. Iran has not officially responded; European allies are urging continued diplomacy.',
    0.0, 'neutral', 0.18, 'right', 27, 40, 33, 0.74,
    'The article reports administration and Iranian officials'' statements with attributed quotes from both sides; language leans slightly toward framing the tougher terms as reasonable without extensively presenting counterarguments.',
    array['take-it-or-leave-it', 'tougher stance'], 'This is an AI-estimated political framing, not an objective fact.'
  ),
  (
    'https://apnews.com/article/skew-seed-2',
    'A bipartisan group of lawmakers is urging continued diplomacy with Iran, saying a negotiated deal remains the most durable way to prevent a nuclear-armed Iran.',
    0.1, 'neutral', -0.12, 'left', 34, 44, 22, 0.61,
    'The article centers a diplomacy-focused framing and features a bipartisan coalition, giving modest weight to a negotiation-first perspective over a pressure-first one.',
    array['most durable path'], 'This is an AI-estimated political framing, not an objective fact.'
  ),
  (
    'https://www.bbc.com/news/skew-seed-3',
    'SpaceX completed a Starship test flight with a controlled ascent and booster separation, a milestone the company frames as progress toward its Mars program.',
    0.4, 'positive', 0.02, 'center', 30, 46, 24, 0.68,
    'Largely factual reporting on a technical milestone with no significant partisan framing detected.',
    array[]::text[], 'This is an AI-estimated political framing, not an objective fact.'
  ),
  (
    'https://www.npr.org/skew-seed-4',
    'Apple introduced new on-device AI features across its product line, emphasizing privacy as a differentiator from cloud-based competitors.',
    0.3, 'positive', -0.05, 'center', 32, 45, 23, 0.6,
    'Product-announcement coverage with a neutral tone; slight framing emphasis on privacy positioning reflects the company''s own messaging.',
    array['privacy'], 'This is an AI-estimated political framing, not an objective fact.'
  ),
  (
    'https://www.reuters.com/science/skew-seed-5',
    'CERN researchers report a high-significance anomaly in collision data that may hint at physics beyond the Standard Model, though it has not yet met the bar for a formal discovery.',
    0.2, 'neutral', 0.0, 'center', 30, 55, 15, 0.7,
    'Straightforward science reporting with appropriately cautious framing of preliminary results; no political framing detected.',
    array[]::text[], 'This is an AI-estimated political framing, not an objective fact.'
  ),
  (
    'https://apnews.com/article/skew-seed-6',
    '2025 is projected to be among the three hottest years on record per EU climate data, with researchers citing both long-term warming trends and short-term weather patterns.',
    -0.2, 'neutral', -0.22, 'left', 39, 41, 20, 0.65,
    'Reporting presents climate data and scientist framing of urgency around emissions reduction without presenting a competing skeptical viewpoint.',
    array['urgency'], 'This is an AI-estimated political framing, not an objective fact.'
  )
) as v(
  original_url, summary, sentiment_score, sentiment_label, bias_score, bias_label,
  left_percentage, center_percentage, right_percentage, confidence, framing_notes,
  loaded_terms, disclaimer
)
join seed_articles a on a.original_url = v.original_url;
```

### `lib/supabase/client.ts`

```ts
import "server-only";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "./types";

export function createServiceRoleClient() {
  return createClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false } },
  );
}
```

### `lib/supabase/types.ts`

Hand-written `Database` type with `Tables: { sources, articles, article_analyses, logs }`,
each with `Row`/`Insert`/`Update` shapes matching the DDL above exactly (nullable columns
optional in `Insert`, `id`/`created_at`/defaulted columns optional in `Insert`). Follow the
standard supabase-js generated-types shape so `createClient<Database>` type-checks.

### Query files

`lib/supabase/queries/sources.ts`:

```ts
import "server-only";
import { createServiceRoleClient } from "@/lib/supabase/client";

export async function getActiveSources() {
  const supabase = createServiceRoleClient();
  const { data, error } = await supabase
    .from("sources")
    .select("*")
    .eq("active", true)
    .order("name");
  if (error) throw error;
  return data;
}
```

`lib/supabase/queries/articles.ts` — key functions:

- `getHomeArticles(limit = 60): Promise<HomeArticle[]>` — `.from("articles").select("*, source:sources(name), analysis:article_analyses!inner(*)").order("published_date", { ascending: false }).limit(limit)`, mapped into the `HomeArticle` shape (below).
- `getArticleDetail(id: string): Promise<DetailArticle | null>` — same inner-join shape filtered `.eq("id", id).maybeSingle()`; returns `null` if no row or no analysis (treated as not-found by the caller).
- `getRelatedArticlesByCategory(articleId: string, category: string | null, limit = 5): Promise<RelatedStory[]>` — returns `[]` immediately if `category` is `null`; otherwise same inner-join shape filtered `.eq("category", category).neq("id", articleId).order("published_date", { ascending: false }).limit(limit)`.
- `existsUrls(urls: string[]): Promise<Set<string>>` — chunks `urls` into groups of ≤15, queries `.from("articles").select("original_url").in("original_url", chunk)` per chunk, unions the results into a `Set` of URLs that already exist. Not called by anything yet; ready for the scraping prompt.
- `insertArticle(article: Database["public"]["Tables"]["articles"]["Insert"]): Promise<void>` — plain `.from("articles").insert(article)`, append-only, no update/upsert. Not called by anything yet.

`lib/supabase/queries/article-analyses.ts`:

- `insertAnalysis(analysis: Database["public"]["Tables"]["article_analyses"]["Insert"]): Promise<void>` — inserts the analysis row, then sets `articles.analyzed_at = now()` for `analysis.article_id`. Not called by anything yet.
- `getPendingAnalysisArticles(limit = 20)` — per the AGENTS.md section 21 Supabase joined-table filter gotcha, do **not** filter on the joined table with `.eq`. Fetch with the default (left-join-shaped) embed — `.from("articles").select("*, article_analyses(id)").limit(limit)` — then filter in JS for rows where `article_analyses` is `null` or an empty array. Not called by anything yet.

`lib/supabase/queries/logs.ts`:

- `insertLog(entry: Database["public"]["Tables"]["logs"]["Insert"]): Promise<void>`.
- `getRecentLogs(limit = 50)` — `.order("created_at", { ascending: false }).limit(limit)`.
- Neither is called by anything yet — ready for the scraping/analysis pipeline prompts.

### `lib/types.ts` — replace mock-shaped types with:

```ts
export type BiasLabel = "left" | "center" | "right" | "mixed" | "unclear";
export type SentimentLabel = "positive" | "neutral" | "negative";

export type HomeArticle = {
  id: string;
  title: string;
  category: string | null;
  location: string | null;
  imageUrl: string;
  publishedDate: string;
  sourceName: string;
  sentimentLabel: SentimentLabel;
  biasLabel: BiasLabel;
  leftPercentage: number;
  centerPercentage: number;
  rightPercentage: number;
  confidence: number;
};

export type RelatedStory = {
  id: string;
  title: string;
  category: string | null;
  location: string | null;
  imageUrl: string;
  publishedDate: string;
  sourceName: string;
  biasLabel: BiasLabel;
};

export type DetailArticle = {
  id: string;
  title: string;
  category: string | null;
  location: string | null;
  sourceName: string;
  publishedDate: string;
  imageUrl: string;
  bodyParagraphs: string[];
  summary: string;
  sentimentLabel: SentimentLabel;
  biasLabel: BiasLabel;
  leftPercentage: number;
  centerPercentage: number;
  rightPercentage: number;
  confidence: number;
  framingNotes: string;
  loadedTerms: string[];
  disclaimer: string;
};
```

`bodyParagraphs` is `raw_text.split("\n\n")`, done once in `getArticleDetail`.

### `app/page.tsx`

```tsx
import { ArticleCard } from "@/components/article-card";
import { CategoryBar } from "@/components/category-bar";
import { getHomeArticles } from "@/lib/supabase/queries/articles";

export default async function Home() {
  const articles = await getHomeArticles();
  return (
    <>
      <CategoryBar />
      <div className="mx-auto max-w-(--container-biasly) px-4 py-6 sm:px-6 sm:py-8">
        <h2 className="text-h2 font-bold text-text-primary">Top News</h2>
        <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {articles.map((article) => (
            <ArticleCard key={article.id} article={article} />
          ))}
        </div>
      </div>
    </>
  );
}
```

### `app/news/[id]/page.tsx`

- Remove `generateStaticParams` entirely.
- `generateMetadata` becomes `async`, calls `getArticleDetail(id)`, same fallback title.
- Body: `await getArticleDetail(id)`, `notFound()` if `null`; `await
  getRelatedArticlesByCategory(article.id, article.category)` for `related`, reused for
  both the "Related Stories" section and the new `RelatedCoverageCard` in the sidebar.
- Byline row becomes `{article.sourceName} · {article.publishedDate}` (drop author/readTime).
- Body paragraphs render from `article.bodyParagraphs` instead of `article.body`.
- `<BiasAnalysisCard>` gets new props: `sentimentLabel`, `confidence`, `framingNotes`,
  `loadedTerms`, `disclaimer` (in addition to existing `biasLabel`/percentages).
- `<AiSummaryCard>` gets `summary: string` (not array) and `publishedDate` (drop
  `summaryReadTime`).
- `<SourceBreakdownCard>` usage replaced with `<RelatedCoverageCard stories={related} />`.
- All existing Clerk gating (`isLocked`, `<LockedOverlay>`, `inert`) stays exactly as-is,
  now wrapping real content instead of mock content.

### `components/article-card.tsx`

```tsx
import Image from "next/image";
import Link from "next/link";
import { InfoIcon } from "@/components/icons";
import { BiasMeter } from "@/components/bias-meter";
import { HomeArticle } from "@/lib/types";

export function ArticleCard({ article }: { article: HomeArticle }) {
  return (
    <Link
      href={`/news/${article.id}`}
      className="flex flex-col overflow-hidden rounded-lg border border-border bg-bg-primary"
    >
      <div className="relative aspect-16/10 w-full shrink-0">
        <Image src={article.imageUrl} alt="" fill className="object-cover"
          sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw" />
        <span className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-black/40 text-white">
          <InfoIcon className="h-4 w-4" />
        </span>
      </div>
      <div className="flex flex-1 flex-col gap-3 p-4">
        {(article.category || article.location) && (
          <p className="text-body-sm">
            {article.category && <span className="text-text-primary">{article.category}</span>}
            {article.category && article.location && <span className="text-text-secondary"> · </span>}
            {article.location && <span className="text-text-secondary">{article.location}</span>}
          </p>
        )}
        <h3 className="text-body-lg font-semibold leading-snug text-text-primary">{article.title}</h3>
        <BiasMeter left={article.leftPercentage} center={article.centerPercentage} right={article.rightPercentage} />
        <p className="text-caption text-text-secondary">
          {biasLabelText[article.biasLabel]} · {sentimentLabelText[article.sentimentLabel]} sentiment · {Math.round(article.confidence * 100)}% confidence
        </p>
        <p className="text-body-sm text-text-secondary">{article.sourceName} · {article.publishedDate}</p>
      </div>
    </Link>
  );
}
```

Add local `biasLabelText`/`sentimentLabelText` capitalization maps at the top of the file
(e.g. `{ left: "Left-leaning", center: "Center", right: "Right-leaning", mixed: "Mixed", unclear: "Unclear" }`).

### `components/details/bias-analysis-card.tsx`

- Extend `biasLabelColor`/`biasBarColor` maps with `mixed: "text-bias-mixed"` /
  `"bg-bias-mixed"` and `unclear: "text-text-secondary"` / `"bg-surface"` (percentage bars
  themselves stay left/center/right only — this map is for the "Overall Bias" label text).
- Replace the props and the "Based on {sources} balanced sources" line:

```tsx
export function BiasAnalysisCard({
  biasLabel, sentimentLabel, confidence, left, center, right, framingNotes, loadedTerms, disclaimer,
}: {
  biasLabel: BiasLabel; sentimentLabel: SentimentLabel; confidence: number;
  left: number; center: number; right: number;
  framingNotes: string; loadedTerms: string[]; disclaimer: string;
}) {
  // "Overall Bias" block: biasLabel text + biasLabelColor, then
  // "AI-estimated · {sentimentLabelText} sentiment · {Math.round(confidence * 100)}% confidence"
  // in place of "Based on {sources} balanced sources".
  //
  // After the existing left/center/right bars and before the "How We Analyze Bias" button, add:
  // <div>
  //   <p className="mb-2 text-body-sm font-medium text-text-primary">Framing Notes</p>
  //   <p className="text-body-sm text-text-secondary">{framingNotes}</p>
  // </div>
  // {loadedTerms.length > 0 && (
  //   <div>
  //     <p className="mb-2 text-body-sm font-medium text-text-primary">Loaded Terms</p>
  //     <div className="flex flex-wrap gap-2">
  //       {loadedTerms.map((term) => (
  //         <span key={term} className="rounded-full bg-surface px-2 py-0.5 text-caption text-text-secondary">{term}</span>
  //       ))}
  //     </div>
  //   </div>
  // )}
  // <p className="text-caption italic text-text-secondary">{disclaimer}</p>
}
```

### `components/details/ai-summary-card.tsx`

```tsx
export function AiSummaryCard({ summary, publishedDate }: { summary: string; publishedDate: string }) {
  return (
    <div className="space-y-4 rounded-lg border border-border p-5">
      <div className="flex items-center justify-between">
        <p className="text-body-sm font-medium text-text-primary">AI Summary</p>
        <InfoIcon className="h-4 w-4 text-text-secondary" />
      </div>
      <p className="text-caption text-text-secondary">{publishedDate}</p>
      <p className="text-body-sm text-text-primary">{summary}</p>
      <p className="text-caption text-text-secondary">AI summaries can make mistakes.</p>
      <button type="button" className="w-full rounded-md border border-border py-2.5 text-body-sm font-medium text-text-primary">
        Provide Feedback
      </button>
    </div>
  );
}
```

### `components/details/related-coverage-card.tsx` (new, replaces `source-breakdown-card.tsx`)

```tsx
import { InfoIcon } from "@/components/icons";
import { RelatedStory } from "@/lib/types";

const biasTextColor = {
  left: "text-bias-left", center: "text-text-secondary", right: "text-bias-right",
  mixed: "text-bias-mixed", unclear: "text-text-secondary",
} as const;

export function RelatedCoverageCard({ stories }: { stories: RelatedStory[] }) {
  if (stories.length === 0) return null;
  return (
    <div className="space-y-4 rounded-lg border border-border p-5">
      <div className="flex items-center justify-between">
        <p className="text-body-sm font-medium text-text-primary">Related Coverage</p>
        <InfoIcon className="h-4 w-4 text-text-secondary" />
      </div>
      <ul className="space-y-3">
        {stories.map((story) => (
          <li key={story.id} className="flex items-center justify-between gap-3 text-body-sm">
            <span className="truncate text-text-primary">{story.sourceName}</span>
            <span className={biasTextColor[story.biasLabel]}>
              {story.biasLabel.charAt(0).toUpperCase() + story.biasLabel.slice(1)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
```

Render this in the sidebar in place of `<SourceBreakdownCard>`; it self-hides (`return
null`) when `stories` is empty, so no empty "Related Coverage" card ever shows.

### `app/globals.css`

Add one line next to the existing bias tokens:

```css
--color-bias-mixed: #7c3aed;
```

### `package.json`

Add dependencies: `"@supabase/supabase-js": "^2"`, `"server-only": "^0.0.1"`.

### `.env.example`

Add:

```
# Supabase (see .agents/skills/supabase)
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
```

## Security requirements

- `SUPABASE_SERVICE_ROLE_KEY` is only ever read inside `lib/supabase/client.ts`, which is
  guarded with `import "server-only"`. No Client Component, no `'use client'` file, and no
  code path reachable from the browser bundle references it.
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` is present in `.env.example`/`.env.local` per the
  canonical env table but is **not used anywhere in this implementation** — no anon-key
  client exists, by design (service-role-only access model agreed above).
- RLS is enabled on all four tables with zero policies — verify in the Supabase Dashboard
  after running `schema.sql` that `sources`, `articles`, `article_analyses`, and `logs` all
  show "RLS enabled" with no policies listed, and that querying any of them with the anon
  key (e.g. via the dashboard's API docs "try it" panel) returns zero rows / a permissions
  error, not data.
- No new API routes are added in this prompt, so the admin-secret rule (section 15) and
  cron-secret rule (section 18) don't yet apply — both arrive with the scraping/scheduler
  prompts.

## Acceptance criteria

- [ ] `supabase/schema.sql` runs cleanly, start to finish, when pasted into a fresh
      Supabase SQL Editor session (report any error verbatim if it doesn't).
- [ ] After running it: `sources` has exactly 4 rows (Reuters, AP, BBC, NPR), `articles`
      has 6 rows, `article_analyses` has 6 rows (one per article), `logs` is empty.
- [ ] `npm install` pulls in `@supabase/supabase-js` and `server-only` with no errors.
- [ ] `npm run dev` — home page (`/`) renders 6 real article cards (no more, no less),
      each showing: category/location (if present), title, real bias bars, a framing/
      sentiment/confidence line, and "{Source} · {date}" — no "sources: N" text anywhere.
- [ ] Clicking a card opens `/news/[id]` showing the real title, source, date, image,
      body paragraphs (correctly split, not one giant blob), Bias Analysis card (with
      Framing Notes, Loaded Terms when present, and the disclaimer visible), AI Summary
      card (single paragraph), and Related Coverage + Related Stories both populated for
      the two Politics and two Science articles (each has one same-category sibling); the
      two Technology articles show the same category-based behavior.
- [ ] Clerk gating from 004 still works unchanged: signed out, body + sidebar are
      blurred with lock panels; signed in, fully visible.
- [ ] No article that lacks an `article_analyses` row is ever reachable — confirm by
      manually inserting one bare `articles` row with no matching `article_analyses` row
      in the SQL Editor, and confirming it does not appear on the home page and its
      `/news/[id]` URL 404s.
- [ ] `.env.example` includes the 3 Supabase rows, all blank.
- [ ] No TypeScript errors; no hydration errors in the browser console.

## Checks to run

```bash
npm run typecheck
npm run lint
npm run build
```

(`build` is required — new server-only modules, deleted files, and page-level data
fetching all changed.)

## Manual test steps

1. Open the Supabase Dashboard for the project referenced by `.env.local`'s
   `NEXT_PUBLIC_SUPABASE_URL` → SQL Editor → paste the full contents of
   `supabase/schema.sql` → Run. Confirm no errors.
2. In the Table Editor, confirm `sources` (4 rows), `articles` (6 rows), and
   `article_analyses` (6 rows) look as expected, and that each of the four tables shows
   RLS enabled with no policies (Authentication → Policies, or the Table Editor's shield
   icon).
3. Run `npm install`, then `npm run dev`.
4. Visit `http://localhost:3000` — confirm 6 article cards render with real titles,
   sources, dates, bias bars, and the new sentiment/framing/confidence line.
5. Click into each of the 6 articles — confirm the body text, Bias Analysis card
   (including Framing Notes / Loaded Terms / Disclaimer), AI Summary paragraph, and
   Related Coverage + Related Stories all render with real data and no console errors.
6. Confirm the two Politics articles list each other under Related Coverage / Related
   Stories, and same for the two Science articles; the two Technology articles do the
   same for each other.
7. Signed out, confirm the body + sidebar are still blurred with the Clerk lock panels
   (004 behavior unchanged); sign in and confirm they unblur with real content.
8. In the SQL Editor, insert one more row into `articles` (any source, no matching
   `article_analyses` row) and confirm it does **not** appear on the home page, and that
   visiting `/news/<that-id>` 404s.
9. Run the three checks in "Checks to run" and report their output.
