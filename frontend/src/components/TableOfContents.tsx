"use client";

import { useEffect, useState } from "react";

interface TocItem {
  id: string;
  text: string;
  level: number;
}

export default function TableOfContents({
  selector = ".paper-detail-content",
  lang = "zh",
}: {
  selector?: string;
  lang?: string;
}) {
  const [items, setItems] = useState<TocItem[]>([]);
  const [activeId, setActiveId] = useState("");
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const container = document.querySelector(selector);
      if (!container) return;
      const els = container.querySelectorAll("h2, h3");
      const list: TocItem[] = [];
      els.forEach((el, idx) => {
        if (el.closest(".summary-box")) return;
        if (!el.id) {
          const slug = (el.textContent || "")
            .trim()
            .toLowerCase()
            .replace(/\s+/g, "-")
            .replace(/[^\w\u4e00-\u9fff-]/g, "")
            .slice(0, 48);
          el.id = slug ? `sec-${idx}-${slug}` : `sec-${idx}`;
        }
        list.push({
          id: el.id,
          text: (el.textContent || "").trim(),
          level: el.tagName === "H2" ? 2 : 3,
        });
      });
      setItems(list);
      if (list[0]) setActiveId(list[0].id);
    }, 60);
    return () => window.clearTimeout(timer);
  }, [selector]);

  useEffect(() => {
    if (items.length < 2) return;
    let raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        let cur = items[0]?.id || "";
        for (const h of items) {
          const el = document.getElementById(h.id);
          if (el && el.getBoundingClientRect().top <= 125) cur = h.id;
          else break;
        }
        setActiveId(cur);
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(raf);
    };
  }, [items]);

  if (items.length < 2) return null;

  const jump = (id: string) => {
    setActiveId(id);
    setDrawerOpen(false);
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <>
      <aside className="hidden xl:block w-64 shrink-0">
        <nav
          aria-label="Table of contents"
          className="sticky top-24 max-h-[calc(100vh-7.5rem)] overflow-y-auto rounded-xl border border-hairline-light dark:border-hairline-dark bg-white/80 dark:bg-[#131722]/80 p-4"
        >
          <p className="mono-label text-slate-500 dark:text-slate-400 mb-3">
            {lang === "zh" ? "章节导航 / CONTENTS" : "CONTENTS"}
          </p>
          <ul className="space-y-1.5 text-xs">
            {items.map((it) => {
              const active = it.id === activeId;
              return (
                <li key={it.id} className={it.level === 3 ? "pl-3.5" : ""}>
                  <button
                    type="button"
                    onClick={() => jump(it.id)}
                    className={`w-full text-left leading-snug py-1 transition-colors ${
                      active
                        ? "font-semibold text-brand-600 dark:text-brand-400"
                        : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                    }`}
                  >
                    {it.text}
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>
      </aside>

      <button
        type="button"
        onClick={() => setDrawerOpen(true)}
        className="xl:hidden fixed bottom-5 right-5 z-40 rounded-full bg-slate-900 dark:bg-brand-400 px-3.5 py-2 text-xs font-semibold text-white dark:text-slate-950 shadow-lg"
      >
        {lang === "zh" ? "目录" : "TOC"}
      </button>

      {drawerOpen && (
        <div
          className="xl:hidden fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex justify-end"
          onClick={(e) => {
            if (e.target === e.currentTarget) setDrawerOpen(false);
          }}
        >
          <div className="w-72 max-w-[85vw] h-full bg-white dark:bg-[#131722] p-5 overflow-y-auto shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <span className="mono-label text-slate-500">{lang === "zh" ? "章节目录" : "CONTENTS"}</span>
              <button type="button" onClick={() => setDrawerOpen(false)} className="text-sm text-slate-500">
                ✕
              </button>
            </div>
            <ul className="space-y-2 text-sm">
              {items.map((it) => (
                <li key={it.id} className={it.level === 3 ? "pl-3" : ""}>
                  <button
                    type="button"
                    onClick={() => jump(it.id)}
                    className={`w-full text-left py-1 ${
                      it.id === activeId ? "font-semibold text-brand-600 dark:text-brand-400" : "text-slate-600 dark:text-slate-300"
                    }`}
                  >
                    {it.text}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </>
  );
}
