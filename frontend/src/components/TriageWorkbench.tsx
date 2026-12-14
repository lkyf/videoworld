"use client";

import { useEffect, useMemo, useState } from "react";
import { clientTriageUrl, hasLiveBackendApi } from "@/lib/clientTriage";
import { localizedTags, type Lang } from "@/lib/i18n";
import type { QueueItem } from "@/lib/types";

const STORAGE_KEY = "videoworld_queue_state_v1";

export default function TriageWorkbench({
  initialItems,
  lang,
}: {
  initialItems: QueueItem[];
  lang: Lang;
}) {
  const [items, setItems] = useState<QueueItem[]>(initialItems);
  const [tab, setTab] = useState<"pending" | "confirmed" | "done" | "rejected">("pending");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [discovering, setDiscovering] = useState(false);
  const [toast, setToast] = useState<string>("");
  const isZh = lang === "zh";

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as QueueItem[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          // Merge user additions/updates with seed items
          const map = new Map<string, QueueItem>();
          for (const it of initialItems) map.set(it.url, it);
          for (const it of parsed) map.set(it.url, it);
          setItems([...map.values()]);
        }
      }
    } catch {
      // ignore localStorage read errors
    }
  }, [initialItems]);

  const persist = (next: QueueItem[]) => {
    setItems(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore quota errors
    }
  };

  const counts = useMemo(() => {
    const c = { pending: 0, confirmed: 0, done: 0, rejected: 0 };
    for (const it of items) {
      if (it.status in c) c[it.status as keyof typeof c]++;
    }
    return c;
  }, [items]);

  const visible = useMemo(() => {
    return items
      .filter((it) => it.status === tab)
      .filter((it) => typeFilter === "all" || it.content_type === typeFilter)
      .sort((a, b) => (b.scores?.total || 0) - (a.scores?.total || 0));
  }, [items, tab, typeFilter]);

  const transitionItem = async (item: QueueItem, action: "confirm" | "done" | "reject") => {
    let reason = "";
    if (action === "reject") {
      const input = window.prompt(
        isZh ? "记录驳回原因（用于分诊 SOP 迭代，可留空）：" : "Optional reject reason for triage SOP tuning:"
      );
      if (input === null) return;
      reason = input.trim() || (isZh ? "人工分诊驳回" : "Manually rejected");
    }

    const now = new Date().toISOString();
    const nextStatus = action === "confirm" ? "confirmed" : action === "done" ? "done" : "rejected";
    const next = items.map((it) =>
      it.id === item.id
        ? {
            ...it,
            status: nextStatus as QueueItem["status"],
            confirmed_at: action === "confirm" ? now : it.confirmed_at,
            done_at: action === "done" ? now : it.done_at,
            rejected_at: action === "reject" ? now : it.rejected_at,
            reject_reason: action === "reject" ? reason : it.reject_reason,
          }
        : it
    );
    persist(next);

    // Best-effort sync with FastAPI backend when running locally
    if (hasLiveBackendApi()) {
      fetch(`/api/queue/${item.id}/${action}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason }),
      }).catch(() => {});
    }
  };

  const batchConfirmAll = () => {
    if (!visible.length) return;
    const targetIds = new Set(visible.map((v) => v.id));
    const now = new Date().toISOString();
    const next = items.map((it) =>
      targetIds.has(it.id) ? { ...it, status: "confirmed" as const, confirmed_at: now } : it
    );
    persist(next);
    setToast(
      isZh
        ? `已批量确认 ${targetIds.size} 条候选进入深度采集队列`
        : `Confirmed ${targetIds.size} items into deep ingestion queue`
    );
    setTimeout(() => setToast(""), 3000);
  };

  /** Live browser multi-source patrol against public GitHub & HuggingFace CORS APIs! */
  const runLiveBrowserDiscovery = async () => {
    setDiscovering(true);
    setToast("");
    try {
      const existingUrls = new Set(items.map((i) => i.url));
      const newTriaged: QueueItem[] = [];

      const [ghRes, hfRes] = await Promise.allSettled([
        fetch(
          "https://api.github.com/search/repositories?q=world+model+video+OR+camera+control+diffusion&sort=updated&order=desc&per_page=8"
        ).then((r) => (r.ok ? r.json() : null)),
        fetch(
          "https://huggingface.co/api/models?search=world%20model&sort=lastModified&direction=-1&limit=8"
        ).then((r) => (r.ok ? r.json() : null)),
      ]);

      if (ghRes.status === "fulfilled" && ghRes.value?.items) {
        for (const repo of ghRes.value.items) {
          if (!repo.html_url || existingUrls.has(repo.html_url)) continue;
          existingUrls.add(repo.html_url);
          newTriaged.push(
            clientTriageUrl({
              url: repo.html_url,
              title: repo.full_name,
              description: repo.description || "",
              stars: repo.stargazers_count || 0,
            })
          );
        }
      }

      if (hfRes.status === "fulfilled" && Array.isArray(hfRes.value)) {
        for (const m of hfRes.value) {
          const url = `https://huggingface.co/${m.id}`;
          if (!m.id || existingUrls.has(url)) continue;
          existingUrls.add(url);
          newTriaged.push(
            clientTriageUrl({
              url,
              title: m.id,
              description: `HuggingFace checkpoint (${m.pipeline_tag || "world-model"}, ${m.likes || 0} likes)`,
              stars: (m.likes || 0) * 3,
            })
          );
        }
      }

      if (newTriaged.length > 0) {
        persist([...newTriaged, ...items]);
        setTab("pending");
        setToast(
          isZh
            ? `⚡ 实时巡检完成：新增发现并自动分诊 ${newTriaged.length} 条新线索！`
            : `⚡ Live patrol complete: discovered & triaged ${newTriaged.length} fresh candidates!`
        );
      } else {
        setToast(
          isZh
            ? "实时巡检完成：当前公开 API 最新条目均已在分诊库内（幂等去重）。"
            : "Live patrol finished: all top candidates are already deduplicated in queue."
        );
      }
    } catch {
      setToast(isZh ? "部分外部公开源限流，请稍后重试。" : "External API rate-limited; try again shortly.");
    } finally {
      setDiscovering(false);
    }
  };

  const exportQueueJson = () => {
    const blob = new Blob([JSON.stringify(items, null, 2)], { type: "application/json" });
    const u = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = u;
    a.download = `videoworld-triage-queue-${tab}.json`;
    a.click();
    URL.revokeObjectURL(u);
  };

  const statusTabs: Array<{ key: typeof tab; zh: string; en: string }> = [
    { key: "pending", zh: `待确认 (${counts.pending})`, en: `Pending (${counts.pending})` },
    { key: "confirmed", zh: `确认采集 (${counts.confirmed})`, en: `Confirmed (${counts.confirmed})` },
    { key: "done", zh: `已发布 (${counts.done})`, en: `Published (${counts.done})` },
    { key: "rejected", zh: `已驳回 (${counts.rejected})`, en: `Rejected (${counts.rejected})` },
  ];

  const typeTabs = [
    { key: "all", zh: "全部类型", en: "All Types" },
    { key: "paper", zh: "论文", en: "Papers" },
    { key: "repo", zh: "开源仓库", en: "Repos" },
    { key: "model", zh: "模型权重", en: "Models" },
    { key: "blog", zh: "技术博客", en: "Blogs" },
    { key: "video", zh: "实验室视频源", en: "Lab Feeds" },
  ];

  return (
    <div className="space-y-6">
      {/* Top Action Bar */}
      <div className="card p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <p className="mono-label text-brand-600 dark:text-brand-400">
            DISCOVER → 4D TRIAGE → HUMAN GATE → DEEP INGEST
          </p>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
            {isZh
              ? "对标 RobotWorld 分诊状态机：自动巡检仅做秒级轻量元数据打分，人工确认后方进入 6 轮全文精读与入库。"
              : "Modeled on RobotWorld's gated pipeline: automated patrol scores lightweight metadata first; human confirmation triggers 6-round deep reading."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={runLiveBrowserDiscovery}
            disabled={discovering}
            className="btn-primary text-xs"
          >
            {discovering
              ? isZh
                ? "正在巡检外部源…"
                : "Patrolling APIs…"
              : isZh
              ? "⚡ 实时巡检 GitHub & HF 新线索"
              : "⚡ Patrol Live GitHub & HF"}
          </button>
          {tab === "pending" && visible.length > 0 && (
            <button type="button" onClick={batchConfirmAll} className="btn-ghost text-xs">
              {isZh ? "批量确认当前页" : "Batch Confirm"}
            </button>
          )}
          <button type="button" onClick={exportQueueJson} className="btn-ghost text-xs">
            {isZh ? "导出 JSON" : "Export JSON"}
          </button>
        </div>
      </div>

      {toast && (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs sm:text-sm font-medium text-emerald-800 dark:text-emerald-300">
          {toast}
        </div>
      )}

      {/* Status & Type Pills */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {statusTabs.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={`tag-chip tag-chip--filter cursor-pointer ${tab === t.key ? "is-active" : ""}`}
            >
              {isZh ? t.zh : t.en}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap gap-1.5">
          {typeTabs.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setTypeFilter(t.key)}
              className={`tag-chip cursor-pointer ${typeFilter === t.key ? "is-active" : ""}`}
            >
              {isZh ? t.zh : t.en}
            </button>
          ))}
        </div>
      </div>

      {/* Queue List */}
      {visible.length === 0 ? (
        <div className="card p-10 text-center text-sm text-slate-500">
          {isZh ? "该队列下暂无条目。" : "No items in this queue tab."}
        </div>
      ) : (
        <div className="grid gap-3">
          {visible.map((it) => (
            <div
              key={it.id}
              className="card p-4 flex flex-col md:flex-row md:items-center justify-between gap-4"
            >
              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`rounded px-2 py-0.5 font-mono text-[11px] font-bold ${
                      it.tier === "P0"
                        ? "bg-rose-500/15 text-rose-600 dark:text-rose-400"
                        : it.tier === "P1"
                        ? "bg-cyan-500/15 text-cyan-700 dark:text-cyan-300"
                        : "bg-slate-500/15 text-slate-500"
                    }`}
                  >
                    {it.tier}
                  </span>
                  <span className="rounded bg-slate-100 dark:bg-white/[0.07] px-2 py-0.5 font-mono text-[11px] text-slate-600 dark:text-slate-300">
                    {it.content_type.toUpperCase()}
                  </span>
                  <a
                    href={it.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold text-sm sm:text-base text-slate-900 dark:text-white hover:text-brand-600 dark:hover:text-brand-400 truncate"
                  >
                    {isZh ? it.title : it.title_en || it.title} ↗
                  </a>
                  <span className="font-mono text-xs font-bold text-emerald-600 dark:text-emerald-400">
                    {isZh ? "总分" : "Total"} {it.scores?.total?.toFixed(1)}
                  </span>
                </div>

                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 line-clamp-2">
                  {isZh ? it.summary : it.summary_en || it.summary}
                </p>

                <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 font-mono">
                  <span>{isZh ? "新颖" : "Nov"} {it.scores?.novelty?.toFixed(1)}</span>
                  <span>{isZh ? "时效" : "Fre"} {it.scores?.freshness?.toFixed(1)}</span>
                  <span>{isZh ? "相关" : "Rel"} {it.scores?.relevance?.toFixed(1)}</span>
                  <span>{isZh ? "影响" : "Imp"} {it.scores?.impact?.toFixed(1)}</span>
                  {it.signals?.reason && (
                    <span className="font-sans text-slate-400">· {it.signals.reason}</span>
                  )}
                </div>

                {it.tags && it.tags.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-0.5">
                    {localizedTags(it.tags, lang).slice(0, 4).map((t) => (
                      <span key={t} className="tag-chip">
                        {t}
                      </span>
                    ))}
                  </div>
                )}

                {it.reject_reason && tab === "rejected" && (
                  <p className="text-xs text-rose-500">
                    {isZh ? "驳回原因：" : "Reject reason: "}
                    {it.reject_reason}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <a
                  href={it.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-ghost text-xs"
                >
                  {isZh ? "查看源站" : "Source"}
                </a>
                {tab === "pending" && (
                  <>
                    <button
                      type="button"
                      onClick={() => transitionItem(it, "confirm")}
                      className="btn-primary text-xs"
                    >
                      {isZh ? "确认采集" : "Confirm"}
                    </button>
                    <button
                      type="button"
                      onClick={() => transitionItem(it, "reject")}
                      className="btn-ghost text-xs text-rose-600 dark:text-rose-400"
                    >
                      {isZh ? "驳回" : "Reject"}
                    </button>
                  </>
                )}
                {tab === "confirmed" && (
                  <button
                    type="button"
                    onClick={() => transitionItem(it, "done")}
                    className="btn-primary text-xs"
                  >
                    {isZh ? "标记已发布" : "Mark Published"}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
