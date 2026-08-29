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
