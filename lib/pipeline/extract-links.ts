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
