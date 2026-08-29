# 007 — AI Article Analysis Pipeline

## Task goal

Implement the on-demand AI analysis pipeline behind `POST /api/analyze` (AGENTS.md §19):
detect articles that have no `article_analyses` row, send each one's title + cleaned body
to an OpenAI model via the Vercel AI SDK, validate the structured output with Zod,
normalize/derive the remaining fields, and save one `article_analyses` row per valid
result (which also sets `articles.analyzed_at`). Process in configurable batches, looping
until no pending articles remain for a full run. Write one `logs` row per run and log a
console summary, mirroring the scraper (prompt 006).

**Out of scope (explicitly):**

- Embeddings, pgvector, `article_analyses.embedding`, the Related Articles feature —
  AGENTS.md §20, a later prompt. Do not enable pgvector, do not add the column, do not
  call any embedding model.
- Any schema change — `article_analyses` already exists in `supabase/schema.sql` and
  `lib/supabase/types.ts` and matches §7/§19 exactly.
- Any UI change — all §19 card/detail UI was delivered in prompt 005.
- Oxylabs Scheduler, the cron pipeline route, `/api/cron/pipeline` — AGENTS.md §18, a
  later prompt. This prompt only implements the manual `POST /api/analyze` path.

## Skills read

- `.agents/skills/ai-sdk/SKILL.md` — never write AI SDK code from memory; the `ai`
  package ships version-matched docs at `node_modules/ai/docs/` and source at
  `node_modules/ai/src/` — read/grep those for the installed version. Provider package
  docs live at `node_modules/@ai-sdk/openai/docs/`. Use direct provider packages, not the
  AI Gateway (AGENTS.md §6 says "OpenAI provider"; the env table has `OPENAI_API_KEY`, not
  `AI_GATEWAY_API_KEY`). Run the type checker after changes; only set options that differ
  from defaults.
- `.agents/skills/supabase/SKILL.md` — service-role client is server-only; RLS posture is
  already satisfied by the existing schema (no changes here); do not use `.eq()` on a
  joined table in supabase-js (AGENTS.md §21) — the pending-article detection here does
  the anti-join in JavaScript instead.

## Existing code inspected

- `supabase/schema.sql` / `lib/supabase/types.ts` — `article_analyses` columns:
  `article_id uuid not null unique`, `summary text`, `sentiment_score double precision
  (-1..1)`, `sentiment_label text in (positive|neutral|negative)`, `bias_score double
  precision (-1..1)`, `bias_label text in (left|center|right|mixed|unclear)`,
  `left_percentage` / `center_percentage` / `right_percentage` `smallint (0..100)` with a
  table `CHECK (left + center + right = 100)`, `confidence double precision (0..1)`,
  `framing_notes text not null`, `loaded_terms text[] not null default '{}'`, `disclaimer
  text not null`, `model text not null`, `created_at`. No `embedding` column. No schema
  change in this prompt.
- `lib/supabase/queries/article-analyses.ts` — `insertAnalysis(analysis)` already inserts
  the row then sets `articles.analyzed_at = now()` for `analysis.article_id`; reused
  as-is. `getPendingAnalysisArticles(limit = 20)` is **broken for full runs** — it
  `.limit(20)`s `articles` and *then* filters in JS, so it stops finding pending articles
  once the first 20 rows all have analyses. It is not called anywhere yet (prompt 005
  notes confirm). This prompt replaces it — see "Files to modify".
- `lib/supabase/queries/logs.ts` — `insertLog(entry)` exists, used as-is. `logs.status`
  enum is `success | partial | failed` (no `running`); `logs.type` is `scrape | analyze`.
- `lib/supabase/queries/articles.ts` — service-role query patterns to follow (explicit
  `Row`/`Insert` types, `throw error`, `"server-only"` at top).
- `lib/pipeline/scrape.ts` + `app/api/scrape/route.ts` + `lib/pipeline/types.ts` (prompt
  006) — the patterns this prompt mirrors: `"server-only"` on every `lib/pipeline/*`
  file, thin route with `x-biasly-admin-secret` check returning `401` before any work,
  `export const maxDuration = 300`, Zod `safeParse` on the body returning `400` with
  `error.flatten()`, sequential processing with no `Promise.all` fan-out, a single `logs`
  row written at the end of the run, a `console.log("[scrape] summary", summary)` object,
  and `status` computed from whole-unit failures only.
- `components/article-card.tsx`, `app/news/[id]/page.tsx`,
  `components/details/bias-analysis-card.tsx`, `components/details/ai-summary-card.tsx` —
  already consume every §19 field (`sentiment_label`, `bias_label`, L/C/R %, `confidence`,
  `framing_notes`, `loaded_terms`, `disclaimer`, `summary`). Nothing to change; this
  pipeline just needs to populate rows the UI already knows how to render.
- `lib/types.ts` — `BiasLabel` / `SentimentLabel` string-literal unions already defined;
  reuse them.
- `package.json` — `zod` `^4.4.3` installed. `ai` and `@ai-sdk/openai` are **not**
  installed. `"typecheck": "tsc --noEmit"` script exists.
- `.env.example` — has Clerk, Supabase, Oxylabs, `BIASLY_ADMIN_SECRET`. No `OPENAI_API_KEY`,
  no `ANALYSIS_BATCH_SIZE`.
- `node_modules/next/dist/docs/` — resolvable; consult `01-app/.../route.md` route-handler
  docs at implementation time, same as prompt 006.

## Decisions and assumptions (agreed with user)

1. **AI SDK, direct provider.** Add `ai` + `@ai-sdk/openai` (latest stable, via `npm
   install ai @ai-sdk/openai` — no hand-picked versions). Use `generateObject` with a Zod
   schema for structured output. No AI Gateway. The implementation session verifies the
   exact `generateObject` signature/return shape against `node_modules/ai/docs/` for the
   installed version before writing the call.
2. **Model:** `gpt-4o-mini`. Defined as a single `MODEL` constant in
   `lib/ai/analyze-article.ts`. The literal resolved model id string is what gets saved to
   `article_analyses.model`.
3. **Layer split:**
   - `lib/ai/analyze-article.ts` — the "AI" layer: the Zod schema, the `generateObject`
     call, output validation, percentage normalization, derived-field computation.
     Exposes `analyzeArticle(input)` returning a DB-ready object (everything except
     `article_id`). Knows nothing about Supabase, batching, or logging.
   - `lib/pipeline/analyze.ts` — the "Pipeline" layer: `runAnalysis(options)` — resolve
     target articles, batch, loop, per-article retry, call `insertAnalysis`, count,
     `console.log` progress, write the `logs` row, return the summary.
   - `app/api/analyze/route.ts` — thin handler: secret check, Zod body parse, call
     `runAnalysis`, return the summary JSON.
4. **Route contract:** `POST /api/analyze`.
   - `x-biasly-admin-secret` header required; missing/wrong → `401 {"error":"Unauthorized"}`
     before any DB or model call (AGENTS.md §15).
   - `export const maxDuration = 300`.
   - Body, all optional: `{ articleIds?: string[] (each uuid), limit?: number (int > 0),
     batchSize?: number (int > 0) }`. Malformed → `400` with `parsed.error.flatten()`.
   - **No body** → analyze all pending, looping batch after batch until none remain.
   - **`limit: N`** → analyze at most N pending articles, then stop (no further loop).
   - **`articleIds`** → analyze exactly those ids that are still pending (no
     `article_analyses` row); silently ignore ids that are unknown or already analyzed;
     `limit` is ignored when `articleIds` is present.
   - **`batchSize`** → overrides the `ANALYSIS_BATCH_SIZE` env var; env default is `5`.
5. **Within a batch: sequential.** One `generateObject` call at a time, no `Promise.all`
   fan-out anywhere (mirrors prompt 006). A "batch" is the unit for the pending re-slice
   and for one console progress line.
6. **Pending detection (replaces the broken helper).** New
   `getUnanalyzedArticles(limit?)` in `lib/supabase/queries/article-analyses.ts`:
   - `select("article_id")` from `article_analyses` (all rows) → `Set<string>` of
     analyzed article ids.
   - `select("*")` from `articles` ordered by `scraped_at` ascending (oldest first).
   - filter out ids in the Set; apply `.slice(0, limit)` in JS only if `limit` given.
   - Also add `getArticlesByIds(ids: string[])` (chunked `.in("id", chunk)`, ≤15 per
     chunk, same pattern as `existsUrls`) for the `articleIds` path, then filter those to
     the ones not in the analyzed Set.
   - Delete the old `getPendingAnalysisArticles` (unused; replaced).
7. **Model input:** `title` + cleaned `raw_text` only. **The source name is never sent to
   the model** (AGENTS.md §19: "Do not infer based on source name alone"). `raw_text` is
   truncated to `MAX_BODY_CHARS = 12_000` characters before sending (whole-run token
   bound); truncation happens on a whitespace boundary near the cap, ellipsis appended.
8. **`bias_score` is derived, not asked of the AI:** `(right_percentage −
   left_percentage) / 100`, computed **after** percentage normalization, rounded to 4
   decimal places. Always lands in `-1..1`.
9. **Percentage normalization (code, not retry):** the model is told to return three
   integers 0–100 that sum to 100, but code always normalizes to guarantee the DB
   `CHECK (left + center + right = 100)`:
   - clamp each to `0..100`;
   - if all three are 0, fall back to `{ left: 0, center: 100, right: 0 }`;
   - otherwise scale to sum 100, `Math.floor` each, then distribute the leftover points
     (100 − sum of floors) one at a time to the buckets with the largest fractional
     remainder (largest-remainder method). Result is three ints summing to exactly 100.
10. **`disclaimer` is a fixed app constant**, not a model output field:
    `"This is an AI-estimated political framing, not an objective fact."` (the exact
    string the seed data uses). Defined once in `lib/ai/analyze-article.ts` and written to
    every row.
11. **Labels: trust the model.** The prompt instructs the §19 label rules (label matches
    the strongest percentage unless confidence is low or the percentages are close; use
    `unclear` with low confidence when evidence is weak). Zod only enforces the enum
    membership and numeric ranges — no code re-derivation of `sentiment_label` from
    `sentiment_score` or `bias_label` from percentages.
12. **`loaded_terms`:** Zod `array(string)`, may be empty. Code trims each, drops blanks,
    dedupes case-insensitively, caps at 10 (`slice(0, 10)`).
13. **Retry / failure:** on a thrown model error or a Zod/`generateObject` validation
    failure, retry the article **once**. Still failing → count it as `failed`, save
    nothing, leave the article pending (no persistent "failed" marker — mirrors the
    scraper). Accepted consequence: a permanently-malformed article is re-attempted on
    every future run.
14. **`skipped`:** an article that was pending but whose `raw_text` is empty/whitespace
    after `.trim()` (guard even though the scraper's §13 content gate should prevent it) —
    not sent to the model, not counted as `failed`.
15. **Run status + `logs` row:** one row per run, `type: 'analyze'`.
    - `status`: `success` if `failed === 0`; `partial` if `failed > 0 && analyzed > 0`;
      `failed` if `analyzed === 0 && failed > 0`.
    - Zero pending articles at the start → `status: 'success'`, `message: "No pending
      articles"`, all counters `0`.
    - `summary` jsonb = the returned summary object (below).
    - `message`: `null` unless zero-pending (above) or `status === 'failed'` (then a short
      string like `"All N articles failed analysis"`).
16. **`AnalysisSummary` shape** (also the route's JSON response):
    ```ts
    export type AnalysisSummary = {
      status: "success" | "partial" | "failed";
      pending: number;      // articles found needing analysis this run
      analyzed: number;     // rows saved
      failed: number;       // errored/invalid after the retry
      skipped: number;      // empty body, not sent to model
      batches: number;      // batch iterations executed
      durationMs: number;
      failureReasons: Record<string, number>; // e.g. { model_error: 2, invalid_output: 1 }
    };
    ```
    `failureReasons` keys: `"model_error"` (call threw) and `"invalid_output"`
    (`generateObject` / Zod rejected the shape after retry). Also `"insert_error"` if
    `insertAnalysis` throws (e.g. the unique-constraint race in decision 17).
17. **No concurrency locking** between overlapping `/api/analyze` runs (mirrors the
    scraper). A rare double-insert hits the `article_analyses.article_id` unique
    constraint → caught per-article, counted as `failed` with reason `"insert_error"`,
    run continues.
18. **Env:** add `OPENAI_API_KEY` and `ANALYSIS_BATCH_SIZE` (blank) to `.env.example`;
    append the same two keys (blank) to `.env.local` **only if missing** — never touch or
    reorder an existing line (identical rule to prompt 006). `@ai-sdk/openai` reads
    `OPENAI_API_KEY` from `process.env` automatically. `ANALYSIS_BATCH_SIZE` is optional;
    absent/invalid → default `5`.
19. **`"server-only"`** at the top of every new `lib/ai/*` and `lib/pipeline/*` file.

## Files to create

| File | Purpose |
|------|---------|
| `lib/ai/analyze-article.ts` | `MODEL` constant, `DISCLAIMER` constant, `MAX_BODY_CHARS`, the Zod output schema, `analyzeArticle(input)` — `generateObject` call + normalization + derived fields; returns `AnalysisFields` (the `article_analyses` Insert minus `article_id`) |
| `lib/pipeline/analyze.ts` | `runAnalysis(options: AnalyzeOptions): Promise<AnalysisSummary>` orchestrator |
| `app/api/analyze/route.ts` | `POST` handler |

## Files to modify

| File | Change |
|------|--------|
| `lib/pipeline/types.ts` | Add `AnalyzeOptions` and `AnalysisSummary` types |
| `lib/supabase/queries/article-analyses.ts` | Delete `getPendingAnalysisArticles`; add `getUnanalyzedArticles(limit?)` and `getArticlesByIds(ids)`; keep `insertAnalysis` as-is |
| `package.json` / lockfile | `npm install ai @ai-sdk/openai` |
| `.env.example` | Add `OPENAI_API_KEY=` and `ANALYSIS_BATCH_SIZE=` rows (with a comment referencing AGENTS.md §19/§21) |
| `.env.local` | Append `OPENAI_API_KEY=` and `ANALYSIS_BATCH_SIZE=` only if absent; never overwrite |

## Implementation requirements

### `lib/pipeline/types.ts` — append

```ts
export type AnalyzeOptions = {
  articleIds?: string[];
  limit?: number;
  batchSize?: number;
};

export type AnalysisSummary = {
  status: "success" | "partial" | "failed";
  pending: number;
  analyzed: number;
  failed: number;
  skipped: number;
  batches: number;
  durationMs: number;
  failureReasons: Record<string, number>;
};
```

### `lib/supabase/queries/article-analyses.ts`

- Keep `insertAnalysis` unchanged.
- Remove `getPendingAnalysisArticles` and its `ArticleWithAnalysisIds` type.
- Add:

```ts
type ArticleRow = Database["public"]["Tables"]["articles"]["Row"];
const ID_CHUNK_SIZE = 15;

async function analyzedArticleIds(): Promise<Set<string>> {
  const supabase = createServiceRoleClient();
  const { data, error } = await supabase.from("article_analyses").select("article_id");
  if (error) throw error;
  return new Set((data ?? []).map((r) => r.article_id));
}

export async function getUnanalyzedArticles(limit?: number): Promise<ArticleRow[]> {
  const supabase = createServiceRoleClient();
  const analyzed = await analyzedArticleIds();
  const { data, error } = await supabase
    .from("articles")
    .select("*")
    .order("scraped_at", { ascending: true });
  if (error) throw error;
  const pending = (data ?? []).filter((a) => !analyzed.has(a.id));
  return typeof limit === "number" ? pending.slice(0, limit) : pending;
}

export async function getArticlesByIds(ids: string[]): Promise<ArticleRow[]> {
  if (ids.length === 0) return [];
  const supabase = createServiceRoleClient();
  const analyzed = await analyzedArticleIds();
  const out: ArticleRow[] = [];
  for (let i = 0; i < ids.length; i += ID_CHUNK_SIZE) {
    const chunk = ids.slice(i, i + ID_CHUNK_SIZE);
    const { data, error } = await supabase.from("articles").select("*").in("id", chunk);
    if (error) throw error;
    for (const row of data ?? []) if (!analyzed.has(row.id)) out.push(row);
  }
  out.sort((a, b) => a.scraped_at.localeCompare(b.scraped_at));
  return out;
}
```

### `lib/ai/analyze-article.ts`

```ts
import "server-only";
import { generateObject } from "ai";
import { openai } from "@ai-sdk/openai";
import { z } from "zod";
import type { Database } from "@/lib/supabase/types";

export const MODEL = "gpt-4o-mini";
export const MAX_BODY_CHARS = 12_000;
export const DISCLAIMER =
  "This is an AI-estimated political framing, not an objective fact.";

// Fields written to article_analyses, minus article_id (set by the caller).
export type AnalysisFields = Omit<
  Database["public"]["Tables"]["article_analyses"]["Insert"],
  "article_id"
>;

const outputSchema = z.object({
  summary: z.string().min(1),
  sentimentScore: z.number().min(-1).max(1),
  sentimentLabel: z.enum(["positive", "neutral", "negative"]),
  politicalFramingLabel: z.enum(["left", "center", "right", "mixed", "unclear"]),
  leftPercentage: z.number().min(0).max(100),
  centerPercentage: z.number().min(0).max(100),
  rightPercentage: z.number().min(0).max(100),
  confidence: z.number().min(0).max(1),
  framingNotes: z.string().min(1),
  loadedTerms: z.array(z.string()),
});

export async function analyzeArticle(input: {
  title: string;
  body: string;
}): Promise<AnalysisFields> {
  const body = truncate(input.body, MAX_BODY_CHARS);

  const { object } = await generateObject({
    model: openai(MODEL),
    schema: outputSchema,
    system: SYSTEM_PROMPT,
    prompt: `TITLE: ${input.title}\n\nARTICLE TEXT:\n${body}`,
  });

  const { left, center, right } = normalizePercentages(
    object.leftPercentage,
    object.centerPercentage,
    object.rightPercentage,
  );
  const biasScore = Math.round(((right - left) / 100) * 10_000) / 10_000;

  return {
    summary: object.summary.trim(),
    sentiment_score: object.sentimentScore,
    sentiment_label: object.sentimentLabel,
    bias_score: biasScore,
    bias_label: object.politicalFramingLabel,
    left_percentage: left,
    center_percentage: center,
    right_percentage: right,
    confidence: object.confidence,
    framing_notes: object.framingNotes.trim(),
    loaded_terms: cleanTerms(object.loadedTerms),
    disclaimer: DISCLAIMER,
    model: MODEL,
  };
}
```

Helper behaviour:

- `truncate(text, max)` — if `text.length <= max`, return as-is; else cut at the last
  whitespace at or before `max` (fall back to a hard cut) and append `" …"`.
- `normalizePercentages(l, c, r)` — decision 9 exactly (clamp; all-zero →
  `{left:0,center:100,right:0}`; else scale to 100, floor, largest-remainder distribute
  the leftover). Returns three ints summing to 100.
- `cleanTerms(terms)` — `map(t => t.trim())`, drop falsy, dedupe case-insensitively
  keeping first occurrence, `slice(0, 10)`.
- `SYSTEM_PROMPT` — a concise instruction block covering:
  - the assistant analyzes a single news article's **text only** for sentiment and
    political framing; it must not use outside knowledge of the outlet or byline;
  - `summary`: a neutral, non-editorializing 2–4 sentence summary of what the article
    reports;
  - `sentimentScore` −1..1 and `sentimentLabel` describe the article's tone toward its
    subject; label should agree with the score sign (score near 0 → `neutral`);
  - `leftPercentage` / `centerPercentage` / `rightPercentage`: integers 0–100 that sum to
    100, estimating how the article's framing distributes across the political spectrum;
  - `politicalFramingLabel`: one of `left|center|right|mixed|unclear`; match the strongest
    percentage unless the percentages are close or `confidence` is low; when the evidence
    is weak use `unclear` and keep `confidence` low;
  - `confidence` 0..1: how strongly the article text supports the framing estimate;
  - `framingNotes`: 1–3 sentences citing specific framing/word-choice evidence from the
    text;
  - `loadedTerms`: loaded or emotionally charged words/phrases quoted from the article
    (empty array if none);
  - all estimates are AI approximations, not objective truth.

The implementation session must confirm the `generateObject` import path, argument names
(`schema`, `system`, `prompt`, `model`), and return shape (`{ object }`) against
`node_modules/ai/docs/` for the installed version, and adjust if they differ.

### `lib/pipeline/analyze.ts`

```ts
import "server-only";
import { getUnanalyzedArticles, getArticlesByIds, insertAnalysis }
  from "@/lib/supabase/queries/article-analyses";
import { insertLog } from "@/lib/supabase/queries/logs";
import { analyzeArticle } from "@/lib/ai/analyze-article";
import type { AnalyzeOptions, AnalysisSummary } from "./types";

const DEFAULT_BATCH_SIZE = 5;

export async function runAnalysis(options: AnalyzeOptions): Promise<AnalysisSummary> {
  const startedAt = Date.now();
  const batchSize = resolveBatchSize(options.batchSize);

  const targets = options.articleIds?.length
    ? await getArticlesByIds(options.articleIds)
    : await getUnanalyzedArticles(options.limit);

  console.log(
    `[analyze] started - pending: ${targets.length}, batchSize: ${batchSize}` +
    (options.articleIds?.length ? ` (by id)` : options.limit ? ` (limit ${options.limit})` : ""),
  );

  let analyzed = 0, failed = 0, skipped = 0, batches = 0;
  const failureReasons: Record<string, number> = {};
  const bump = (k: string) => { failureReasons[k] = (failureReasons[k] ?? 0) + 1; };

  for (let i = 0; i < targets.length; i += batchSize) {
    const batch = targets.slice(i, i + batchSize);
    batches++;
    for (const article of batch) {
      if (!article.raw_text.trim()) {
        skipped++;
        console.warn(`[analyze] skip ${article.id} - empty body`);
        continue;
      }
      try {
        const fields = await withRetry(() =>
          analyzeArticle({ title: article.title, body: article.raw_text }),
        );
        await insertAnalysis({ article_id: article.id, ...fields });
        analyzed++;
        console.log(`[analyze] ok ${article.id} - ${fields.bias_label} / ${fields.sentiment_label}`);
      } catch (err) {
        failed++;
        bump(classifyError(err));
        console.error(`[analyze] fail ${article.id}:`, err);
      }
    }
    console.log(
      `[analyze] batch ${batches} done - analyzed ${analyzed}, failed ${failed}, skipped ${skipped}`,
    );
  }

  const status: AnalysisSummary["status"] =
    failed === 0 ? "success" : analyzed > 0 ? "partial" : "failed";

  const summary: AnalysisSummary = {
    status, pending: targets.length, analyzed, failed, skipped,
    batches, durationMs: Date.now() - startedAt, failureReasons,
  };
  console.log("[analyze] summary", summary);

  await insertLog({
    type: "analyze",
    status,
    summary,
    message:
      targets.length === 0 ? "No pending articles"
      : status === "failed" ? `All ${targets.length} articles failed analysis`
      : null,
  });

  return summary;
}
```

- `resolveBatchSize(explicit?)` — `explicit` if a positive int; else
  `Number(process.env.ANALYSIS_BATCH_SIZE)` if a positive int; else `DEFAULT_BATCH_SIZE`.
- `withRetry(fn)` — `try { return await fn(); } catch { return await fn(); }` (exactly one
  retry; the second throw propagates).
- `classifyError(err)` — `"insert_error"` if the message looks like a Postgres/PostgREST
  duplicate-key / constraint error; `"invalid_output"` if it is a `generateObject` /
  no-object / Zod error (check the error name/class per the AI SDK docs, e.g.
  `NoObjectGeneratedError`, `TypeValidationError`); otherwise `"model_error"`.
- `summary` is cast where TypeScript needs a nudge to accept it as `logs.summary`'s `Json`
  (same as prompt 006's note).

### `app/api/analyze/route.ts`

```ts
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { runAnalysis } from "@/lib/pipeline/analyze";

export const maxDuration = 300;

const requestSchema = z.object({
  articleIds: z.array(z.string().uuid()).optional(),
  limit: z.number().int().positive().optional(),
  batchSize: z.number().int().positive().optional(),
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
    const summary = await runAnalysis(parsed.data);
    return NextResponse.json(summary);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Analysis failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
```

### `.env.example` — add

```
# OpenAI (see .agents/skills/ai-sdk, AGENTS.md sections 19/21)
OPENAI_API_KEY=

# Optional: articles analyzed per batch (default 5)
ANALYSIS_BATCH_SIZE=
```

### `.env.local`

Append `OPENAI_API_KEY=` and `ANALYSIS_BATCH_SIZE=` only if each key is absent. Do not
touch or reorder any existing line. The user fills in the real `OPENAI_API_KEY` before
testing.

## Security requirements

- `import "server-only"` at the top of `lib/ai/analyze-article.ts`, `lib/pipeline/analyze.ts`,
  and the modified `lib/supabase/queries/article-analyses.ts` (already present there).
- `OPENAI_API_KEY` and `BIASLY_ADMIN_SECRET` are read only from `process.env` inside
  server-only modules; never referenced from a Client Component or any browser-reachable
  code. No `NEXT_PUBLIC_` var is added.
- `app/api/analyze/route.ts` checks `x-biasly-admin-secret` and returns `401` before any
  Supabase read or model call. The secret is never read from a query string, never logged,
  never returned in a response.
- The model is called only from the server (`lib/ai/analyze-article.ts` → route). No model
  call, and no analysis, is triggerable from browser code (AGENTS.md §21).
- Console logs and `logs.summary` contain only ids, counts, labels, durations, and error
  messages — never `raw_text`, never full model prompts or responses, never credentials.
- No `SECURITY DEFINER`, no RLS/policy change, no new table — nothing in the Supabase
  security checklist is touched.

## Acceptance criteria

- `POST /api/analyze` returns `401` for a missing/wrong `x-biasly-admin-secret`, before any
  DB or OpenAI call.
- `POST /api/analyze` returns `400` with validation details for a malformed body (e.g.
  `limit: -1`, `articleIds: ["not-a-uuid"]`, `batchSize: 0`).
- With a valid secret and no body: every article with no `article_analyses` row is
  analyzed, processing in batches of `ANALYSIS_BATCH_SIZE` (or 5), looping until none
  remain. Articles are taken oldest-`scraped_at` first.
- `limit: N` stops after at most N articles; `articleIds: [...]` analyzes exactly those
  ids that are still pending and ignores `limit`; unknown/already-analyzed ids are
  silently skipped.
- Each saved `article_analyses` row: `left_percentage + center_percentage +
  right_percentage === 100` (DB CHECK never fires); `bias_score === round((right − left) /
  100, 4)` and within `-1..1`; `sentiment_score` in `-1..1`; `confidence` in `0..1`;
  `bias_label` in the 5-value enum; `sentiment_label` in the 3-value enum; `disclaimer`
  equals the constant; `loaded_terms` has ≤10 trimmed, deduped entries; `model` equals
  `"gpt-4o-mini"`.
- `articles.analyzed_at` is set (via `insertAnalysis`) only for articles whose analysis
  row was successfully saved — never for skipped or failed ones.
- Invalid model output triggers exactly one retry; a second failure increments `failed`
  with reason `invalid_output` / `model_error` / `insert_error` and saves nothing.
- Exactly one `logs` row per run, `type: 'analyze'`, `status` per decision 15, `summary`
  matching the returned JSON.
- Zero pending articles → `200` with all counters `0`, `status: 'success'`, and a `logs`
  row with `message: "No pending articles"`.
- Re-running immediately after a full successful run finds `pending: 0` and writes no new
  `article_analyses` rows.
- The old `getPendingAnalysisArticles` export is gone and nothing imports it.
- Console output includes: run-start line (pending count + batch size + mode), per-batch
  progress line, per-article ok/fail/skip lines, and the final `[analyze] summary` object.
- `npm install` adds `ai` and `@ai-sdk/openai` with no errors.
- No TypeScript errors.

## Checks to run

```bash
npm run typecheck
npm run lint
npm run build
```

(`build` is required — a new API route, new server-only modules, and new dependencies.)

## Manual test steps

1. Add a real `OPENAI_API_KEY` to `.env.local` (and optionally `ANALYSIS_BATCH_SIZE`, e.g.
   `3`). Confirm `BIASLY_ADMIN_SECRET` is already set from prompt 006.
2. `npm install`, then `npm run dev`. Keep this terminal visible — analysis progress logs
   here (AGENTS.md §17).
3. Ensure there are unanalyzed articles: either run `POST /api/scrape` (prompt 006) first,
   or in the Supabase SQL Editor delete a couple of `article_analyses` rows for existing
   seed articles (`delete from article_analyses where article_id in (select id from
   articles order by scraped_at limit 2);`) — the LEFT-JOIN detection picks them back up
   even though their `analyzed_at` is still set.
4. 401 path:
   ```bash
   curl -i -X POST http://localhost:3000/api/analyze -H "content-type: application/json" -d '{}'
   # Expected: HTTP 401 {"error":"Unauthorized"}
   ```
5. 400 path:
   ```bash
   curl -i -X POST http://localhost:3000/api/analyze \
     -H "content-type: application/json" \
     -H "x-biasly-admin-secret: YOUR_SECRET" \
     -d '{"limit":-1}'
   # Expected: HTTP 400 with validation details
   ```
6. Scoped run by id (look up two ids: `select id from articles order by scraped_at limit 2;`):
   ```bash
   curl -i -X POST http://localhost:3000/api/analyze \
     -H "content-type: application/json" \
     -H "x-biasly-admin-secret: YOUR_SECRET" \
     -d '{"articleIds":["<uuid-1>","<uuid-2>"]}'
   ```
   Watch the `[analyze]` log lines; the response is the summary object with HTTP 200.
7. In the Supabase Table Editor, confirm new `article_analyses` rows for those ids with
   all fields populated, `left+center+right = 100`, `model = 'gpt-4o-mini'`, and the
   matching `articles.analyzed_at` set. Confirm one new `logs` row (`type: 'analyze'`).
8. Full run:
   ```bash
   curl -i -X POST http://localhost:3000/api/analyze \
     -H "content-type: application/json" \
     -H "x-biasly-admin-secret: YOUR_SECRET" \
     -d '{}'
   ```
   Confirm it processes all remaining pending articles across multiple batches and ends
   with `status: "success"` (or `partial` with a non-empty `failureReasons` if a model
   call genuinely failed twice).
9. Re-run step 8 immediately — confirm `pending: 0`, `analyzed: 0`, `status: "success"`,
   `logs.message: "No pending articles"`, and no new `article_analyses` rows.
10. Open `/` and a couple of `/news/[id]` pages — confirm the newly analyzed articles now
    appear on the home page and render sentiment / framing / confidence / framing notes /
    loaded terms / disclaimer (the UI was already built in prompt 005).
11. Run the three checks in "Checks to run" and report their output.
```
