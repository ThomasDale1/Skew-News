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
