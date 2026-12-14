import fs from "fs";
import path from "path";
import type { ArticleItem, PaperItem, QueueItem, RadarItem, SearchDoc } from "./types";

const DATA_DIR = path.resolve(process.cwd(), "..", "data");

function readJsonSafe<T>(filename: string, fallback: T): T {
  try {
    const filePath = path.join(DATA_DIR, filename);
    if (!fs.existsSync(filePath)) return fallback;
    const raw = fs.readFileSync(filePath, "utf-8");
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function getAllPapers(includeDetail = false): PaperItem[] {
  const data = readJsonSafe<{ items: PaperItem[] }>("papers.json", { items: [] });
  const sorted = [...(data.items || [])].sort((a, b) =>
    String(b.date || "").localeCompare(String(a.date || ""))
  );
  if (includeDetail) return sorted;
  return sorted.map(({ detail_html_zh, detail_html_en, ...meta }) => meta);
}

export function getPaperById(id: string): PaperItem | null {
  const data = readJsonSafe<{ items: PaperItem[] }>("papers.json", { items: [] });
  return (data.items || []).find((p) => p.id === id) || null;
}

/**
 * Wave-based multi-tag related paper recall (adapted from RobotWorld's related.ts).
 * Matches across ALL tags of the current paper rather than only tags[0], preventing empty related rails.
 */
export function getRelatedPapers(current: PaperItem, limit = 3): PaperItem[] {
  const all = getAllPapers(false).filter((p) => p.id !== current.id);
  const myTags = new Set((current.tags || []).map((t) => t.toLowerCase()));
  const scored = all.map((cand) => {
    let overlap = 0;
    for (const t of cand.tags || []) {
      if (myTags.has(t.toLowerCase())) overlap += 2;
    }
    if (cand.category === current.category) overlap += 3;
    return { cand, overlap };
  });
  scored.sort((a, b) => b.overlap - a.overlap);
  return scored.filter((x) => x.overlap > 0).slice(0, limit).map((x) => x.cand);
}

export function getAllArticles(includeBody = false): ArticleItem[] {
  const data = readJsonSafe<{ items: ArticleItem[] }>("articles.json", { items: [] });
  const sorted = [...(data.items || [])].sort((a, b) =>
    String(b.date || "").localeCompare(String(a.date || ""))
  );
  if (includeBody) return sorted;
  return sorted.map((a) => ({ ...a, body_zh: "", body_en: "" }));
}

export function getArticleById(id: string): ArticleItem | null {
  const data = readJsonSafe<{ items: ArticleItem[] }>("articles.json", { items: [] });
  return (data.items || []).find((a) => a.id === id) || null;
}

export function getAllRadarItems(): RadarItem[] {
  const data = readJsonSafe<{ items: RadarItem[] }>("radar.json", { items: [] });
  return data.items || [];
}

export function getInitialQueue(): { counts: Record<string, number>; items: QueueItem[] } {
  return readJsonSafe<{ counts: Record<string, number>; items: QueueItem[] }>("queue.json", {
    counts: { pending: 0, confirmed: 0, done: 0, rejected: 0 },
    items: [],
  });
}

export function buildSearchCorpus(): SearchDoc[] {
  const papers = getAllPapers(false);
  const articles = getAllArticles(false);
  const radar = getAllRadarItems();

  const docs: SearchDoc[] = [];
  for (const p of papers) {
    docs.push({
      type: "paper",
      id: p.id,
      title: p.title,
      summary: p.summary,
      tags: p.tags,
      category: p.category,
    });
  }
  for (const a of articles) {
    docs.push({
      type: "article",
      id: a.id,
      title: a.title,
      summary: a.summary,
      tags: a.tags,
      category: a.category,
    });
  }
  for (const r of radar.slice(0, 60)) {
    docs.push({
      type: "radar",
      id: r.id,
      title: r.title,
      summary: r.summary,
      tags: r.tags,
      category: r.modality,
      externalUrl: r.url,
    });
  }
  return docs;
}
