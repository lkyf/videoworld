import type { Metadata } from "next";
import Link from "next/link";
import RadarExplorer from "@/components/RadarExplorer";
import { normalizeLang } from "@/lib/i18n";
import { getAllRadarItems } from "@/lib/serverData";

export function generateMetadata({ params }: { params: { lang: string } }): Metadata {
  const lang = normalizeLang(params.lang);
  return {
    title: lang === "zh" ? "五源前沿资讯雷达 — VideoWorld" : "5-Source Intelligence Radar — VideoWorld",
    description:
      lang === "zh"
        ? "从 arXiv、GitHub、HuggingFace、官方技术博客 RSS 与重点实验室追踪源自动发现并经四维分诊打分的可控视频与世界模型前沿资讯。"
        : "Automated 5-source discovery and 4-dimensional triage feed across arXiv, GitHub, HuggingFace, and official research blogs.",
  };
}

export default function RadarPage({ params }: { params: { lang: string } }) {
  const lang = normalizeLang(params.lang);
  const isZh = lang === "zh";
  const items = getAllRadarItems();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="mono-label text-rose-600 dark:text-rose-400 mb-1">
            5-SOURCE AUTOMATED DISCOVERY &amp; 4D TRIAGE
          </p>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
            {isZh ? "可控视频与世界模型 · 五源前沿资讯雷达" : "5-Source Research & Open-Source Radar"}
          </h1>
          <p className="mt-2 max-w-3xl text-sm text-slate-600 dark:text-slate-400">
            {isZh
              ? "实时聚合 arXiv 新论文、GitHub 高热仓库、HuggingFace 模型权重、官方技术博客 RSS 与核心实验室动态，按「新颖度 0.25 + 时效性 0.25 + 定位相关度 0.30 + 社区影响力 0.20」自动分级为 P0 重磅与 P1 常规。"
              : "Aggregating fresh arXiv papers, GitHub repositories, HuggingFace checkpoints, official lab RSS feeds, and tracked channels — scored across Novelty, Freshness, Relevance, and Impact."}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Link href={`/${lang}/queue`} prefetch={false} className="btn-ghost text-xs">
            {isZh ? "进入分诊工作台" : "Open Triage Queue"}
          </Link>
          <Link href={`/${lang}/consult`} prefetch={false} className="btn-primary text-xs">
            {isZh ? "+ 投递新线索" : "+ Submit Signal"}
          </Link>
        </div>
      </div>

      <RadarExplorer items={items} lang={lang} />
    </div>
  );
}
