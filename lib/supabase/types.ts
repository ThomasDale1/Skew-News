export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  public: {
    Tables: {
      sources: {
        Row: {
          id: string;
          name: string;
          listing_url: string;
          parser_strategy: string | null;
          active: boolean;
          logo_url: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          listing_url: string;
          parser_strategy?: string | null;
          active?: boolean;
          logo_url?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          listing_url?: string;
          parser_strategy?: string | null;
          active?: boolean;
          logo_url?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      articles: {
        Row: {
          id: string;
          source_id: string;
          original_url: string;
          canonical_url: string;
          title: string;
          category: string | null;
          location: string | null;
          image_url: string;
          published_date: string;
          raw_text: string;
          scraped_at: string;
          analyzed_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          source_id: string;
          original_url: string;
          canonical_url: string;
          title: string;
          category?: string | null;
          location?: string | null;
          image_url: string;
          published_date: string;
          raw_text: string;
          scraped_at?: string;
          analyzed_at?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          source_id?: string;
          original_url?: string;
          canonical_url?: string;
          title?: string;
          category?: string | null;
          location?: string | null;
          image_url?: string;
          published_date?: string;
          raw_text?: string;
          scraped_at?: string;
          analyzed_at?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "articles_source_id_fkey";
            columns: ["source_id"];
            isOneToOne: false;
            referencedRelation: "sources";
            referencedColumns: ["id"];
          },
        ];
      };
      article_analyses: {
        Row: {
          id: string;
          article_id: string;
          summary: string;
          sentiment_score: number;
          sentiment_label: "positive" | "neutral" | "negative";
          bias_score: number;
          bias_label: "left" | "center" | "right" | "mixed" | "unclear";
          left_percentage: number;
          center_percentage: number;
          right_percentage: number;
          confidence: number;
          framing_notes: string;
          loaded_terms: string[];
          disclaimer: string;
          model: string;
          embedding: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          article_id: string;
          summary: string;
          sentiment_score: number;
          sentiment_label: "positive" | "neutral" | "negative";
          bias_score: number;
          bias_label: "left" | "center" | "right" | "mixed" | "unclear";
          left_percentage: number;
          center_percentage: number;
          right_percentage: number;
          confidence: number;
          framing_notes: string;
          loaded_terms?: string[];
          disclaimer: string;
          model: string;
          embedding?: number[] | string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          article_id?: string;
          summary?: string;
          sentiment_score?: number;
          sentiment_label?: "positive" | "neutral" | "negative";
          bias_score?: number;
          bias_label?: "left" | "center" | "right" | "mixed" | "unclear";
          left_percentage?: number;
          center_percentage?: number;
          right_percentage?: number;
          confidence?: number;
          framing_notes?: string;
          loaded_terms?: string[];
          disclaimer?: string;
          model?: string;
          embedding?: number[] | string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "article_analyses_article_id_fkey";
            columns: ["article_id"];
            isOneToOne: true;
            referencedRelation: "articles";
            referencedColumns: ["id"];
          },
        ];
      };
      logs: {
        Row: {
          id: string;
          type: "scrape" | "analyze";
          status: "success" | "partial" | "failed";
          summary: Json;
          message: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          type: "scrape" | "analyze";
          status: "success" | "partial" | "failed";
          summary?: Json;
          message?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          type?: "scrape" | "analyze";
          status?: "success" | "partial" | "failed";
          summary?: Json;
          message?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      match_articles: {
        Args: {
          query_embedding: number[] | string;
          match_count: number;
          exclude_id: string;
        };
        Returns: {
          id: string;
          title: string;
          category: string | null;
          location: string | null;
          image_url: string;
          published_date: string;
          source_name: string;
          bias_label: "left" | "center" | "right" | "mixed" | "unclear";
          similarity: number;
        }[];
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};
