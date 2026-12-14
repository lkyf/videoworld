#!/usr/bin/env python3
"""生成静态部署用的 frontend/public/llms.txt、robots.txt 与 sitemap.xml，确保 GitHub Pages 与 FastAPI 口径一致。"""
from __future__ import annotations

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT / "data"
PUBLIC_DIR = ROOT / "frontend" / "public"
SITE_URL = "https://lkyf.github.io/videoworld"


def main() -> int:
    papers = json.loads((DATA_DIR / "papers.json").read_text(encoding="utf-8")).get("items", []) if (DATA_DIR / "papers.json").exists() else []
    articles = json.loads((DATA_DIR / "articles.json").read_text(encoding="utf-8")).get("items", []) if (DATA_DIR / "articles.json").exists() else []
    radar = json.loads((DATA_DIR / "radar.json").read_text(encoding="utf-8")).get("items", []) if (DATA_DIR / "radar.json").exists() else []

    PUBLIC_DIR.mkdir(parents=True, exist_ok=True)

    llms = (
        "# VideoWorld — Controllable Video Generation & World Models\n\n"
        "> Bilingual (Chinese & English) research knowledge & multi-source intelligence platform "
        "focused on Controllable Video Generation (Camera Pose, 3D Geometry, Motion Trajectory) "
        "and Action-Conditioned / Physical World Models.\n\n"
        f"- Canonical Site: {SITE_URL}/\n"
        f"- 6-Round Full-Text Paper Deep Dives ({len(papers)}): {SITE_URL}/en/papers/ | {SITE_URL}/zh/papers/\n"
        f"- Technical Paradigm Synthesis ({len(articles)}): {SITE_URL}/en/news/ | {SITE_URL}/zh/news/\n"
        f"- 5-Source Triaged Intelligence Radar ({len(radar)}): {SITE_URL}/en/radar/ | {SITE_URL}/zh/radar/\n"
        f"- 1990-2026 Evolution Lineage & Phylogeny: {SITE_URL}/en/lineage/ | {SITE_URL}/zh/lineage/\n"
        f"- Triage Workbench & Consultation Intake: {SITE_URL}/en/queue/ | {SITE_URL}/en/consult/\n\n"
        "## Deep-Dive Papers\n"
        + "\n".join(f"- [{p['title']['en']}]({SITE_URL}/en/papers/{p['id']}/) (arXiv:{p.get('arxiv_id', '')})" for p in papers)
        + "\n"
    )
    (PUBLIC_DIR / "llms.txt").write_text(llms, encoding="utf-8")
    (PUBLIC_DIR / "robots.txt").write_text(f"User-agent: *\nAllow: /\nSitemap: {SITE_URL}/sitemap.xml\n", encoding="utf-8")

    urls: list[str] = [f"{SITE_URL}/"]
    for lang in ("zh", "en"):
        for r in ("", "/papers", "/lineage", "/radar", "/news", "/queue", "/consult"):
            urls.append(f"{SITE_URL}/{lang}{r}/")
        for p in papers:
            urls.append(f"{SITE_URL}/{lang}/papers/{p['id']}/")
        for a in articles:
            urls.append(f"{SITE_URL}/{lang}/news/{a['id']}/")

    sitemap = (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
        + "\n".join(f"  <url><loc>{u}</loc></url>" for u in urls)
        + "\n</urlset>\n"
    )
    (PUBLIC_DIR / "sitemap.xml").write_text(sitemap, encoding="utf-8")
    print(f"[seo] Generated llms.txt, robots.txt, sitemap.xml ({len(urls)} URLs)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
