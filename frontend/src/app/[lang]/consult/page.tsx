import type { Metadata } from "next";
import ConsultationHub from "@/components/ConsultationHub";
import { normalizeLang } from "@/lib/i18n";

export function generateMetadata({ params }: { params: { lang: string } }): Metadata {
  const lang = normalizeLang(params.lang);
  return {
    title: lang === "zh" ? "技术咨询与线索收集 — VideoWorld" : "Research Consultation & Signal Intake — VideoWorld",
  };
}

export default function ConsultPage({ params }: { params: { lang: string } }) {
  const lang = normalizeLang(params.lang);
  const isZh = lang === "zh";

  return (
    <div className="space-y-6">
      <div>
        <p className="mono-label text-brand-600 dark:text-brand-400 mb-1">
          CONSULTATION &amp; COMMUNITY SIGNAL COLLECTION
        </p>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
          {isZh ? "可控视频与世界模型 · 技术咨询与资讯线索收集" : "Research Consultation & Intelligence Intake"}
        </h1>
        <p className="mt-2 max-w-3xl text-sm text-slate-600 dark:text-slate-400">
          {isZh
            ? "集「架构选型与定制精读研究咨询」、「新论文/开源仓库实时自动分诊投递」与「每周 P0 核心情报订阅候补名单」于一体。"
            : "Unified intake center for technical/research consultations, community paper/repo signal submission with instant 4D triage, and weekly P0 intelligence subscriptions."}
        </p>
      </div>

      <ConsultationHub lang={lang} />
    </div>
  );
}
