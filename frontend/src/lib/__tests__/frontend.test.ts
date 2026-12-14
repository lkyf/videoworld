import { describe, expect, it } from "vitest";
import { localizedTags } from "../i18n";
import { assetUrl, rewriteRichHtmlPaths } from "../staticPath";
import { clientTriageUrl } from "../clientTriage";
import { clientHybridSearch } from "../clientSearch";
import { stripSvgWebFonts } from "../renderMermaid";

describe("VideoWorld Frontend Core Logic", () => {
  it("enforces canonical English tags first and localizes cleanly for zh/en", () => {
    const tags = ["Camera Control", "Plucker Embedding", "3D Consistency", "相机控制"];
    expect(localizedTags(tags, "en")).toEqual(["Camera Control", "Plucker Embedding", "3D Consistency"]);
    expect(localizedTags(tags, "zh")[0]).toBe("相机姿态控制");
    expect(localizedTags(tags, "zh")[1]).toBe("Plücker 射线嵌入");
  });

  it("rewrites paper figures to .body.webp with data-full-src under GitHub Pages basePath", () => {
    const raw = `<figure><img src="/static/img/papers/paper-2404.02101/fig1.png" alt="Teaser"></figure>`;
    const out = rewriteRichHtmlPaths(raw, "/videoworld");
    expect(out).toContain(`src="/videoworld/static/img/papers/paper-2404.02101/fig1.body.webp"`);
    expect(out).toContain(`data-full-src="/videoworld/static/img/papers/paper-2404.02101/fig1.png"`);
    expect(assetUrl("/static/img/papers/paper-2404.02101/fig1.png", "/videoworld")).toBe(
      "/videoworld/static/img/papers/paper-2404.02101/fig1.png"
    );
  });

  it("strips third-party Google Fonts @import from Mermaid SVGs", () => {
    const svg = `<svg><style>\n@import url('https://fonts.googleapis.com/css2?family=Inter');\n.node { font-family: 'Inter', sans-serif; }</style></svg>`;
    const cleaned = stripSvgWebFonts(svg);
    expect(cleaned).not.toContain("fonts.googleapis.com");
    expect(cleaned).toContain("PingFang SC");
  });

  it("scores controllable video & world model URLs into P0/P1 with English canonical tags first", () => {
    const triaged = clientTriageUrl({
      url: "https://github.com/nvidia-cosmos/cosmos-predict1",
      title: "nvidia-cosmos/cosmos-predict1",
      description: "Cosmos World Foundation Model with causal video tokenizer and 3D camera control",
      stars: 4500,
    });
    expect(triaged.tier).toBe("P0");
    expect(triaged.scores.total).toBeGreaterThanOrEqual(7.4);
    expect(/[\u4e00-\u9fff]/.test(triaged.tags[0])).toBe(false);
  });

  it("performs bilingual semantic concept expansion in clientHybridSearch", () => {
    const corpus = [
      {
        type: "paper" as const,
        id: "paper-2402.15391",
        title: { zh: "Genie：生成式交互环境", en: "Genie: Generative Interactive Environments" },
        summary: { zh: "无监督学习离散动作空间", en: "Unsupervised latent action model for playable worlds" },
        tags: ["Interactive World Model", "Latent Action Model"],
      },
    ];
    const hits = clientHybridSearch(corpus, "潜动作");
    expect(hits.length).toBe(1);
    expect(hits[0].id).toBe("paper-2402.15391");
  });
});
