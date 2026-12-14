import type { Metadata } from "next";
import PapersExplorer from "@/components/PapersExplorer";
import { normalizeLang } from "@/lib/i18n";
import { getAllPapers } from "@/lib/serverData";

export function generateMetadata({ params }: { params: { lang: string } }): Metadata {
  const lang = normalizeLang(params.lang);
  return {
    title: lang === "zh" ? "论文精读库 — VideoWorld" : "Paper Deep Dives — VideoWorld",
    description:
      lang === "zh"
        ? "可控视频生成与世界模型核心论文 6 轮深度精读：真实 arXiv 原图、KaTeX 公式推导、Mermaid 架构与开源代码映射。"
        : "6-round full-text deep interpretations of controllable video generation and world model papers.",
  };
}

export default function PapersPage({ params }: { params: { lang: string } }) {
  const lang = normalizeLang(params.lang);
  const isZh = lang === "zh";
  const papers = getAllPapers(false);

  return (
    <div className="space-y-6">
      <div>
        <p className="mono-label text-brand-600 dark:text-brand-400 mb-1">
          6-ROUND ACADEMIC DEEP-DIVE LIBRARY
        </p>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
          {isZh ? "可控视频生成与世界模型 · 论文深度精读库" : "Controllable Video & World Models · Paper Library"}
        </h1>
        <p className="mt-2 max-w-3xl text-sm text-slate-600 dark:text-slate-400">
          {isZh
            ? "严格执行 RobotWorld / VideoWorld 核心铁律：每篇解读均基于 arXiv 全文精读与开源代码仓核查撰写，包含 ≥5 处公式推导、真实论文原图、实验基准对比表与交互式图表，拒绝摘要模板化幻觉。"
            : "Every analysis is authored through a 6-round full-text & open-source repository workflow featuring real arXiv figures, KaTeX derivations, interactive benchmark charts, and architecture diagrams."}
        </p>
      </div>

      <PapersExplorer papers={papers} lang={lang} />
    </div>
  );
}
