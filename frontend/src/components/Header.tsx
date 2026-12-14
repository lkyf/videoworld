"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { UI_STRINGS, type Lang } from "@/lib/i18n";
import type { SearchDoc } from "@/lib/types";
import SearchCommandPalette from "./SearchCommandPalette";

interface HeaderProps {
  lang: Lang;
  searchCorpus: SearchDoc[];
}

function switchLocalePath(pathname: string | null, targetLang: Lang): string {
  if (!pathname) return `/${targetLang}`;
  const cleaned = pathname.replace(/^\/videoworld(?=\/|$)/, "") || "/";
  if (/^\/(zh|en)(\/|$)/.test(cleaned)) {
    return cleaned.replace(/^\/(zh|en)(?=\/|$)/, `/${targetLang}`);
  }
  return `/${targetLang}`;
}

export default function Header({ lang, searchCorpus }: HeaderProps) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [dark, setDark] = useState(false);
  const strings = UI_STRINGS[lang];
  const otherLang: Lang = lang === "zh" ? "en" : "zh";

  useEffect(() => {
    const saved = localStorage.getItem("vw-theme");
    const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    const isDark = saved ? saved === "dark" : prefersDark;
    setDark(isDark);
    document.documentElement.classList.toggle("dark", isDark);
  }, []);

  const toggleTheme = () => {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle("dark", next);
    localStorage.setItem("vw-theme", next ? "dark" : "light");
  };

  const navItems = [
    { id: "home", label: strings["nav.home"], href: `/${lang}` },
    { id: "papers", label: strings["nav.papers"], href: `/${lang}/papers` },
    { id: "lineage", label: strings["nav.lineage"], href: `/${lang}/lineage` },
    { id: "radar", label: strings["nav.radar"], href: `/${lang}/radar` },
    { id: "news", label: strings["nav.news"], href: `/${lang}/news` },
    { id: "queue", label: strings["nav.queue"], href: `/${lang}/queue` },
    { id: "consult", label: strings["nav.consult"], href: `/${lang}/consult` },
  ];

  const cleanPath = (pathname || "").replace(/^\/videoworld(?=\/|$)/, "").replace(/\/$/, "") || "/";

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-hairline-light dark:border-hairline-dark bg-white/85 dark:bg-[#0c0e14]/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <Link href={`/${lang}`} className="flex items-center gap-2.5 shrink-0 group">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-slate-900 via-cyan-950 to-cyan-700 dark:from-cyan-400 dark:via-cyan-500 dark:to-emerald-400 text-white dark:text-slate-950 shadow-sm">
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 2L3 7v10l9 5 9-5V7l-9-5z" />
                <path d="M12 22V12" />
                <path d="M21 7l-9 5-9-5" />
                <circle cx="12" cy="12" r="2.2" fill="currentColor" />
              </svg>
            </span>
            <div className="leading-tight">
              <span className="text-base font-bold tracking-tight text-slate-900 dark:text-white">
                Video<span className="text-brand-600 dark:text-brand-400">World</span>
              </span>
              <span className="hidden xl:block text-[11px] text-slate-500 dark:text-slate-400">
                {lang === "zh" ? "可控视频生成 · 世界模型" : "Controllable Video · World Models"}
              </span>
            </div>
          </Link>

          <nav className="hidden lg:flex items-center gap-1 whitespace-nowrap" aria-label="Main Navigation">
            {navItems.map((item) => {
              const targetClean = item.href.replace(/\/$/, "");
              const active =
                item.id === "home"
                  ? cleanPath === targetClean
                  : cleanPath === targetClean || cleanPath.startsWith(`${targetClean}/`);
              return (
                <Link
                  key={item.id}
                  href={item.href}
                  prefetch={false}
                  className={`whitespace-nowrap rounded-lg px-2.5 xl:px-3 py-1.5 text-[13.5px] xl:text-sm font-medium transition-colors ${
                    active
                      ? "bg-slate-900 text-white dark:bg-brand-400 dark:text-slate-950"
                      : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.07] hover:text-slate-900 dark:hover:text-white"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.dispatchEvent(new CustomEvent("open-search"))}
              className="inline-flex items-center gap-2 rounded-lg border border-hairline-light dark:border-hairline-dark bg-slate-100/80 dark:bg-white/[0.05] px-2.5 sm:px-3 py-1.5 text-xs sm:text-sm text-slate-500 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-600 transition"
              aria-label="Search"
            >
              <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-3.5-3.5" />
              </svg>
              <span className="hidden sm:inline">{lang === "zh" ? "检索论文/情报" : "Search"}</span>
              <kbd className="hidden md:inline-block rounded bg-white dark:bg-slate-800 px-1.5 py-0.5 font-mono text-[11px] text-slate-500 dark:text-slate-300 border border-hairline-light dark:border-hairline-dark">
                ⌘K
              </kbd>
            </button>

            <Link
              href={switchLocalePath(pathname, otherLang)}
              prefetch={false}
              className="rounded-lg border border-hairline-light dark:border-hairline-dark px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.07] transition"
              title={lang === "zh" ? "Switch to English" : "切换为中文"}
            >
              {lang === "zh" ? "EN" : "中文"}
            </Link>

            <button
              type="button"
              onClick={toggleTheme}
              className="rounded-lg border border-hairline-light dark:border-hairline-dark p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.07] transition"
              aria-label="Toggle theme"
            >
              {dark ? (
                <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                  <circle cx="12" cy="12" r="4" />
                  <path d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2M4.93 19.07l1.41-1.41m11.32-11.32 1.41-1.41" />
                </svg>
              ) : (
                <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                  <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
                </svg>
              )}
            </button>

            <button
              type="button"
              onClick={() => setMobileOpen((o) => !o)}
              className="lg:hidden rounded-lg border border-hairline-light dark:border-hairline-dark p-1.5 text-slate-700 dark:text-slate-200"
              aria-label="Menu"
            >
              <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                {mobileOpen ? <path d="M6 6l12 12M6 18L18 6" /> : <path d="M4 6h16M4 12h16M4 18h16" />}
              </svg>
            </button>
          </div>
        </div>

        {mobileOpen && (
          <div className="lg:hidden border-t border-hairline-light dark:border-hairline-dark bg-white dark:bg-[#0c0e14] px-4 py-3 space-y-1">
            {navItems.map((item) => (
              <Link
                key={item.id}
                href={item.href}
                prefetch={false}
                onClick={() => setMobileOpen(false)}
                className="block rounded-lg px-3 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06]"
              >
                {item.label}
              </Link>
            ))}
          </div>
        )}
      </header>

      <SearchCommandPalette
        lang={lang}
        corpus={searchCorpus}
        placeholder={strings["search.placeholder"]}
        emptyText={strings["search.empty"]}
      />
    </>
  );
}
