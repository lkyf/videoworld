export function enhanceTablesAndCode(container: HTMLElement): void {
  // 1. Responsive table scroll wrapper
  container.querySelectorAll("table").forEach((tbl) => {
    if (tbl.parentElement?.classList.contains("table-scroll-wrap")) return;
    const wrap = document.createElement("div");
    wrap.className = "table-scroll-wrap";
    tbl.parentNode?.insertBefore(wrap, tbl);
    wrap.appendChild(tbl);
  });

  // 2. Code copy button (skip mermaid & echarts pre blocks)
  container.querySelectorAll<HTMLPreElement>("pre").forEach((pre) => {
    if (
      pre.classList.contains("mermaid") ||
      pre.classList.contains("echarts") ||
      pre.dataset.codeEnhanced
    ) {
      return;
    }
    pre.dataset.codeEnhanced = "true";
    const btn = document.createElement("button");
    btn.type = "button";
    btn.textContent = "Copy";
    btn.style.cssText =
      "position:absolute;top:8px;right:10px;padding:2px 9px;border-radius:6px;" +
      "font-size:11px;background:rgba(255,255,255,0.12);color:#cbd5e1;border:1px solid rgba(255,255,255,0.16);cursor:pointer;";
    btn.onclick = () => {
      const codeEl = pre.querySelector("code");
      const raw = (codeEl ? codeEl.textContent : pre.textContent) || "";
      navigator.clipboard?.writeText(raw).then(() => {
        btn.textContent = "Copied ✓";
        setTimeout(() => {
          btn.textContent = "Copy";
        }, 1600);
      });
    };
    pre.appendChild(btn);
  });
}
