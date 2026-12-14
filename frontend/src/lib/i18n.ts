export type Lang = "zh" | "en";

export const SUPPORTED_LANGS: Lang[] = ["zh", "en"];

export function normalizeLang(raw?: string): Lang {
  return raw === "en" ? "en" : "zh";
}

export function getText(
  field: { zh?: string; en?: string } | string | null | undefined,
  lang: string
): string {
  if (!field) return "";
  if (typeof field === "string") return field;
  if (lang === "en") return field.en || field.zh || "";
  return field.zh || field.en || "";
}

/** Canonical English tag -> Verified Chinese display alias (RobotWorld tagTranslations rule) */
export const TAG_ZH_MAP: Record<string, string> = {
  "Camera Control": "相机姿态控制",
  "Plucker Embedding": "Plücker 射线嵌入",
  "Video Diffusion": "视频扩散模型",
  "3D Pose": "3D 位姿",
  "3D Consistency": "3D 空间一致性",
  "Point Cloud Prior": "点云几何先验",
  "Novel View Synthesis": "新视角合成",
  "Motion Trajectory": "运动轨迹控制",
  "Diffusion Transformer": "扩散 Transformer",
  "Video DiT": "视频 DiT",
  "3D VAE": "3D 时空 VAE",
  "3D Causal VAE": "3D 因果 VAE",
  "Causal Video Tokenizer": "因果视频分词器",
  "Controllable Video": "可控视频生成",
  "Interactive World Model": "交互式世界模型",
  "Interactive Simulation": "交互式仿真",
  "Latent Action Model": "潜动作模型",
  "World Models": "世界模型",
  "World Foundation Model": "世界基础模型",
  "World Simulator": "世界模拟器",
  "Physical AI": "物理 AI",
  "Flow Matching": "流匹配",
  "Autonomous Driving": "自动驾驶",
  "Open Source": "开源代码",
  "Model Weights": "开源权重",
  "arXiv Paper": "arXiv 论文",
  "Tech Blog": "官方技术博客",
  "Lab Signal": "实验室动态",
  "Pixel Diffusion": "像素级扩散",
  "Real-Time Simulation": "实时交互仿真",
  "Optical Flow": "光流引导",
};

const CJK_RE = /[\u4e00-\u9fff]/;

/**
 * Returns deduplicated display tags for the current locale.
 * Stored tags follow RobotWorld's iron rule: English canonical tags first, optional CJK aliases after.
 */
export function localizedTags(tags: string[] | undefined | null, lang: string): string[] {
  if (!Array.isArray(tags)) return [];
  const canonicalEn = tags.filter((t) => t && !CJK_RE.test(t));
  const source = canonicalEn.length > 0 ? canonicalEn : tags;
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of source) {
    const label = lang === "zh" ? TAG_ZH_MAP[raw] || raw : raw;
    const key = label.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      out.push(label);
    }
  }
  return out;
}

export const CATEGORY_LABELS: Record<string, { zh: string; en: string }> = {
  all: { zh: "全部方向", en: "All Pillars" },
  "camera-control": { zh: "相机与 3D 几何控制", en: "Camera & 3D Control" },
  "trajectory-control": { zh: "运动轨迹与光流控制", en: "Motion & Trajectory Control" },
  "interactive-world-model": { zh: "动作条件交互式世界模型", en: "Interactive World Models" },
  "world-foundation-model": { zh: "物理 AI 世界基础模型", en: "World Foundation Models" },
  "video-dit": { zh: "视频 DiT 与因果 VAE 底座", en: "Video DiT & Causal VAE" },
};

export const UI_STRINGS: Record<Lang, Record<string, string>> = {
  zh: {
    "site.name": "VideoWorld · 视界模型",
    "site.tagline": "可控视频生成与世界模型深度解读与前沿情报站",
    "nav.home": "首页",
    "nav.papers": "论文精读",
    "nav.lineage": "演化谱系",
    "nav.radar": "资讯雷达",
    "nav.news": "专题深读",
    "nav.queue": "分诊工作台",
    "nav.consult": "线索与咨询",
    "search.placeholder": "搜索可控视频、相机控制、轨迹、世界模型论文与开源项目…",
    "search.empty": "未找到匹配条目，试试“CameraCtrl”、“Genie”、“Cosmos”或“相机控制”",
    "hero.badge": "CONTROLLABLE VIDEO GENERATION & WORLD MODELS",
    "hero.title": "从可控视频生成，走向可交互物理世界模拟器",
    "hero.subtitle":
      "遵循 6 轮原文精读铁律（真实 arXiv 全文、原图、KaTeX 公式推导、Mermaid 架构与开源源码逐行映射），结合五源自动化情报分诊与研究咨询收集。",
  },
  en: {
    "site.name": "VideoWorld",
    "site.tagline": "Controllable Video Generation & World Models Research Intelligence",
    "nav.home": "Home",
    "nav.papers": "Paper Deep Dives",
    "nav.lineage": "Evolution Lineage",
    "nav.radar": "Intel Radar",
    "nav.news": "Synthesis",
    "nav.queue": "Triage Queue",
    "nav.consult": "Submit & Consult",
    "search.placeholder": "Search camera control, trajectory DiT, interactive world models, repos…",
    "search.empty": "No matching entries. Try 'CameraCtrl', 'Genie', 'Cosmos', or 'Plucker'.",
    "hero.badge": "CONTROLLABLE VIDEO GENERATION & WORLD MODELS",
    "hero.title": "From Controllable Video Diffusion to Interactive World Simulators",
    "hero.subtitle":
      "Rigorous 6-round full-text paper interpretations (real arXiv figures, KaTeX derivations, Mermaid architectures, and verified source-code mappings) paired with 5-source intelligence triage and research consultation.",
  },
};
