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
