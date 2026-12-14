"use client";

import Link from "next/link";
import type { Lang } from "@/lib/i18n";

/**
 * VideoWorldPhylogeny — Mathematical Taxonomy & Branching Cards connecting Passive Video Generation,
 * Spatial-Geometric Controllable Video, and Causal Action-Conditioned World Models.
 */
export default function VideoWorldPhylogeny({ lang }: { lang: Lang }) {
  const isZh = lang === "zh";

  const branches = [
    {
      code: "FAMILY I · FOUNDATION",
      titleZh: "时空压缩与视频 DiT 底座",
      titleEn: "Spacetime Tokenizers & Video DiT",
      eq: "p(z_{1:T} | c_{text}),  z = Enc_{3D-Causal}(x)",
      color: "border-cyan-500/40 bg-cyan-500/[0.04]",
      badgeCls: "text-cyan-700 dark:text-cyan-300 bg-cyan-500/15",
      descZh: "以因果 3D VAE（4×8×8 压缩 + 流式特征缓存）消除时间闪烁与长度显存墙，用全三维注意力 + 3D RoPE + Flow Matching 提供物理运动先验。",
      descEn: "Causal 3D VAEs (4x8x8 compression with feature caching) paired with Full 3D Attention and Flow Matching provide the foundational physics prior.",
      papers: [
        { id: "paper-2408.06072", label: "CogVideoX (3D Causal VAE + Expert AdaLN)" },
        { id: "paper-2503.20314", label: "Wan2.1 (Unlimited Feature-Cached VAE + 14B Flow DiT)" },
      ],
    },
    {
      code: "FAMILY II · GEOMETRIC & CAMERA",
      titleZh: "相机姿态与 3D 场景几何控制",
      titleEn: "Camera Ray & 3D Scaffold Control",
      eq: "p(x_{1:T} | x_0, P_{Plucker}, Render(P_{3D}))",
      color: "border-violet-500/40 bg-violet-500/[0.04]",
      badgeCls: "text-violet-700 dark:text-violet-300 bg-violet-500/15",
      descZh: "从逐像素 6D Plücker 几何射线编码（o×d, d）升级至 DUSt3R 显式三维点云重投影引导，赋予视频生成严格的透视视差与环绕闭环一致性。",
      descEn: "Progresses from pixel-wise 6D Plucker ray maps to explicit DUSt3R 3D point-cloud renders, enforcing multi-view parallax and loop closure.",
      papers: [
        { id: "paper-2404.02101", label: "CameraCtrl (Plucker Ray Temporal Injection)" },
        { id: "paper-2409.02048", label: "ViewCrafter (Point-Conditioned Video Diffusion)" },
      ],
    },
    {
      code: "FAMILY III · MOTION TRAJECTORY",
      titleZh: "稀疏轨迹与主体动力学引导",
      titleEn: "Trajectory & Object Motion Guidance",
      eq: "p(z_{1:T} | c_{text}, MGF(Enc_{3D}(Flow(Traj))))",
      color: "border-amber-500/40 bg-amber-500/[0.04]",
      badgeCls: "text-amber-700 dark:text-amber-300 bg-amber-500/15",
      descZh: "将稀疏 2D/3D 拖拽轨迹经高斯滤波稠密化后送入同构 3D VAE 编码，通过自适应归一化（AdaLN）唤醒主体的关节踩踏、摆臂等自洽次级运动。",
      descEn: "Gaussian-smoothed trajectory flows encoded by an isomorphic 3D VAE modulate DiT blocks via AdaLN without rigid cutout-sliding artifacts.",
      papers: [
        { id: "paper-2407.21705", label: "Tora (Trajectory-oriented DiT + MGF)" },
      ],
    },
    {
      code: "FAMILY IV · CAUSAL WORLD SIMULATORS",
      titleZh: "动作条件交互式与物理世界模型",
      titleEn: "Action-Conditioned & Physical World Models",
      eq: "∏_{t=0}^{T-1} p(x_{t+1} | x_{<=t}, a_t)",
      color: "border-emerald-500/40 bg-emerald-500/[0.04]",
      badgeCls: "text-emerald-700 dark:text-emerald-300 bg-emerald-500/15",
      descZh: "严格遵循时间因果律：从无标注视频发现离散潜动作（Genie），用连续 EDM 分数扩散守护奖励关键视觉细节（DIAMOND），并扩展为物理 AI 通用世界底座（Cosmos）。",
      descEn: "Strictly causal state transitions: unsupervised latent actions (Genie), detail-preserving 3-step EDM diffusion (DIAMOND), and 20M-hour Physical AI WFMs (Cosmos).",
      papers: [
        { id: "paper-2402.15391", label: "Genie (Unsupervised Latent Action Playable Worlds)" },
        { id: "paper-2405.12399", label: "DIAMOND (EDM Diffusion World Model, 1.46 Atari HNS)" },
        { id: "paper-2501.03575", label: "NVIDIA Cosmos (World Foundation Model Platform)" },
      ],
    },
  ];

  return (
    <section className="mb-10">
      <div className="mb-4">
        <p className="mono-label text-emerald-600 dark:text-emerald-400">
          PARADIGM PHYLOGENY &amp; MATHEMATICAL TAXONOMY
        </p>
        <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
          {isZh
            ? "从概率建模视角看四大技术谱系如何分叉与合流"
            : "Four Mathematical Families of Controllable Video & World Modeling"}
        </h2>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {branches.map((b) => (
          <div
            key={b.code}
            className={`rounded-2xl border p-5 transition ${b.color}`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <span className={`rounded-md px-2 py-0.5 font-mono text-[10px] font-bold ${b.badgeCls}`}>
                {b.code}
              </span>
              <code className="font-mono text-xs text-slate-700 dark:text-slate-300 bg-white/70 dark:bg-slate-900/60 px-2 py-0.5 rounded">
                {b.eq}
              </code>
            </div>
            <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white mb-1.5">
              {isZh ? b.titleZh : b.titleEn}
            </h3>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed mb-4">
              {isZh ? b.descZh : b.descEn}
            </p>
            <div className="space-y-1.5">
              {b.papers.map((p) => (
                <Link
                  key={p.id}
                  href={`/${lang}/papers/${p.id}`}
                  prefetch={false}
                  className="flex items-center justify-between rounded-lg border border-hairline-light dark:border-hairline-dark bg-white/80 dark:bg-[#131722]/85 px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-200 hover:border-brand-500 dark:hover:border-brand-400 transition"
                >
                  <span>📄 {p.label}</span>
                  <span className="text-brand-600 dark:text-brand-400">→</span>
                </Link>
              ))}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
