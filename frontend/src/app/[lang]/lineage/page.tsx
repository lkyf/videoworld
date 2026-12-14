import type { Metadata } from "next";
import VideoWorldPhylogeny from "@/components/VideoWorldPhylogeny";
import VideoWorldTimeline from "@/components/VideoWorldTimeline";
import { normalizeLang } from "@/lib/i18n";

export function generateMetadata({ params }: { params: { lang: string } }): Metadata {
  const lang = normalizeLang(params.lang);
  return {
    title: lang === "zh" ? "可控视频与世界模型演化谱系 — VideoWorld" : "Evolution Lineage & Phylogeny — VideoWorld",
    description:
      lang === "zh"
        ? "1990–2026 可控视频生成与交互式/物理世界模型五线演化时间轴与概率建模分类学。"
        : "1990–2026 5-track timeline and probabilistic taxonomy of controllable video generation and world models.",
  };
}

export default function LineagePage({ params }: { params: { lang: string } }) {
  const lang = normalizeLang(params.lang);
  const isZh = lang === "zh";

  return (
    <div className="space-y-8">
      <div>
        <p className="mono-label text-brand-600 dark:text-brand-400 mb-1">
          TECHNICAL EVOLUTION &amp; MATHEMATICAL TAXONOMY
        </p>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
          {isZh ? "可控视频生成与世界模型 · 技术演化谱系" : "Controllable Video & World Models · Evolution Lineage"}
        </h1>
        <p className="mt-2 max-w-3xl text-sm text-slate-600 dark:text-slate-400">
          {isZh
            ? "参照 RobotWorld 世界模型谱系工程设计，梳理从隐空间动力学（World Models / Dreamer）、时空扩散 DiT（Sora / CogVideoX / Wan），到相机射线与 3D 先验控制（CameraCtrl / ViewCrafter）、点轨迹控制（Tora），再到可交互动作世界模拟器（Genie / DIAMOND / Cosmos）的完整收敛路径。"
            : "Tracing the convergence from latent dynamics (World Models / Dreamer) and spacetime DiTs (CogVideoX / Wan) to camera-ray & 3D control (CameraCtrl / ViewCrafter), motion trajectories (Tora), and causal interactive simulators (Genie / DIAMOND / Cosmos)."}
        </p>
      </div>

      <VideoWorldTimeline lang={lang} />
      <VideoWorldPhylogeny lang={lang} />
    </div>
  );
}
