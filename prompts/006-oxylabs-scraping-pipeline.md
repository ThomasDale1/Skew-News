# 006 — Oxylabs Scraping Pipeline

## Task goal

Implement the manual scraping pipeline behind `POST /api/scrape`: load active sources
from Supabase, fetch each source's homepage live through Oxylabs, extract and filter
candidate article links, dedupe against existing articles, scrape and validate article
detail pages, and insert only valid articles — following the scrape-to-insert pipeline in
AGENTS.md §9, the manual-specific rules in §16, and the non-article reject list / URL
filtering rules in §9/§11/§12/§13. Oxylabs Scheduler (§18) is explicitly out of scope —
this prompt only implements the manual, on-demand path.

## Skills read

- `.agents/skills/web-scraper-api/SKILL.md` — realtime endpoint (`POST
  https://realtime.oxylabs.io/v1/queries`) for a synchronous response, Basic Auth from
  `OXY_WSA_USERNAME`/`OXY_WSA_PASSWORD`, `source: "universal"`, `render: "html"` for
  JS-heavy pages, `~180s` client timeout guidance for rendered requests, response shape
  `results[0].content` / `results[0].status_code`.
- `.agents/skills/web-scraper-api/examples.md` — confirmed request/response JSON shape and
  the Node `fetch` + Basic Auth pattern (used `Buffer.from(...).toString("base64")` instead
  of the example's browser-oriented `btoa` since this runs server-side only).
- `.agents/skills/supabase/SKILL.md` — service-role client, server-only modules, RLS
  posture already satisfied by the existing schema (no changes needed here).

## Existing code inspected

- `supabase/schema.sql` / `lib/supabase/types.ts` — current real schema (from the already-
  implemented prompt 005): `sources(name, listing_url, parser_strategy, active, logo_url)`,
  `articles(source_id, original_url unique, canonical_url unique, title, category,
  location, image_url not null, published_date not null, raw_text not null, scraped_at,
  analyzed_at)`, `logs(type: 'scrape'|'analyze', status: 'success'|'partial'|'failed',
  summary jsonb, message)`. `logs.status` has no `'running'` value — there is no
  in-progress state to persist.
- `lib/supabase/queries/sources.ts` — `getActiveSources()` already exists, exactly as
  needed.
- `lib/supabase/queries/articles.ts` — `existsUrls(urls)` (chunked ≤15 per `.in()`, per the
  §9 URL existence check) and `insertArticle(article)` (plain append-only insert) already
  exist and match this pipeline's needs exactly. No changes needed.
- `lib/supabase/queries/logs.ts` — `insertLog(entry)` already exists.
- 4 active sources seeded: Reuters (`reuters.com`), Associated Press (`apnews.com`), BBC
  News (`bbc.com/news`), NPR (`npr.org`) — all real, JS-capable modern news sites.
- `package.json` — no `cheerio`, no `zod`, and no `typecheck` script (AGENTS.md §22
  assumes `npm run typecheck` exists).
- `.env.example` — only has the Clerk and Supabase rows; no Oxylabs or admin-secret rows.
- No `app/api/` directory exists yet. Checked `node_modules/next/dist/docs/01-app/01-
  getting-started/15-route-handlers.md` and `.../03-api-reference/03-file-conventions/
  route.md` — standard Web `Request`/`NextRequest` Route Handlers, `export async function
  POST(request: NextRequest)`, no breaking changes relevant to this route in this Next.js
  version.
- A stale duplicate prompt exists at `prompts-20260824.../006-oxylabs-scraping-pipeline.md`
  referencing a different, older schema (`pipeline_logs`, `published_at`, `is_active`).
  Not used as a source of truth — treated as superseded.

## Decisions and assumptions (agreed with user)

- **Oxylabs endpoint:** Realtime (`https://realtime.oxylabs.io/v1/queries`), not
  Push-Pull — §16 requires the API to return the run summary synchronously in the
  response, which only Realtime supports.
- **Rendering:** every Oxylabs call (homepage and detail pages alike) uses `render:
  "html"`, always — chosen over no-render-by-default to avoid silently getting empty HTML
  from any of these JS-capable sites, accepting the latency/cost tradeoff.
- **Concurrency:** fully sequential — one Oxylabs request at a time, sources processed one
  at a time, detail pages within a source processed one at a time. No `Promise.all`
  fan-out anywhere in the pipeline.
- **Route duration:** `export const maxDuration = 300;` on the route (5 minutes). Accepted
  limitation: a full run could still exceed a Vercel Hobby plan's 60s cap if ever deployed
  there; manual testing per §17 happens locally via `npm run dev`, which has no such limit.
- **`category`/`location` columns:** left `null` by this pipeline. AGENTS.md's scraping
  spec never describes populating them; they're a UI-only addition from prompt 005.
- **`POST /api/scrape` source selection:** body accepts `sourceIds?: string[]` (Supabase
  UUIDs) — not names. If provided, filters the active-sources list to matching IDs; if
  omitted, all active sources are used (§16 default). If the filtered list ends up empty
  (e.g. all provided IDs are inactive/unknown), the run proceeds with zero sources and
  reports `status: "failed"`.
- **Per-source detail-page attempt cap:** `limitPerSource * 3`. The pipeline stops
  attempting more detail pages for a source once either `limitPerSource` valid articles
  have been inserted, or the attempt cap is reached — whichever comes first.
- **Request validation:** Zod, added as a new dependency now (already in AGENTS.md §6's
  stack; using it here keeps request validation consistent with how §19's AI output
  validation will work later).
- **Candidate URL filtering:** per-domain regex patterns for the 4 known sources
  (Reuters/AP/BBC/NPR), with a generic heuristic fallback for any other/future source
  (`parser_strategy` is not read for branching logic in this prompt — domain name alone
  selects the pattern; `parser_strategy` stays available on the row for a future prompt to
  use if per-source behavior needs to expand beyond URL patterns).
- **"Visible story card" extraction:** Cheerio has no visual/layout information, so instead
  of scoping to specific story-card selectors, every `a[href]` on the homepage is
  extracted (same-domain, normalized, deduped), and the per-domain/generic accept pattern
  — which requires a dated/ID/long-slug path shape — acts as the practical proxy for "real
  story link" vs. nav/footer/utility link.
- **Run status semantics** (`logs.status` / summary `status`): `"success"` if zero sources
  had a source-level error (homepage fetch failure or an uncaught exception while
  processing that source); `"failed"` if there were zero sources to check, or every source
  errored; `"partial"` otherwise. Per-article validation rejections and per-article
  operational failures do **not** by themselves downgrade the status — only whole-source
  failures do, since `articles rejected` is expected normal pipeline behavior.
- **`articlesRejected` vs `articlesFailed`:** `articlesRejected` = detail page fetched and
  parsed successfully but failed the §13 content-quality gate (a judgment call, with a
  named reason). `articlesFailed` = the detail-page fetch, parsing, or the Supabase insert
  itself threw (an operational failure, e.g. Oxylabs timeout, insert constraint violation)
  — logged to console with the error, not bucketed into `rejectionReasons`.
- **One `logs` row per run, written at the end** — there's no `'running'` status to persist
  mid-run, so nothing is inserted at the start of a run, only a single row once it
  completes (or fails outright before any source-level try/catch, e.g. missing Oxylabs
  env vars, which throws immediately from `scrapePage` and returns `500` without writing a
  `logs` row, since no scrape actually started).
- **New dependencies:** `cheerio` (ships its own TypeScript types, no `@types/cheerio`
  needed) and `zod`. Install via `npm install cheerio zod` rather than hand-picking version
  numbers, to pick up whatever is currently latest-stable.
- **`typecheck` script:** added to `package.json` now (`"typecheck": "tsc --noEmit"`),
  since AGENTS.md §22's checks assume it exists and it's currently missing.
- **New env vars** (`OXY_WSA_USERNAME`, `OXY_WSA_PASSWORD`, `BIASLY_ADMIN_SECRET`): added
  as blank rows to `.env.example`. Also appended as blank rows to `.env.local` **only if
  not already present** — never overwrite any existing value in `.env.local`. The user
  fills in real values themselves before testing.

## Files to create

| File | Purpose |
|------|---------|
| `lib/pipeline/types.ts` | `ScrapeOptions`, `ScrapeSummary`, `ParsedArticle` |
| `lib/pipeline/oxylabs.ts` | `scrapePage(url)` — Oxylabs Realtime call, Basic Auth, timeout, error handling |
| `lib/pipeline/url-filters.ts` | `getDomain(url)`, `normalizeUrl(url)`, `isArticleUrl(url, domain)` (per-domain + generic) |
| `lib/pipeline/extract-links.ts` | `extractRawLinks(html, sourceListingUrl)` |
| `lib/pipeline/parse-article.ts` | `parseArticlePage(html, pageUrl)`, `splitIntoParagraphs(text)` |
| `lib/pipeline/validate-article.ts` | `validateArticle(parsed, domain)` |
| `lib/pipeline/scrape.ts` | `runScrape(options)` — orchestrator |
| `app/api/scrape/route.ts` | `POST` handler |

## Files to modify

| File | Change |
|------|--------|
| `package.json` | Add `cheerio`, `zod` dependencies; add `"typecheck": "tsc --noEmit"` script |
| `.env.example` | Add `OXY_WSA_USERNAME`, `OXY_WSA_PASSWORD`, `BIASLY_ADMIN_SECRET` (blank) |
| `.env.local` | Append the same 3 keys (blank) only if missing — never overwrite existing values |

## Implementation requirements

### `lib/pipeline/types.ts`

```ts
export type ScrapeOptions = {
  sourceIds?: string[];
  limitPerSource?: number;
};

export type ScrapeSummary = {
  status: "success" | "partial" | "failed";
  sourcesChecked: number;
  candidatesFound: number;
  candidatesRejected: number;
  duplicatesSkipped: number;
  detailPagesScraped: number;
  articlesInserted: number;
  articlesRejected: number;
  articlesFailed: number;
  durationMs: number;
  rejectionReasons: Record<string, number>;
};

export type ParsedArticle = {
  title: string | null;
  imageUrl: string | null;
  publishedDate: string | null; // ISO string
  canonicalUrl: string;
  rawText: string;
};
```

### `lib/pipeline/oxylabs.ts`

```ts
import "server-only";

const OXYLABS_ENDPOINT = "https://realtime.oxylabs.io/v1/queries";
const REQUEST_TIMEOUT_MS = 180_000;

export async function scrapePage(url: string): Promise<string> {
  const username = process.env.OXY_WSA_USERNAME;
  const password = process.env.OXY_WSA_PASSWORD;
  if (!username || !password) {
    throw new Error("Missing OXY_WSA_USERNAME or OXY_WSA_PASSWORD");
  }

  const credentials = Buffer.from(`${username}:${password}`).toString("base64");
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  let res: Response;
  try {
    res = await fetch(OXYLABS_ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Basic ${credentials}`,
      },
      body: JSON.stringify({ source: "universal", url, render: "html" }),
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timeout);
  }

  if (!res.ok) {
    throw new Error(`Oxylabs request failed with ${res.status} for ${url}`);
  }

  const json = await res.json();
  const result = json?.results?.[0];
  const statusCode = result?.status_code;
  if (typeof statusCode === "number" && (statusCode < 200 || statusCode >= 300)) {
    throw new Error(`Target site returned ${statusCode} for ${url}`);
  }

  const content = result?.content;
  if (typeof content !== "string" || content.length === 0) {
    throw new Error(`Oxylabs returned empty content for ${url}`);
  }
  return content;
}
```

### `lib/pipeline/url-filters.ts`

```ts
import "server-only";

export function getDomain(url: string): string {
  return new URL(url).hostname.replace(/^www\./, "").toLowerCase();
}

export function normalizeUrl(url: string): string {
  const u = new URL(url);
  u.hash = "";
  let result = u.toString();
  if (result.endsWith("/") && u.pathname !== "/") result = result.slice(0, -1);
  return result;
}

const REJECT_KEYWORDS = [
  "/category/", "/categories/", "/tag/", "/tags/", "/topic/", "/topics/",
  "/author/", "/authors/", "/search", "/show/", "/shows/", "/program/",
  "/programs/", "/podcast/", "/podcasts/", "/live/", "/game/", "/games/",
  "/product/", "/products/", "/review/", "/reviews/", "/shop/", "/shopping/",
  "/newsletter/", "/newsletters/", "/subscribe", "/subscription",
  "/about", "/contact", "/privacy", "/terms", "/sitemap", "/jobs", "/careers",
];

function matchesRejectList(pathname: string): boolean {
  const lower = pathname.toLowerCase();
  return REJECT_KEYWORDS.some((kw) => lower.includes(kw));
}

const REUTERS_ARTICLE = /^\/[a-z0-9-]+\/[a-z0-9-]+-\d{4}-\d{2}-\d{2}\/?$/;
const AP_ARTICLE = /^\/article\/[a-z0-9-]+\/?$/;
const BBC_ARTICLE_NEW = /^\/news\/articles\/[a-z0-9]+\/?$/;
const BBC_ARTICLE_OLD = /^\/news\/[a-z-]+-\d{7,}\/?$/;
const NPR_ARTICLE = /^\/\d{4}\/\d{2}\/\d{2}\/\d+\/.+/;

function isGenericArticle(pathname: string): boolean {
  const segments = pathname.split("/").filter(Boolean);
  if (segments.length < 2) return false;
  const hasDigitRun = /\d{4,}/.test(pathname) || /\d{4}-\d{2}-\d{2}/.test(pathname);
  const lastSegment = segments[segments.length - 1];
  const hasLongSlug = lastSegment.split("-").length >= 4 && lastSegment.length >= 20;
  return hasDigitRun || hasLongSlug;
}

export function isArticleUrl(url: string, domain: string): boolean {
  let pathname: string;
  try {
    pathname = new URL(url).pathname;
  } catch {
    return false;
  }
  if (matchesRejectList(pathname)) return false;

  switch (domain) {
    case "reuters.com":
      return REUTERS_ARTICLE.test(pathname);
    case "apnews.com":
      return AP_ARTICLE.test(pathname);
    case "bbc.com":
      return BBC_ARTICLE_NEW.test(pathname) || BBC_ARTICLE_OLD.test(pathname);
    case "npr.org":
      return NPR_ARTICLE.test(pathname);
    default:
      return isGenericArticle(pathname);
  }
}
```

### `lib/pipeline/extract-links.ts`

```ts
import "server-only";
import * as cheerio from "cheerio";
import { getDomain, normalizeUrl } from "./url-filters";

export function extractRawLinks(html: string, sourceListingUrl: string): string[] {
  const $ = cheerio.load(html);
  const baseDomain = getDomain(sourceListingUrl);
  const seen = new Set<string>();
  const links: string[] = [];

  $("a[href]").each((_, el) => {
    const href = $(el).attr("href");
    if (!href) return;
    let absolute: URL;
    try {
      absolute = new URL(href, sourceListingUrl);
    } catch {
      return;
    }
    if (getDomain(absolute.href) !== baseDomain) return;

    const normalized = normalizeUrl(absolute.href);
    if (seen.has(normalized)) return;
    seen.add(normalized);
    links.push(normalized);
  });

  return links;
}
```

### `lib/pipeline/parse-article.ts`

```ts
import "server-only";
import * as cheerio from "cheerio";
import type { ParsedArticle } from "./types";

const REMOVE_SELECTORS = [
  "script", "style", "nav", "footer", "header", "aside",
  '[class*="ad"]', '[class*="newsletter"]', '[class*="subscribe"]',
  '[class*="related"]', '[class*="most-viewed"]', '[class*="social"]',
];

const BODY_SELECTORS = [
  "article", '[role="main"]', ".article-body", ".story-body", ".entry-content", "main",
];

export function parseArticlePage(html: string, pageUrl: string): ParsedArticle {
  const $ = cheerio.load(html);

  const title =
    $('meta[property="og:title"]').attr("content")?.trim() ||
    $("h1").first().text().trim() ||
    null;

  const imageUrl = $('meta[property="og:image"]').attr("content")?.trim() || null;
  const publishedDate = extractPublishedDate($);
  const canonicalUrl = $('link[rel="canonical"]').attr("href")?.trim() || pageUrl;
  const rawText = cleanBodyText(html);

  return { title: title || null, imageUrl, publishedDate, canonicalUrl, rawText };
}

function extractPublishedDate($: cheerio.CheerioAPI): string | null {
  const metaTime = $('meta[property="article:published_time"]').attr("content");
  if (metaTime && !isNaN(Date.parse(metaTime))) return new Date(metaTime).toISOString();

  const timeTag = $("time[datetime]").first().attr("datetime");
  if (timeTag && !isNaN(Date.parse(timeTag))) return new Date(timeTag).toISOString();

  let jsonLdDate: string | null = null;
  $('script[type="application/ld+json"]').each((_, el) => {
    if (jsonLdDate) return;
    try {
      const json = JSON.parse($(el).contents().text());
      const candidates = Array.isArray(json) ? json : (json["@graph"] ?? [json]);
      for (const item of candidates) {
        if (item?.datePublished && !isNaN(Date.parse(item.datePublished))) {
          jsonLdDate = new Date(item.datePublished).toISOString();
          break;
        }
      }
    } catch {
      // malformed JSON-LD, ignore
    }
  });
  return jsonLdDate;
}

function cleanBodyText(html: string): string {
  const $ = cheerio.load(html);
  REMOVE_SELECTORS.forEach((sel) => $(sel).remove());

  let $container = null;
  for (const sel of BODY_SELECTORS) {
    if ($(sel).length > 0) {
      $container = $(sel).first();
      break;
    }
  }
  const scope = $container ?? $("body");

  const paragraphs = scope
    .find("p")
    .map((_, el) => $(el).text().trim())
    .get()
    .filter((text) => text.length > 0);

  return splitIntoParagraphs(paragraphs.join("\n\n")).join("\n\n");
}

export function splitIntoParagraphs(text: string): string[] {
  let parts = text.split("\n\n").map((p) => p.trim()).filter(Boolean);
  if (parts.length <= 1 && text.length > 0) {
    const sentences = text.split(/(?<=[.!?])\s+/).filter(Boolean);
    const chunks: string[] = [];
    for (let i = 0; i < sentences.length; i += 3) {
      chunks.push(sentences.slice(i, i + 3).join(" ").trim());
    }
    if (chunks.length > 0) parts = chunks;
  }
  return parts.filter((p) => p.length >= 30);
}
```

### `lib/pipeline/validate-article.ts`

```ts
import "server-only";
import type { ParsedArticle } from "./types";
import { isArticleUrl } from "./url-filters";

const MIN_PARAGRAPHS = 3;
const MIN_TOTAL_CHARS = 900;
const MIN_TITLE_LENGTH = 10;

const GENERIC_TITLE_BLOCKLIST = [
  "home", "news", "world", "politics", "business", "technology", "sports",
  "entertainment", "opinion", "video", "videos", "live", "shows", "podcasts",
  "newsletter", "newsletters", "subscribe", "about", "contact",
];

export function validateArticle(
  parsed: ParsedArticle,
  domain: string,
): { valid: true } | { valid: false; reason: string } {
  if (
    !parsed.title ||
    parsed.title.length < MIN_TITLE_LENGTH ||
    GENERIC_TITLE_BLOCKLIST.includes(parsed.title.trim().toLowerCase())
  ) {
    return { valid: false, reason: "generic_or_invalid_title" };
  }
  if (!parsed.imageUrl) {
    return { valid: false, reason: "missing_image_url" };
  }
  if (!parsed.publishedDate) {
    return { valid: false, reason: "missing_published_date" };
  }
  if (!isArticleUrl(parsed.canonicalUrl, domain)) {
    return { valid: false, reason: "canonical_points_to_non_article" };
  }

  const paragraphs = parsed.rawText.split("\n\n").filter(Boolean);
  const totalChars = parsed.rawText.length;
  if (paragraphs.length < MIN_PARAGRAPHS && totalChars < MIN_TOTAL_CHARS) {
    return { valid: false, reason: "body_quality_too_low" };
  }

  return { valid: true };
}
```

### `lib/pipeline/scrape.ts`

```ts
import "server-only";
import { getActiveSources } from "@/lib/supabase/queries/sources";
import { existsUrls, insertArticle } from "@/lib/supabase/queries/articles";
import { insertLog } from "@/lib/supabase/queries/logs";
import { scrapePage } from "./oxylabs";
import { extractRawLinks } from "./extract-links";
import { getDomain, isArticleUrl } from "./url-filters";
import { parseArticlePage } from "./parse-article";
import { validateArticle } from "./validate-article";
import type { ScrapeOptions, ScrapeSummary } from "./types";

const DEFAULT_LIMIT_PER_SOURCE = 5;
const ATTEMPT_CAP_MULTIPLIER = 3;

export async function runScrape(options: ScrapeOptions): Promise<ScrapeSummary> {
  const startedAt = Date.now();
  const limitPerSource = options.limitPerSource ?? DEFAULT_LIMIT_PER_SOURCE;

  let sources = await getActiveSources();
  if (options.sourceIds && options.sourceIds.length > 0) {
    const idSet = new Set(options.sourceIds);
    sources = sources.filter((s) => idSet.has(s.id));
  }

  console.log(`[scrape] started - sources: ${sources.length}, limitPerSource: ${limitPerSource}`);

  let candidatesFound = 0;
  let candidatesRejected = 0;
  let duplicatesSkipped = 0;
  let detailPagesScraped = 0;
  let articlesInserted = 0;
  let articlesRejected = 0;
  let articlesFailed = 0;
  let sourceErrors = 0;
  const rejectionReasons: Record<string, number> = {};

  for (const source of sources) {
    const domain = getDomain(source.listing_url);
    console.log(`[scrape] ${domain} - fetching homepage`);
    try {
      const homepageHtml = await scrapePage(source.listing_url);
      const rawLinks = extractRawLinks(homepageHtml, source.listing_url);
      candidatesFound += rawLinks.length;

      const accepted = rawLinks.filter((url) => isArticleUrl(url, domain));
      candidatesRejected += rawLinks.length - accepted.length;
      console.log(
        `[scrape] ${domain} - ${rawLinks.length} candidates found, ` +
        `${rawLinks.length - accepted.length} rejected (non-article)`,
      );

      const existing = await existsUrls(accepted);
      const newUrls = accepted.filter((url) => !existing.has(url));
      duplicatesSkipped += accepted.length - newUrls.length;
      console.log(`[scrape] ${domain} - ${accepted.length - newUrls.length} duplicates skipped`);

      const attemptCap = limitPerSource * ATTEMPT_CAP_MULTIPLIER;
      let validInserted = 0;
      let attempts = 0;

      for (const candidateUrl of newUrls) {
        if (validInserted >= limitPerSource || attempts >= attemptCap) break;
        attempts++;
        detailPagesScraped++;
        try {
          const detailHtml = await scrapePage(candidateUrl);
          const parsed = parseArticlePage(detailHtml, candidateUrl);
          const result = validateArticle(parsed, domain);
          if (!result.valid) {
            articlesRejected++;
            rejectionReasons[result.reason] = (rejectionReasons[result.reason] ?? 0) + 1;
            continue;
          }
          await insertArticle({
            source_id: source.id,
            original_url: candidateUrl,
            canonical_url: parsed.canonicalUrl,
            title: parsed.title!,
            image_url: parsed.imageUrl!,
            published_date: parsed.publishedDate!,
            raw_text: parsed.rawText,
          });
          validInserted++;
          articlesInserted++;
        } catch (err) {
          articlesFailed++;
          console.error(`[scrape] ${domain} - failed to process ${candidateUrl}:`, err);
        }
      }

      console.log(`[scrape] ${domain} - scraped ${attempts} detail pages, inserted ${validInserted}`);
    } catch (err) {
      sourceErrors++;
      console.error(`[scrape] ${domain} - source-level error:`, err);
    }
  }

  const status: ScrapeSummary["status"] =
    sources.length === 0
      ? "failed"
      : sourceErrors === sources.length
        ? "failed"
        : sourceErrors > 0
          ? "partial"
          : "success";

  const summary: ScrapeSummary = {
    status,
    sourcesChecked: sources.length,
    candidatesFound,
    candidatesRejected,
    duplicatesSkipped,
    detailPagesScraped,
    articlesInserted,
    articlesRejected,
    articlesFailed,
    durationMs: Date.now() - startedAt,
    rejectionReasons,
  };

  console.log("[scrape] summary", summary);

  await insertLog({
    type: "scrape",
    status,
    summary,
    message: status === "failed" ? "All sources failed" : null,
  });

  return summary;
}
```

(`summary` is a plain object matching the `Json` shape used by `logs.summary` — cast it if
TypeScript's structural check on `Record<string, number>` needs a nudge, no schema change.)

### `app/api/scrape/route.ts`

```ts
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { runScrape } from "@/lib/pipeline/scrape";

export const maxDuration = 300;

const requestSchema = z.object({
  sourceIds: z.array(z.string().uuid()).optional(),
  limitPerSource: z.number().int().positive().optional(),
});

export async function POST(request: NextRequest) {
  const secret = request.headers.get("x-biasly-admin-secret");
  if (!secret || secret !== process.env.BIASLY_ADMIN_SECRET) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const rawBody = await request.json().catch(() => ({}));
  const parsed = requestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid request body", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  try {
    const summary = await runScrape(parsed.data);
    return NextResponse.json(summary);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Scrape failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
```

### `package.json`

Add dependencies `cheerio` and `zod` (via `npm install cheerio zod`). Add to `scripts`:

```json
"typecheck": "tsc --noEmit"
```

### `.env.example`

Add:

```
# Oxylabs (see .agents/skills/web-scraper-api)
OXY_WSA_USERNAME=
OXY_WSA_PASSWORD=

# Admin secret for action routes (see AGENTS.md section 15)
BIASLY_ADMIN_SECRET=
```

### `.env.local`

Append the same 3 keys (blank) only if any are missing from the file. Do not touch or
reorder any existing line.

## Security requirements

- `import "server-only"` at the top of every file in `lib/pipeline/`.
- `OXY_WSA_USERNAME`, `OXY_WSA_PASSWORD`, and `BIASLY_ADMIN_SECRET` are read only from
  `process.env` inside server-only modules — never referenced from any Client Component or
  code reachable from the browser bundle.
- `app/api/scrape/route.ts` checks `x-biasly-admin-secret` before any pipeline work runs
  and rejects missing/mismatched values with `401`.
- The secret is never read from a query string.
- No credentials, full request/response bodies, or raw article text are ever logged to the
  console or included in the `logs.summary` jsonb — only counts, domains, URLs, and error
  messages.
- Oxylabs `Authorization` header value is built with `Buffer.from(...).toString("base64")`
  and never itself logged or returned in any response.

## Acceptance criteria

- `POST /api/scrape` returns `401` when `x-biasly-admin-secret` is missing or wrong, before
  any Oxylabs or Supabase calls happen.
- `POST /api/scrape` returns `400` with validation details for a malformed body (e.g.
  `limitPerSource: -1`, `sourceIds` containing a non-UUID string).
- With a valid secret and no body, all active sources are scraped with `limitPerSource: 5`.
- Only same-domain homepage links are considered as candidates; non-article-reject-list
  paths and pages failing the per-domain/generic pattern are excluded before any detail
  page is fetched.
- Existing `original_url`s are never re-scraped or re-inserted (verified via `existsUrls`
  before any detail-page fetch for that URL).
- Only articles passing all of: article-specific title (not in the generic blocklist, ≥10
  chars), image URL present, published date present, canonical URL itself passing the
  article-URL check, and the §13 body-quality gate (3+ paragraphs or 900+ chars) are
  inserted.
- `articles.category` and `articles.location` are left `null` by every inserted row from
  this pipeline.
- No source's detail-page attempts exceed `limitPerSource * 3`.
- A single `logs` row is inserted per run with `type: 'scrape'`, correct `status`
  (`success`/`partial`/`failed` per the rule above), and a `summary` matching the returned
  JSON.
- Console output during a run includes, at minimum: run start with source count and limit,
  per-source homepage-fetch line, per-source candidates-found/rejected line, per-source
  duplicates-skipped line, per-source scraped/inserted line, any source-level error, and
  the final summary object.
- `npm install` completes with `cheerio` and `zod` added, no errors.
- No TypeScript errors.

## Checks to run

```bash
npm run typecheck
npm run lint
npm run build
```

(`build` is required — new server-only modules and the first API route were added.)

## Manual test steps

1. Add real values for `OXY_WSA_USERNAME`, `OXY_WSA_PASSWORD`, and `BIASLY_ADMIN_SECRET` to
   `.env.local` if not already present.
2. `npm install`, then `npm run dev`. Keep this terminal visible — scrape progress logs
   there (AGENTS.md §17).
3. In a separate terminal, confirm the 401 path:
   ```bash
   curl -i -X POST http://localhost:3000/api/scrape \
     -H "content-type: application/json" \
     -d '{}'
   # Expected: HTTP 401, {"error":"Unauthorized"}
   ```
4. Run a full scrape of all active sources (replace the secret with your real value):
   ```bash
   curl -i -X POST http://localhost:3000/api/scrape \
     -H "content-type: application/json" \
     -H "x-biasly-admin-secret: YOUR_SECRET" \
     -d '{}'
   ```
   Watch the dev server terminal for the `[scrape]` log lines and the final summary. The
   curl response should return the same summary object with HTTP 200.
5. Look up two source UUIDs in Supabase (`select id, name from sources;`) and run a scoped,
   smaller test:
   ```bash
   curl -i -X POST http://localhost:3000/api/scrape \
     -H "content-type: application/json" \
     -H "x-biasly-admin-secret: YOUR_SECRET" \
     -d '{"sourceIds":["<uuid-1>"],"limitPerSource":2}'
   ```
6. In the Supabase Table Editor, confirm new rows appeared in `articles` with `title`,
   `image_url`, `published_date`, and `raw_text` populated, `category`/`location` both
   `null`, and `analyzed_at` still `null`. Confirm one new row appeared in `logs` with
   `type: 'scrape'` and a `summary` matching what the terminal/curl showed.
7. Re-run step 4 immediately again and confirm the summary reports `duplicatesSkipped`
   greater than zero and no new rows are added for URLs already stored (append-only,
   no duplicates).
8. Run the three checks in "Checks to run" and report their output.
