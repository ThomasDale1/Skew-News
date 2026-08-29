import "server-only";
import { embed } from "ai";
import { openai } from "@ai-sdk/openai";

export const EMBEDDING_MODEL = "text-embedding-3-small";
export const EMBEDDING_DIMENSIONS = 1536;
export const MAX_EMBEDDING_CHARS = 8_000;

// Embeds the article's title + neutral summary (AGENTS.md §20). The source name is never
// part of the embedded text (AGENTS.md §19).
export async function embedArticle(input: {
  title: string;
  summary: string;
}): Promise<number[]> {
  const value = truncate(`${input.title}\n\n${input.summary}`, MAX_EMBEDDING_CHARS);

  const { embedding } = await embed({
    model: openai.embedding(EMBEDDING_MODEL),
    value,
  });

  if (embedding.length !== EMBEDDING_DIMENSIONS) {
    throw new Error(
      `Unexpected embedding dimension ${embedding.length}, expected ${EMBEDDING_DIMENSIONS}`,
    );
  }
  return embedding;
}

// Mirrors truncate() in analyze-article.ts: cut on a whitespace boundary near the cap.
function truncate(text: string, max: number): string {
  if (text.length <= max) return text;
  const slice = text.slice(0, max);
  const lastSpace = slice.lastIndexOf(" ");
  const cut = lastSpace > max * 0.5 ? slice.slice(0, lastSpace) : slice;
  return `${cut.trimEnd()} …`;
}
