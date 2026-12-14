/**
 * staticPath — Unified asset & rich-HTML image rewriter for both root ("") and GitHub Pages ("/videoworld").
 *
 * Implements RobotWorld's offline WebP derivative rule:
 *   - Card thumbnails use `.card.webp` (<=800px)
 *   - Body figures use `.body.webp` (<=1400px) while keeping `data-full-src` pointing to the untouched original PNG/JPG for click-to-zoom!
 */

export const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH || "";

export function assetUrl(src: string | undefined | null, basePath: string = BASE_PATH): string {
  if (!src) return "";
  if (/^https?:\/\//i.test(src) || src.startsWith("data:")) return src;
  const normalized = src.startsWith("/") ? src : `/${src}`;
  if (basePath && !normalized.startsWith(`${basePath}/`)) {
    return `${basePath}${normalized}`;
  }
  return normalized;
}

export function cardThumbUrl(src: string | undefined | null, basePath: string = BASE_PATH): string {
  if (!src) return "";
  const webp = src.replace(/\.(png|jpe?g)$/i, ".card.webp");
  return assetUrl(webp, basePath);
}

export function bodyThumbUrl(src: string | undefined | null, basePath: string = BASE_PATH): string {
  if (!src) return "";
  const webp = src.replace(/\.(png|jpe?g)$/i, ".body.webp");
  return assetUrl(webp, basePath);
}

/**
 * Rewrites `<img src="/static/img/papers/...">` inside `detail_html` so:
 *  1. `src` serves the lightweight `.body.webp` derivative prefixed with `basePath`
 *  2. `data-full-src` preserves the original lossless PNG/JPG prefixed with `basePath` for `imageZoom`
 */
export function rewriteRichHtmlPaths(html: string, basePath: string = BASE_PATH): string {
  if (!html) return "";
  return html.replace(/<img\b([^>]*?)\bsrc=(["'])([^"']+)\2([^>]*)>/gi, (full, pre, quote, src, post) => {
    if (/^https?:\/\//i.test(src) || src.startsWith("data:")) return full;
    const fullOriginal = assetUrl(src, basePath);
    const displaySrc = /\/static\/img\/papers\//i.test(src) ? bodyThumbUrl(src, basePath) : fullOriginal;
    const hasFullAttr = /data-full-src=/i.test(pre + post);
    const hasLazy = /loading=/i.test(pre + post);
    const extraAttrs =
      (hasFullAttr ? "" : ` data-full-src=${quote}${fullOriginal}${quote}`) +
      (hasLazy ? "" : ` loading="lazy" decoding="async"`);
    return `<img${pre} src=${quote}${displaySrc}${quote}${extraAttrs}${post}>`;
  });
}
