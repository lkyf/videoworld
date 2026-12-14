import type { QueueItem, TriageScores } from "./types";

const KNOWN_LABS = [
  "nvidia",
  "cosmos",
  "deepmind",
  "google",
  "openai",
  "alibaba",
  "wan-video",
  "thudm",
  "tencent",
  "hunyuan",
  "wayve",
  "eloialonso",
  "hehao13",
  "drexubery",
  "runway",
];

const SIGNALS: Array<{ re: RegExp; en: string; zh: string }> = [
  { re: /camera|pl[uü]cker|pose|recam|viewcrafter|epipolar/i, en: "Camera Control", zh: "相机控制" },
  { re: /trajectory|motion|drag|tora|optical\s*flow/i, en: "Motion Trajectory", zh: "轨迹控制" },
  { re: /world\s*model|world\s*foundation|simulator|cosmos|dreamer|gaia/i, en: "World Models", zh: "世界模型" },
  { re: /interactive|playable|action|latent\s*action|genie|diamond|oasis|gamengen/i, en: "Interactive Simulation", zh: "交互式环境" },
  { re: /3d|point\s*cloud|dust3r|novel\s*view|gen3c|spatial/i, en: "3D Consistency", zh: "3D一致性" },
  { re: /dit|diffusion\s*transformer|flow\s*matching|causal\s*vae|cogvideo|wan/i, en: "Video DiT", zh: "视频扩散Transformer" },
];

export function clientTriageUrl(input: {
  url: string;
  title?: string;
  description?: string;
  note?: string;
  stars?: number;
}): QueueItem {
  const url = input.url.trim();
  const lowerUrl = url.toLowerCase();
  let source = "blog";
  let contentType = "blog";
  if (lowerUrl.includes("arxiv.org")) {
    source = "paper";
    contentType = "paper";
  } else if (lowerUrl.includes("github.com")) {
    source = "github";
    contentType = "repo";
  } else if (lowerUrl.includes("huggingface.co")) {
    source = "hf";
    contentType = "model";
  } else if (lowerUrl.includes("x.com") || lowerUrl.includes("twitter.com") || lowerUrl.includes("youtube.com")) {
    source = "x_channel";
    contentType = "video";
  }

  const rawTitle = (input.title || "").trim() || url.replace(/^https?:\/\//, "");
  const rawDesc = (input.description || "").trim();
  const blob = `${url} ${rawTitle} ${rawDesc}`;

  const enTags: string[] = [];
  const zhTags: string[] = [];
  for (const sig of SIGNALS) {
    if (sig.re.test(blob)) {
      if (!enTags.includes(sig.en)) enTags.push(sig.en);
      if (!zhTags.includes(sig.zh)) zhTags.push(sig.zh);
    }
  }
  const hitCount = enTags.length;
  if (enTags.length < 3) {
    for (const fb of ["Controllable Video", "World Models", "Generative Simulation"]) {
      if (!enTags.includes(fb)) enTags.push(fb);
      if (enTags.length >= 3) break;
    }
  }
  const isLab = KNOWN_LABS.some((lab) => blob.toLowerCase().includes(lab));

  const relevance = Math.min(10, Number((5.4 + hitCount * 1.4).toFixed(1)));
  const novelty = Math.min(10, Number((5.8 + hitCount * 0.85 + (isLab ? 1.6 : 0)).toFixed(1)));
  const freshness = 9.4;
  const mag = input.stars || 0;
  const impact = mag > 0
    ? Math.min(10, Number((2.3 * (1 + Math.log10(Math.max(1, mag))) + (isLab ? 1.2 : 0)).toFixed(1)))
    : Number((7.0 + (isLab ? 1.6 : 0)).toFixed(1));

  const total = Number((0.25 * novelty + 0.25 * freshness + 0.3 * relevance + 0.2 * impact).toFixed(1));
  const tier = total >= 7.4 || isLab ? "P0" : total >= 5.5 ? "P1" : "P2";
  const modality = enTags[0] || "Controllable Video";

  const scores: TriageScores = { novelty, freshness, relevance, impact, total };
  const idHash = Math.abs(
    Array.from(url).reduce((acc, ch) => ((acc << 5) - acc + ch.charCodeAt(0)) | 0, 0)
  ).toString(16);

  return {
    id: `q-user-${idHash}`,
    content_type: contentType,
    status: "pending",
    tier,
    modality,
    source,
    url,
    title: rawTitle,
    title_en: rawTitle,
    summary: rawDesc || `社区投递线索（自动归口：${modality}，分级 ${tier}）`,
    summary_en: rawDesc || `Community submitted signal (auto-classified as ${modality}, tier ${tier})`,
    tags: [...enTags, ...zhTags.slice(0, 2)],
    scores,
    signals: {
      known_lab: isLab,
      keyword_hits: hitCount,
      reason: `实时自动分诊: 命中 ${hitCount} 项核心控制/世界模型特征${isLab ? " + 头部机构加权" : ""}`,
    },
    metrics: input.stars ? { stars: input.stars } : {},
    note: input.note || null,
    created_at: new Date().toISOString(),
  };
}
