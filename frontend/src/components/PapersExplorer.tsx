"use client";

import { useMemo, useState } from "react";
import { CATEGORY_LABELS, getText, localizedTags, type Lang } from "@/lib/i18n";
import type { PaperItem } from "@/lib/types";
import { PaperCard, PaperRowCard } from "./PaperCard";

export default function PapersExplorer({
  papers,
  lang,
}: {
  papers: PaperItem[];
  lang: Lang;
}) {
  const [category, setCategory] = useState<string>("all");
  const [activeTag, setActiveTag] = useState<string>("all");
  const [onlyOpenSource, setOnlyOpenSource] = useState(false);
  const [view, setView] = useState<"row" | "grid">("row");
  const [q, setQ] = useState("");
  const isZh = lang === "zh";

  const canonicalTags = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of papers) {
      for (const raw of p.tags || []) {
        if (/[\u4e00-\u9fff]/.test(raw)) continue;
        counts.set(raw, (counts.get(raw) || 0) + 1);
      }
    }
    return [...counts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 12)
      .map(([tag, count]) => ({ tag, count }));
  }, [papers]);

  const filtered = useMemo(() => {
    return papers.filter((p) => {
      if (category !== "all" && p.category !== category) return false;
      if (onlyOpenSource && p.code_status !== "open-source") return false;
      if (activeTag !== "all" && !(p.tags || []).some((t) => t.toLowerCase() === activeTag.toLowerCase())) {
        return false;
      }
      if (q.trim()) {
        const needle = q.trim().toLowerCase();
        const blob = `${p.title.zh} ${p.title.en} ${p.summary.zh} ${p.summary.en} ${(p.tags || []).join(" ")} ${p.org || ""} ${p.arxiv_id || ""}`.toLowerCase();
        if (!blob.includes(needle)) return false;
      }
      return true;
    });
  }, [papers, category, activeTag, onlyOpenSource, q]);

  return (
    <div className="space-y-6">
      {/* Category Pillars & View Switcher */}
      <div className="card p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            {Object.entries(CATEGORY_LABELS).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setCategory(key)}
                className={`tag-chip tag-chip--filter cursor-pointer ${category === key ? "is-active" : ""}`}
              >
                {getText(label, lang)}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setOnlyOpenSource((v) => !v)}
              className={`tag-chip tag-chip--filter cursor-pointer ${onlyOpenSource ? "is-active" : ""}`}
            >
              {isZh ? "仅看含开源代码" : "Open-Source Only"}
            </button>
            <div className="inline-flex rounded-lg border border-hairline-light dark:border-hairline-dark p-0.5">
              <button
                type="button"
                onClick={() => setView("row")}
                className={`rounded-md px-2.5 py-1 text-xs font-medium ${
                  view === "row"
                    ? "bg-slate-900 text-white dark:bg-brand-400 dark:text-slate-950"
                    : "text-slate-500"
                }`}
              >
                {isZh ? "列表" : "List"}
              </button>
              <button
                type="button"
                onClick={() => setView("grid")}
                className={`rounded-md px-2.5 py-1 text-xs font-medium ${
                  view === "grid"
                    ? "bg-slate-900 text-white dark:bg-brand-400 dark:text-slate-950"
                    : "text-slate-500"
                }`}
              >
                {isZh ? "网格" : "Grid"}
              </button>
            </div>
          </div>
        </div>

        {/* Canonical Tag Rail + Inline Filter */}
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-hairline-light dark:border-hairline-dark">
          <button
            type="button"
            onClick={() => setActiveTag("all")}
            className={`tag-chip cursor-pointer ${activeTag === "all" ? "is-active" : ""}`}
          >
            {isZh ? "全部标签" : "All Tags"}
          </button>
          {canonicalTags.map(({ tag, count }) => {
            const display = localizedTags([tag], lang)[0] || tag;
            return (
              <button
                key={tag}
                type="button"
                onClick={() => setActiveTag(activeTag === tag ? "all" : tag)}
                className={`tag-chip cursor-pointer ${activeTag === tag ? "is-active" : ""}`}
              >
                <span>{display}</span>
                <span className="opacity-60 font-mono text-[11px]">{count}</span>
              </button>
            );
          })}

          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={isZh ? "按标题 / 作者 / arXiv 号过滤…" : "Filter by title, author, arXiv ID…"}
            className="ml-auto w-full sm:w-60 rounded-lg border border-hairline-light dark:border-hairline-dark bg-slate-50 dark:bg-white/[0.04] px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:border-brand-500"
          />
        </div>
      </div>

      {/* Results Count */}
      <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
        <span>
          {isZh
            ? `共收录 ${filtered.length} 篇 6 轮全文精读论文（每篇均含 arXiv 原图、KaTeX 公式推导、Mermaid 架构与源码映射）`
            : `Showing ${filtered.length} full-text 6-round deep-dive papers (with arXiv figures, KaTeX equations, Mermaid diagrams & code mappings)`}
        </span>
      </div>

      {filtered.length === 0 ? (
        <div className="card p-12 text-center text-sm text-slate-500">
          {isZh ? "当前筛选条件下暂无论文，请重置筛选条件。" : "No papers match the active filters."}
        </div>
      ) : view === "grid" ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((p, idx) => (
            <PaperCard key={p.id} paper={p} lang={lang} priority={idx < 3} />
          ))}
        </div>
      ) : (
        <div className="grid gap-4">
          {filtered.map((p, idx) => (
            <PaperRowCard key={p.id} paper={p} lang={lang} priority={idx < 2} />
          ))}
        </div>
      )}
    </div>
  );
}
