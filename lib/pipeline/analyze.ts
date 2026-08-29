import "server-only";
import { NoObjectGeneratedError, TypeValidationError } from "ai";
import {
  getPendingAnalysisWork,
  getArticlesByIds,
  insertAnalysis,
  updateAnalysisEmbedding,
  type PendingWork,
} from "@/lib/supabase/queries/article-analyses";
import { insertLog } from "@/lib/supabase/queries/logs";
import { analyzeArticle, type AnalysisFields } from "@/lib/ai/analyze-article";
import { embedArticle } from "@/lib/ai/embed-article";
import type { AnalyzeOptions, AnalysisSummary } from "./types";

const DEFAULT_BATCH_SIZE = 5;

export async function runAnalysis(options: AnalyzeOptions): Promise<AnalysisSummary> {
  const startedAt = Date.now();
  const batchSize = resolveBatchSize(options.batchSize);

  const targets: PendingWork[] = options.articleIds?.length
    ? await getArticlesByIds(options.articleIds)
    : await getPendingAnalysisWork(options.limit);

  const fullCount = targets.filter((t) => t.mode === "full").length;
  const backfillCount = targets.length - fullCount;
  const mode = options.articleIds?.length
    ? " (by id)"
    : options.limit
      ? ` (limit ${options.limit})`
      : "";
  console.log(
    `[analyze] started - pending: ${targets.length} (full ${fullCount}, backfill ${backfillCount}), batchSize: ${batchSize}${mode}`,
  );

  let analyzed = 0;
  let embedded = 0;
  let embeddingBackfilled = 0;
  let failed = 0;
  let skipped = 0;
  let batches = 0;
  const failureReasons: Record<string, number> = {};
  const bump = (key: string) => {
    failureReasons[key] = (failureReasons[key] ?? 0) + 1;
  };

  for (let i = 0; i < targets.length; i += batchSize) {
    const batch = targets.slice(i, i + batchSize);
    batches++;
    for (const work of batch) {
      const article = work.article;

      if (work.mode === "full") {
        if (!article.raw_text.trim()) {
          skipped++;
          console.warn(`[analyze] skip ${article.id} - empty body`);
          continue;
        }

        let fields: AnalysisFields;
        try {
          fields = await withRetry(() =>
            analyzeArticle({ title: article.title, body: article.raw_text }),
          );
        } catch (err) {
          failed++;
          bump(classifyError(err));
          console.error(`[analyze] fail ${article.id}:`, err);
          continue;
        }

        let embedding: number[] | null = null;
        try {
          embedding = await withRetry(() =>
            embedArticle({ title: article.title, summary: fields.summary }),
          );
        } catch (err) {
          bump("embedding_error");
          console.warn(`[analyze] embed-fail ${article.id}:`, err);
        }

        try {
          await insertAnalysis({
            article_id: article.id,
            ...fields,
            ...(embedding ? { embedding } : {}),
          });
        } catch (err) {
          failed++;
          bump(classifyError(err));
          console.error(`[analyze] fail ${article.id}:`, err);
          continue;
        }

        analyzed++;
        if (embedding) embedded++;
        console.log(
          `[analyze] ok ${article.id} - ${fields.bias_label} / ${fields.sentiment_label}` +
            (embedding ? " +embed" : " (embed deferred)"),
        );
        continue;
      }

      // work.mode === "embedding_only"
      let embedding: number[];
      try {
        embedding = await withRetry(() =>
          embedArticle({ title: article.title, summary: work.summary }),
        );
      } catch (err) {
        failed++;
        bump("embedding_error");
        console.error(`[analyze] embed-fail ${article.id}:`, err);
        continue;
      }

      try {
        await updateAnalysisEmbedding(article.id, embedding);
      } catch (err) {
        failed++;
        bump(classifyError(err));
        console.error(`[analyze] fail ${article.id}:`, err);
        continue;
      }

      embedded++;
      embeddingBackfilled++;
      console.log(`[analyze] embed-backfill ok ${article.id}`);
    }

    console.log(
      `[analyze] batch ${batches} done - analyzed ${analyzed}, embedded ${embedded}, backfilled ${embeddingBackfilled}, failed ${failed}, skipped ${skipped}`,
    );
  }

  const hasEmbeddingError = (failureReasons.embedding_error ?? 0) > 0;
  const status: AnalysisSummary["status"] =
    failed === 0 && !hasEmbeddingError
      ? "success"
      : analyzed > 0 || embedded > 0
        ? "partial"
        : "failed";

  const summary: AnalysisSummary = {
    status,
    pending: targets.length,
    analyzed,
    embedded,
    embeddingBackfilled,
    failed,
    skipped,
    batches,
    durationMs: Date.now() - startedAt,
    failureReasons,
  };
  console.log("[analyze] summary", summary);

  await insertLog({
    type: "analyze",
    status,
    summary,
    message:
      targets.length === 0
        ? "No pending articles"
        : status === "failed"
          ? `All ${targets.length} pending items failed`
          : null,
  });

  return summary;
}

function resolveBatchSize(explicit?: number): number {
  if (typeof explicit === "number" && Number.isInteger(explicit) && explicit > 0) {
    return explicit;
  }
  const fromEnv = Number(process.env.ANALYSIS_BATCH_SIZE);
  if (Number.isInteger(fromEnv) && fromEnv > 0) return fromEnv;
  return DEFAULT_BATCH_SIZE;
}

async function withRetry<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch {
    return await fn();
  }
}

function classifyError(err: unknown): string {
  if (NoObjectGeneratedError.isInstance(err) || TypeValidationError.isInstance(err)) {
    return "invalid_output";
  }
  const code = (err as { code?: string })?.code;
  const message = err instanceof Error ? err.message.toLowerCase() : "";
  if (code === "23505" || message.includes("duplicate key") || message.includes("unique constraint")) {
    return "insert_error";
  }
  return "model_error";
}
