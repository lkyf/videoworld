import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import PaperDetail from "@/components/PaperDetail";
import ReadingProgress from "@/components/ReadingProgress";
import TableOfContents from "@/components/TableOfContents";
import { getText, localizedTags, normalizeLang, SUPPORTED_LANGS } from "@/lib/i18n";
import { getAllArticles, getArticleById } from "@/lib/serverData";

export function generateStaticParams() {
  const articles = getAllArticles(false);
  const out: Array<{ lang: string; id: string }> = [];
  for (const lang of SUPPORTED_LANGS) {
    for (const a of articles) {
      out.push({ lang, id: a.id });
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
  const item = getArticleById(params.id);
  if (!item) return {};
  return {
    title: `${getText(item.title, lang)} — VideoWorld`,
    description: getText(item.summary, lang),
  };
}

export default function ArticleDetailPage({
  params,
}: {
  params: { lang: string; id: string };
}) {
  const lang = normalizeLang(params.lang);
  const isZh = lang === "zh";
  const otherLang = isZh ? "en" : "zh";
  const item = getArticleById(params.id);
  if (!item) notFound();

  const bodyHtml = isZh ? item.body_zh : item.body_en;
  const tags = localizedTags(item.tags, lang);

  return (
    <>
      <ReadingProgress />
      <article className="space-y-8">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <Link
            href={`/${lang}/news`}
            prefetch={false}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 dark:text-slate-400 hover:text-brand-600 dark:hover:text-brand-400 transition"
          >
            <span>&larr;</span>
            <span>{isZh ? "返回专题深读" : "Back to Synthesis Reports"}</span>
          </Link>

          <Link
            href={`/${otherLang}/news/${item.id}`}
            prefetch={false}
            className="btn-ghost text-xs font-semibold"
          >
            {isZh ? "Read in EN" : "阅读中文版"}
          </Link>
        </div>

        <div className="detail-frame p-6 sm:p-10">
          <p className="mono-label text-emerald-600 dark:text-emerald-400 mb-2">
            TECHNICAL SYNTHESIS REPORT
          </p>
          <h1 className="text-2xl sm:text-3xl md:text-4xl font-extrabold leading-tight text-slate-900 dark:text-white mb-3">
            {getText(item.title, lang)}
          </h1>
          <p className="max-w-3xl text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed mb-4">
            {getText(item.summary, lang)}
          </p>
          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
            <span className="font-mono">{item.date}</span>
            <span>·</span>
            <span>{item.author || "VideoWorld Research Desk"}</span>
            <span>·</span>
            <span>{item.reading_minutes || 9} {isZh ? "分钟深读" : "min read"}</span>
            <div className="flex flex-wrap gap-1.5 ml-auto">
              {tags.map((t) => (
                <span key={t} className="tag-chip">
                  {t}
                </span>
              ))}
            </div>
          </div>
        </div>

        <div className="flex items-start gap-8">
          <div className="min-w-0 flex-1 detail-frame p-6 sm:p-10 md:p-12">
            <PaperDetail html={bodyHtml} />
          </div>
          <TableOfContents lang={lang} />
        </div>
      </article>
    </>
  );
}
