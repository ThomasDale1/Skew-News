import "server-only";
import { createServiceRoleClient } from "@/lib/supabase/client";
import type { Database } from "@/lib/supabase/types";

type ArticleRow = Database["public"]["Tables"]["articles"]["Row"];

const ID_CHUNK_SIZE = 15;

// Work the analysis pipeline still owes an article:
// - "full": no article_analyses row yet — run analysis + embedding.
// - "embedding_only": row exists but embedding IS NULL — backfill just the embedding.
export type PendingWork =
  | { article: ArticleRow; mode: "full" }
  | { article: ArticleRow; mode: "embedding_only"; summary: string };

export async function insertAnalysis(
  analysis: Database["public"]["Tables"]["article_analyses"]["Insert"],
): Promise<void> {
  const supabase = createServiceRoleClient();
  const { error: insertError } = await supabase.from("article_analyses").insert(analysis);
  if (insertError) throw insertError;

  // analyzed_at is set only once both analysis AND embedding are persisted (AGENTS.md §20).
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
  const { error: embeddingError } = await supabase
    .from("article_analyses")
    .update({ embedding })
    .eq("article_id", articleId);
  if (embeddingError) throw embeddingError;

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
  return new Map((data ?? []).map((row) => [row.article_id, row.summary]));
}

async function embeddedArticleIds(): Promise<Set<string>> {
  const supabase = createServiceRoleClient();
  const { data, error } = await supabase
    .from("article_analyses")
    .select("article_id")
    .not("embedding", "is", null);
  if (error) throw error;
  return new Set((data ?? []).map((row) => row.article_id));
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

// Pending-work detection (AGENTS.md §19/§20). The anti-join is done in JS to avoid
// filtering on a joined table in supabase-js (AGENTS.md §21). No vectors are transferred —
// only article ids and the small summary text.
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
    for (const row of data ?? []) rows.push(row);
  }
  rows.sort((a, b) => a.scraped_at.localeCompare(b.scraped_at));

  const pending: PendingWork[] = [];
  for (const article of rows) {
    const work = classify(article, summaries, embedded);
    if (work) pending.push(work);
  }
  return pending;
}
