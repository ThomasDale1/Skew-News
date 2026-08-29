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

export type AnalyzeOptions = {
  articleIds?: string[];
  limit?: number;
  batchSize?: number;
};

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
