import type { Metadata } from "next";
import Link from "next/link";
import { PaperCard } from "@/components/PaperCard";
import VideoWorldPhylogeny from "@/components/VideoWorldPhylogeny";
import VideoWorldTimeline from "@/components/VideoWorldTimeline";
import { getText, localizedTags, normalizeLang, UI_STRINGS } from "@/lib/i18n";
import { getAllArticles, getAllPapers, getAllRadarItems } from "@/lib/serverData";

export function generateMetadata({ params }: { params: { lang: string } }): Metadata {
  const lang = normalizeLang(params.lang);
  const s = UI_STRINGS[lang];
  return {
    title: `${s["site.name"]} — ${s["site.tagline"]}`,
    description: s["hero.subtitle"],
  };
}

export default function HomePage({ params }: { params: { lang: string } }) {
  const lang = normalizeLang(params.lang);
  const isZh = lang === "zh";
  const s = UI_STRINGS[lang];

  const papers = getAllPapers(false);
  const articles = getAllArticles(false);
  const radar = getAllRadarItems();
  const p0Radar = radar.filter((r) => r.tier === "P0").slice(0, 6);

  return (
    <div className="space-y-12">
      {/* Editorial Hero */}
      <section className="relative overflow-hidden rounded-3xl border border-hairline-light dark:border-hairline-dark bg-gradient-to-br from-slate-950 via-[#0d1929] to-[#082530] p-7 sm:p-10 md:p-12 text-white shadow-lg">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-20"
          style={{
            backgroundImage:
              "radial-gradient(circle at 20% 20%, rgba(34,211,238,0.4), transparent 45%), radial-gradient(circle at 82% 75%, rgba(16,185,129,0.35), transparent 45%)",
          }}
        />
        <div className="relative grid gap-8 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-8 space-y-4">
            <p className="mono-label text-cyan-300">{s["hero.badge"]}</p>
            <h1 className="text-2xl sm:text-4xl md:text-[42px] font-extrabold leading-[1.2] tracking-tight">
              {s["hero.title"]}
            </h1>
            <p className="max-w-2xl text-sm sm:text-base text-slate-300 leading-relaxed">
              {s["hero.subtitle"]}
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link
                href={`/${lang}/papers`}
                prefetch={false}
                className="inline-flex items-center gap-2 rounded-xl bg-cyan-400 px-5 py-2.5 text-sm font-bold text-slate-950 hover:bg-cyan-300 transition"
              >
                {isZh ? "浏览 6 轮精读论文库 →" : "Explore Paper Deep Dives →"}
              </Link>
              <Link
                href={`/${lang}/radar`}
                prefetch={false}
                className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-sm font-semibold text-white hover:bg-white/15 transition"
              >
                {isZh ? "五源前沿资讯雷达" : "5-Source Intel Radar"}
              </Link>
              <Link
                href={`/${lang}/consult`}
                prefetch={false}
                className="inline-flex items-center gap-2 rounded-xl border border-emerald-400/30 bg-emerald-500/15 px-4 py-2.5 text-sm font-semibold text-emerald-200 hover:bg-emerald-500/25 transition"
              >
                {isZh ? "投递线索 / 技术咨询" : "Submit Signal & Consult"}
              </Link>
            </div>
          </div>

          <div className="lg:col-span-4 grid grid-cols-2 gap-3">
            {[
              {
                num: papers.length,
                label: isZh ? "6 轮全文精读论文" : "6-Round Deep Dives",
                sub: isZh ? "≥4000 字中英独立" : "≥4k words ZH & EN",
              },
              {
                num: radar.length,
                label: isZh ? "五源多维分诊情报" : "Triaged Radar Signals",
                sub: "arXiv · GitHub · HF · RSS",
              },
              {
                num: articles.length,
                label: isZh ? "专题技术路线横评" : "Synthesis Reports",
                sub: isZh ? "含交互式图表与谱系" : "Charts & Architecture",
              },
              {
                num: "100%",
                label: isZh ? "真实原图与公式门禁" : "Verified Figures & Math",
                sub: isZh ? "零批量模板幻觉" : "Zero Batch Hallucination",
              },
            ].map((stat) => (
              <div
                key={stat.label}
                className="rounded-2xl border border-white/12 bg-white/[0.06] p-4 backdrop-blur-sm"
              >
                <div className="font-mono text-2xl sm:text-3xl font-extrabold text-cyan-300">
                  {stat.num}
                </div>
                <div className="mt-1 text-xs font-semibold text-white">{stat.label}</div>
                <div className="mt-0.5 text-[11px] text-slate-400">{stat.sub}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Interactive 5-Track Evolution Timeline */}
      <VideoWorldTimeline lang={lang} />

      {/* Featured 6-Round Paper Deep Dives */}
      <section>
        <div className="flex flex-wrap items-end justify-between gap-3 mb-5">
          <div>
            <p className="mono-label text-brand-600 dark:text-brand-400">
              FULL-TEXT 6-ROUND DEEP INTERPRETATIONS
            </p>
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
              {isZh ? "核心论文逐篇精读（含论文原图 · 公式推导 · 源码映射）" : "Landmark Paper Deep Dives"}
            </h2>
          </div>
          <Link
            href={`/${lang}/papers`}
            prefetch={false}
            className="text-sm font-semibold text-brand-600 dark:text-brand-400 hover:underline"
          >
            {isZh ? `查看全部 ${papers.length} 篇精读 →` : `View all ${papers.length} papers →`}
          </Link>
        </div>

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {papers.slice(0, 8).map((p, idx) => (
            <PaperCard key={p.id} paper={p} lang={lang} priority={idx < 4} />
          ))}
        </div>
      </section>

      {/* Paradigm Phylogeny */}
      <VideoWorldPhylogeny lang={lang} />

      {/* Technical Synthesis Reports */}
      <section>
        <div className="flex flex-wrap items-end justify-between gap-3 mb-5">
          <div>
            <p className="mono-label text-emerald-600 dark:text-emerald-400">
              CROSS-PAPER TECHNICAL SYNTHESIS
            </p>
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
              {isZh ? "可控视频与世界模型专题路线深读" : "Technical Paradigm Synthesis & Reviews"}
            </h2>
          </div>
          <Link
            href={`/${lang}/news`}
            prefetch={false}
            className="text-sm font-semibold text-brand-600 dark:text-brand-400 hover:underline"
          >
            {isZh ? "全部专题报告 →" : "All synthesis articles →"}
          </Link>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          {articles.slice(0, 3).map((a) => (
            <Link
              key={a.id}
              href={`/${lang}/news/${a.id}`}
              prefetch={false}
              className="list-card p-5 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mb-2 font-mono">
                  <span>{a.date}</span>
                  <span>·</span>
                  <span>{a.reading_minutes || 9} {isZh ? "分钟深读" : "min read"}</span>
                </div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white leading-snug mb-2">
                  {getText(a.title, lang)}
                </h3>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 line-clamp-3 leading-relaxed">
                  {getText(a.summary, lang)}
                </p>
              </div>
              <div className="mt-4 flex flex-wrap gap-1.5">
                {localizedTags(a.tags, lang).slice(0, 2).map((t) => (
                  <span key={t} className="tag-chip">
                    {t}
                  </span>
                ))}
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* P0 Live Intelligence Radar Stream */}
      <section>
        <div className="flex flex-wrap items-end justify-between gap-3 mb-5">
          <div>
            <p className="mono-label text-rose-600 dark:text-rose-400">
              P0 MULTI-SOURCE INTELLIGENCE RADAR
            </p>
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
              {isZh ? "五源自动发现与四维分诊高优信号 (P0)" : "Top P0 Triaged Signals Across arXiv, GitHub & HF"}
            </h2>
          </div>
          <div className="flex items-center gap-3 text-sm">
            <Link href={`/${lang}/queue`} prefetch={false} className="btn-ghost text-xs">
              {isZh ? "打开分诊工作台" : "Triage Workbench"}
            </Link>
            <Link
              href={`/${lang}/radar`}
              prefetch={false}
              className="font-semibold text-brand-600 dark:text-brand-400 hover:underline"
            >
              {isZh ? `全部 ${radar.length} 条情报 →` : `All ${radar.length} signals →`}
            </Link>
          </div>
        </div>

        <div className="grid gap-3.5 md:grid-cols-2 lg:grid-cols-3">
          {p0Radar.map((it) => (
            <a
              key={it.id}
              href={it.url}
              target="_blank"
              rel="noopener noreferrer"
              className="list-card p-4 flex flex-col justify-between gap-3"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <span className="rounded bg-rose-500/15 px-2 py-0.5 font-mono text-[11px] font-bold text-rose-600 dark:text-rose-400">
                    P0 · {it.source.toUpperCase()}
                  </span>
                  <span className="font-mono text-xs font-bold text-emerald-600 dark:text-emerald-400">
                    {it.scores?.total?.toFixed(1)}/10
                  </span>
                </div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white line-clamp-2 mb-1">
                  {getText(it.title, lang)} ↗
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2">
                  {getText(it.summary, lang)}
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {localizedTags(it.tags, lang).slice(0, 2).map((t) => (
                  <span key={t} className="tag-chip">
                    {t}
                  </span>
                ))}
              </div>
            </a>
          ))}
        </div>
      </section>
    </div>
  );
}
