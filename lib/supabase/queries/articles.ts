import "server-only";
import { createServiceRoleClient } from "@/lib/supabase/client";
import type { Database } from "@/lib/supabase/types";
import type { BiasLabel, DetailArticle, HomeArticle, RelatedStory } from "@/lib/types";

type ArticleRow = Database["public"]["Tables"]["articles"]["Row"];
type AnalysisRow = Database["public"]["Tables"]["article_analyses"]["Row"];

const ARTICLE_WITH_ANALYSIS_SELECT =
  "*, source:sources(name), analysis:article_analyses!inner(*)";

type ArticleWithAnalysisRow = ArticleRow & {
  source: { name: string } | null;
  analysis: AnalysisRow;
};

function formatPublishedDate(publishedDate: string): string {
  return new Date(publishedDate).toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

function toHomeArticle(row: ArticleWithAnalysisRow): HomeArticle {
  return {
    id: row.id,
    title: row.title,
    category: row.category,
    location: row.location,
    imageUrl: row.image_url,
    publishedDate: formatPublishedDate(row.published_date),
    sourceName: row.source?.name ?? "",
    sentimentLabel: row.analysis.sentiment_label,
    biasLabel: row.analysis.bias_label,
    leftPercentage: row.analysis.left_percentage,
    centerPercentage: row.analysis.center_percentage,
    rightPercentage: row.analysis.right_percentage,
    confidence: row.analysis.confidence,
  };
}

function toDetailArticle(row: ArticleWithAnalysisRow): DetailArticle {
  return {
    id: row.id,
    title: row.title,
    category: row.category,
    location: row.location,
    sourceName: row.source?.name ?? "",
    publishedDate: formatPublishedDate(row.published_date),
    imageUrl: row.image_url,
    bodyParagraphs: row.raw_text.split("\n\n"),
    summary: row.analysis.summary,
    sentimentLabel: row.analysis.sentiment_label,
    biasLabel: row.analysis.bias_label,
    leftPercentage: row.analysis.left_percentage,
    centerPercentage: row.analysis.center_percentage,
    rightPercentage: row.analysis.right_percentage,
    confidence: row.analysis.confidence,
    framingNotes: row.analysis.framing_notes,
    loadedTerms: row.analysis.loaded_terms,
    disclaimer: row.analysis.disclaimer,
  };
}

export async function getHomeArticles(limit = 60): Promise<HomeArticle[]> {
  const supabase = createServiceRoleClient();
  const { data, error } = await supabase
    .from("articles")
    .select(ARTICLE_WITH_ANALYSIS_SELECT)
    .order("published_date", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return ((data ?? []) as unknown as ArticleWithAnalysisRow[]).map(toHomeArticle);
}

export async function getArticleDetail(id: string): Promise<DetailArticle | null> {
  const supabase = createServiceRoleClient();
  const { data, error } = await supabase
    .from("articles")
    .select(ARTICLE_WITH_ANALYSIS_SELECT)
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  return toDetailArticle(data as unknown as ArticleWithAnalysisRow);
}

// The current article's analysis embedding, parsed from pgvector's text representation.
export async function getArticleEmbedding(articleId: string): Promise<number[] | null> {
  const supabase = createServiceRoleClient();
  const { data, error } = await supabase
    .from("article_analyses")
    .select("embedding")
    .eq("article_id", articleId)
    .maybeSingle();
  if (error) throw error;
  const raw = data?.embedding ?? null;
  if (raw == null) return null;
  return typeof raw === "string" ? (JSON.parse(raw) as number[]) : (raw as number[]);
}

// Cosine-nearest analyzed articles (AGENTS.md §20). The vector ORDER BY lives in the
// match_articles SQL function; it already excludes the current article and NULL
// embeddings and limits the result set.
export async function getRelatedArticles(
  articleId: string,
  embedding: number[],
  limit = 5,
): Promise<RelatedStory[]> {
  const supabase = createServiceRoleClient();
  const { data, error } = await supabase.rpc("match_articles", {
    query_embedding: embedding,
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

const URL_CHUNK_SIZE = 15;

export async function existsUrls(urls: string[]): Promise<Set<string>> {
  const supabase = createServiceRoleClient();
  const existing = new Set<string>();
  for (let i = 0; i < urls.length; i += URL_CHUNK_SIZE) {
    const chunk = urls.slice(i, i + URL_CHUNK_SIZE);
    const { data, error } = await supabase
      .from("articles")
      .select("original_url")
      .in("original_url", chunk);
    if (error) throw error;
    for (const row of data ?? []) existing.add(row.original_url);
  }
  return existing;
}

export async function insertArticle(
  article: Database["public"]["Tables"]["articles"]["Insert"],
): Promise<void> {
  const supabase = createServiceRoleClient();
  const { error } = await supabase.from("articles").insert(article);
  if (error) throw error;
}
