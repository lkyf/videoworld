/**
 * imageZoom — Fullscreen pan-and-zoom lightbox for paper figures (upgrading to `data-full-src`) and Mermaid SVGs.
 */

function createZoomShell(): { overlay: HTMLDivElement; close: () => void } {
  const overlay = document.createElement("div");
  overlay.style.cssText =
    "position:fixed;inset:0;z-index:9999;background:rgba(8,12,20,0.9);backdrop-filter:blur(6px);" +
    "display:flex;align-items:center;justify-content:center;overflow:hidden;cursor:grab;";

  const hint = document.createElement("div");
  hint.textContent = "Scroll to zoom · Drag to pan · Esc or click backdrop to close";
  hint.style.cssText =
    "position:absolute;top:16px;left:20px;color:rgba(255,255,255,0.68);font-size:13px;pointer-events:none;";
  overlay.appendChild(hint);

  const closeBtn = document.createElement("button");
  closeBtn.type = "button";
  closeBtn.setAttribute("aria-label", "Close");
  closeBtn.innerHTML = "✕";
  closeBtn.style.cssText =
    "position:absolute;top:14px;right:18px;width:40px;height:40px;border-radius:999px;" +
    "background:rgba(255,255,255,0.14);border:1px solid rgba(255,255,255,0.22);color:#fff;font-size:16px;cursor:pointer;z-index:2;";
  overlay.appendChild(closeBtn);

  const prevOverflow = document.body.style.overflow;
  document.body.style.overflow = "hidden";

  let closed = false;
  const onKey = (e: KeyboardEvent) => {
    if (e.key === "Escape") close();
  };
  function close() {
    if (closed) return;
    closed = true;
    document.removeEventListener("keydown", onKey);
    document.body.style.overflow = prevOverflow;
    overlay.remove();
  }
  closeBtn.onclick = () => close();
  document.addEventListener("keydown", onKey);
  overlay.addEventListener("click", (e) => {
    if (e.target === overlay) close();
  });

  return { overlay, close };
}

function wirePanZoom(overlay: HTMLElement, target: HTMLElement) {
  let scale = 1;
  let tx = 0;
  let ty = 0;
  let dragging = false;
  let sx = 0;
  let sy = 0;

  const apply = () => {
    target.style.transform = `translate(${tx}px, ${ty}px) scale(${scale})`;
  };

  overlay.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.14 : 0.88;
      scale = Math.min(6, Math.max(0.45, scale * factor));
      apply();
    },
    { passive: false }
  );

  target.addEventListener("mousedown", (e) => {
    e.preventDefault();
    dragging = true;
    sx = e.clientX - tx;
    sy = e.clientY - ty;
    overlay.style.cursor = "grabbing";
  });

  window.addEventListener("mousemove", (e) => {
    if (!dragging) return;
    tx = e.clientX - sx;
    ty = e.clientY - sy;
    apply();
  });

  window.addEventListener("mouseup", () => {
    dragging = false;
    overlay.style.cursor = "grab";
  });
}

export function openImageZoomOverlay(src: string, alt = ""): void {
  const { overlay } = createZoomShell();
  const img = document.createElement("img");
  img.src = src;
  img.alt = alt;
  img.style.cssText =
    "max-width:90vw;max-height:88vh;object-fit:contain;border-radius:8px;background:#fff;padding:6px;user-select:none;";
  overlay.appendChild(img);
  wirePanZoom(overlay, img);
  document.body.appendChild(overlay);
}

export function openSvgZoomOverlay(svgHtml: string): void {
  const { overlay } = createZoomShell();
  const box = document.createElement("div");
  box.style.cssText =
    "max-width:92vw;max-height:88vh;background:#ffffff;border-radius:12px;padding:20px;overflow:auto;";
  box.innerHTML = svgHtml;
  const svg = box.querySelector("svg");
  if (svg) {
    svg.style.width = "min(86vw, 1100px)";
    svg.style.height = "auto";
  }
  overlay.appendChild(box);
  wirePanZoom(overlay, box);
  document.body.appendChild(overlay);
}

export function attachImageZoom(container: HTMLElement): void {
  if (container.dataset.zoomBound) return;
  container.dataset.zoomBound = "true";
  container.addEventListener("click", (e) => {
    const target = e.target as HTMLElement | null;
    if (!target || target.tagName !== "IMG") return;
    const img = target as HTMLImageElement;
    if (img.dataset.noZoom) return;
    const fullSrc = img.getAttribute("data-full-src") || img.src;
    openImageZoomOverlay(fullSrc, img.alt);
  });
}
