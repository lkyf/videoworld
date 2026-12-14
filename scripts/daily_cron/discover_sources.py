#!/usr/bin/env python3
"""VideoWorld 多源前沿资讯发现 — 从 arXiv、GitHub、HuggingFace、官方技术博客 RSS 与追踪频道发现可控视频生成与世界模型最新进展。

参考 RobotWorld daily_cron 架构:
  发现阶段输出标准化候选 JSON (candidates.json)，不下载重媒体、不调大模型，交由 triage_candidates.py 进行多维分诊打分。

用法:
  python scripts/daily_cron/discover_sources.py --days 60 --output data/discovered_candidates.json
"""
from __future__ import annotations

import argparse
import asyncio
import json
import re
import urllib.parse
import xml.etree.ElementTree as ET
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any

import httpx

TRACKED_X_CHANNELS = [
    ("GoogleDeepMind", "Genie 2 / Genie 3 / Veo 可交互世界模型与可控视频生成核心团队"),
    ("NVIDIAAIDev", "NVIDIA Cosmos 物理 AI 世界基础模型与 GEN3C 3D 相机控制"),
    ("Alibaba_Qwen", "通义万相 Wan2.1 / Tora 轨迹可控视频生成开源生态"),
    ("OpenAI", "Sora 时空 Patch 视频世界模拟器演进动态"),
    ("runwayml", "Gen-3 / Gen-4 相机运动控制与通用世界模型研究"),
    ("WorldLabsAI", "李飞飞团队空间智能 (Spatial Intelligence) 与可交互 3D 世界生成"),
    ("Wayve_ai", "GAIA-1 / GAIA-2 自动驾驶动作条件视频世界模型"),
    ("_akhaliq", "每日 arXiv 顶会可控视频生成与世界模型高热论文速递"),
]

GITHUB_QUERIES = [
    ("camera control video diffusion", "Camera Control"),
    ("trajectory video generation", "Motion Trajectory"),
    ("interactive world model", "Interactive World Model"),
    ("world foundation model video", "World Simulator"),
    ("video diffusion transformer control", "Video DiT"),
]

HF_QUERIES = [
    "Cosmos-Predict",
    "Wan2.1",
    "CogVideoX",
    "CameraCtrl",
    "ViewCrafter",
    "world model video",
]

RSS_FEEDS = [
    ("HuggingFace Blog", "https://huggingface.co/blog/feed.xml"),
    ("NVIDIA Developer Blog", "https://developer.nvidia.com/blog/feed"),
    ("Google DeepMind Blog", "https://deepmind.google/blog/rss.xml"),
]

ARXIV_TOPICS = {
    "camera-control": 'cat:cs.CV AND (ti:"camera" AND (ti:"video" OR ti:"diffusion"))',
    "trajectory-control": 'cat:cs.CV AND (ti:"trajectory" OR ti:"motion control") AND ti:"video"',
    "world-model": '(cat:cs.CV OR cat:cs.LG OR cat:cs.AI) AND ti:"world model" AND (abs:"video" OR abs:"interactive" OR abs:"action")',
    "playable-interactive": '(cat:cs.CV OR cat:cs.AI) AND (ti:"interactive" OR ti:"action-conditioned") AND ti:"video"',
}


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


async def discover_arxiv(client: httpx.AsyncClient, max_per_topic: int = 8) -> list[dict[str, Any]]:
    candidates: list[dict[str, Any]] = []
    seen: set[str] = set()
    ns = {"a": "http://www.w3.org/2005/Atom"}

    for topic_id, query in ARXIV_TOPICS.items():
        q = urllib.parse.quote(query)
        url = (
            f"https://export.arxiv.org/api/query?search_query={q}"
            f"&sortBy=submittedDate&sortOrder=descending&start=0&max_results={max_per_topic}"
        )
        try:
            resp = await client.get(url, timeout=25)
            if resp.status_code != 200:
                continue
            root = ET.fromstring(resp.text)
            for entry in root.findall("a:entry", ns):
                raw_id = (entry.findtext("a:id", default="", namespaces=ns) or "").strip()
                m = re.search(r"arxiv\.org/abs/([\w.\-]+)", raw_id)
                arxiv_id = re.sub(r"v\d+$", "", m.group(1)) if m else raw_id
                if not arxiv_id or arxiv_id in seen:
                    continue
                seen.add(arxiv_id)
                title = re.sub(r"\s+", " ", entry.findtext("a:title", default="", namespaces=ns)).strip()
                summary = re.sub(r"\s+", " ", entry.findtext("a:summary", default="", namespaces=ns)).strip()
                published = (entry.findtext("a:published", default="", namespaces=ns) or "").strip()
                authors = [
                    (a.findtext("a:name", default="", namespaces=ns) or "").strip()
                    for a in entry.findall("a:author", ns)
                ]
                candidates.append({
                    "url": f"https://arxiv.org/abs/{arxiv_id}",
                    "source": "paper",
                    "topic": topic_id,
                    "arxiv_id": arxiv_id,
                    "title": title,
                    "description": summary[:420],
                    "authors": [x for x in authors if x][:6],
                    "published_at": published,
                    "reason": f"arXiv {topic_id} 最新论文",
                })
        except Exception:
            continue
        await asyncio.sleep(0.8)
    return candidates


async def discover_github(client: httpx.AsyncClient, days: int = 365) -> list[dict[str, Any]]:
    candidates: list[dict[str, Any]] = []
    seen: set[str] = set()
    since = (utcnow() - timedelta(days=max(days, 90))).strftime("%Y-%m-%d")

    for q_text, label in GITHUB_QUERIES:
        q = urllib.parse.quote(f"{q_text} pushed:>={since}")
        url = f"https://api.github.com/search/repositories?q={q}&sort=stars&order=desc&per_page=6"
        try:
            resp = await client.get(
                url,
                timeout=20,
                headers={"Accept": "application/vnd.github.v3+json", "User-Agent": "VideoWorld-Discovery/1.0"},
            )
            if resp.status_code != 200:
                continue
            for item in resp.json().get("items", [])[:6]:
                full_name = item.get("full_name", "")
                if not full_name or full_name in seen:
                    continue
                seen.add(full_name)
                candidates.append({
                    "url": item["html_url"],
                    "source": "github",
                    "topic": label,
                    "title": full_name,
                    "description": (item.get("description") or "")[:320],
                    "stars": item.get("stargazers_count", 0),
                    "forks": item.get("forks_count", 0),
                    "language": item.get("language") or "Python",
                    "topics": item.get("topics") or [],
                    "published_at": item.get("pushed_at") or item.get("created_at") or "",
                    "reason": f"GitHub {label} ({item.get('stargazers_count', 0)} stars)",
                })
        except Exception:
            continue
    return candidates


async def discover_hf(client: httpx.AsyncClient) -> list[dict[str, Any]]:
    candidates: list[dict[str, Any]] = []
    seen: set[str] = set()

    for q_text in HF_QUERIES:
        q = urllib.parse.quote(q_text)
        url = f"https://huggingface.co/api/models?search={q}&sort=likes&direction=-1&limit=5"
        try:
            resp = await client.get(url, timeout=20, headers={"User-Agent": "VideoWorld-Discovery/1.0"})
            if resp.status_code != 200:
                continue
            for item in resp.json()[:5]:
                model_id = item.get("id", "")
                if not model_id or model_id in seen:
                    continue
                seen.add(model_id)
                candidates.append({
                    "url": f"https://huggingface.co/{model_id}",
                    "source": "hf",
                    "topic": q_text,
                    "title": model_id,
                    "description": f"Pipeline: {item.get('pipeline_tag') or 'video-generation'} | Downloads: {item.get('downloads', 0):,}",
                    "likes": item.get("likes", 0),
                    "downloads": item.get("downloads", 0),
                    "tags": (item.get("tags") or [])[:8],
                    "published_at": item.get("lastModified") or item.get("createdAt") or "",
                    "reason": f"HuggingFace 模型 ({item.get('likes', 0)} likes)",
                })
        except Exception:
            continue
    return candidates


async def discover_blogs(client: httpx.AsyncClient) -> list[dict[str, Any]]:
    candidates: list[dict[str, Any]] = []
    seen: set[str] = set()
    kw_re = re.compile(r"video|world|cosmos|genie|sora|3d|camera|diffusion|simulation|spatial|wan|cogvideo", re.I)
    ns_atom = "{http://www.w3.org/2005/Atom}"

    for feed_name, feed_url in RSS_FEEDS:
        try:
            resp = await client.get(feed_url, timeout=20, headers={"User-Agent": "Mozilla/5.0 (VideoWorld RSS)"})
            if resp.status_code != 200:
                continue
            root = ET.fromstring(resp.text)
            entries: list[tuple[str, str, str, str]] = []
            for it in root.findall(".//item"):
                link = (it.findtext("link") or "").strip()
                title = (it.findtext("title") or "").strip()
                pub = (it.findtext("pubDate") or "").strip()
                desc = re.sub(r"<[^>]+>", " ", it.findtext("description") or "")
                entries.append((link, title, pub, re.sub(r"\s+", " ", desc).strip()[:320]))
            for it in root.findall(f".//{ns_atom}entry"):
                link_el = it.find(f"{ns_atom}link")
                link = (link_el.get("href") if link_el is not None else "") or ""
                title = (it.findtext(f"{ns_atom}title") or "").strip()
                pub = (it.findtext(f"{ns_atom}published") or it.findtext(f"{ns_atom}updated") or "").strip()
                desc = re.sub(r"<[^>]+>", " ", it.findtext(f"{ns_atom}summary") or it.findtext(f"{ns_atom}content") or "")
                entries.append((link, title, pub, re.sub(r"\s+", " ", desc).strip()[:320]))

            for link, title, pub, desc in entries[:30]:
                if not link or link in seen:
                    continue
                if not kw_re.search(f"{title} {desc}"):
                    continue
                seen.add(link)
                candidates.append({
                    "url": link,
                    "source": "blog",
                    "topic": feed_name,
                    "title": title,
                    "description": desc,
                    "feed_name": feed_name,
                    "published_at": pub,
                    "reason": f"官方技术博客 RSS: {feed_name}",
                })
        except Exception:
            continue
    return candidates


def discover_tracked_channels() -> list[dict[str, Any]]:
    now_iso = utcnow().isoformat()
    return [
        {
            "url": f"https://x.com/{handle}",
            "source": "x_channel",
            "topic": "Video & World Model Lab",
            "title": f"@{handle}",
            "description": note,
            "published_at": now_iso,
            "reason": f"重点实验室/研究者视频动态巡检源: {note}",
        }
        for handle, note in TRACKED_X_CHANNELS
    ]


async def run_discovery(days: int = 180) -> dict[str, Any]:
    async with httpx.AsyncClient(follow_redirects=True) as client:
        papers, repos, models, blogs = await asyncio.gather(
            discover_arxiv(client),
            discover_github(client, days=days),
            discover_hf(client),
            discover_blogs(client),
        )
    channels = discover_tracked_channels()
    all_candidates = papers + repos + models + blogs + channels
    return {
        "discovered_at": utcnow().isoformat(),
        "stats": {
            "paper": len(papers),
            "github": len(repos),
            "hf": len(models),
            "blog": len(blogs),
            "x_channel": len(channels),
            "total": len(all_candidates),
        },
        "candidates": all_candidates,
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="VideoWorld Multi-Source Discovery")
    parser.add_argument("--days", type=int, default=180)
    parser.add_argument("--output", type=str, default="data/discovered_candidates.json")
    args = parser.parse_args()

    payload = asyncio.run(run_discovery(days=args.days))
    out_path = Path(args.output)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"[discover] Wrote {payload['stats']['total']} candidates -> {out_path}")
    print(json.dumps(payload["stats"], ensure_ascii=False))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
