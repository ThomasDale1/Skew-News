export type BiasLabel = "left" | "center" | "right" | "mixed" | "unclear";
export type SentimentLabel = "positive" | "neutral" | "negative";

export type HomeArticle = {
  id: string;
  title: string;
  category: string | null;
  location: string | null;
  imageUrl: string;
  publishedDate: string;
  sourceName: string;
  sentimentLabel: SentimentLabel;
  biasLabel: BiasLabel;
  leftPercentage: number;
  centerPercentage: number;
  rightPercentage: number;
  confidence: number;
};

export type RelatedStory = {
  id: string;
  title: string;
  category: string | null;
  location: string | null;
  imageUrl: string;
  publishedDate: string;
  sourceName: string;
  biasLabel: BiasLabel;
};

export type DetailArticle = {
  id: string;
  title: string;
  category: string | null;
  location: string | null;
  sourceName: string;
  publishedDate: string;
  imageUrl: string;
  bodyParagraphs: string[];
  summary: string;
  sentimentLabel: SentimentLabel;
  biasLabel: BiasLabel;
  leftPercentage: number;
  centerPercentage: number;
  rightPercentage: number;
  confidence: number;
  framingNotes: string;
  loadedTerms: string[];
  disclaimer: string;
};
