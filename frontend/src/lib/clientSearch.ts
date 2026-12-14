import type { SearchDoc } from "./types";

const SEMANTIC_ALIASES: Record<string, string[]> = {
  "camera control": ["相机控制", "运镜", "相机姿态", "camera pose", "plucker", "extrinsics", "cameractrl", "viewcrafter"],
  "motion trajectory": ["轨迹控制", "运动控制", "光流", "optical flow", "drag", "tora"],
  "world models": ["世界模型", "世界模拟器", "world simulator", "cosmos", "world foundation"],
  "interactive": ["交互式", "可玩", "动作条件", "潜动作", "playable", "latent action", "genie", "diamond"],
  "3d consistency": ["3d一致性", "点云", "新视角", "point cloud", "dust3r", "view synthesis"],
  "video dit": ["视频扩散", "流匹配", "因果vae", "flow matching", "causal vae", "cogvideox", "wan"],
};

function tokenize(text: string): string[] {
  const lower = text.toLowerCase();
  const latin = lower.match(/[a-z0-9_.+-]{2,}/g) || [];
  const cjk = lower.match(/[\u4e00-\u9fff]/g) || [];
  const bigrams: string[] = [];
  for (let i = 0; i < cjk.length - 1; i++) {
    bigrams.push(cjk[i] + cjk[i + 1]);
  }
  return [...latin, ...cjk, ...bigrams];
}

export function clientHybridSearch(
  corpus: SearchDoc[],
  query: string,
  limit = 18
): Array<SearchDoc & { score: number }> {
  const q = query.trim().toLowerCase();
  if (!q || corpus.length === 0) return [];

  const qTokens = tokenize(q);
  const expanded = new Set<string>();
  for (const [canon, syns] of Object.entries(SEMANTIC_ALIASES)) {
    const group = [canon, ...syns];
    if (group.some((term) => q.includes(term) || term.includes(q))) {
      group.forEach((g) => expanded.add(g));
    }
  }

  const scored: Array<SearchDoc & { score: number }> = [];
  for (const doc of corpus) {
    const blob = `${doc.title.zh} ${doc.title.en} ${doc.summary.zh} ${doc.summary.en} ${doc.tags.join(" ")} ${doc.id}`.toLowerCase();
    let score = 0;
    if (blob.includes(q)) score += 12;
    for (const tok of qTokens) {
      if (blob.includes(tok)) score += tok.length >= 2 ? 3.2 : 1.1;
    }
    for (const term of expanded) {
      if (blob.includes(term)) score += 2.0;
    }
    if (doc.type === "paper") score *= 1.35;
    else if (doc.type === "article") score *= 1.15;

    if (score > 0) {
      scored.push({ ...doc, score: Math.round(score * 10) / 10 });
    }
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit);
}
