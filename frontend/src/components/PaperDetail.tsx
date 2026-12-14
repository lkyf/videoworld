"use client";

import { useEffect, useMemo, useRef } from "react";
import { enhanceTablesAndCode } from "@/lib/enhanceContent";
import { attachImageZoom } from "@/lib/imageZoom";
import { rewriteRichHtmlPaths } from "@/lib/staticPath";

function extractCleanBody(html: string): string {
  const match = html.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
  let body = match ? match[1] : html;
  body = body.replace(/<h1[^>]*>[\s\S]*?<\/h1>/gi, "");
  return rewriteRichHtmlPaths(body);
}

export default function PaperDetail({ html }: { html: string }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const processedHtml = useMemo(() => extractCleanBody(html), [html]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    attachImageZoom(el);
    enhanceTablesAndCode(el);

    if (processedHtml.includes("$")) {
      import("@/lib/katexMath")
        .then((m) => m.renderMath(el))
        .catch((err) => console.warn("KaTeX load warning:", err));
    }

    if (/class=["'][^"']*mermaid/i.test(processedHtml)) {
      import("@/lib/renderMermaid")
        .then((m) => m.renderMermaidBlocks(el))
        .catch((err) => console.warn("Mermaid load warning:", err));
    }

    if (/class=["'][^"']*echarts/i.test(processedHtml)) {
      import("@/lib/echartsBlocks")
        .then((m) => m.renderEChartsBlocks(el))
        .catch((err) => console.warn("ECharts load warning:", err));
    }
  }, [processedHtml]);

  return (
    <div
      ref={containerRef}
      className="paper-detail-content"
      dangerouslySetInnerHTML={{ __html: processedHtml }}
    />
  );
}
