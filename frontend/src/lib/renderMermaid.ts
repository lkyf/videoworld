import { renderMermaidSVG } from "beautiful-mermaid";
import { openSvgZoomOverlay } from "@/lib/imageZoom";

const BEAUTIFUL_SUPPORTED =
  /^\s*(%%[^\n]*\n\s*)*\s*(graph|flowchart|statediagram(-v2)?|sequencediagram|classdiagram|erdiagram|xychart(-beta)?)\b/i;

const BEAUTIFUL_THEME = {
  bg: "#ffffff",
  fg: "#0f172a",
  surface: "#f1f5f9",
  border: "#94a3b8",
  line: "#475569",
  accent: "#0891b2",
  muted: "#64748b",
  transparent: true,
} as const;

const FONT_STACK =
  "system-ui, -apple-system, 'Segoe UI', 'PingFang SC', 'Hiragino Sans GB', 'HarmonyOS Sans SC', 'Microsoft YaHei', sans-serif";

const MONO_STACK =
  "ui-monospace, SFMono-Regular, 'SF Mono', Menlo, Consolas, monospace";

export function stripSvgWebFonts(svg: string): string {
  const noImports = svg.replace(/^[ \t]*@import\s+url\([^)]*\)[^;\n]*;?[ \t]*\r?\n?/gim, "");
  return noImports.replace(/font-family:\s*[^;}]+(?=[;}])/gi, (decl) => {
    const value = decl.slice(decl.indexOf(":") + 1).trim();
    return /mono/i.test(value) ? `font-family: ${MONO_STACK}` : `font-family: ${FONT_STACK}`;
  });
}

let mermaidPromise: Promise<typeof import("mermaid").default> | null = null;
let idCounter = 0;

function loadOfficialMermaid() {
  if (!mermaidPromise) {
    mermaidPromise = import("mermaid").then((mod) => {
      const m = mod.default;
      m.initialize({
        startOnLoad: false,
        securityLevel: "strict",
        theme: "base",
        fontFamily: FONT_STACK,
        themeVariables: {
          background: "transparent",
          primaryColor: "#e0f2fe",
          primaryTextColor: "#0f172a",
          primaryBorderColor: "#0284c7",
          secondaryColor: "#ecfdf5",
          tertiaryColor: "#f8fafc",
          lineColor: "#475569",
          textColor: "#0f172a",
          fontFamily: FONT_STACK,
        },
        flowchart: { useMaxWidth: true },
        sequence: { useMaxWidth: true },
      });
      return m;
    });
  }
  return mermaidPromise;
}

function mountRendered(block: HTMLElement, svg: string): void {
  const wrapper = document.createElement("div");
  wrapper.className = "mermaid-rendered";
  wrapper.innerHTML = stripSvgWebFonts(svg);
  const svgEl = wrapper.querySelector("svg");
  if (svgEl) {
    const vb = (svgEl.getAttribute("viewBox") || "")
      .trim()
      .split(/[\s,]+/)
      .map(Number);
    const vbW = vb.length === 4 ? vb[2] : 0;
    const vbH = vb.length === 4 ? vb[3] : 0;
    if (vbW > 0 && vbH > 0 && vbW / vbH > 2.8) {
      // Wide horizontal pipeline: keep a readable minimum height (>=165px) with smooth horizontal scroll
      const targetWidth = Math.min(Math.max(Math.round((175 / vbH) * vbW), 920), 1750);
      svgEl.style.width = `${targetWidth}px`;
      svgEl.style.minWidth = `${targetWidth}px`;
      svgEl.style.maxWidth = "none";
      svgEl.style.height = "auto";
      wrapper.style.justifyContent = "flex-start";
    } else {
      svgEl.style.maxWidth = "100%";
      svgEl.style.height = "auto";
    }
  }
  wrapper.addEventListener("click", () => openSvgZoomOverlay(wrapper.innerHTML));
  block.parentNode?.replaceChild(wrapper, block);
}

async function renderOne(block: HTMLElement, code: string): Promise<void> {
  if (BEAUTIFUL_SUPPORTED.test(code)) {
    try {
      mountRendered(block, renderMermaidSVG(code, BEAUTIFUL_THEME));
      return;
    } catch {
      // Fallback to official mermaid below
    }
  }
  try {
    const mermaid = await loadOfficialMermaid();
    const id = `vw-mermaid-${Date.now().toString(36)}-${idCounter++}`;
    try {
      const { svg } = await mermaid.render(id, code);
      mountRendered(block, svg);
    } finally {
      document.getElementById(`d${id}`)?.remove();
    }
  } catch (e) {
    console.warn("Mermaid render fallback warning:", e);
  }
}

export function renderMermaidBlocks(container: HTMLElement): void {
  const blocks = container.querySelectorAll<HTMLPreElement>(
    'pre.mermaid, div.mermaid, pre[data-lang="mermaid"]'
  );
  blocks.forEach((block) => {
    if (block.dataset.bmRendered) return;
    block.dataset.bmRendered = "true";
    const code = (block.textContent || "").trim();
    if (code) void renderOne(block, code);
  });
}
