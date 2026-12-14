import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import PaperActionButtons from "@/components/PaperActionButtons";
import { PaperCard } from "@/components/PaperCard";
import PaperDetail from "@/components/PaperDetail";
import ReadingProgress from "@/components/ReadingProgress";
import TableOfContents from "@/components/TableOfContents";
import { CATEGORY_LABELS, getText, localizedTags, normalizeLang, SUPPORTED_LANGS } from "@/lib/i18n";
import { getAllPapers, getPaperById, getRelatedPapers } from "@/lib/serverData";

export function generateStaticParams() {
  const papers = getAllPapers(false);
  const out: Array<{ lang: string; id: string }> = [];
  for (const lang of SUPPORTED_LANGS) {
    for (const p of papers) {
      out.push({ lang, id: p.id });
    }
  }
  return out;
}

export function generateMetadata({
  params,
}: {
  params: { lang: string; id: string };
}): Metadata {
  const lang = normalizeLang(params.lang);
  const item = getPaperById(params.id);
  if (!item) return {};
  return {
    title: `${getText(item.title, lang)} — VideoWorld`,
    description: getText(item.summary, lang),
  };
}

function estimateReadingMinutes(html: string, lang: string): number {
  const plain = html.replace(/<[^>]+>/g, " ").trim();
  if (lang === "zh") {
    const cjk = (plain.match(/[\u4e00-\u9fff]/g) || []).length;
    return Math.max(8, Math.ceil(cjk / 420));
  }
  const words = plain.split(/\s+/).filter(Boolean).length;
  return Math.max(8, Math.ceil(words / 230));
}

export default function PaperDetailPage({
  params,
}: {
  params: { lang: string; id: string };
}) {
  const lang = normalizeLang(params.lang);
  const isZh = lang === "zh";
  const otherLang = isZh ? "en" : "zh";
  const item = getPaperById(params.id);
  if (!item) notFound();

  const detailHtml = (isZh ? item.detail_html_zh : item.detail_html_en) || "";
  const readingTime = estimateReadingMinutes(detailHtml, lang);
  const related = getRelatedPapers(item, 3);
  const tags = localizedTags(item.tags, lang);
  const catLabel = getText(CATEGORY_LABELS[item.category] || { zh: item.category, en: item.category }, lang);
  const highlights = (isZh ? item.highlights?.zh : item.highlights?.en) || [];

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "ScholarlyArticle",
    headline: getText(item.title, lang),
    description: getText(item.summary, lang),
    author: (item.authors || []).map((name) => ({ "@type": "Person", name })),
    datePublished: item.date,
    url: item.url,
  };

  return (
    <>
      <ReadingProgress />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <article className="space-y-8">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <Link
            href={`/${lang}/papers`}
            prefetch={false}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 dark:text-slate-400 hover:text-brand-600 dark:hover:text-brand-400 transition"
          >
            <span>&larr;</span>
            <span>{isZh ? "返回论文精读库" : "Back to Paper Deep Dives"}</span>
          </Link>

          <span className="tag-chip">{catLabel}</span>
        </div>

        {/* Metadata Frame (Adapted from RobotWorld papers/[id]/page.tsx) */}
        <div className="detail-frame p-6 sm:p-9 md:p-11">
          <div className="grid gap-8 xl:grid-cols-[minmax(0,48rem)_minmax(0,1fr)]">
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="mono-label text-brand-600 dark:text-brand-400">
                  PAPER DEEP DIVE · 6-ROUND ANALYSIS
                </span>
                {item.venue && (
                  <span className="rounded-md bg-brand-500/10 px-2 py-0.5 font-mono text-xs font-semibold text-brand-700 dark:text-brand-300">
                    {item.venue}
                  </span>
                )}
                <span
                  className={`rounded-md px-2 py-0.5 font-mono text-xs font-semibold ${
                    item.code_status === "open-source"
                      ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                      : "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                  }`}
                >
                  {item.code_status === "open-source"
                    ? isZh
                      ? "开源代码已验证"
                      : "Open-Source Code Verified"
                    : isZh
                    ? "官方未开源 · 含架构复现解析"
                    : "Closed Official Weights · Repro Analyzed"}
                </span>
              </div>

              <h1 className="text-2xl sm:text-3xl md:text-[34px] font-extrabold leading-[1.26] text-slate-900 dark:text-white">
                {getText(item.title, lang)}
              </h1>

              <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
                {getText(item.summary, lang)}
              </p>

              {highlights.length > 0 && (
                <div className="rounded-xl border border-hairline-light dark:border-hairline-dark bg-slate-50/80 dark:bg-white/[0.03] p-4 space-y-1.5">
                  <p className="mono-label text-slate-500 dark:text-slate-400">
                    {isZh ? "核心贡献提炼" : "KEY CONTRIBUTIONS"}
                  </p>
                  <ul className="space-y-1 text-xs sm:text-sm text-slate-700 dark:text-slate-300">
                    {highlights.map((h, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <span className="text-brand-600 dark:text-brand-400 font-bold">▸</span>
                        <span>{h}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="flex flex-wrap gap-1.5 pt-1">
                {tags.map((t) => (
                  <span key={t} className="tag-chip">
                    {t}
                  </span>
                ))}
              </div>
            </div>

            {/* Right Metadata Rail */}
            <aside className="flex flex-col justify-between gap-5 border-t border-hairline-light dark:border-hairline-dark pt-5 xl:border-l xl:border-t-0 xl:pl-8 xl:pt-0 text-sm text-slate-600 dark:text-slate-400">
              <div className="space-y-3">
                {item.org && (
                  <div>
                    <div className="mono-label text-slate-400 mb-0.5">{isZh ? "研究机构" : "INSTITUTION"}</div>
                    <div className="font-semibold text-slate-900 dark:text-slate-100">{item.org}</div>
                  </div>
                )}

                {item.authors && item.authors.length > 0 && (
                  <div>
                    <div className="mono-label text-slate-400 mb-0.5">{isZh ? "作者团队" : "AUTHORS"}</div>
                    <div className="text-xs leading-relaxed">
                      {item.authors.slice(0, 10).join(", ")}
                      {item.authors.length > 10 ? " et al." : ""}
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap gap-4 text-xs font-mono">
                  {item.date && <span>📅 {item.date}</span>}
                  <span>⏱ {readingTime} {isZh ? "分钟精读" : "min read"}</span>
                </div>

                <div className="flex flex-wrap gap-2 pt-2">
                  <a
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-primary text-xs"
                  >
                    arXiv {item.arxiv_id || "Paper"} ↗
                  </a>
                  {item.github_url && (
                    <a
                      href={item.github_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn-ghost text-xs"
                    >
                      GitHub Code ↗
                    </a>
                  )}
                  {item.project_url && (
                    <a
                      href={item.project_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn-ghost text-xs"
                    >
                      {isZh ? "项目主页 ↗" : "Project ↗"}
                    </a>
                  )}
                  <Link
                    href={`/${otherLang}/papers/${item.id}`}
                    prefetch={false}
                    className="btn-ghost text-xs font-bold"
                  >
                    {isZh ? "Read in EN" : "阅读中文版"}
                  </Link>
                </div>
              </div>

              <div className="pt-3 border-t border-hairline-light dark:border-hairline-dark">
                <PaperActionButtons
                  arxivId={item.arxiv_id}
                  titleEn={item.title.en}
                  authors={item.authors || []}
                  year={(item.date || "2025").slice(0, 4)}
                  lang={lang}
                />
              </div>
            </aside>
          </div>
        </div>

        {/* Main Deep-Dive Body + Sticky TOC */}
        <div className="flex items-start gap-8">
          <div className="min-w-0 flex-1 detail-frame p-6 sm:p-10 md:p-12">
            <PaperDetail html={detailHtml} />
          </div>
          <TableOfContents lang={lang} />
        </div>

        {/* Wave-based Multi-Tag Related Papers */}
        {related.length > 0 && (
          <section className="pt-4">
            <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white mb-4">
              {isZh ? "同谱系延伸精读推荐" : "Related Deep-Dive Papers"}
            </h2>
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {related.map((rp) => (
                <PaperCard key={rp.id} paper={rp} lang={lang} />
              ))}
            </div>
          </section>
        )}
      </article>
    </>
  );
}
