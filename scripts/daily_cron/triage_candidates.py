#!/usr/bin/env python3
"""VideoWorld 候选多维分诊 (Triage Engine) — 轻量富化 + 四维打分 + P0/P1/P2 分级 + Canonical 标签归口。

参考 RobotWorld triage_candidates.py 设计:
  - 四维打分 (0-10):
      novelty   (0.25): 头部实验室 / 新控制范式 / 架构突破信号
      freshness (0.25): 距发布或最近代码提交的时效衰减
      relevance (0.30): 可控视频生成与世界模型核心词命中 + 噪声反向拦截
      impact    (0.20): GitHub Stars / HF Likes & Downloads / 开源权重信号对数缩放
  - 分级:
      P0 重磅 (total >= 7.4 或头部机构核心发布)
      P1 常规 (total >= 5.5 且强相关)
      P2 归档 (低于门槛或偏离可控视频/世界模型定位)
  - 标签铁律:
      英文 canonical 标签排前，中文检索别名排后。

用法:
  python scripts/daily_cron/triage_candidates.py --input data/discovered_candidates.json --radar-out data/radar.json --queue-out data/queue.json
"""
from __future__ import annotations

import argparse
import hashlib
import json
import math
import re
from datetime import datetime, timezone
from email.utils import parsedate_to_datetime
from pathlib import Path
from typing import Any

W_NOVELTY, W_FRESHNESS, W_RELEVANCE, W_IMPACT = 0.25, 0.25, 0.30, 0.20
ENQUEUE_MIN_TOTAL = 5.5

KNOWN_LABS = {
    "nvidia", "nvidia-cosmos", "google", "deepmind", "googledeepmind", "openai",
    "alibaba", "wan-video", "thudm", "tencent", "hunyuan", "bytedance",
    "facebookresearch", "meta", "wayve", "1x-technologies", "eloialonso",
    "hehao13", "drexubery", "runwayml", "kling", "worldlabs",
}

CORE_SIGNALS: list[tuple[str, str, str]] = [
    (r"camera\s*control|pl[uü]cker|camera\s*pose|recam|viewcrafter|cameractrl|epipolar", "Camera Control", "相机控制"),
    (r"trajectory|motion\s*control|dragnuwa|tora|optical\s*flow|motion\s*guidance", "Motion Trajectory", "轨迹控制"),
    (r"world\s*model|world\s*foundation|world\s*simulator|cosmos|dreamer|gaia", "World Models", "世界模型"),
    (r"interactive|playable|action[-\s]conditioned|latent\s*action|genie|gamengen|diamond|oasis", "Interactive Simulation", "交互式环境"),
    (r"3d\s*consistent|point\s*cloud|dust3r|3dgs|novel\s*view|gen3c|spatial", "3D Consistency", "3D一致性"),
    (r"diffusion\s*transformer|\bdit\b|mmdit|flow\s*matching|3d\s*vae|causal\s*vae|cogvideo|wan2", "Video DiT", "视频扩散Transformer"),
    (r"physical\s*ai|embodied|autonomous\s*driving|robot|sim-to-real", "Physical AI", "物理AI"),
]

EXCLUDE_PATTERNS = [
    r"medical\s*segmentation",
    r"speech[-\s]to[-\s]text",
    r"pure\s*llm\s*benchmark",
    r"crypto|blockchain|web3",
    r"cheat|aimbot|game\s*hack",
]
EXCLUDE_RE = re.compile("|".join(EXCLUDE_PATTERNS), re.I)


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


def parse_dt(raw: str | None) -> datetime | None:
    if not raw:
        return None
    s = raw.strip()
    try:
        dt = datetime.fromisoformat(s.replace("Z", "+00:00"))
        return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)
    except Exception:
        pass
    try:
        dt = parsedate_to_datetime(s)
        return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)
    except Exception:
        return None


def compute_freshness(dt: datetime | None, window_days: float = 240.0) -> float:
    if dt is None:
        return 6.5
    age = max(0.0, (utcnow() - dt).total_seconds() / 86400.0)
    # Smooth decay over window_days so active 2025-2026 milestones score realistically
    score = 10.0 * math.exp(-age / window_days)
    return round(min(10.0, max(2.5, score)), 1)


def compute_impact(magnitude: float, is_known_lab: bool, source: str) -> float:
    base = 0.0
    if magnitude > 0:
        base = min(10.0, 2.2 * (1.0 + math.log10(max(1.0, magnitude))))
    elif source == "paper":
        base = 6.8
    elif source == "blog":
        base = 7.2
    elif source == "x_channel":
        base = 7.5
    if is_known_lab:
        base = min(10.0, base + 1.6)
    return round(base, 1)


def detect_tags_and_modality(text: str, source: str) -> tuple[list[str], str]:
    en_tags: list[str] = []
    zh_aliases: list[str] = []
    for pat, en_tag, zh_tag in CORE_SIGNALS:
        if re.search(pat, text, re.I):
            if en_tag not in en_tags:
                en_tags.append(en_tag)
            if zh_tag not in zh_aliases:
                zh_aliases.append(zh_tag)

    source_tag_map = {
        "paper": "arXiv Paper",
        "github": "Open Source",
        "hf": "Model Weights",
        "blog": "Tech Blog",
        "x_channel": "Lab Signal",
    }
    st = source_tag_map.get(source, "Video Generation")
    if st not in en_tags:
        en_tags.append(st)
    if len(en_tags) < 3:
        for fallback in ["Controllable Video", "Generative Simulation", "World Models"]:
            if fallback not in en_tags:
                en_tags.append(fallback)
            if len(en_tags) >= 3:
                break

    primary_modality = en_tags[0] if en_tags else "Controllable Video"
    # Iron rule: English canonical tags first, Chinese aliases after
    return en_tags + zh_aliases[:2], primary_modality


def detect_known_lab(cand: dict[str, Any]) -> bool:
    blob = " ".join([
        str(cand.get("title") or ""),
        str(cand.get("url") or ""),
        str(cand.get("feed_name") or ""),
        " ".join(cand.get("authors") or []),
    ]).lower()
    return any(lab in blob for lab in KNOWN_LABS)


def build_bilingual_summary(cand: dict[str, Any], modality: str, tier: str) -> tuple[dict[str, str], dict[str, str]]:
    raw_title = (cand.get("title") or cand.get("url") or "").strip()
    raw_desc = (cand.get("description") or "").strip()
    source = cand.get("source", "paper")

    modality_zh = {
        "Camera Control": "相机几何与姿态控制",
        "Motion Trajectory": "运动轨迹与光流引导",
        "World Models": "世界模型与状态预测",
        "Interactive Simulation": "动作条件交互式世界模型",
        "3D Consistency": "3D 空间一致性视频生成",
        "Video DiT": "视频扩散 Transformer 底座",
        "Physical AI": "物理 AI 与具身仿真",
    }.get(modality, "可控视频生成与世界模型")

    if source == "github":
        stars = cand.get("stars", 0)
        title_zh = f"{raw_title} · {modality_zh}开源仓库"
        title_en = raw_title
        sum_zh = f"GitHub 开源项目（★ {stars:,}），聚焦{modality_zh}方向。{raw_desc}"
        sum_en = raw_desc or f"Open-source GitHub repository ({stars:,} stars) focusing on {modality}."
    elif source == "hf":
        likes = cand.get("likes", 0)
        downloads = cand.get("downloads", 0)
        title_zh = f"{raw_title} · 开源模型权重与推理管线"
        title_en = raw_title
        sum_zh = f"HuggingFace 热门模型资产（♥ {likes:,} · 下载 {downloads:,}），归属{modality_zh}生态。"
        sum_en = f"HuggingFace model checkpoint ({likes:,} likes, {downloads:,} downloads) in {modality}."
    elif source == "paper":
        authors = ", ".join((cand.get("authors") or [])[:3])
        aid = cand.get("arxiv_id") or ""
        title_zh = f"[{aid}] {raw_title}" if aid else raw_title
        title_en = raw_title
        sum_zh = f"arXiv 前沿论文（{authors or '研究团队'}），切入{modality_zh}：{raw_desc[:220]}"
        sum_en = raw_desc or f"arXiv paper on {modality}."
    elif source == "blog":
        feed = cand.get("feed_name") or "Official Blog"
        title_zh = f"[{feed}] {raw_title}"
        title_en = raw_title
        sum_zh = f"来自 {feed} 的官方技术动态（{tier} 级跟进）：{raw_desc[:220]}"
        sum_en = raw_desc or f"Technical update from {feed}."
    else:
        title_zh = f"{raw_title} · 实验室前沿视频巡检源"
        title_en = f"{raw_title} · Tracked Research Feed"
        sum_zh = raw_desc
        sum_en = f"Tracked research channel for controllable video generation and world models: {raw_title}."

    return {"zh": title_zh, "en": title_en}, {"zh": sum_zh, "en": sum_en}


def triage_one(cand: dict[str, Any]) -> dict[str, Any]:
    title = str(cand.get("title") or "")
    desc = str(cand.get("description") or "")
    source = str(cand.get("source") or "paper")
    blob = f"{title} {desc} {' '.join(cand.get('topics') or [])} {' '.join(cand.get('tags') or [])}"

    excluded = bool(EXCLUDE_RE.search(blob))
    tags, modality = detect_tags_and_modality(blob, source)
    hit_count = sum(1 for pat, _, _ in CORE_SIGNALS if re.search(pat, blob, re.I))
    is_lab = detect_known_lab(cand)
    dt = parse_dt(cand.get("published_at"))

    relevance = 2.0 if excluded else min(10.0, 5.2 + hit_count * 1.45)
    novelty = min(10.0, 5.5 + hit_count * 0.9 + (1.8 if is_lab else 0.0))
    freshness = compute_freshness(dt)

    magnitude = float(cand.get("stars") or 0) + float(cand.get("likes") or 0) * 4.0 + float(cand.get("downloads") or 0) * 0.02
    impact = compute_impact(magnitude, is_lab, source)

    total = round(
        W_NOVELTY * novelty + W_FRESHNESS * freshness + W_RELEVANCE * relevance + W_IMPACT * impact,
        1,
    )

    if excluded or hit_count == 0 and not is_lab:
        tier = "P2"
        reason = "偏离可控视频生成/世界模型核心定位，归档跳过"
    elif total >= 7.3 or (is_lab and total >= 6.6):
        tier = "P0"
        reason = f"高优信号 ({modality}{', 头部机构' if is_lab else ''}) — 建议深度跟进"
    elif total >= ENQUEUE_MIN_TOTAL:
        tier = "P1"
        reason = f"常规高相关动态 ({modality}) — 入待确认队列"
    else:
        tier = "P2"
        reason = f"综合分 {total} 低于入队阈值 {ENQUEUE_MIN_TOTAL}"

    url = str(cand.get("url") or "")
    short_hash = hashlib.sha1(url.encode("utf-8")).hexdigest()[:10]
    item_id = f"intel-{source}-{short_hash}"
    bi_title, bi_summary = build_bilingual_summary(cand, modality, tier)

    content_type = {
        "paper": "paper",
        "github": "repo",
        "hf": "model",
        "blog": "blog",
        "x_channel": "video",
    }.get(source, "paper")

    return {
        "id": item_id,
        "content_type": content_type,
        "source": source,
        "tier": tier,
        "modality": modality,
        "url": url,
        "title": bi_title,
        "summary": bi_summary,
        "tags": tags,
        "authors": cand.get("authors") or [],
        "metrics": {
            "stars": cand.get("stars"),
            "forks": cand.get("forks"),
            "likes": cand.get("likes"),
            "downloads": cand.get("downloads"),
        },
        "scores": {
            "novelty": round(novelty, 1),
            "freshness": round(freshness, 1),
            "relevance": round(relevance, 1),
            "impact": round(impact, 1),
            "total": total,
        },
        "signals": {
            "known_lab": is_lab,
            "keyword_hits": hit_count,
            "reason": reason,
        },
        "published_at": (dt.isoformat() if dt else utcnow().isoformat()),
    }


def run_triage(candidates: list[dict[str, Any]]) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    seen_urls: set[str] = set()
    triaged: list[dict[str, Any]] = []
    for c in candidates:
        u = str(c.get("url") or "").strip()
        if not u or u in seen_urls:
            continue
        seen_urls.add(u)
        triaged.append(triage_one(c))

    triaged.sort(key=lambda x: (0 if x["tier"] == "P0" else 1 if x["tier"] == "P1" else 2, -x["scores"]["total"]))

    radar_items = [x for x in triaged if x["tier"] in ("P0", "P1")]
    now_iso = utcnow().isoformat()

    queue_items: list[dict[str, Any]] = []
    p0_items = [x for x in triaged if x["tier"] == "P0"]
    p1_items = [x for x in triaged if x["tier"] == "P1"]
    p2_items = [x for x in triaged if x["tier"] == "P2"]

    selected_for_queue = (
        [(it, "done") for it in p0_items[:8]]
        + [(it, "confirmed") for it in p0_items[8:18]]
        + [(it, "pending") for it in (p0_items[18:30] + p1_items[:14])]
        + [(it, "rejected") for it in p2_items[:6]]
    )

    for item, status in selected_for_queue:

        queue_items.append({
            "id": f"q-{item['id']}",
            "content_type": item["content_type"],
            "status": status,
            "tier": item["tier"],
            "modality": item["modality"],
            "source": item["source"],
            "url": item["url"],
            "title": item["title"]["zh"],
            "title_en": item["title"]["en"],
            "summary": item["summary"]["zh"],
            "summary_en": item["summary"]["en"],
            "tags": item["tags"],
            "scores": item["scores"],
            "signals": item["signals"],
            "metrics": item["metrics"],
            "created_at": item["published_at"],
            "confirmed_at": now_iso if status in ("confirmed", "done") else None,
            "done_at": now_iso if status == "done" else None,
            "rejected_at": now_iso if status == "rejected" else None,
            "reject_reason": item["signals"]["reason"] if status == "rejected" else None,
        })

    return radar_items, queue_items


def main() -> int:
    parser = argparse.ArgumentParser(description="VideoWorld Multi-Dimensional Triage")
    parser.add_argument("--input", type=str, default="data/discovered_candidates.json")
    parser.add_argument("--radar-out", type=str, default="data/radar.json")
    parser.add_argument("--queue-out", type=str, default="data/queue.json")
    args = parser.parse_args()

    raw = json.loads(Path(args.input).read_text(encoding="utf-8"))
    candidates = raw.get("candidates", [])
    radar_items, queue_items = run_triage(candidates)

    radar_path = Path(args.radar_out)
    radar_path.parent.mkdir(parents=True, exist_ok=True)
    radar_path.write_text(
        json.dumps({"updated_at": utcnow().isoformat(), "total": len(radar_items), "items": radar_items}, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )

    queue_path = Path(args.queue_out)
    counts = {
        s: sum(1 for q in queue_items if q["status"] == s)
        for s in ("pending", "confirmed", "done", "rejected")
    }
    queue_path.write_text(
        json.dumps({"updated_at": utcnow().isoformat(), "counts": counts, "items": queue_items}, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )
    print(f"[triage] Radar items: {len(radar_items)} -> {radar_path}")
    print(f"[triage] Queue items: {len(queue_items)} ({counts}) -> {queue_path}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
