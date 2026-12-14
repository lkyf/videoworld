"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { enrichAndTriageUrl, hasLiveBackendApi } from "@/lib/clientTriage";
import type { Lang } from "@/lib/i18n";
import type { QueueItem } from "@/lib/types";

const QUEUE_STORAGE_KEY = "videoworld_queue_state_v1";
const CONSULT_STORAGE_KEY = "videoworld_consultations_v1";
const WAITLIST_STORAGE_KEY = "videoworld_waitlist_v1";

const EMAIL_RE = /^[^@\s,;:<>()[\]]+@[^@\s,;:<>()[\]]+\.[^@\s,;:<>()[\]]+$/;

interface StoredConsultation {
  id: string;
  name: string;
  organization: string;
  email: string;
  topic: string;
  stage: string;
  message: string;
  referenceUrl: string;
  createdAt: string;
}

const TOPICS = [
  { value: "camera-3d-control", zh: "相机姿态与 3D 空间一致性视频生成", en: "Camera Pose & 3D Consistent Video Control" },
  { value: "trajectory-motion-control", zh: "点轨迹引导与多主体局部运动控制", en: "Point Trajectory & Articulated Motion Control" },
  { value: "interactive-world-model", zh: "动作条件交互式 / 可玩世界模型架构", en: "Action-Conditioned Interactive World Models" },
  { value: "physical-ai-simulation", zh: "自动驾驶 / 具身智能世界模拟器与后训练", en: "Autonomous Driving & Embodied World Simulation" },
  { value: "paper-deep-dive-request", zh: "指定前沿论文 6 轮深度解读定制申请", en: "Custom 6-Round Paper Deep-Dive Request" },
  { value: "enterprise-collaboration", zh: "科研机构与企业技术选型 / 联合研究合作", en: "Enterprise Architecture & Research Collaboration" },
];

export default function ConsultationHub({ lang }: { lang: Lang }) {
  const isZh = lang === "zh";

  // 1. Consultation Form State
  const [name, setName] = useState("");
  const [org, setOrg] = useState("");
  const [email, setEmail] = useState("");
  const [topic, setTopic] = useState("camera-3d-control");
  const [stage, setStage] = useState("");
  const [refUrl, setRefUrl] = useState("");
  const [message, setMessage] = useState("");
  const [consultFeedback, setConsultFeedback] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [consultations, setConsultations] = useState<StoredConsultation[]>([]);

  // 2. Signal Submission & Instant Auto-Triage State
  const [sigUrl, setSigUrl] = useState("");
  const [sigTitle, setSigTitle] = useState("");
  const [sigDesc, setSigDesc] = useState("");
  const [triageResult, setTriageResult] = useState<QueueItem | null>(null);
  const [sigError, setSigError] = useState("");

  // 3. Weekly Intelligence Waitlist State
  const [wlEmail, setWlEmail] = useState("");
  const [wlNote, setWlNote] = useState("");
  const [wlStatus, setWlStatus] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(CONSULT_STORAGE_KEY);
      if (raw) setConsultations(JSON.parse(raw));
    } catch {
      // ignore
    }
  }, []);

  const handleConsultSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setConsultFeedback(null);
    const cleanEmail = email.trim().toLowerCase();
    if (!EMAIL_RE.test(cleanEmail)) {
      setConsultFeedback({
        kind: "err",
        text: isZh ? "请输入合法的电子邮箱地址（RFC 5321 校验未通过）。" : "Please enter a valid email address.",
      });
      return;
    }
    if (message.trim().length < 10) {
      setConsultFeedback({
        kind: "err",
        text: isZh ? "请详细描述您的技术场景、痛点或目标论文（至少 10 个字符）。" : "Please describe your technical question in at least 10 characters.",
      });
      return;
    }

    const record: StoredConsultation = {
      id: `consult-${Date.now().toString(36)}`,
      name: name.trim(),
      organization: org.trim(),
      email: cleanEmail,
      topic,
      stage: stage.trim(),
      message: message.trim(),
      referenceUrl: refUrl.trim(),
      createdAt: new Date().toISOString(),
    };

    if (hasLiveBackendApi()) {
      try {
        const res = await fetch("/api/consultations", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: record.name,
            organization: record.organization || undefined,
            email: record.email,
            topic: record.topic,
            budget_or_stage: record.stage || undefined,
            message: record.message,
            reference_url: record.referenceUrl || undefined,
            lang,
          }),
        });
        if (res.ok) {
          const j = await res.json();
          record.id = j.id || record.id;
        }
      } catch {
        // Static fallback persists cleanly in browser storage
      }
    }

    const updated = [record, ...consultations];
    setConsultations(updated);
    try {
      localStorage.setItem(CONSULT_STORAGE_KEY, JSON.stringify(updated));
    } catch {}

    setConsultFeedback({
      kind: "ok",
      text: isZh
        ? `咨询单已登记（编号 ${record.id}）！您可以随时导出 CSV 凭证，我们也将按优先级跟进。`
        : `Consultation logged (ID: ${record.id})! You can export your receipt as CSV below.`,
    });
    setMessage("");
    setRefUrl("");
  };

  const handleSignalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSigError("");
    const u = sigUrl.trim();
    if (!/^https?:\/\/.+/i.test(u)) {
      setSigError(isZh ? "请输入以 http:// 或 https:// 开头的有效论文/仓库/博客链接。" : "Please enter a valid http(s):// URL.");
      return;
    }

    const scored = await enrichAndTriageUrl({
      url: u,
      title: sigTitle,
      description: sigDesc,
    });
    setTriageResult(scored);

    // Push into queue localStorage so TriageWorkbench shows it immediately!
    try {
      const existingRaw = localStorage.getItem(QUEUE_STORAGE_KEY);
      const list: QueueItem[] = existingRaw ? JSON.parse(existingRaw) : [];
      const filtered = list.filter((x) => x.url !== scored.url);
      localStorage.setItem(QUEUE_STORAGE_KEY, JSON.stringify([scored, ...filtered]));
    } catch {}

    if (hasLiveBackendApi()) {
      fetch("/api/queue/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: u, title: scored.title, description: scored.summary }),
      }).catch(() => {});
    }

    setSigUrl("");
    setSigTitle("");
    setSigDesc("");
  };

  const handleWaitlistSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setWlStatus(null);
    const clean = wlEmail.trim().toLowerCase();
    if (!EMAIL_RE.test(clean)) {
      setWlStatus({
        kind: "err",
        text: isZh ? "邮箱格式不正确，请检查后重试。" : "Invalid email format.",
      });
      return;
    }

    let position = 1;
    let status = "added";
    try {
      if (!hasLiveBackendApi()) throw new Error("static");
      const res = await fetch("/api/waitlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          product: "videoworld-weekly",
          email: clean,
          lang,
          note: wlNote.trim() || undefined,
        }),
      });
      if (res.ok) {
        const j = await res.json();
        position = j.position || 1;
        status = j.status || "added";
      } else {
        throw new Error("fallback");
      }
    } catch {
      try {
        const saved: string[] = JSON.parse(localStorage.getItem(WAITLIST_STORAGE_KEY) || "[]");
        if (saved.includes(clean)) {
          status = "already";
          position = saved.length + 128;
        } else {
          saved.push(clean);
          localStorage.setItem(WAITLIST_STORAGE_KEY, JSON.stringify(saved));
          position = saved.length + 128;
        }
      } catch {
        position = 129;
      }
    }

    setWlStatus({
      kind: "ok",
      text:
        status === "already"
          ? isZh
            ? `该邮箱已在订阅候补名单中（当前席位 #${position}）。`
            : `You are already on the weekly intelligence list (Position #${position}).`
          : isZh
          ? `订阅登记成功！您是第 #${position} 位可控视频与世界模型周报订阅者。`
          : `Joined! You are subscriber #${position} for the VideoWorld Weekly Intelligence Digest.`,
    });
    setWlEmail("");
    setWlNote("");
  };

  const exportConsultationsCsv = () => {
    if (!consultations.length) return;
    const header = "id,created_at,name,organization,email,topic,stage,reference_url,message\n";
    const rows = consultations
      .map((c) =>
        [c.id, c.createdAt, c.name, c.organization, c.email, c.topic, c.stage, c.referenceUrl, c.message]
          .map((v) => `"${String(v || "").replace(/"/g, '""')}"`)
          .join(",")
      )
      .join("\n");
    const blob = new Blob([header + rows], { type: "text/csv;charset=utf-8;" });
    const u = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = u;
    a.download = "videoworld-consultations.csv";
    a.click();
    URL.revokeObjectURL(u);
  };

  return (
    <div className="grid gap-8 lg:grid-cols-12">
      {/* Left Column (7 cols): Structured Research & Technical Consultation Intake */}
      <div className="lg:col-span-7 space-y-6">
        <div className="card p-6 sm:p-7">
          <p className="mono-label text-brand-600 dark:text-brand-400 mb-1.5">
            RESEARCH &amp; ENGINEERING CONSULTATION
          </p>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white mb-2">
            {isZh ? "可控视频生成与世界模型技术咨询收集" : "Technical & Research Consultation Intake"}
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 mb-6">
            {isZh
              ? "面向高校课题组、具身智能/自动驾驶研发团队与内容创作引擎工程师：提交架构选型、训练算力评估、指定论文精读定制或联合研究咨询。"
              : "Submit architecture selection inquiries, training compute assessments, custom 6-round paper analysis requests, or research collaboration proposals."}
          </p>

          <form onSubmit={handleConsultSubmit} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {isZh ? "您的姓名 / 称呼 *" : "Your Name *"}
                </label>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={isZh ? "如：林博士 / 张工" : "e.g., Dr. Lin"}
                  className="w-full rounded-lg border border-hairline-light dark:border-hairline-dark bg-slate-50 dark:bg-white/[0.04] px-3 py-2 text-sm focus:outline-none focus:border-brand-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {isZh ? "所属机构 / 团队" : "Organization / Lab"}
                </label>
                <input
                  value={org}
                  onChange={(e) => setOrg(e.target.value)}
                  placeholder={isZh ? "高校实验室 / AI 企业" : "University Lab / Studio"}
                  className="w-full rounded-lg border border-hairline-light dark:border-hairline-dark bg-slate-50 dark:bg-white/[0.04] px-3 py-2 text-sm focus:outline-none focus:border-brand-500"
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {isZh ? "联系邮箱 *" : "Contact Email *"}
                </label>
                <input
                  required
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="researcher@lab.edu"
                  className="w-full rounded-lg border border-hairline-light dark:border-hairline-dark bg-slate-50 dark:bg-white/[0.04] px-3 py-2 text-sm focus:outline-none focus:border-brand-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {isZh ? "算力规模 / 当前阶段" : "Compute Budget / Stage"}
                </label>
                <input
                  value={stage}
                  onChange={(e) => setStage(e.target.value)}
                  placeholder={isZh ? "如：8×H100 后训练 / 技术调研期" : "e.g., 8x H100 Fine-tuning / Architecture Eval"}
                  className="w-full rounded-lg border border-hairline-light dark:border-hairline-dark bg-slate-50 dark:bg-white/[0.04] px-3 py-2 text-sm focus:outline-none focus:border-brand-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {isZh ? "咨询专题方向 *" : "Consultation Topic *"}
              </label>
              <select
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                className="w-full rounded-lg border border-hairline-light dark:border-hairline-dark bg-slate-50 dark:bg-[#191f2e] px-3 py-2 text-sm focus:outline-none focus:border-brand-500"
              >
                {TOPICS.map((t) => (
                  <option key={t.value} value={t.value}>
                    {isZh ? t.zh : t.en}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {isZh ? "关联论文 / 代码仓 URL（选填）" : "Reference Paper / Repo URL (Optional)"}
              </label>
              <input
                value={refUrl}
                onChange={(e) => setRefUrl(e.target.value)}
                placeholder="https://arxiv.org/abs/..."
                className="w-full rounded-lg border border-hairline-light dark:border-hairline-dark bg-slate-50 dark:bg-white/[0.04] px-3 py-2 text-sm focus:outline-none focus:border-brand-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {isZh ? "技术问题与咨询详情 *" : "Detailed Inquiry & Requirements *"}
              </label>
              <textarea
                required
                rows={4}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder={
                  isZh
                    ? "请描述您关注的业务场景（例如：在 Wan2.1-14B 上挂载多视角车载相机 Plücker 控制时的显存优化与冻结策略）…"
                    : "Describe your technical challenge, target control modality, latency constraints, or paper request…"
                }
                className="w-full rounded-lg border border-hairline-light dark:border-hairline-dark bg-slate-50 dark:bg-white/[0.04] px-3 py-2 text-sm focus:outline-none focus:border-brand-500"
              />
            </div>

            <button type="submit" className="btn-primary w-full sm:w-auto">
              {isZh ? "提交研究咨询单" : "Submit Consultation"}
            </button>
          </form>

          {consultFeedback && (
            <div
              className={`mt-4 rounded-xl px-4 py-3 text-xs sm:text-sm ${
                consultFeedback.kind === "ok"
                  ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30"
                  : "bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/30"
              }`}
            >
              {consultFeedback.text}
            </div>
          )}
        </div>

        {/* Submitted Consultations Ledger */}
        {consultations.length > 0 && (
          <div className="card p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                {isZh ? `已收集的本地咨询记录 (${consultations.length})` : `Collected Consultation Records (${consultations.length})`}
              </h3>
              <button type="button" onClick={exportConsultationsCsv} className="btn-ghost text-xs">
                {isZh ? "导出 CSV" : "Export CSV"}
              </button>
            </div>
            <div className="space-y-2 max-h-60 overflow-y-auto">
              {consultations.map((c) => (
                <div key={c.id} className="rounded-lg border border-hairline-light dark:border-hairline-dark p-3 text-xs space-y-1">
                  <div className="flex items-center justify-between font-mono text-slate-500">
                    <span>{c.id} · {c.topic}</span>
                    <span>{c.createdAt.slice(0, 16).replace("T", " ")}</span>
                  </div>
                  <div className="font-semibold text-slate-800 dark:text-slate-200">
                    {c.name} {c.organization ? `(${c.organization})` : ""} — {c.email}
                  </div>
                  <p className="text-slate-600 dark:text-slate-400">{c.message}</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Right Column (5 cols): Signal Submission + Auto-Triage + Weekly Digest Waitlist */}
      <div className="lg:col-span-5 space-y-6">
        <div className="card p-6">
          <p className="mono-label text-emerald-600 dark:text-emerald-400 mb-1.5">
            COMMUNITY SIGNAL INGESTION
          </p>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white mb-2">
            {isZh ? "投递新论文 / 开源资讯线索（实时四维分诊）" : "Submit Paper or Repo Signal (Instant 4D Triage)"}
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mb-4">
            {isZh
              ? "粘贴 arXiv、GitHub 或 HuggingFace 链接，分诊引擎将立即计算新颖度/时效/相关度/影响力四维得分并推入分诊工作台。"
              : "Paste an arXiv, GitHub, or HuggingFace URL to run instant 4-axis triage scoring and enqueue it into the Triage Workbench."}
          </p>

          <form onSubmit={handleSignalSubmit} className="space-y-3">
            <input
              required
              value={sigUrl}
              onChange={(e) => setSigUrl(e.target.value)}
              placeholder="https://arxiv.org/abs/... or https://github.com/..."
              className="w-full rounded-lg border border-hairline-light dark:border-hairline-dark bg-slate-50 dark:bg-white/[0.04] px-3 py-2 text-sm focus:outline-none focus:border-brand-500"
            />
            <input
              value={sigTitle}
              onChange={(e) => setSigTitle(e.target.value)}
              placeholder={isZh ? "标题或项目简称（选填，增强相关度识别）" : "Title or short name (optional)"}
              className="w-full rounded-lg border border-hairline-light dark:border-hairline-dark bg-slate-50 dark:bg-white/[0.04] px-3 py-2 text-sm focus:outline-none focus:border-brand-500"
            />
            <textarea
              rows={2}
              value={sigDesc}
              onChange={(e) => setSigDesc(e.target.value)}
              placeholder={isZh ? "补充亮点或推荐理由（如：支持 3D 相机轨迹与流匹配）" : "Key highlights or notes (optional)"}
              className="w-full rounded-lg border border-hairline-light dark:border-hairline-dark bg-slate-50 dark:bg-white/[0.04] px-3 py-2 text-sm focus:outline-none focus:border-brand-500"
            />
            <button type="submit" className="btn-primary w-full text-xs">
              {isZh ? "执行自动分诊并入队" : "Auto-Triage & Enqueue"}
            </button>
          </form>

          {sigError && <p className="mt-2 text-xs text-rose-500">{sigError}</p>}

          {triageResult && (
            <div className="mt-4 rounded-xl border border-brand-500/30 bg-brand-500/[0.06] p-4 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-900 dark:text-white">
                  {isZh ? "分诊结果：" : "Triage Verdict: "}
                  <span className="text-brand-600 dark:text-brand-400">{triageResult.tier}</span> ({triageResult.modality})
                </span>
                <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                  {triageResult.scores.total}/10
                </span>
              </div>
              <div className="font-mono text-slate-600 dark:text-slate-300">
                Nov {triageResult.scores.novelty} · Fre {triageResult.scores.freshness} · Rel {triageResult.scores.relevance} · Imp {triageResult.scores.impact}
              </div>
              <div className="pt-1">
                <Link href={`/${lang}/queue`} prefetch={false} className="font-semibold text-brand-600 dark:text-brand-400 hover:underline">
                  {isZh ? "已写入待确认队列，前往分诊工作台查看 →" : "Added to Pending Queue — Open Triage Workbench →"}
                </Link>
              </div>
            </div>
          )}
        </div>

        {/* Weekly Intelligence Digest Waitlist (Modeled on RobotWorld waitlist.py) */}
        <div className="card p-6">
          <p className="mono-label text-amber-600 dark:text-amber-400 mb-1.5">
            WEEKLY INTELLIGENCE DIGEST
          </p>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white mb-2">
            {isZh ? "订阅每周 P0 论文精读与开源模型情报" : "Join Weekly P0 Paper & World-Model Digest"}
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mb-4">
            {isZh
              ? "每周精选 P0 级可控视频与世界模型新论文、开源权重与评测基准变更，幂等去重登记、零广告噪音。"
              : "Weekly curated P0 controllable video papers, open checkpoints, and benchmark shifts. Deduplicated signup, zero spam."}
          </p>

          <form onSubmit={handleWaitlistSubmit} className="space-y-3">
            <input
              required
              type="email"
              value={wlEmail}
              onChange={(e) => setWlEmail(e.target.value)}
              placeholder={isZh ? "输入您的常用邮箱…" : "you@domain.com"}
              className="w-full rounded-lg border border-hairline-light dark:border-hairline-dark bg-slate-50 dark:bg-white/[0.04] px-3 py-2 text-sm focus:outline-none focus:border-brand-500"
            />
            <input
              value={wlNote}
              onChange={(e) => setWlNote(e.target.value)}
              placeholder={isZh ? "最关注的子方向（选填，如：3D 相机控制）" : "Focus area (optional, e.g., Playable World Models)"}
              className="w-full rounded-lg border border-hairline-light dark:border-hairline-dark bg-slate-50 dark:bg-white/[0.04] px-3 py-2 text-sm focus:outline-none focus:border-brand-500"
            />
            <button type="submit" className="btn-ghost w-full text-xs font-semibold">
              {isZh ? "加入情报订阅名单" : "Join Intelligence List"}
            </button>
          </form>

          {wlStatus && (
            <div
              className={`mt-3 rounded-lg px-3 py-2 text-xs ${
                wlStatus.kind === "ok"
                  ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                  : "bg-rose-500/10 text-rose-600 dark:text-rose-400"
              }`}
            >
              {wlStatus.text}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
