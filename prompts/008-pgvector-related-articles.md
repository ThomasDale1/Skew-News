# 008 — pgvector Embeddings and Related Articles

## Task goal

Implement AGENTS.md §20: enable pgvector, add an `embedding vector(1536)` column to
`article_analyses` with an IVFFlat cosine index, extend the AI analysis pipeline
(`POST /api/analyze`) to also generate a `text-embedding-3-small` embedding for each
article and save it, and replace the interim category-based "Related" queries on the news
details page with a real cosine-similarity search (up to 5 related articles), hidden when
the current article has no embedding.

Because pending detection is a LEFT-JOIN / `embedding IS NULL` check (AGENTS.md §19/§20),
existing `article_analyses` rows with no embedding — including all 6 seed rows — are
picked up for **embedding-only backfill** on the next `/api/analyze` run without
re-running the full analysis.

**Out of scope (explicitly):**

- `/api/cron/pipeline`, Vercel Cron config, Oxylabs Scheduler, `/api/oxylabs/*` — AGENTS.md
  §18, a later prompt. This prompt only touches the manual `POST /api/analyze` path.
- Any change to the scraper (prompt 006) or the analysis model / prompt / Zod schema /
  normalization logic in `lib/ai/analyze-article.ts` (prompt 007) beyond what is listed in
  "Files to modify".
- Any new env var. `OPENAI_API_KEY` is already in `.env.example` / `.env.local` (prompt
  007) and `@ai-sdk/openai` reads it from `process.env` automatically. `text-embedding-3-small`
  uses the same key.
- Re-running the schema against the live project — `supabase/schema.sql` is hand-applied
  by the user in the Supabase Dashboard SQL Editor (same convention as prompts 005–007).
- Any change to the `RelatedStory` view-model type or the `RelatedStoryCard` /
  `RelatedCoverageCard` components — they are fed the new query's results unchanged.

## Skills read

- `.agents/skills/supabase/SKILL.md` —
  - Verify pgvector / `vector` type / IVFFlat syntax and any recent breaking changes
    against `https://supabase.com/changelog.md` and the pgvector docs
    (`search_docs` / fetch `https://supabase.com/docs/guides/database/extensions/pgvector.md`
    and `https://supabase.com/docs/guides/ai/vector-columns.md`) **before** writing the SQL
    or the `.rpc()` call — do not write it from memory.
  - Security checklist: the similarity function is `SECURITY INVOKER` (never `DEFINER`);
    Postgres grants `EXECUTE` to `PUBLIC` by default, so explicitly
    `revoke execute ... from anon, authenticated`. No RLS/policy change — RLS is already
    enabled on `article_analyses` with no policies (service-role-only access, prompt 005).
  - Do not filter on a joined table with `.eq('foreignTable.col', …)` in supabase-js
    (AGENTS.md §21) — the vector ORDER BY is done inside a SQL function, called via
    `.rpc()`, precisely to avoid this.
  - After the schema change, run `get_advisors` (or `supabase db advisors`) and address
    anything it flags for the new column / index / function.
- `.agents/skills/ai-sdk/SKILL.md` — never write AI SDK code from memory. `ai` v7 and
  `@ai-sdk/openai` v4 are already installed. Read the bundled, version-matched docs at
  `node_modules/ai/docs/` (embeddings section) and `node_modules/@ai-sdk/openai/docs/`
  before writing the `embed()` call: confirm the import (`embed` from `"ai"`), the option
  names (`model`, `value`), the return shape (`{ embedding }` as `number[]`), and the
  exact way to reference an OpenAI embedding model (`openai.embedding(id)` vs
  `openai.textEmbeddingModel(id)`). Use the direct provider package, not the AI Gateway
  (AGENTS.md §6; env has `OPENAI_API_KEY`, not `AI_GATEWAY_API_KEY`). Run the type checker
  after changes; only set options that differ from defaults.

## Existing code inspected

- `supabase/schema.sql` — one hand-authored, re-runnable full-state script
  (`create table if not exists …`, `on conflict … do nothing`). `article_analyses` has no
  `embedding` column, no vector index. Header comment already says the embedding column is
  "added once pgvector is enabled (future prompt)". 6 seed `article_analyses` rows, all
  `model = 'seed-data'`, and their `articles` rows have `analyzed_at = NULL` (seed does not
  call `insertAnalysis`).
- `lib/supabase/types.ts` — hand-written `Database` type. `article_analyses.Row` has no
  `embedding`. `Functions: Record<string, never>` — no RPC typed yet.
- `lib/supabase/client.ts` — `createServiceRoleClient()`, `"server-only"`, service-role
  key. Used by every query module.
- `lib/supabase/queries/articles.ts` — `getHomeArticles`, `getArticleDetail` (both inner-
  join `article_analyses!inner(*)`), `getRelatedArticlesByCategory(articleId, category,
  limit = 5)` (interim; prompt 005 flagged it as the §20 stand-in), `existsUrls`,
  `insertArticle`. `formatPublishedDate()` and `toRelatedStory()` helpers live here;
  `toRelatedStory` is used **only** by `getRelatedArticlesByCategory`.
  `ARTICLE_WITH_ANALYSIS_SELECT = "*, source:sources(name), analysis:article_analyses!inner(*)"`.
- `lib/supabase/queries/article-analyses.ts` — `insertAnalysis(analysis)` inserts the row
  then unconditionally sets `articles.analyzed_at = now()`. `analyzedArticleIds()` →
  `Set<string>` from `select("article_id")`. `getUnanalyzedArticles(limit?)` and
  `getArticlesByIds(ids)` do the JS anti-join (pending = no `article_analyses` row),
  ordered by `scraped_at` asc, `ID_CHUNK_SIZE = 15`.
- `lib/ai/analyze-article.ts` — `MODEL = "gpt-4o-mini"`, `MAX_BODY_CHARS = 12_000`,
  `DISCLAIMER`, Zod `outputSchema`, `analyzeArticle({title, body})` →
  `AnalysisFields` (= `article_analyses` Insert minus `article_id`). `truncate()` helper
  (whitespace-boundary cut + `" …"`). No embedding logic.
- `lib/pipeline/analyze.ts` — `runAnalysis(options)`: resolve targets
  (`getArticlesByIds` if `articleIds`, else `getUnanalyzedArticles(limit)`), batch by
  `resolveBatchSize()` (`ANALYSIS_BATCH_SIZE` env, default 5), per-article
  `withRetry(fn)` (exactly one retry), `insertAnalysis`, counters
  (`analyzed / failed / skipped / batches`), `classifyError` →
  `invalid_output | insert_error | model_error`, `console.log("[analyze] summary", …)`,
  one `logs` row (`type: 'analyze'`), status = `failed === 0 ? success : analyzed > 0 ?
  partial : failed`. `NoObjectGeneratedError` / `TypeValidationError` imported from `"ai"`.
- `lib/pipeline/types.ts` — `AnalyzeOptions { articleIds?, limit?, batchSize? }` and
  `AnalysisSummary { status, pending, analyzed, failed, skipped, batches, durationMs,
  failureReasons }`. (These are the only real copies — the block in prompt 007 is a
  transcript, not a second file.)
- `app/api/analyze/route.ts` — thin `POST`: `x-biasly-admin-secret` → `401`, Zod
  `safeParse` → `400` with `error.flatten()`, `export const maxDuration = 300`, calls
  `runAnalysis`, returns the summary JSON.
- `app/news/[id]/page.tsx` — Server Component. `getArticleDetail(id)` → `notFound()` if
  null; `const related = await getRelatedArticlesByCategory(article.id, article.category)`.
  `related` feeds **both** the "Related Stories" `<section>` (rendered only when
  `related.length > 0`, grid of `<RelatedStoryCard>`) **and** the sidebar
  `<RelatedCoverageCard stories={related} />` (which itself `return null`s on empty).
  Clerk gating (`isLocked`, `<LockedOverlay>`, `inert`) wraps the body + sidebar.
- `components/details/related-story-card.tsx` / `related-coverage-card.tsx` — consume
  `RelatedStory` (`id, title, category, location, imageUrl, publishedDate, sourceName,
  biasLabel`). No change needed.
- `lib/types.ts` — `RelatedStory`, `BiasLabel`, `SentimentLabel`, `DetailArticle`. No
  change needed (`DetailArticle` stays free of the embedding array).
- `package.json` — `ai ^7.0.83`, `@ai-sdk/openai ^4.0.50`, `@supabase/supabase-js
  ^2.112.4`, `zod ^4.4.3`. No install needed.
- `.env.example` — already has `OPENAI_API_KEY=` and `ANALYSIS_BATCH_SIZE=`.
- `node_modules/next/dist/docs/` — resolvable; consult route-handler docs at
  implementation time if anything about the route surface is unclear (nothing about the
  route contract changes here).

## Decisions and assumptions (agreed with user)

1. **Embedding input = `title + "\n\n" + summary`.** The neutral `article_analyses.summary`
   is a clean, dense, topical distillation and is always available in both code paths
   (full path: just produced; backfill path: read from the existing row). Truncated to
   `MAX_EMBEDDING_CHARS = 8_000` on a whitespace boundary (reuse the same `truncate`
   behavior as `analyze-article.ts` — either export/share it or duplicate the tiny
   helper; implementer's choice, keep it DRY if cheap). The source name is never part of
   the embedded text (AGENTS.md §19).
2. **Embedding model:** `text-embedding-3-small`, native 1536 dimensions — do **not** pass
   a `dimensions` option. `EMBEDDING_MODEL`, `EMBEDDING_DIMENSIONS = 1536`,
   `MAX_EMBEDDING_CHARS` are constants in the new `lib/ai/embed-article.ts`.
   `embedArticle()` throws if `embedding.length !== EMBEDDING_DIMENSIONS`.
3. **Layer split (AGENTS.md §5):**
   - `lib/ai/embed-article.ts` — the "AI" layer for embeddings: constants + the `embed()`
     call + dimension check. Exposes `embedArticle({title, summary}): Promise<number[]>`.
     Knows nothing about Supabase, batching, or logging. `"server-only"` at top.
   - `lib/pipeline/analyze.ts` — orchestrates full-analysis vs embedding-only work per
     article, retries, DB writes, counters, logging.
   - `lib/supabase/queries/*` — all DB access.
   - `app/api/analyze/route.ts` — unchanged surface (no code change expected; confirm it
     still compiles against the new `runAnalysis`).
4. **pgvector enablement:** the user enables it in the Supabase Dashboard
   (Database → Extensions), per AGENTS.md §20. `supabase/schema.sql` **also** carries
   `create extension if not exists vector with schema extensions;` (idempotent, matches
   Supabase's convention of keeping `vector` in the `extensions` schema) so a fresh
   paste-run of the whole file is self-sufficient.
5. **`embedding` column:** `vector(1536)`, **nullable**, no default. Added both inside the
   `create table if not exists article_analyses (…)` block (fresh runs) **and** as
   `alter table article_analyses add column if not exists embedding vector(1536);`
   immediately after the table (needed for the already-created live DB; harmless on a
   fresh run). Not in the initial-schema exclusion list any more — update the header
   comment.
6. **Index:** `create index if not exists article_analyses_embedding_idx on
   article_analyses using ivfflat (embedding vector_cosine_ops) with (lists = 10);`
   `lists = 10` is a deliberate small-dataset choice (seed set is 6 rows; pgvector
   guidance is ~rows/1000). Leave an inline SQL comment noting this should be revisited /
   the index rebuilt once `article_analyses` holds real volume. Cosine (`<=>`,
   `vector_cosine_ops`) per AGENTS.md §20.
7. **Similarity search = a Postgres RPC returning full rows.** Add to `schema.sql`:

   ```sql
   create or replace function match_articles(
     query_embedding vector(1536),
     match_count int,
     exclude_id uuid
   )
   returns table (
     id uuid,
     title text,
     category text,
     location text,
     image_url text,
     published_date timestamptz,
     source_name text,
     bias_label text,
     similarity double precision
   )
   language sql
   stable
   as $$
     select
       a.id, a.title, a.category, a.location, a.image_url, a.published_date,
       s.name as source_name, an.bias_label,
       1 - (an.embedding <=> query_embedding) as similarity
     from article_analyses an
     join articles a on a.id = an.article_id
     join sources s on s.id = a.source_id
     where an.embedding is not null
       and a.id <> exclude_id
     order by an.embedding <=> query_embedding
     limit match_count
   $$;

   revoke execute on function match_articles(vector, int, uuid) from anon, authenticated;
   ```

   `SECURITY INVOKER` (the default — do **not** add `SECURITY DEFINER`). Called only with
   the service-role key, which bypasses RLS. The `revoke` is defense-in-depth so the
   auto-exposed PostgREST RPC returns nothing to `anon` / `authenticated`. Put the
   `create or replace function` + `revoke` in `schema.sql` right after the index (works on
   both fresh and existing DBs — `create or replace`).
8. **`article_analyses` type (`lib/supabase/types.ts`):**
   - `Row.embedding: string | null` — pgvector serializes back through PostgREST as a
     string like `"[0.0123,-0.045,…]"`.
   - `Insert.embedding?: number[] | string | null`, `Update.embedding?: number[] | string
     | null`.
   - Add a `Functions` entry for `match_articles` with `Args` (`query_embedding`,
     `match_count`, `exclude_id`) and `Returns` (an array of the row shape from decision 7)
     so `supabase.rpc("match_articles", …)` type-checks.
   - The implementation session **must confirm** against the Supabase pgvector + supabase-js
     docs how a `vector` value is (a) read back (string vs array) and (b) accepted on
     write / as an RPC arg (raw `number[]` vs `JSON.stringify`), and adjust the types +
     the two call sites (`updateAnalysisEmbedding`, `getRelatedArticles`,
     `getArticleEmbedding`) to match. The prompt's parsing/serialization notes below are
     the expected shape, not a substitute for checking.
9. **Pending-work detection (replaces `getUnanalyzedArticles`).** New
   `getPendingAnalysisWork(limit?)` in `lib/supabase/queries/article-analyses.ts` returns
   a tagged union, oldest `scraped_at` first:

   ```ts
   export type PendingWork =
     | { article: ArticleRow; mode: "full" }
     | { article: ArticleRow; mode: "embedding_only"; summary: string };
   ```

   - `select("article_id, summary")` from `article_analyses` (all rows) →
     `Map<article_id, summary>`.
   - `select("article_id")` from `article_analyses` **filtered** `.not("embedding", "is",
     null)` → `Set<article_id>` (no vectors transferred).
   - `select("*")` from `articles` ordered `scraped_at` asc.
   - Per article: not in the summary map → `{ mode: "full" }`; in the map but not in the
     embedded set → `{ mode: "embedding_only", summary }`; in both → omit.
   - `typeof limit === "number"` → `.slice(0, limit)` the combined list (JS).
10. **`getArticlesByIds(ids)`** (the `articleIds` path) returns the same `PendingWork[]`,
    chunked `.in("id", chunk)` at ≤15, same classification, unknown / fully-done ids
    silently omitted, sorted by `scraped_at` asc.
11. **DB write helpers (`lib/supabase/queries/article-analyses.ts`):**
    - `insertAnalysis(analysis: Insert)` — insert the row as given. Then set
      `articles.analyzed_at = now()` **only if `analysis.embedding != null`**. (Full path
      with a successful embedding passes `embedding`; full path where embedding failed
      passes the object without `embedding` → row saved, `analyzed_at` stays NULL.)
    - New `updateAnalysisEmbedding(articleId: string, embedding: number[]): Promise<void>`
      — `update({ embedding }).eq("article_id", articleId)` on `article_analyses`, then set
      `articles.analyzed_at = now()` for that `articleId`. Used by the backfill path.
    - Delete `analyzedArticleIds`, `getUnanalyzedArticles` (replaced by decision 9). Keep
      `ID_CHUNK_SIZE`.
12. **`runAnalysis` per-article flow:**
    - **`mode: "full"`**
      - `!article.raw_text.trim()` → `skipped++`, `console.warn`, continue.
      - `fields = await withRetry(() => analyzeArticle({ title, body: raw_text }))`.
        Throw after retry → `failed++`, `bump(classifyError(err))`, continue (nothing
        saved).
      - `let embedding: number[] | null = null;` then
        `try { embedding = await withRetry(() => embedArticle({ title, summary: fields.summary })); }
        catch (err) { bump("embedding_error"); console.warn("[analyze] embed-fail " + id); }`
      - `await insertAnalysis({ article_id: article.id, ...fields, ...(embedding ? { embedding } : {}) })`.
        Throw → `failed++`, `bump("insert_error")`, continue.
      - `analyzed++`; if `embedding` → `embedded++`.
      - `console.log("[analyze] ok " + id + " - " + fields.bias_label + " / " + fields.sentiment_label + (embedding ? " +embed" : " (embed deferred)"))`.
    - **`mode: "embedding_only"`**
      - `let embedding: number[];`
        `try { embedding = await withRetry(() => embedArticle({ title: article.title, summary: work.summary })); }
        catch (err) { failed++; bump("embedding_error"); console.error(...); continue; }`
      - `await updateAnalysisEmbedding(article.id, embedding)`. Throw → `failed++`,
        `bump("insert_error")`, continue.
      - `embedded++; embeddingBackfilled++;`
      - `console.log("[analyze] embed-backfill ok " + id)`.
    - Batching, `withRetry`, `resolveBatchSize` unchanged. Per-batch line extended with
      `embedded` / `embeddingBackfilled`.
13. **`classifyError`** gains no new branch for embeddings — embedding failures are
    `bump("embedding_error")`d directly at the call site (they are not routed through
    `classifyError`). `classifyError` still handles `analyzeArticle` / `insert` throws.
14. **`AnalysisSummary` (in `lib/pipeline/types.ts`) gains:**
    ```ts
    embedded: number;            // embeddings written this run (full path + backfill)
    embeddingBackfilled: number; // subset of `embedded` from the embedding_only path
    ```
    `pending` = total `PendingWork` items this run (full + embedding_only). `analyzed` =
    full `article_analyses` rows inserted (with or without embedding). `skipped` = empty
    `raw_text` (full mode only). `failed` = items where nothing was persisted (full:
    analysis threw; embedding_only: embedding threw, or the update threw).
15. **Run status:**
    - `success` — `failed === 0` **and** no `embedding_error` in `failureReasons`.
    - `partial` — otherwise, if any work landed (`analyzed > 0 || embedded > 0`).
    - `failed` — `analyzed === 0 && embedded === 0 && failed > 0`.
    - Zero pending → `success`, all counters `0`, `logs.message = "No pending articles"`.
    - `logs.message` on `failed` → e.g. `"All N pending items failed"`. Otherwise `null`
      (an `embedding_error`-only run is `partial` with `message: null`).
16. **Console + `logs.summary`** still contain only ids, counts, labels, durations, error
    messages — never `raw_text`, never `summary` text, never the embedding vector, never
    credentials.
17. **Details page (`app/news/[id]/page.tsx`):**
    - `import { getArticleDetail, getRelatedArticles, getArticleEmbedding } from
      "@/lib/supabase/queries/articles";` (drop `getRelatedArticlesByCategory`).
    - After `getArticleDetail`: `const embedding = await getArticleEmbedding(article.id);`
      then `const related = embedding ? await getRelatedArticles(article.id, embedding) :
      [];`
    - Everything downstream is unchanged: the "Related Stories" `<section>` still guards on
      `related.length > 0`; `<RelatedCoverageCard stories={related} />` still self-hides on
      empty. Result: when the article has no embedding, **both** related surfaces
      disappear (AGENTS.md §20).
    - Clerk gating unchanged.
18. **`lib/supabase/queries/articles.ts`:**
    - Delete `getRelatedArticlesByCategory` and the now-unused `toRelatedStory` helper.
      Keep `RelatedStory` import only if still referenced (it is, by the two new mappers
      below — or inline the mapping).
    - `getArticleEmbedding(articleId: string): Promise<number[] | null>` —
      `.from("article_analyses").select("embedding").eq("article_id", articleId)
      .maybeSingle()`; `null` if no row or `embedding` null; else parse the pgvector
      string to `number[]` (`JSON.parse` if `typeof === "string"`, per decision 8's
      verification).
    - `getRelatedArticles(articleId: string, embedding: number[], limit = 5):
      Promise<RelatedStory[]>` —
      `supabase.rpc("match_articles", { query_embedding: <embedding per decision 8>,
      match_count: limit, exclude_id: articleId })`; `if (error) throw error;` map each
      returned row → `RelatedStory` (`imageUrl: row.image_url`, `publishedDate:
      formatPublishedDate(row.published_date)`, `sourceName: row.source_name`, `biasLabel:
      row.bias_label as BiasLabel`, `category` / `location` pass through). The RPC already
      filters `embedding is not null`, excludes the current article, orders by distance,
      and limits — no extra JS filtering.
19. **`getRelatedArticlesByCategory` callers:** only `app/news/[id]/page.tsx`. The
    `articles_category_idx` index stays (category is still displayed; dropping it would
    need its own migration for no benefit).
20. **Seed embeddings** are produced by running `POST /api/analyze` with `{}` after the
    migration — the 6 seed rows are `embedding_only` pending and get backfilled (and their
    `articles.analyzed_at` set for the first time). No embedding data is hand-written into
    `schema.sql` (SQL can't call OpenAI).
21. **`withRetry`** is reused for the embedding call (exactly one retry, second throw
    propagates) — same helper, no change.
22. **`import "server-only"`** at the top of `lib/ai/embed-article.ts`; already present in
    every file being modified under `lib/`.

## Files to create

| File | Purpose |
|------|---------|
| `lib/ai/embed-article.ts` | `EMBEDDING_MODEL`, `EMBEDDING_DIMENSIONS`, `MAX_EMBEDDING_CHARS`, `embedArticle({title, summary}): Promise<number[]>` — AI SDK `embed()` + dimension check |

## Files to modify

| File | Change |
|------|--------|
| `supabase/schema.sql` | Header comment update; `create extension … vector`; `embedding vector(1536)` in the `article_analyses` block + `alter table … add column if not exists`; IVFFlat index (`lists = 10`); `match_articles` function + `revoke execute` |
| `lib/supabase/types.ts` | `article_analyses` `Row`/`Insert`/`Update` gain `embedding`; add `Functions.match_articles` |
| `lib/supabase/queries/article-analyses.ts` | Delete `analyzedArticleIds` + `getUnanalyzedArticles`; add `PendingWork` type, `getPendingAnalysisWork(limit?)`, `updateAnalysisEmbedding(articleId, embedding)`; change `getArticlesByIds` return to `PendingWork[]`; make `insertAnalysis`'s `analyzed_at` write conditional on `embedding != null` |
| `lib/pipeline/types.ts` | `AnalysisSummary` gains `embedded`, `embeddingBackfilled` |
| `lib/pipeline/analyze.ts` | Branch per `PendingWork.mode`; call `embedArticle`; new counters; status rule (decision 15); extended console lines; `logs.message` per decision 15 |
| `lib/supabase/queries/articles.ts` | Delete `getRelatedArticlesByCategory` + `toRelatedStory`; add `getArticleEmbedding`, `getRelatedArticles` |
| `app/news/[id]/page.tsx` | Swap the related-articles data source to `getArticleEmbedding` + `getRelatedArticles` |
| `app/api/analyze/route.ts` | Only if a type change forces it — surface unchanged |

No `package.json` / lockfile change. No `.env*` change.

## Implementation requirements

### `supabase/schema.sql`

- Update the top comment: the `article_analyses.embedding` line no longer says "future
  prompt" — it is now part of the schema (added by prompt 008).
- Immediately after the opening comments, before `create table if not exists sources`:
  ```sql
  create extension if not exists vector with schema extensions;
  ```
- In `create table if not exists article_analyses (…)` add, after `model text not null`:
  ```sql
  embedding vector(1536),
  ```
- Immediately after the `article_analyses` `create table` statement:
  ```sql
  -- Existing databases: create table if not exists won't add the column above.
  alter table article_analyses add column if not exists embedding vector(1536);

  -- IVFFlat cosine index. lists = 10 suits the current tiny dataset (pgvector guidance is
  -- ~rows/1000); rebuild with a larger lists once article_analyses holds real volume.
  create index if not exists article_analyses_embedding_idx
    on article_analyses using ivfflat (embedding vector_cosine_ops) with (lists = 10);
  ```
- After the index, the `match_articles` function + `revoke` exactly as in decision 7.
- Do not touch the seed blocks. (Seed `article_analyses` rows keep `embedding` NULL and
  are backfilled at runtime — see manual test steps.)
- Verify `vector` type resolution (`extensions` schema on the role `search_path`), the
  `ivfflat` / `vector_cosine_ops` spelling, and `create extension … with schema …` against
  current Supabase docs before finalizing.

### `lib/supabase/types.ts`

- `article_analyses.Row`: add `embedding: string | null`.
- `article_analyses.Insert`: add `embedding?: number[] | string | null`.
- `article_analyses.Update`: add `embedding?: number[] | string | null`.
- Replace `Functions: Record<string, never>` with:
  ```ts
  Functions: {
    match_articles: {
      Args: {
        query_embedding: string | number[];
        match_count: number;
        exclude_id: string;
      };
      Returns: {
        id: string;
        title: string;
        category: string | null;
        location: string | null;
        image_url: string;
        published_date: string;
        source_name: string;
        bias_label: "left" | "center" | "right" | "mixed" | "unclear";
        similarity: number;
      }[];
    };
  };
  ```
  Adjust `Args`/`Returns` to whatever the installed supabase-js expects for a table-
  returning RPC (check `node_modules/@supabase/supabase-js` types / Supabase docs — some
  versions want `Returns` as the element type, not the array).

### `lib/ai/embed-article.ts`

```ts
import "server-only";
import { embed } from "ai";
import { openai } from "@ai-sdk/openai";

export const EMBEDDING_MODEL = "text-embedding-3-small";
export const EMBEDDING_DIMENSIONS = 1536;
export const MAX_EMBEDDING_CHARS = 8_000;

export async function embedArticle(input: {
  title: string;
  summary: string;
}): Promise<number[]> {
  const value = truncate(`${input.title}\n\n${input.summary}`, MAX_EMBEDDING_CHARS);

  const { embedding } = await embed({
    model: openai.embedding(EMBEDDING_MODEL), // verify: openai.embedding vs openai.textEmbeddingModel
    value,
  });

  if (embedding.length !== EMBEDDING_DIMENSIONS) {
    throw new Error(
      `Unexpected embedding dimension ${embedding.length}, expected ${EMBEDDING_DIMENSIONS}`,
    );
  }
  return embedding;
}
```

- `truncate(text, max)` — same contract as `analyze-article.ts`: return as-is if within
  `max`; else cut at the last whitespace at/before `max` (hard cut fallback) and append
  `" …"`. Share the helper with `analyze-article.ts` if that is cheap and non-disruptive
  (e.g. move it to a small `lib/ai/text.ts`); otherwise duplicate the ~6 lines. Do not
  refactor anything else in `analyze-article.ts`.
- Confirm the `embed` import path, option names (`model`, `value`), and return field
  (`embedding: number[]`) against `node_modules/ai/docs/` for the installed version.

### `lib/supabase/queries/article-analyses.ts`

```ts
import "server-only";
import { createServiceRoleClient } from "@/lib/supabase/client";
import type { Database } from "@/lib/supabase/types";

type ArticleRow = Database["public"]["Tables"]["articles"]["Row"];

const ID_CHUNK_SIZE = 15;

export type PendingWork =
  | { article: ArticleRow; mode: "full" }
  | { article: ArticleRow; mode: "embedding_only"; summary: string };

export async function insertAnalysis(
  analysis: Database["public"]["Tables"]["article_analyses"]["Insert"],
): Promise<void> {
  const supabase = createServiceRoleClient();
  const { error: insertError } = await supabase.from("article_analyses").insert(analysis);
  if (insertError) throw insertError;

  if (analysis.embedding != null) {
    const { error: updateError } = await supabase
      .from("articles")
      .update({ analyzed_at: new Date().toISOString() })
      .eq("id", analysis.article_id);
    if (updateError) throw updateError;
  }
}

export async function updateAnalysisEmbedding(
  articleId: string,
  embedding: number[],
): Promise<void> {
  const supabase = createServiceRoleClient();
  const { error: updateError } = await supabase
    .from("article_analyses")
    .update({ embedding }) // serialization per types.ts decision 8 verification
    .eq("article_id", articleId);
  if (updateError) throw updateError;

  const { error: articleError } = await supabase
    .from("articles")
    .update({ analyzed_at: new Date().toISOString() })
    .eq("id", articleId);
  if (articleError) throw articleError;
}

async function analysisSummaries(): Promise<Map<string, string>> {
  const supabase = createServiceRoleClient();
  const { data, error } = await supabase
    .from("article_analyses")
    .select("article_id, summary");
  if (error) throw error;
  return new Map((data ?? []).map((r) => [r.article_id, r.summary]));
}

async function embeddedArticleIds(): Promise<Set<string>> {
  const supabase = createServiceRoleClient();
  const { data, error } = await supabase
    .from("article_analyses")
    .select("article_id")
    .not("embedding", "is", null);
  if (error) throw error;
  return new Set((data ?? []).map((r) => r.article_id));
}

function classify(
  article: ArticleRow,
  summaries: Map<string, string>,
  embedded: Set<string>,
): PendingWork | null {
  const summary = summaries.get(article.id);
  if (summary === undefined) return { article, mode: "full" };
  if (!embedded.has(article.id)) return { article, mode: "embedding_only", summary };
  return null;
}

export async function getPendingAnalysisWork(limit?: number): Promise<PendingWork[]> {
  const supabase = createServiceRoleClient();
  const [summaries, embedded] = await Promise.all([
    analysisSummaries(),
    embeddedArticleIds(),
  ]);
  const { data, error } = await supabase
    .from("articles")
    .select("*")
    .order("scraped_at", { ascending: true });
  if (error) throw error;

  const pending: PendingWork[] = [];
  for (const article of data ?? []) {
    const work = classify(article, summaries, embedded);
    if (work) pending.push(work);
  }
  return typeof limit === "number" ? pending.slice(0, limit) : pending;
}

export async function getArticlesByIds(ids: string[]): Promise<PendingWork[]> {
  if (ids.length === 0) return [];
  const supabase = createServiceRoleClient();
  const [summaries, embedded] = await Promise.all([
    analysisSummaries(),
    embeddedArticleIds(),
  ]);
  const rows: ArticleRow[] = [];
  for (let i = 0; i < ids.length; i += ID_CHUNK_SIZE) {
    const chunk = ids.slice(i, i + ID_CHUNK_SIZE);
    const { data, error } = await supabase.from("articles").select("*").in("id", chunk);
    if (error) throw error;
    rows.push(...(data ?? []));
  }
  rows.sort((a, b) => a.scraped_at.localeCompare(b.scraped_at));

  const pending: PendingWork[] = [];
  for (const article of rows) {
    const work = classify(article, summaries, embedded);
    if (work) pending.push(work);
  }
  return pending;
}
```

- `.not("embedding", "is", null)` is a filter on the **base** table `article_analyses`,
  not a joined table — allowed. Verify the exact `.not(column, "is", null)` form against
  supabase-js docs (some versions prefer `.filter("embedding", "not.is", null)`).

### `lib/pipeline/types.ts`

`AnalysisSummary` becomes:

```ts
export type AnalysisSummary = {
  status: "success" | "partial" | "failed";
  pending: number;
  analyzed: number;
  embedded: number;
  embeddingBackfilled: number;
  failed: number;
  skipped: number;
  batches: number;
  durationMs: number;
  failureReasons: Record<string, number>;
};
```

`AnalyzeOptions` unchanged.

### `lib/pipeline/analyze.ts`

- Import `embedArticle` from `@/lib/ai/embed-article` and the new query names
  (`getPendingAnalysisWork`, `getArticlesByIds`, `insertAnalysis`,
  `updateAnalysisEmbedding`).
- `const targets: PendingWork[] = options.articleIds?.length ?
  await getArticlesByIds(options.articleIds) : await
  getPendingAnalysisWork(options.limit);`
- Counters: `analyzed, embedded, embeddingBackfilled, failed, skipped, batches` all start
  `0`. `failureReasons` + `bump` unchanged.
- Per-item branch exactly as decision 12. Use `withRetry` for both `analyzeArticle` and
  `embedArticle`.
- Run-start log: `` `[analyze] started - pending: ${targets.length} (full ${nFull},
  backfill ${nEmbedOnly}), batchSize: ${batchSize}${mode}` `` where `nFull` /
  `nEmbedOnly` are counts of the two modes.
- Per-batch log: `` `[analyze] batch ${batches} done - analyzed ${analyzed}, embedded
  ${embedded}, backfilled ${embeddingBackfilled}, failed ${failed}, skipped ${skipped}` ``
- Status per decision 15 (note the `embedding_error`-in-`failureReasons` condition, not
  just `failed`).
- `summary` object = the new `AnalysisSummary` shape; `console.log("[analyze] summary",
  summary)`.
- `insertLog({ type: "analyze", status, summary, message })` with `message` per decision
  15 (`"No pending articles"` when `targets.length === 0`; `` `All ${targets.length}
  pending items failed` `` when `status === "failed"`; else `null`).
- Keep the existing `summary` cast for `logs.summary`'s `Json` type if TS needs it.

### `lib/supabase/queries/articles.ts`

- Remove `getRelatedArticlesByCategory` and `toRelatedStory`. Keep `formatPublishedDate`.
- Add:

```ts
export async function getArticleEmbedding(articleId: string): Promise<number[] | null> {
  const supabase = createServiceRoleClient();
  const { data, error } = await supabase
    .from("article_analyses")
    .select("embedding")
    .eq("article_id", articleId)
    .maybeSingle();
  if (error) throw error;
  const raw = data?.embedding;
  if (raw == null) return null;
  return typeof raw === "string" ? (JSON.parse(raw) as number[]) : (raw as number[]);
}

export async function getRelatedArticles(
  articleId: string,
  embedding: number[],
  limit = 5,
): Promise<RelatedStory[]> {
  const supabase = createServiceRoleClient();
  const { data, error } = await supabase.rpc("match_articles", {
    query_embedding: embedding, // serialization per types.ts decision 8 verification
    match_count: limit,
    exclude_id: articleId,
  });
  if (error) throw error;
  return (data ?? []).map((row) => ({
    id: row.id,
    title: row.title,
    category: row.category,
    location: row.location,
    imageUrl: row.image_url,
    publishedDate: formatPublishedDate(row.published_date),
    sourceName: row.source_name,
    biasLabel: row.bias_label as BiasLabel,
  }));
}
```

- Ensure `BiasLabel` / `RelatedStory` imports are present; drop any import left unused
  after deleting `getRelatedArticlesByCategory`.

### `app/news/[id]/page.tsx`

- Import line: `import { getArticleDetail, getRelatedArticles, getArticleEmbedding } from
  "@/lib/supabase/queries/articles";`
- Replace `const related = await getRelatedArticlesByCategory(article.id,
  article.category);` with:
  ```ts
  const embedding = await getArticleEmbedding(article.id);
  const related = embedding ? await getRelatedArticles(article.id, embedding) : [];
  ```
- Nothing else changes.

## Security requirements

- `import "server-only"` at the top of `lib/ai/embed-article.ts`; already present in every
  modified `lib/` file.
- `OPENAI_API_KEY` is read only by `@ai-sdk/openai` inside server-only modules; no
  `NEXT_PUBLIC_` var added; the embedding vector, `summary` text, and `raw_text` never
  reach the client bundle or logs.
- `match_articles` is `SECURITY INVOKER` (no `SECURITY DEFINER` anywhere); `execute` is
  revoked from `anon` and `authenticated`; it is only ever called with the service-role
  key. No RLS policy is added or changed — `article_analyses` already has RLS enabled with
  no policies (prompt 005), and adding a nullable column does not alter that posture.
- `getRelatedArticles` / `getArticleEmbedding` use the existing server-only service-role
  client; no anon client is introduced.
- `POST /api/analyze` keeps its `x-biasly-admin-secret` → `401` gate before any DB or
  model/embedding call (unchanged).
- Run `get_advisors` / `supabase db advisors` after applying the schema and address
  anything flagged for the new column, index, or function.

## Acceptance criteria

- `supabase/schema.sql` runs cleanly end-to-end pasted into a fresh Supabase SQL Editor
  session (report any error verbatim). On the existing project, the `alter table … add
  column if not exists`, `create index if not exists`, and `create or replace function`
  statements apply without error and are idempotent on re-run.
- After the migration: `article_analyses` has a nullable `embedding vector(1536)` column,
  an `ivfflat` cosine index `article_analyses_embedding_idx`, and a `match_articles`
  function whose `execute` is not granted to `anon` / `authenticated`.
- `POST /api/analyze` with a valid secret and `{}` on a DB where the 6 seed
  `article_analyses` rows have `embedding IS NULL`: all 6 are processed as
  `embedding_only`, `embedded === 6`, `embeddingBackfilled === 6`, `analyzed === 0`,
  `status: "success"`, and each seed article's `articles.analyzed_at` is now set.
- After a full scrape+analyze of fresh articles: each new article gets one
  `article_analyses` row **with** a non-null `embedding` in the same run, `analyzed_at`
  set, `analyzed` and `embedded` both incremented.
- If an embedding call fails twice for a `full`-mode article: the `article_analyses` row
  is still inserted (analysis preserved), `analyzed_at` stays NULL, `failureReasons`
  has `embedding_error`, run `status` is `partial`; the next `/api/analyze` run picks that
  article up as `embedding_only` and completes it.
- `articleIds: [...]` processes exactly the given ids that are still pending in either
  mode; unknown / fully-complete ids are silently skipped; `limit` ignored when
  `articleIds` present.
- Re-running `/api/analyze` with `{}` after everything is analyzed **and** embedded →
  `pending: 0`, all counters `0`, `status: "success"`, `logs.message: "No pending
  articles"`, no new rows, no embedding calls.
- `match_articles` returns at most `match_count` rows, never the `exclude_id` article,
  never a row with a NULL embedding, ordered by ascending cosine distance (descending
  `similarity`).
- News details page: for an article **with** an embedding, "Related Stories" and the
  sidebar "Related Coverage" render up to 5 cosine-nearest articles (which may be in
  other categories). For an article **without** an embedding, **both** sections are absent
  from the DOM.
- `getRelatedArticlesByCategory` and `toRelatedStory` are gone and nothing imports them.
- One `logs` row per `/api/analyze` run, `type: 'analyze'`, `summary` matching the
  returned JSON (including `embedded` / `embeddingBackfilled`).
- Console output includes the run-start line (with full/backfill split), per-batch line
  (with `embedded` / `backfilled`), per-item `ok` / `embed-backfill ok` / `embed-fail` /
  `fail` / `skip` lines, and the final `[analyze] summary` object.
- `npm run typecheck`, `npm run lint`, `npm run build` all pass.

## Checks to run

```bash
npm run typecheck
npm run lint
npm run build
```

(`build` is required — new server-only module, changed pipeline/query modules, changed
page data fetching.)

## Manual test steps

1. **Enable pgvector.** Supabase Dashboard → Database → Extensions → enable `vector`.
2. **Apply the schema.** SQL Editor → paste the full updated `supabase/schema.sql` → Run.
   Confirm no errors. In the Table Editor, confirm `article_analyses` now has an
   `embedding` column; under Database → Indexes confirm `article_analyses_embedding_idx`;
   under Database → Functions confirm `match_articles`.
3. Run `get_advisors` (MCP) or `supabase db advisors` and report/fix anything about the
   new column / index / function.
4. `npm install` (no-op) then `npm run dev`. Keep this terminal visible — analysis and
   embedding progress log here (AGENTS.md §17). Confirm `OPENAI_API_KEY` and
   `BIASLY_ADMIN_SECRET` are set in `.env.local`.
5. **Backfill seed embeddings:**
   ```bash
   curl -i -X POST http://localhost:3000/api/analyze \
     -H "content-type: application/json" \
     -H "x-biasly-admin-secret: YOUR_SECRET" \
     -d '{}'
   ```
   Expect HTTP 200 with `pending: 6`, `embedded: 6`, `embeddingBackfilled: 6`,
   `analyzed: 0`, `status: "success"`. Watch the `[analyze] embed-backfill ok …` lines.
6. In the Table Editor, confirm all 6 `article_analyses` rows now have a non-null
   `embedding` and all 6 `articles` rows have `analyzed_at` set. Confirm one new `logs`
   row (`type: 'analyze'`).
7. **401 / 400 unchanged:**
   ```bash
   curl -i -X POST http://localhost:3000/api/analyze -H "content-type: application/json" -d '{}'
   # 401 {"error":"Unauthorized"}
   curl -i -X POST http://localhost:3000/api/analyze \
     -H "content-type: application/json" -H "x-biasly-admin-secret: YOUR_SECRET" \
     -d '{"limit":-1}'
   # 400 with validation details
   ```
8. **Related articles UI.** Open a seed article's `/news/<id>` page (signed in). Confirm
   "Related Stories" (below the body) and "Related Coverage" (sidebar) both render up to 5
   other articles ranked by similarity — e.g. the two Iran/Politics articles surface each
   other, the two Science articles surface each other — and note that matches are no
   longer restricted to the same `category`.
9. **No-embedding case.** In the SQL Editor:
   `update article_analyses set embedding = null where article_id = '<one-seed-id>';`
   Reload that article's `/news/<id>` page → confirm **both** "Related Stories" and
   "Related Coverage" are gone. Then re-run step 5's curl → confirm that one row is
   re-embedded (`pending: 1`, `embeddingBackfilled: 1`) and the sections reappear on
   reload.
10. **Embedding-failure resilience (optional).** Temporarily set an invalid
    `OPENAI_API_KEY`, delete one `article_analyses` row
    (`delete from article_analyses where article_id = '<id>';`), run step 5's curl.
    Expect that article processed as `full`: the model call fails → `failed: 1`,
    `status: "failed"` or `"partial"`, nothing saved. Restore the key. (To exercise the
    "analysis ok, embedding fails" path specifically is harder to simulate cleanly; the
    code path is covered by the acceptance criteria and the `embedding_only` retry test in
    step 9.)
11. **Idempotent re-run.** Re-run step 5's curl → `pending: 0`, all counters `0`,
    `status: "success"`, `logs.message: "No pending articles"`, no new rows.
12. Run the three checks in "Checks to run" and report their exact output.
```
