import type { Metadata } from "next";
import Link from "next/link";
import { getText, localizedTags, normalizeLang } from "@/lib/i18n";
import { getAllArticles } from "@/lib/serverData";

export function generateMetadata({ params }: { params: { lang: string } }): Metadata {
  const lang = normalizeLang(params.lang);
  return {
    title: lang === "zh" ? "专题技术深读 — VideoWorld" : "Technical Synthesis Articles — VideoWorld",
  };
}

export default function NewsListPage({ params }: { params: { lang: string } }) {
  const lang = normalizeLang(params.lang);
  const isZh = lang === "zh";
  const articles = getAllArticles(false);

  return (
    <div className="space-y-6">
      <div>
        <p className="mono-label text-emerald-600 dark:text-emerald-400 mb-1">
          CROSS-PAPER TECHNICAL SYNTHESIS &amp; INDUSTRY REVIEWS
        </p>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
          {isZh ? "专题技术深读与范式横评" : "Technical Paradigm Synthesis & Industry Deep Reads"}
        </h1>
        <p className="mt-2 max-w-3xl text-sm text-slate-600 dark:text-slate-400">
          {isZh
            ? "跨论文横向拆解相机控制三代路线、点轨迹 3D 潜空间注入、720p 实时可玩世界模型、像素扩散 vs V-JEPA 表征争鸣以及开源视频 DiT 选型。"
            : "Cross-paper comparative analyses of camera conditioning paradigms, 3D latent trajectory fusion, real-time 720p playable simulators, pixel vs. JEPA world models, and open Video DiT foundations."}
        </p>
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        {articles.map((a) => (
          <Link
            key={a.id}
            href={`/${lang}/news/${a.id}`}
            prefetch={false}
            className="list-card p-6 flex flex-col justify-between gap-4"
          >
            <div>
              <div className="flex items-center gap-2 text-xs font-mono text-slate-500 dark:text-slate-400 mb-2">
                <span>{a.date}</span>
                <span>·</span>
                <span>{a.reading_minutes || 9} {isZh ? "分钟深读" : "min read"}</span>
                {a.source_name && (
                  <>
                    <span>·</span>
                    <span>{a.source_name}</span>
                  </>
                )}
              </div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white leading-snug mb-2">
                {getText(a.title, lang)}
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                {getText(a.summary, lang)}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {localizedTags(a.tags, lang).slice(0, 3).map((t) => (
                <span key={t} className="tag-chip">
                  {t}
                </span>
              ))}
              <span className="ml-auto text-xs font-semibold text-brand-600 dark:text-brand-400">
                {isZh ? "阅读全文 →" : "Read →"}
              </span>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
