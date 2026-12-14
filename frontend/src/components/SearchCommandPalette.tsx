"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { clientHybridSearch } from "@/lib/clientSearch";
import { getText, type Lang } from "@/lib/i18n";
import type { SearchDoc } from "@/lib/types";

interface Props {
  lang: Lang;
  corpus: SearchDoc[];
  placeholder: string;
  emptyText: string;
}

export default function SearchCommandPalette({ lang, corpus, placeholder, emptyText }: Props) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Array<SearchDoc & { score: number }>>([]);
  const [active, setActive] = useState(0);
  const [compTick, setCompTick] = useState(0);
  const composingRef = useRef(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((o) => !o);
      } else if (e.key === "Escape" && open) {
        setOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  useEffect(() => {
    const onOpen = () => setOpen(true);
    window.addEventListener("open-search", onOpen);
    return () => window.removeEventListener("open-search", onOpen);
  }, []);

  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 25);
    } else {
      setQuery("");
      setResults([]);
      setActive(0);
      composingRef.current = false;
    }
  }, [open]);

  // CJK IME composition guard (RobotWorld searchInput discipline)
  useEffect(() => {
    if (composingRef.current) return;
    const q = query.trim();
    if (!q) {
      setResults([]);
      setActive(0);
      return;
    }
    const localHits = clientHybridSearch(corpus, q, 16);
    setResults(localHits);
    setActive(0);
  }, [query, corpus, compTick]);

  const navigateTo = (doc: SearchDoc) => {
    setOpen(false);
    if (doc.type === "paper") {
      router.push(`/${lang}/papers/${doc.id}`);
    } else if (doc.type === "article") {
      router.push(`/${lang}/news/${doc.id}`);
    } else if (doc.externalUrl) {
      window.open(doc.externalUrl, "_blank", "noopener,noreferrer");
    }
  };

  if (!open) return null;

  const typeBadge = (t: SearchDoc["type"]) => {
    if (t === "paper") return lang === "zh" ? "论文精读" : "PAPER";
    if (t === "article") return lang === "zh" ? "专题深读" : "SYNTHESIS";
    return lang === "zh" ? "前沿情报" : "RADAR";
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/60 backdrop-blur-sm px-4 pt-[10vh]"
      onClick={(e) => {
        if (e.target === e.currentTarget) setOpen(false);
      }}
    >
      <div className="w-full max-w-2xl overflow-hidden rounded-2xl border border-hairline-light dark:border-hairline-dark bg-white dark:bg-[#131722] shadow-2xl">
        <div className="flex items-center gap-3 border-b border-hairline-light dark:border-hairline-dark px-4 py-3.5">
          <svg className="h-5 w-5 text-brand-600 dark:text-brand-400 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onCompositionStart={() => {
              composingRef.current = true;
            }}
            onCompositionEnd={() => {
              composingRef.current = false;
              setCompTick((c) => c + 1);
            }}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setActive((a) => (results.length ? (a + 1) % results.length : 0));
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setActive((a) => (results.length ? (a - 1 + results.length) % results.length : 0));
              } else if (e.key === "Enter" && results[active]) {
                e.preventDefault();
                navigateTo(results[active]);
              }
            }}
            placeholder={placeholder}
            className="w-full bg-transparent text-sm sm:text-base text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none"
          />
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="rounded-md border border-hairline-light dark:border-hairline-dark px-2 py-0.5 font-mono text-xs text-slate-500"
          >
            ESC
          </button>
        </div>

        <div className="max-h-[62vh] overflow-y-auto p-2">
          {!query.trim() ? (
            <div className="p-4 text-xs text-slate-500 dark:text-slate-400 space-y-3">
              <p className="font-medium text-slate-700 dark:text-slate-300">
                {lang === "zh" ? "热门检索词（支持中英双语与概念同义词扩展）：" : "Quick queries (BM25 + Semantic Concept Expansion):"}
              </p>
              <div className="flex flex-wrap gap-2">
                {["CameraCtrl", "Genie", "Cosmos", "DIAMOND", "Tora", "Wan2.1", "ViewCrafter", "CogVideoX", "相机控制", "潜动作"].map((kw) => (
                  <button
                    key={kw}
                    type="button"
                    onClick={() => setQuery(kw)}
                    className="tag-chip cursor-pointer"
                  >
                    {kw}
                  </button>
                ))}
              </div>
            </div>
          ) : results.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
              {emptyText}
            </div>
          ) : (
            <ul className="space-y-1">
              {results.map((r, idx) => (
                <li key={`${r.type}-${r.id}`}>
                  <button
                    type="button"
                    onMouseEnter={() => setActive(idx)}
                    onClick={() => navigateTo(r)}
                    className={`w-full text-left rounded-xl px-3.5 py-2.5 transition flex items-start gap-3 ${
                      idx === active
                        ? "bg-brand-50 dark:bg-brand-900/30 text-slate-900 dark:text-white"
                        : "hover:bg-slate-100/70 dark:hover:bg-white/[0.04]"
                    }`}
                  >
                    <span
                      className={`mt-0.5 shrink-0 rounded-md px-2 py-0.5 font-mono text-[10px] font-semibold ${
                        r.type === "paper"
                          ? "bg-cyan-500/15 text-cyan-700 dark:text-cyan-300"
                          : r.type === "article"
                          ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                          : "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                      }`}
                    >
                      {typeBadge(r.type)}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                        {getText(r.title, lang)}
                      </div>
                      <div className="line-clamp-1 text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {getText(r.summary, lang)}
                      </div>
                    </div>
                    {r.type === "radar" && (
                      <span className="text-xs text-slate-400 shrink-0">↗</span>
                    )}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
