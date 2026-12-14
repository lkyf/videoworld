#!/usr/bin/env python3
"""从 arXiv HTML 页面下载论文核心原图到 frontend/public/static/img/papers/<paper_id>/ 并离线预生成两档 WebP 派生图。

严格遵循 RobotWorld 图片规格铁律:
  - 原图长边上限 1280px（只降不升，不放大低清图）
  - 离线生成 .card.webp (长边 <=800px, q=78) 与 .body.webp (长边 <=1400px, q=80)
  - 原图保留供详情页 imageZoom 点击放大查看

用法:
  python scripts/fetch_paper_figures.py paper-2404.02101 https://arxiv.org/html/2404.02101 --max 5
"""
from __future__ import annotations

import asyncio
import re
import sys
from pathlib import Path
from urllib.parse import urlparse

import httpx
from PIL import Image

PUBLIC_FIG_DIR = Path(__file__).resolve().parent.parent / "frontend" / "public" / "static" / "img" / "papers"
MAX_SIDE = 1280


def build_webp_derivatives(fpath: Path) -> None:
    try:
        with Image.open(fpath) as im:
            if max(im.size) > MAX_SIDE:
                c = im.copy()
                c.thumbnail((MAX_SIDE, MAX_SIDE), Image.Resampling.LANCZOS)
                if fpath.suffix.lower() == ".png" and c.mode in ("RGBA", "LA", "P"):
                    c.save(fpath)
                else:
                    c.convert("RGB").save(fpath, quality=90)
        with Image.open(fpath) as im:
            rgb = im.convert("RGBA") if im.mode in ("RGBA", "LA") else im.convert("RGB")
            card = rgb.copy()
            if max(card.size) > 800:
                card.thumbnail((800, 800), Image.Resampling.LANCZOS)
            card.save(fpath.with_suffix(".card.webp"), "WEBP", quality=78)

            body = rgb.copy()
            if max(body.size) > 1400:
                body.thumbnail((1400, 1400), Image.Resampling.LANCZOS)
            body.save(fpath.with_suffix(".body.webp"), "WEBP", quality=80)
    except Exception as exc:
        print(f"[fetch] derivative skip {fpath.name}: {exc}")


async def fetch_paper_figures(paper_id: str, arxiv_html_url: str, max_figs: int = 5) -> list[str]:
    async with httpx.AsyncClient(timeout=60, follow_redirects=True) as client:
        resp = await client.get(arxiv_html_url, headers={"User-Agent": "Mozilla/5.0 (VideoWorld)"})
        resp.raise_for_status()
        html = resp.text

    parsed = urlparse(str(resp.url))
    html_base = f"{parsed.scheme}://{parsed.netloc}/html/"
    base = str(resp.url).rstrip("/") + "/"

    seen: set[str] = set()
    urls: list[str] = []
    for m in re.finditer(r'<img[^>]+src=["\']([^"\']+)["\']', html):
        src = m.group(1)
        if not src or src.startswith("data:"):
            continue
        if any(k in src.lower() for k in ["logo", "icon", "favicon", "button", "license"]):
            continue
        if not src.startswith("http"):
            stripped = src.lstrip("/")
            src = (html_base + stripped) if re.match(r"\d{4}\.\d+v\d+/", stripped) else (base + stripped)
        if src not in seen:
            seen.add(src)
            urls.append(src)

    paper_dir = PUBLIC_FIG_DIR / paper_id
    paper_dir.mkdir(parents=True, exist_ok=True)
    saved: list[str] = []

    async with httpx.AsyncClient(timeout=60, follow_redirects=True) as client:
        for idx, u in enumerate(urls[:max_figs], 1):
            ext = ".jpg" if (".jpg" in u.lower() or ".jpeg" in u.lower()) else ".png"
            fpath = paper_dir / f"fig{idx}{ext}"
            r = await client.get(u, headers={"User-Agent": "Mozilla/5.0 (VideoWorld)"})
            r.raise_for_status()
            fpath.write_bytes(r.content)
            build_webp_derivatives(fpath)
            rel = f"/static/img/papers/{paper_id}/{fpath.name}"
            saved.append(rel)
            print(f"[fetch] {rel} <- {u}")
    return saved


def main() -> int:
    if len(sys.argv) < 3:
        print("Usage: python scripts/fetch_paper_figures.py <paper_id> <arxiv_html_url> [--max N]")
        return 1
    pid, url = sys.argv[1], sys.argv[2]
    max_figs = int(sys.argv[sys.argv.index("--max") + 1]) if "--max" in sys.argv else 5
    asyncio.run(fetch_paper_figures(pid, url, max_figs))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
