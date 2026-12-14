export interface BilingualText {
  zh: string;
  en: string;
}

export interface PaperItem {
  id: string;
  arxiv_id?: string;
  title: BilingualText;
  summary: BilingualText;
  authors: string[];
  org?: string;
  date?: string;
  venue?: string;
  category: string;
  url: string;
  github_url?: string | null;
  project_url?: string | null;
  code_status?: string;
  cover_image?: string | null;
  first_image?: string | null;
  tags: string[];
  highlights?: {
    zh?: string[];
    en?: string[];
  };
  views?: number;
  detail_html_zh?: string;
  detail_html_en?: string;
}

export interface ArticleItem {
  id: string;
  title: BilingualText;
  summary: BilingualText;
  author?: string;
  source_name?: string;
  source_url?: string;
  date: string;
  category: string;
  tags: string[];
  reading_minutes?: number;
  views?: number;
  body_zh: string;
  body_en: string;
}

export interface TriageScores {
  novelty: number;
  freshness: number;
  relevance: number;
  impact: number;
  total: number;
}

export interface RadarItem {
  id: string;
  content_type: string;
  source: string;
  tier: "P0" | "P1" | "P2";
  modality: string;
  url: string;
  title: BilingualText;
  summary: BilingualText;
  tags: string[];
  authors?: string[];
  metrics?: {
    stars?: number | null;
    forks?: number | null;
    likes?: number | null;
    downloads?: number | null;
  };
  scores: TriageScores;
  signals?: {
    known_lab?: boolean;
    keyword_hits?: number;
    reason?: string;
  };
  published_at?: string;
}

export interface QueueItem {
  id: string;
  content_type: string;
  status: "pending" | "confirmed" | "done" | "rejected";
  tier: string;
  modality: string;
  source: string;
  url: string;
  title: string;
  title_en?: string;
  summary: string;
  summary_en?: string;
  tags: string[];
  scores: TriageScores;
  signals?: {
    known_lab?: boolean;
    keyword_hits?: number;
    reason?: string;
  };
  metrics?: Record<string, number | null | undefined>;
  note?: string | null;
  reject_reason?: string | null;
  created_at?: string | null;
  confirmed_at?: string | null;
  done_at?: string | null;
  rejected_at?: string | null;
}

export interface SearchDoc {
  type: "paper" | "article" | "radar";
  id: string;
  title: BilingualText;
  summary: BilingualText;
  tags: string[];
  category?: string;
  externalUrl?: string;
}
