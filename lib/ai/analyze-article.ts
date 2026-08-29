import "server-only";
import { generateObject } from "ai";
import { openai } from "@ai-sdk/openai";
import { z } from "zod";
import type { Database } from "@/lib/supabase/types";

export const MODEL = "gpt-4o-mini";
export const MAX_BODY_CHARS = 12_000;
export const DISCLAIMER =
  "This is an AI-estimated political framing, not an objective fact.";

const MAX_LOADED_TERMS = 10;

// Fields written to article_analyses, minus article_id (set by the caller).
export type AnalysisFields = Omit<
  Database["public"]["Tables"]["article_analyses"]["Insert"],
  "article_id"
>;

const SYSTEM_PROMPT = `You analyze a single news article for sentiment and political framing.

Use ONLY the article text provided. Do not use outside knowledge about the outlet, the
author, or the events. Do not infer framing from a publication's reputation.

Return these fields:
- summary: a neutral, non-editorializing 2-4 sentence summary of what the article reports.
- sentimentScore: number from -1 (very negative) to 1 (very positive) describing the
  article's tone toward its subject. sentimentLabel: "positive" | "neutral" | "negative",
  agreeing with the score sign; a score near 0 is "neutral".
- leftPercentage, centerPercentage, rightPercentage: integers from 0 to 100 that sum to
  exactly 100, estimating how the article's framing distributes across the political
  spectrum.
- politicalFramingLabel: one of "left" | "center" | "right" | "mixed" | "unclear". Match
  the strongest percentage, unless the percentages are close or confidence is low. When
  the evidence in the text is weak, use "unclear" and keep confidence low.
- confidence: number from 0 to 1 for how strongly the article text supports your framing
  estimate.
- framingNotes: 1-3 sentences citing specific framing or word-choice evidence from the
  text.
- loadedTerms: an array of loaded or emotionally charged words/phrases quoted from the
  article. Use an empty array if there are none.

All estimates are AI approximations, not objective truth.`;

const outputSchema = z.object({
  summary: z.string().min(1),
  sentimentScore: z.number().min(-1).max(1),
  sentimentLabel: z.enum(["positive", "neutral", "negative"]),
  politicalFramingLabel: z.enum(["left", "center", "right", "mixed", "unclear"]),
  leftPercentage: z.number().min(0).max(100),
  centerPercentage: z.number().min(0).max(100),
  rightPercentage: z.number().min(0).max(100),
  confidence: z.number().min(0).max(1),
  framingNotes: z.string().min(1),
  loadedTerms: z.array(z.string()),
});

export async function analyzeArticle(input: {
  title: string;
  body: string;
}): Promise<AnalysisFields> {
  const body = truncate(input.body, MAX_BODY_CHARS);

  const { object } = await generateObject({
    model: openai(MODEL),
    schema: outputSchema,
    system: SYSTEM_PROMPT,
    prompt: `TITLE: ${input.title}\n\nARTICLE TEXT:\n${body}`,
  });

  const { left, center, right } = normalizePercentages(
    object.leftPercentage,
    object.centerPercentage,
    object.rightPercentage,
  );
  const biasScore = Math.round(((right - left) / 100) * 10_000) / 10_000;

  return {
    summary: object.summary.trim(),
    sentiment_score: object.sentimentScore,
    sentiment_label: object.sentimentLabel,
    bias_score: biasScore,
    bias_label: object.politicalFramingLabel,
    left_percentage: left,
    center_percentage: center,
    right_percentage: right,
    confidence: object.confidence,
    framing_notes: object.framingNotes.trim(),
    loaded_terms: cleanTerms(object.loadedTerms),
    disclaimer: DISCLAIMER,
    model: MODEL,
  };
}

function truncate(text: string, max: number): string {
  if (text.length <= max) return text;
  const slice = text.slice(0, max);
  const lastSpace = slice.lastIndexOf(" ");
  const cut = lastSpace > max * 0.5 ? slice.slice(0, lastSpace) : slice;
  return `${cut.trimEnd()} …`;
}

// Clamp, handle the all-zero case, then scale to sum 100 and distribute the leftover
// points by the largest-remainder method so the three values are integers summing to 100
// (the article_analyses CHECK constraint requires exactly 100).
function normalizePercentages(
  l: number,
  c: number,
  r: number,
): { left: number; center: number; right: number } {
  const clamp = (n: number) => Math.max(0, Math.min(100, Number.isFinite(n) ? n : 0));
  const values = [clamp(l), clamp(c), clamp(r)];
  const total = values[0] + values[1] + values[2];
  if (total === 0) return { left: 0, center: 100, right: 0 };

  const scaled = values.map((n) => (n / total) * 100);
  const floored = scaled.map((n) => Math.floor(n));
  let leftover = 100 - (floored[0] + floored[1] + floored[2]);
  const byRemainder = [0, 1, 2].sort(
    (a, b) => scaled[b] - floored[b] - (scaled[a] - floored[a]),
  );
  for (let i = 0; i < leftover; i++) floored[byRemainder[i % 3]]++;
  leftover = 0;

  return { left: floored[0], center: floored[1], right: floored[2] };
}

function cleanTerms(terms: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of terms) {
    const term = raw.trim();
    if (!term) continue;
    const key = term.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(term);
    if (out.length >= MAX_LOADED_TERMS) break;
  }
  return out;
}
