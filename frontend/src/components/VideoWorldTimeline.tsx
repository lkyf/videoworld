"use client";

import Link from "next/link";
import { useState } from "react";
import type { Lang } from "@/lib/i18n";

/**
 * VideoWorldTimeline — Interactive SVG 1990–2026 Evolution Timeline for Controllable Video Generation & World Models.
 * Adapted & expanded from RobotWorld's WorldModelTimeline with 5 dedicated domain swimlanes.
 */

type LaneId = "dit" | "camera" | "trajectory" | "interactive" | "physical";

interface LaneDef {
  id: LaneId;
  color: string;
  zh: string;
  en: string;
  y: number;
}

interface Milestone {
  id: string;
  t: number; // 0..100 horizontal coordinate
  year: string;
  name: string;
  org: string;
  lane: LaneId;
  paperId?: string;
  formula?: string;
  descZh: string;
  descEn: string;
}

const LANES: LaneDef[] = [
  { id: "dit", color: "#06b6d4", zh: "视频扩散与 DiT 底座", en: "Video Diffusion & DiT Foundation", y: 78 },
  { id: "camera", color: "#8b5cf6", zh: "相机姿态与 3D 几何控制", en: "Camera Pose & 3D Geometry", y: 162 },
  { id: "trajectory", color: "#f59e0b", zh: "点轨迹与主体运动控制", en: "Trajectory & Motion Control", y: 246 },
  { id: "interactive", color: "#10b981", zh: "动作条件交互式世界模型", en: "Interactive Playable World Models", y: 330 },
  { id: "physical", color: "#f97316", zh: "物理 AI 与驾驶/具身模拟器", en: "Physical & Embodied Simulators", y: 414 },
];

const MILESTONES: Milestone[] = [
  {
    id: "wm18", t: 8, year: "2018", name: "World Models", org: "Ha & Schmidhuber", lane: "interactive",
    formula: "VAE + MDN-RNN + Controller",
    descZh: "奠定 V-M-C 三段式潜空间梦境强化学习框架，首次证明智能体可完全在习得世界模型的内部想象中学会驾驶与控制。",
    descEn: "Established the V-M-C latent dream RL paradigm, proving agents can master control policies inside learned internal world models.",
  },
  {
    id: "vdm22", t: 18, year: "2022", name: "VDM / Imagen Video", org: "Google", lane: "dit",
    formula: "3D Factorized Space-Time UNet",
    descZh: "将 2D 扩散模型通过空间-时间因式分解注意力扩展至视频生成，开启高保真视频扩散时代。",
    descEn: "Extended 2D image diffusion to temporal sequences via factorized space-time UNets, igniting modern video diffusion.",
  },
  {
    id: "dreamerv3", t: 27, year: "2023.01", name: "DreamerV3", org: "Hafner et al.", lane: "interactive",
    formula: "RSSM Discrete Latent Dynamics",
    descZh: "单一超参横扫 150+ 控制基准并在 Minecraft 中从零挖出钻石，确立离散潜状态世界模型的通用性里程碑。",
    descEn: "Mastered 150+ tasks and mined diamonds in Minecraft with fixed hyperparameters via discrete RSSM latent imagination.",
  },
  {
    id: "animatediff", t: 33, year: "2023.07", name: "AnimateDiff", org: "CUHK / Shanghai AI Lab", lane: "camera",
    formula: "Plug-and-Play Motion Module + MotionLoRA",
    descZh: "提出即插即用时间运动模块与 MotionLoRA，首次在冻结个性化文生图底座上实现基础推拉摇移镜头控制。",
    descEn: "Introduced plug-and-play temporal motion modules and MotionLoRA for basic pan/zoom camera movements.",
  },
  {
    id: "dragnuwa", t: 38, year: "2023.08", name: "DragNUWA", org: "Microsoft Research", lane: "trajectory",
    formula: "Trajectory Sampler + Multiscale Fusion",
    descZh: "首个联合文本、首帧图像与用户手绘 2D 轨迹的开放域可控视频生成模型。",
    descEn: "Pioneered open-domain video generation jointly conditioned on text, reference frames, and user-drawn point trajectories.",
  },
  {
    id: "gaia1", t: 42, year: "2023.09", name: "GAIA-1 / UniSim", org: "Wayve / Google", lane: "physical",
    formula: "p(o_{t+1} | o_{<=t}, a_t, text)",
    descZh: "90 亿参数自动驾驶生成式世界模型 GAIA-1 与通用交互模拟器 UniSim，将「视频生成即世界模拟器」推向真实物理交互。",
    descEn: "9B driving world simulator GAIA-1 and universal interaction simulator UniSim brought generative video to physical decision-making.",
  },
  {
    id: "motionctrl", t: 47, year: "2023.12", name: "MotionCtrl", org: "Tencent ARC", lane: "trajectory",
    formula: "Extrinsic [R|t] + Optical Flow Control",
    descZh: "在同一扩散主干内解耦相机刚体位姿控制模块与物体局部运动轨迹控制模块。",
    descEn: "Unified decoupled camera extrinsic pose conditioning and object trajectory control inside one video diffusion model.",
  },
  {
    id: "sora", t: 53, year: "2024.02", name: "Sora", org: "OpenAI", lane: "dit",
    formula: "3D Spacetime Patches + Diffusion Transformer",
    descZh: "以可变分辨率/时长时空 Patch + DiT 证明视频生成随算力扩展涌现出三维一致性与长期物体恒常性。",
    descEn: "Demonstrated emergent 3D geometry and object permanence by scaling Diffusion Transformers over spacetime patches.",
  },
  {
    id: "genie", t: 56, year: "2024.02", name: "Genie (11B)", org: "Google DeepMind", lane: "interactive",
    paperId: "paper-2402.15391",
    formula: "ST-ViViT + VQ-LAM (|A|=8) + MaskGIT",
    descZh: "完全无动作标签从 20 万小时互联网视频中自监督习得潜动作空间，开创可逐帧按键游玩的生成式交互环境（本站收录精读）。",
    descEn: "Learned an 8-code discrete latent action space completely unsupervised from unlabeled web videos to create playable worlds.",
  },
  {
    id: "cameractrl", t: 62, year: "2024.04", name: "CameraCtrl", org: "CUHK / Stanford / Shanghai AI Lab", lane: "camera",
    paperId: "paper-2404.02101",
    formula: "Plucker Ray P_{u,v} = (o x d, d)",
    descZh: "以逐像素 6 维 Plücker 射线嵌入替代裸外参矩阵，即插即用注入时间注意力层，实现高精度跨模型相机轨迹控制（本站收录精读）。",
    descEn: "Replaced raw extrinsics with pixel-wise 6D Plucker ray coordinates injected into temporal attention for accurate camera control.",
  },
  {
    id: "diamond", t: 66, year: "2024.05", name: "DIAMOND", org: "Univ. Geneva / Edinburgh", lane: "interactive",
    paperId: "paper-2405.12399",
    formula: "EDM Preconditioned Diffusion World Model",
    descZh: "摒弃离散 VQ 分词器，用 3 步 EDM 连续分数扩散保留关键像素细节，在 Atari 100k 创下 1.46 HNS 纪录并实现可玩 CS:GO（本站收录精读）。",
    descEn: "Replaced discrete VQ tokens with a 3-step EDM diffusion world model, reaching 1.46 mean HNS on Atari 100k and playable CS:GO.",
  },
  {
    id: "tora", t: 72, year: "2024.07", name: "Tora", org: "Alibaba", lane: "trajectory",
    paperId: "paper-2407.21705",
    formula: "3D-VAE Trajectory Extractor + AdaLN MGF",
    descZh: "首个面向 Sora 级 DiT 的轨迹导向视频生成框架，通过同构 3D VAE 压缩轨迹流并用自适应归一化融合器驱动长时序物理运动（本站收录精读）。",
    descEn: "First trajectory-oriented DiT using an isomorphic 3D VAE Trajectory Extractor and Adaptive LayerNorm Motion-Guidance Fuser.",
  },
  {
    id: "cogvideox", t: 76, year: "2024.08", name: "CogVideoX", org: "Tsinghua / Zhipu AI", lane: "dit",
    paperId: "paper-2408.06072",
    formula: "3D Causal VAE + Expert AdaLN Full-3D DiT",
    descZh: "以 3D 因果 VAE + 全三维时空自注意力 + Expert AdaLN 彻底解决大跨度运动撕裂，成为开源可控视频最核心实验基座之一（本站收录精读）。",
    descEn: "Combined a 3D Causal VAE with Full 3D Attention and Expert AdaLN, solving large-motion tearing in open-source T2V/I2V.",
  },
  {
    id: "viewcrafter", t: 81, year: "2024.09", name: "ViewCrafter", org: "PKU / CUHK / Tencent", lane: "camera",
    paperId: "paper-2409.02048",
    formula: "DUSt3R Point Cloud Render + Video Diffusion",
    descZh: "将 DUSt3R 显式三维点云重投影与视频扩散先验结合，配合迭代视角规划，实现单图/稀疏图的大角度高保真 3D 一致相机控制（本站收录精读）。",
    descEn: "Married DUSt3R explicit 3D point-cloud renders with video diffusion priors for wide-baseline 3D-consistent camera control.",
  },
  {
    id: "cosmos", t: 88, year: "2025.01", name: "NVIDIA Cosmos", org: "NVIDIA", lane: "physical",
    paperId: "paper-2501.03575",
    formula: "Causal Wavelet Tokenizer + 7B/14B Diffusion & AR WFM",
    descZh: "2000 万小时物理视频策展 + 因果连续/离散分词器 + 开源扩散与自回归世界基础模型平台，打通自动驾驶与机器人后训练（本站收录精读）。",
    descEn: "Open World Foundation Model platform trained on 20M hours of video with causal wavelet tokenizers for Physical AI post-training.",
  },
  {
    id: "wan21", t: 93, year: "2025.03", name: "Wan (Wan2.1)", org: "Alibaba Wan Team", lane: "dit",
    paperId: "paper-2503.20314",
    formula: "Feature-Cached Wan-VAE + 14B Flow-Matching DiT",
    descZh: "因果特征缓存 Wan-VAE 支持无限长 1080p 流式解码，配合共享时间调制 MLP 的 14B/1.3B Flow-Matching DiT 登顶开源评测（本站收录精读）。",
    descEn: "Unlimited-length feature-cached Wan-VAE plus 14B/1.3B Flow-Matching DiT achieving open-source SOTA across VBench.",
  },
  {
    id: "genie3", t: 97, year: "2025.08–2026", name: "Genie 3 / GEN3C", org: "DeepMind / NVIDIA", lane: "interactive",
    formula: "Real-Time 720p Causal World Simulator + 3D Cache",
    descZh: "交互式世界模型迈入 720p 24FPS 实时分钟级空间记忆阶段，显式 3D 缓存（GEN3C）与因果流匹配蒸馏实现深度合流。",
    descEn: "Real-time 720p 24FPS interactive world simulation with minute-long spatial memory and 3D-cache-guided video generation.",
  },
];

export default function VideoWorldTimeline({ lang }: { lang: Lang }) {
  const [selected, setSelected] = useState<Milestone>(MILESTONES[14]); // Default highlight: NVIDIA Cosmos
  const isZh = lang === "zh";

  const xOf = (t: number) => 205 + (t / 100) * 920;

  return (
    <section className="card p-5 sm:p-6 mb-8">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <p className="mono-label text-brand-600 dark:text-brand-400">
            1990 — 2026 EVOLUTION TIMELINE
          </p>
          <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
            {isZh
              ? "可控视频生成与世界模型五线技术演化图"
              : "5-Track Technical Evolution of Controllable Video & World Models"}
          </h2>
        </div>
        <span className="text-xs text-slate-500 dark:text-slate-400">
          {isZh ? "悬停或点击节点查看数学形式与精读入口（实心发光圈为本站 6 轮精读论文）" : "Hover or click milestones (glowing double-rings link to full 6-round paper deep dives)"}
        </span>
      </div>

      <div className="w-full overflow-x-auto pb-2">
        <svg viewBox="0 0 1160 475" className="min-w-[820px] w-full h-auto select-none">
          {/* Swimlane horizontal rails */}
          {LANES.map((lane) => (
            <g key={lane.id}>
              <text
                x="14"
                y={lane.y + 4}
                fontSize="12"
                fontWeight="600"
                fill={lane.color}
              >
                {isZh ? lane.zh : lane.en}
              </text>
              <line
                x1="200"
                y1={lane.y}
                x2="1135"
                y2={lane.y}
                stroke={lane.color}
                strokeOpacity="0.26"
                strokeWidth="2"
                strokeDasharray="4 4"
              />
            </g>
          ))}

          {/* Time axis ticks */}
          {[
            { label: "2018", t: 8 },
            { label: "2022", t: 18 },
            { label: "2023", t: 34 },
            { label: "2024 H1", t: 58 },
            { label: "2024 H2", t: 78 },
            { label: "2025–2026", t: 93 },
          ].map((tk) => (
            <g key={tk.label}>
              <line
                x1={xOf(tk.t)}
                y1="40"
                x2={xOf(tk.t)}
                y2="444"
                stroke="#94a3b8"
                strokeOpacity="0.14"
                strokeWidth="1"
              />
              <text
                x={xOf(tk.t)}
                y="464"
                textAnchor="middle"
                fontSize="11"
                fill="#64748b"
                fontFamily="monospace"
              >
                {tk.label}
              </text>
            </g>
          ))}

          {/* Milestone nodes */}
          {MILESTONES.map((m, idx) => {
            const lane = LANES.find((l) => l.id === m.lane)!;
            const cx = xOf(m.t);
            const cy = lane.y;
            const isSelected = selected.id === m.id;
            const hasDeepDive = Boolean(m.paperId);
            const labelAbove = idx % 2 === 0;

            return (
              <g
                key={m.id}
                onMouseEnter={() => setSelected(m)}
                onClick={() => setSelected(m)}
                className="cursor-pointer"
              >
                {hasDeepDive && (
                  <circle
                    cx={cx}
                    cy={cy}
                    r={isSelected ? 14 : 11}
                    fill={lane.color}
                    opacity={isSelected ? 0.28 : 0.16}
                  />
                )}
                <circle
                  cx={cx}
                  cy={cy}
                  r={hasDeepDive ? 6.5 : 5}
                  fill={hasDeepDive ? lane.color : "#ffffff"}
                  stroke={lane.color}
                  strokeWidth={isSelected ? 3 : 2.2}
                />
                <text
                  x={cx}
                  y={labelAbove ? cy - 15 : cy + 23}
                  textAnchor="middle"
                  fontSize={hasDeepDive ? "11.5" : "10.5"}
                  fontWeight={hasDeepDive || isSelected ? "700" : "500"}
                  fill={isSelected ? lane.color : "#475569"}
                >
                  {m.name}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Selected Milestone Inspector Drawer */}
      <div className="mt-3 rounded-xl border border-hairline-light dark:border-hairline-dark bg-slate-50/90 dark:bg-white/[0.03] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs font-semibold text-brand-600 dark:text-brand-400">
              {selected.year}
            </span>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              {selected.name}
            </h3>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              · {selected.org}
            </span>
            {selected.formula && (
              <code className="rounded bg-slate-200/70 dark:bg-white/[0.08] px-2 py-0.5 font-mono text-[11px] text-slate-700 dark:text-cyan-300">
                {selected.formula}
              </code>
            )}
          </div>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            {isZh ? selected.descZh : selected.descEn}
          </p>
        </div>

        {selected.paperId && (
          <Link
            href={`/${lang}/papers/${selected.paperId}`}
            prefetch={false}
            className="btn-primary shrink-0 text-xs"
          >
            {isZh ? "阅读 6 轮深度解读 →" : "Read Full Deep Dive →"}
          </Link>
        )}
      </div>
    </section>
  );
}
