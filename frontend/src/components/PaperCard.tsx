import Link from "next/link";
import { getText, localizedTags, type Lang } from "@/lib/i18n";
import type { PaperItem } from "@/lib/types";
import { PaperCover } from "./PaperCover";
import PaperFigurePlate from "./PaperFigurePlate";

export function PaperCard({
  paper,
  lang,
  priority = false,
}: {
  paper: PaperItem;
  lang: Lang;
  priority?: boolean;
}) {
  const title = getText(paper.title, lang);
  const summary = getText(paper.summary, lang);
  const tags = localizedTags(paper.tags, lang).slice(0, 3);
  const metaParts = [
    paper.org || (paper.authors || []).slice(0, 2).join(", "),
    paper.venue,
    paper.date?.slice(0, 10),
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <Link href={`/${lang}/papers/${paper.id}`} prefetch={false} className="group block h-full">
      <article className="list-card flex h-full flex-col p-4 sm:p-5">
        <div className="relative aspect-video overflow-hidden rounded-[8px] bg-slate-100 dark:bg-slate-800/60">
          {paper.cover_image ? (
            <PaperFigurePlate src={paper.cover_image} alt={title} priority={priority} />
          ) : (
            <PaperCover id={paper.id} title={title} tags={tags} lang={lang} className="h-full w-full" />
          )}
          <div className="absolute top-2 left-2 flex items-center gap-1.5">
            {paper.arxiv_id && (
              <span className="rounded-md bg-slate-950/80 px-2 py-0.5 font-mono text-[10px] font-medium text-cyan-300 backdrop-blur-sm">
                arXiv:{paper.arxiv_id}
              </span>
            )}
            {paper.code_status === "open-source" && (
              <span className="rounded-md bg-emerald-950/85 px-2 py-0.5 font-mono text-[10px] font-semibold text-emerald-300 backdrop-blur-sm">
                {lang === "zh" ? "开源代码" : "Code"}
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-1 flex-col pt-3.5 sm:pt-4">
          <h3 className="mb-1.5 line-clamp-2 text-[15.5px] font-semibold leading-[1.45] text-slate-900 dark:text-slate-50 group-hover:text-brand-700 dark:group-hover:text-brand-300 transition-colors">
            {title}
          </h3>
          <p className="mb-3 line-clamp-2 text-[13px] leading-relaxed text-slate-600 dark:text-slate-400">
            {summary}
          </p>
          {metaParts && (
            <div className="mb-3 truncate text-xs tabular-nums text-slate-500 dark:text-slate-400">
              {metaParts}
            </div>
          )}
          <div className="mt-auto flex flex-wrap items-center gap-1.5">
            {tags.slice(0, 2).map((t) => (
              <span key={t} className="tag-chip">
                {t}
              </span>
            ))}
          </div>
        </div>
      </article>
    </Link>
  );
}

export function PaperRowCard({
  paper,
  lang,
  priority = false,
}: {
  paper: PaperItem;
  lang: Lang;
  priority?: boolean;
}) {
  const title = getText(paper.title, lang);
  const summary = getText(paper.summary, lang);
  const tags = localizedTags(paper.tags, lang).slice(0, 3);
  const metaParts = [
    paper.org || (paper.authors || []).slice(0, 3).join(", "),
    paper.venue,
    paper.date?.slice(0, 10),
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <Link
      href={`/${lang}/papers/${paper.id}`}
      prefetch={false}
      className="group list-card flex flex-col sm:flex-row gap-4 sm:gap-5 p-4"
    >
      <div className="relative shrink-0 w-full sm:w-52 h-40 sm:h-32 overflow-hidden rounded-lg bg-slate-100 dark:bg-slate-800">
        {paper.cover_image ? (
          <PaperFigurePlate src={paper.cover_image} alt={title} priority={priority} />
        ) : (
          <PaperCover id={paper.id} title={title} tags={tags} lang={lang} className="h-full w-full" />
        )}
      </div>

      <div className="flex-1 min-w-0 flex flex-col justify-between">
        <div>
          <div className="flex items-center gap-2 mb-1 flex-wrap">
            {paper.arxiv_id && (
              <span className="font-mono text-xs text-brand-600 dark:text-brand-400">
                arXiv:{paper.arxiv_id}
              </span>
            )}
            {paper.venue && (
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                · {paper.venue}
              </span>
            )}
            {paper.code_status === "open-source" && (
              <span className="rounded-full bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                {lang === "zh" ? "含源码映射" : "Source Mapped"}
              </span>
            )}
          </div>
          <h3 className="mb-1.5 line-clamp-2 text-base sm:text-lg font-semibold leading-snug text-slate-900 dark:text-slate-50 group-hover:text-brand-700 dark:group-hover:text-brand-300 transition-colors">
            {title}
          </h3>
          <p className="mb-3 line-clamp-2 max-w-2xl text-sm text-slate-600 dark:text-slate-400">
            {summary}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {tags.map((t) => (
            <span key={t} className="tag-chip">
              {t}
            </span>
          ))}
          {metaParts && (
            <span className="ml-auto text-xs tabular-nums text-slate-400 dark:text-slate-500">
              {metaParts}
            </span>
          )}
        </div>
      </div>
    </Link>
  );
}
