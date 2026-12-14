import type { Metadata } from "next";
import TriageWorkbench from "@/components/TriageWorkbench";
import { normalizeLang } from "@/lib/i18n";
import { getInitialQueue } from "@/lib/serverData";

export function generateMetadata({ params }: { params: { lang: string } }): Metadata {
  const lang = normalizeLang(params.lang);
  return {
    title: lang === "zh" ? "多源资讯分诊工作台 — VideoWorld" : "Intelligence Triage Workbench — VideoWorld",
  };
}

export default function QueuePage({ params }: { params: { lang: string } }) {
  const lang = normalizeLang(params.lang);
  const isZh = lang === "zh";
  const queue = getInitialQueue();

  return (
    <div className="space-y-6">
      <div>
        <p className="mono-label text-brand-600 dark:text-brand-400 mb-1">
          CONTENT DISCOVERY &amp; TRIAGE QUEUE
        </p>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
          {isZh ? "多源资讯发现与四维分诊工作台" : "Multi-Source Discovery & Triage Workbench"}
        </h1>
        <p className="mt-2 max-w-3xl text-sm text-slate-600 dark:text-slate-400">
          {isZh
            ? "复刻并升级 RobotWorld 的「发现 → 分诊打分 → 待确认 → 确认采集 → 发布」闭环。支持在浏览器端直接触发 GitHub 与 HuggingFace 实时巡检、多维评分审核、批量确认与 JSON 导出。"
            : "Full state-machine workbench (Discover -> 4D Triage -> Pending -> Confirmed -> Published/Rejected) with live browser API patrol and JSON export."}
        </p>
      </div>

      <TriageWorkbench initialItems={queue.items} lang={lang} />
    </div>
  );
}
