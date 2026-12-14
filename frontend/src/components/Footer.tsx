import Link from "next/link";
import type { Lang } from "@/lib/i18n";

export default function Footer({ lang }: { lang: Lang }) {
  const isZh = lang === "zh";
  return (
    <footer className="mt-20 border-t border-hairline-light dark:border-hairline-dark bg-white/60 dark:bg-[#0a0c12]">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-8 md:grid-cols-4">
          <div className="md:col-span-2">
            <div className="flex items-center gap-2 mb-3">
              <span className="text-lg font-bold text-slate-900 dark:text-white">
                Video<span className="text-brand-600 dark:text-brand-400">World</span>
              </span>
              <span className="tag-chip">v1.0 · Bilingual Research Hub</span>
            </div>
            <p className="max-w-md text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              {isZh
                ? "聚焦可控视频生成（相机姿态、3D 先验、点轨迹引导）与交互式/物理世界模型的双语深度知识库。严格遵循 6 轮论文原文精读 SOP 与五源多维情报分诊。"
                : "Bilingual knowledge & intelligence hub dedicated to Controllable Video Generation (Camera Pose, 3D Priors, Motion Trajectories) and Interactive / Physical World Models."}
            </p>
          </div>

          <div>
            <p className="mono-label text-slate-500 dark:text-slate-400 mb-3">
              {isZh ? "核心板块" : "MODULES"}
            </p>
            <ul className="space-y-2 text-sm text-slate-600 dark:text-slate-400">
              <li><Link href={`/${lang}/papers`} prefetch={false} className="hover:text-brand-600 dark:hover:text-brand-400">{isZh ? "6 轮精读论文库" : "Deep-Dive Papers"}</Link></li>
              <li><Link href={`/${lang}/lineage`} prefetch={false} className="hover:text-brand-600 dark:hover:text-brand-400">{isZh ? "世界模型演化谱系" : "Evolution Lineage"}</Link></li>
              <li><Link href={`/${lang}/radar`} prefetch={false} className="hover:text-brand-600 dark:hover:text-brand-400">{isZh ? "五源前沿资讯雷达" : "5-Source Intel Radar"}</Link></li>
              <li><Link href={`/${lang}/news`} prefetch={false} className="hover:text-brand-600 dark:hover:text-brand-400">{isZh ? "专题技术深读" : "Technical Synthesis"}</Link></li>
            </ul>
          </div>

          <div>
            <p className="mono-label text-slate-500 dark:text-slate-400 mb-3">
              {isZh ? "采集与咨询协作" : "PIPELINE & CONSULT"}
            </p>
            <ul className="space-y-2 text-sm text-slate-600 dark:text-slate-400">
              <li><Link href={`/${lang}/queue`} prefetch={false} className="hover:text-brand-600 dark:hover:text-brand-400">{isZh ? "多维分诊工作台 (P0/P1)" : "Triage Queue Workbench"}</Link></li>
              <li><Link href={`/${lang}/consult`} prefetch={false} className="hover:text-brand-600 dark:hover:text-brand-400">{isZh ? "技术咨询与线索投递" : "Research Consultation & Intake"}</Link></li>
              <li>
                <a
                  href="https://github.com/lkyf/videoworld"
                  target="_blank"
                  rel="noreferrer"
                  className="hover:text-brand-600 dark:hover:text-brand-400"
                >
                  GitHub · lkyf/videoworld ↗
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-hairline-light dark:border-hairline-dark pt-6 text-xs text-slate-500 dark:text-slate-400">
          <span>
            © 2026 VideoWorld · {isZh ? "论文版权归原作者与 arXiv 所有，本站解读遵循学术公允引用规范。" : "Paper rights belong to original authors & arXiv; deep-dive analyses follow academic fair-use standards."}
          </span>
          <span className="font-mono">arXiv · GitHub · HuggingFace · RSS · Triage Engine</span>
        </div>
      </div>
    </footer>
  );
}
