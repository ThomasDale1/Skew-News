import "server-only";

export function getDomain(url: string): string {
  return new URL(url).hostname.replace(/^www\./, "").toLowerCase();
}

export function normalizeUrl(url: string): string {
  const u = new URL(url);
  u.hash = "";
  let result = u.toString();
  if (result.endsWith("/") && u.pathname !== "/") result = result.slice(0, -1);
  return result;
}

const REJECT_KEYWORDS = [
  "/category/", "/categories/", "/tag/", "/tags/", "/topic/", "/topics/",
  "/author/", "/authors/", "/search", "/show/", "/shows/", "/program/",
  "/programs/", "/podcast/", "/podcasts/", "/live/", "/game/", "/games/",
  "/product/", "/products/", "/review/", "/reviews/", "/shop/", "/shopping/",
  "/newsletter/", "/newsletters/", "/subscribe", "/subscription",
  "/about", "/contact", "/privacy", "/terms", "/sitemap", "/jobs", "/careers",
];

function matchesRejectList(pathname: string): boolean {
  const lower = pathname.toLowerCase();
  return REJECT_KEYWORDS.some((kw) => lower.includes(kw));
}

const REUTERS_ARTICLE = /^\/[a-z0-9-]+\/[a-z0-9-]+-\d{4}-\d{2}-\d{2}\/?$/;
const AP_ARTICLE = /^\/article\/[a-z0-9-]+\/?$/;
const BBC_ARTICLE_NEW = /^\/news\/articles\/[a-z0-9]+\/?$/;
const BBC_ARTICLE_OLD = /^\/news\/[a-z-]+-\d{7,}\/?$/;
const NPR_ARTICLE = /^\/\d{4}\/\d{2}\/\d{2}\/\d+\/.+/;

function isGenericArticle(pathname: string): boolean {
  const segments = pathname.split("/").filter(Boolean);
  if (segments.length < 2) return false;
  const hasDigitRun = /\d{4,}/.test(pathname) || /\d{4}-\d{2}-\d{2}/.test(pathname);
  const lastSegment = segments[segments.length - 1];
  const hasLongSlug = lastSegment.split("-").length >= 4 && lastSegment.length >= 20;
  return hasDigitRun || hasLongSlug;
}

export function isArticleUrl(url: string, domain: string): boolean {
  let pathname: string;
  try {
    pathname = new URL(url).pathname;
  } catch {
    return false;
  }
  if (matchesRejectList(pathname)) return false;

  switch (domain) {
    case "reuters.com":
      return REUTERS_ARTICLE.test(pathname);
    case "apnews.com":
      return AP_ARTICLE.test(pathname);
    case "bbc.com":
      return BBC_ARTICLE_NEW.test(pathname) || BBC_ARTICLE_OLD.test(pathname);
    case "npr.org":
      return NPR_ARTICLE.test(pathname);
    default:
      return isGenericArticle(pathname);
  }
}
