"use client";

import { useMemo, useState } from "react";
import { getText, localizedTags, type Lang } from "@/lib/i18n";
import type { RadarItem } from "@/lib/types";

const SOURCE_LABELS: Record<string, { zh: string; en: string; icon: string }> = {
  all: { zh: "全部五源", en: "All 5 Sources", icon: "🌐" },
  paper: { zh: "arXiv 新论文", en: "arXiv Papers", icon: "📄" },
  github: { zh: "GitHub 开源仓", en: "GitHub Repos", icon: "💻" },
  hf: { zh: "HuggingFace 模型", en: "HF Models", icon: "🤗" },
  blog: { zh: "官方技术博客 RSS", en: "Official Blog RSS", icon: "📡" },
  x_channel: { zh: "实验室动态源", en: "Lab Channels", icon: "⚡" },
};

const MODALITY_LIST = [
  "all",
  "Camera Control",
  "Motion Trajectory",
  "World Models",
  "Interactive Simulation",
  "3D Consistency",
  "Video DiT",
];

function ScoreBadge({ label, value }: { label: string; value?: number }) {
  if (value === undefined || value === null) return null;
  const cls =
    value >= 7.5
      ? "text-emerald-600 dark:text-emerald-400"
      : value >= 6.0
      ? "text-cyan-600 dark:text-cyan-400"
      : "text-amber-600 dark:text-amber-400";
  return (
    <span className={`font-mono text-[11px] ${cls}`}>
      {label}:{value.toFixed(1)}
    </span>
  );
}

export default function RadarExplorer({
  items,
  lang,
}: {
  items: RadarItem[];
  lang: Lang;
}) {
  const [tier, setTier] = useState<"all" | "P0" | "P1">("all");
  const [source, setSource] = useState<string>("all");
  const [modality, setModality] = useState<string>("all");
  const [q, setQ] = useState("");
  const isZh = lang === "zh";

  const filtered = useMemo(() => {
    return items.filter((it) => {
      if (tier !== "all" && it.tier !== tier) return false;
      if (source !== "all" && it.source !== source) return false;
      if (modality !== "all" && it.modality !== modality) return false;
      if (q.trim()) {
        const needle = q.trim().toLowerCase();
        const blob = `${it.title.zh} ${it.title.en} ${it.summary.zh} ${it.summary.en} ${(it.tags || []).join(" ")}`.toLowerCase();
        if (!blob.includes(needle)) return false;
      }
      return true;
    });
  }, [items, tier, source, modality, q]);

  const p0Count = items.filter((i) => i.tier === "P0").length;

  return (
    <div className="space-y-6">
      {/* Multi-axis Filter Console */}
      <div className="card p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            {Object.entries(SOURCE_LABELS).map(([k, info]) => (
              <button
                key={k}
                type="button"
                onClick={() => setSource(k)}
                className={`tag-chip tag-chip--filter cursor-pointer ${source === k ? "is-active" : ""}`}
              >
                <span>{info.icon}</span>
                <span>{isZh ? info.zh : info.en}</span>
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            {(["all", "P0", "P1"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTier(t)}
                className={`tag-chip tag-chip--filter cursor-pointer ${tier === t ? "is-active" : ""}`}
              >
                {t === "all"
                  ? isZh
                    ? `全部 (${items.length})`
                    : `All (${items.length})`
                  : t === "P0"
                  ? `🔥 P0 (${p0Count})`
                  : `P1 (${items.length - p0Count})`}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-hairline-light dark:border-hairline-dark">
          {MODALITY_LIST.map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setModality(m)}
              className={`tag-chip cursor-pointer ${modality === m ? "is-active" : ""}`}
            >
              {m === "all" ? (isZh ? "全部控制模态" : "All Modalities") : localizedTags([m], lang)[0] || m}
            </button>
          ))}

          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={isZh ? "检索雷达情报关键字…" : "Search intelligence feed…"}
            className="ml-auto w-full sm:w-56 rounded-lg border border-hairline-light dark:border-hairline-dark bg-slate-50 dark:bg-white/[0.04] px-3 py-1.5 text-xs focus:outline-none focus:border-brand-500"
          />
        </div>
      </div>

      {/* Triaged Radar Stream */}
      <div className="grid gap-3.5 md:grid-cols-2">
        {filtered.map((it) => {
          const srcInfo = SOURCE_LABELS[it.source] || SOURCE_LABELS.paper;
          const tags = localizedTags(it.tags, lang).slice(0, 3);
          return (
            <a
              key={it.id}
              href={it.url}
              target="_blank"
              rel="noopener noreferrer"
              className="list-card p-4 sm:p-5 flex flex-col justify-between gap-3"
            >
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded-md px-2 py-0.5 font-mono text-[11px] font-bold ${
                        it.tier === "P0"
                          ? "bg-rose-500/15 text-rose-600 dark:text-rose-400"
                          : "bg-cyan-500/15 text-cyan-700 dark:text-cyan-300"
                      }`}
                    >
                      {it.tier}
                    </span>
                    <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      {srcInfo.icon} {isZh ? srcInfo.zh : srcInfo.en}
                    </span>
                  </div>

                  <span className="font-mono text-xs font-bold text-emerald-600 dark:text-emerald-400">
                    {isZh ? "分诊总分" : "Score"} {it.scores?.total?.toFixed(1)}/10
                  </span>
                </div>

                <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 leading-snug mb-1.5">
                  {getText(it.title, lang)} ↗
                </h3>
                <p className="line-clamp-3 text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  {getText(it.summary, lang)}
                </p>
              </div>

              <div className="space-y-2 pt-2 border-t border-hairline-light dark:border-hairline-dark">
                <div className="flex flex-wrap items-center gap-3">
                  <ScoreBadge label={isZh ? "新颖" : "Nov"} value={it.scores?.novelty} />
                  <ScoreBadge label={isZh ? "时效" : "Fre"} value={it.scores?.freshness} />
                  <ScoreBadge label={isZh ? "相关" : "Rel"} value={it.scores?.relevance} />
                  <ScoreBadge label={isZh ? "影响" : "Imp"} value={it.scores?.impact} />
                  {it.metrics?.stars ? (
                    <span className="ml-auto font-mono text-xs text-amber-600 dark:text-amber-400">
                      ★ {it.metrics.stars.toLocaleString()}
                    </span>
                  ) : it.metrics?.likes ? (
                    <span className="ml-auto font-mono text-xs text-pink-600 dark:text-pink-400">
                      ♥ {it.metrics.likes.toLocaleString()}
                    </span>
                  ) : null}
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {tags.map((t) => (
                    <span key={t} className="tag-chip">
                      {t}
                    </span>
                  ))}
                </div>
              </div>
            </a>
          );
        })}
      </div>
    </div>
  );
}
