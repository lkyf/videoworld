"""VideoWorld 数据持久层与混合检索引擎 (SQLite 单一运行时源 + 幂等 JSON 种子引导 + BM25/语义别名 RRF 检索)。

严格对齐 RobotWorld 架构原则:
  1. 启动期执行毫秒级幂等 bootstrap：建表 + 白名单 upsert 种子，运行时字段 (views / queue status / 用户投递与咨询) 永不被种子覆盖。
  2. generateMetadata 传 meta=True 时不累加 views，消除 SSR 双计数。
  3. 混合检索：词法 BM25 + 中英专业术语语义同义词扩展 + RRF 融合排序。
"""
from __future__ import annotations

import json
import math
import os
import re
import sqlite3
import uuid
from collections import Counter
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

ROOT_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = Path(os.environ.get("VIDEOWORLD_DATA_DIR", str(ROOT_DIR / "data")))
DB_PATH = Path(os.environ.get("VIDEOWORLD_DB_PATH", str(DATA_DIR / "videoworld.db")))

# 中英双语专业概念同义词桥（用于检索扩展与 Canonical 标签归并）
SEMANTIC_ALIASES: dict[str, list[str]] = {
    "camera control": ["相机控制", "运镜控制", "相机姿态", "camera pose", "plucker", "extrinsics", "cameractrl", "viewcrafter"],
    "motion trajectory": ["轨迹控制", "运动控制", "点轨迹", "光流", "optical flow", "drag", "tora", "dragnuwa"],
    "world models": ["世界模型", "世界模拟器", "world simulator", "world foundation model", "cosmos", "dynamics model"],
    "interactive simulation": ["交互式世界模型", "可玩世界模型", "动作条件", "潜动作", "playable", "action-conditioned", "latent action", "genie", "diamond"],
    "3d consistency": ["3d一致性", "三维一致性", "点云", "新视角合成", "point cloud", "novel view synthesis", "dust3r", "3dgs"],
    "video dit": ["视频扩散", "扩散transformer", "流匹配", "因果vae", "diffusion transformer", "flow matching", "causal vae", "cogvideox", "wan"],
    "physical ai": ["物理ai", "具身智能", "自动驾驶", "embodied", "autonomous driving", "sim-to-real"],
}


def utcnow_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def get_conn(db_path: Path | None = None) -> sqlite3.Connection:
    target = db_path or DB_PATH
    target.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(target), check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL;")
    return conn


def init_and_seed_db(db_path: Path | None = None, data_dir: Path | None = None) -> None:
    d_dir = data_dir or DATA_DIR
    conn = get_conn(db_path)
    try:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS papers (
                id TEXT PRIMARY KEY,
                arxiv_id TEXT,
                title_zh TEXT NOT NULL,
                title_en TEXT NOT NULL,
                summary_zh TEXT NOT NULL,
                summary_en TEXT NOT NULL,
                authors_json TEXT NOT NULL,
                org TEXT,
                date TEXT,
                venue TEXT,
                category TEXT,
                url TEXT,
                github_url TEXT,
                project_url TEXT,
                code_status TEXT,
                cover_image TEXT,
                first_image TEXT,
                tags_json TEXT NOT NULL,
                highlights_json TEXT,
                detail_html_zh TEXT,
                detail_html_en TEXT,
                views INTEGER NOT NULL DEFAULT 120,
                published INTEGER NOT NULL DEFAULT 1
            );

            CREATE TABLE IF NOT EXISTS articles (
                id TEXT PRIMARY KEY,
                title_zh TEXT NOT NULL,
                title_en TEXT NOT NULL,
                summary_zh TEXT NOT NULL,
                summary_en TEXT NOT NULL,
                author TEXT,
                source_name TEXT,
                source_url TEXT,
                date TEXT,
                category TEXT,
                tags_json TEXT NOT NULL,
                reading_minutes INTEGER NOT NULL DEFAULT 8,
                body_zh TEXT NOT NULL,
                body_en TEXT NOT NULL,
                views INTEGER NOT NULL DEFAULT 85
            );

            CREATE TABLE IF NOT EXISTS radar_items (
                id TEXT PRIMARY KEY,
                content_type TEXT NOT NULL,
                source TEXT NOT NULL,
                tier TEXT NOT NULL,
                modality TEXT,
                url TEXT UNIQUE NOT NULL,
                title_zh TEXT NOT NULL,
                title_en TEXT NOT NULL,
                summary_zh TEXT NOT NULL,
                summary_en TEXT NOT NULL,
                tags_json TEXT NOT NULL,
                metrics_json TEXT,
                scores_json TEXT NOT NULL,
                signals_json TEXT,
                published_at TEXT
            );

            CREATE TABLE IF NOT EXISTS content_queue_items (
                id TEXT PRIMARY KEY,
                content_type TEXT NOT NULL,
                status TEXT NOT NULL DEFAULT 'pending',
                tier TEXT DEFAULT 'P1',
                modality TEXT,
                source TEXT,
                url TEXT UNIQUE NOT NULL,
                title TEXT,
                title_en TEXT,
                summary TEXT,
                summary_en TEXT,
                tags_json TEXT,
                scores_json TEXT,
                signals_json TEXT,
                metrics_json TEXT,
                note TEXT,
                reject_reason TEXT,
                created_at TEXT,
                confirmed_at TEXT,
                done_at TEXT,
                rejected_at TEXT
            );

            CREATE TABLE IF NOT EXISTS consultations (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                organization TEXT,
                email TEXT NOT NULL,
                topic TEXT NOT NULL,
                budget_or_stage TEXT,
                message TEXT NOT NULL,
                reference_url TEXT,
                lang TEXT DEFAULT 'zh',
                status TEXT NOT NULL DEFAULT 'open',
                ip TEXT,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS waitlist_signups (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                product TEXT NOT NULL,
                email TEXT NOT NULL,
                lang TEXT,
                note TEXT,
                path TEXT,
                ip TEXT,
                notified_at TEXT,
                created_at TEXT NOT NULL,
                UNIQUE(product, email)
            );
            """
        )

        # Seed papers (preserve views)
        papers_file = d_dir / "papers.json"
        if papers_file.exists():
            pdata = json.loads(papers_file.read_text(encoding="utf-8"))
            for idx, p in enumerate(pdata.get("items", [])):
                default_views = 320 + (8 - (idx % 8)) * 47
                conn.execute(
                    """
                    INSERT INTO papers (
                        id, arxiv_id, title_zh, title_en, summary_zh, summary_en,
                        authors_json, org, date, venue, category, url, github_url, project_url,
                        code_status, cover_image, first_image, tags_json, highlights_json,
                        detail_html_zh, detail_html_en, views, published
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
                    ON CONFLICT(id) DO UPDATE SET
                        arxiv_id=excluded.arxiv_id,
                        title_zh=excluded.title_zh,
                        title_en=excluded.title_en,
                        summary_zh=excluded.summary_zh,
                        summary_en=excluded.summary_en,
                        authors_json=excluded.authors_json,
                        org=excluded.org,
                        date=excluded.date,
                        venue=excluded.venue,
                        category=excluded.category,
                        url=excluded.url,
                        github_url=excluded.github_url,
                        project_url=excluded.project_url,
                        code_status=excluded.code_status,
                        cover_image=excluded.cover_image,
                        first_image=excluded.first_image,
                        tags_json=excluded.tags_json,
                        highlights_json=excluded.highlights_json,
                        detail_html_zh=excluded.detail_html_zh,
                        detail_html_en=excluded.detail_html_en
                    """,
                    (
                        p["id"],
                        p.get("arxiv_id"),
                        p["title"]["zh"],
                        p["title"]["en"],
                        p["summary"]["zh"],
                        p["summary"]["en"],
                        json.dumps(p.get("authors", []), ensure_ascii=False),
                        p.get("org", ""),
                        p.get("date", ""),
                        p.get("venue", ""),
                        p.get("category", "world-model"),
                        p.get("url", ""),
                        p.get("github_url"),
                        p.get("project_url"),
                        p.get("code_status", "open-source"),
                        p.get("cover_image"),
                        p.get("first_image"),
                        json.dumps(p.get("tags", []), ensure_ascii=False),
                        json.dumps(p.get("highlights", {}), ensure_ascii=False),
                        p.get("detail_html_zh", ""),
                        p.get("detail_html_en", ""),
                        p.get("views", default_views),
                    ),
                )

        # Seed articles
        articles_file = d_dir / "articles.json"
        if articles_file.exists():
            adata = json.loads(articles_file.read_text(encoding="utf-8"))
            for idx, a in enumerate(adata.get("items", [])):
                conn.execute(
                    """
                    INSERT INTO articles (
                        id, title_zh, title_en, summary_zh, summary_en, author,
                        source_name, source_url, date, category, tags_json,
                        reading_minutes, body_zh, body_en, views
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    ON CONFLICT(id) DO UPDATE SET
                        title_zh=excluded.title_zh,
                        title_en=excluded.title_en,
                        summary_zh=excluded.summary_zh,
                        summary_en=excluded.summary_en,
                        body_zh=excluded.body_zh,
                        body_en=excluded.body_en,
                        tags_json=excluded.tags_json
                    """,
                    (
                        a["id"],
                        a["title"]["zh"],
                        a["title"]["en"],
                        a["summary"]["zh"],
                        a["summary"]["en"],
                        a.get("author", "VideoWorld Research"),
                        a.get("source_name", "VideoWorld"),
                        a.get("source_url", ""),
                        a.get("date", ""),
                        a.get("category", "world-model"),
                        json.dumps(a.get("tags", []), ensure_ascii=False),
                        a.get("reading_minutes", 9),
                        a["body_zh"],
                        a["body_en"],
                        210 + idx * 35,
                    ),
                )

        # Seed radar
        radar_file = d_dir / "radar.json"
        if radar_file.exists():
            rdata = json.loads(radar_file.read_text(encoding="utf-8"))
            for r in rdata.get("items", []):
                conn.execute(
                    """
                    INSERT INTO radar_items (
                        id, content_type, source, tier, modality, url,
                        title_zh, title_en, summary_zh, summary_en,
                        tags_json, metrics_json, scores_json, signals_json, published_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    ON CONFLICT(id) DO NOTHING
                    """,
                    (
                        r["id"],
                        r["content_type"],
                        r["source"],
                        r["tier"],
                        r.get("modality", ""),
                        r["url"],
                        r["title"]["zh"],
                        r["title"]["en"],
                        r["summary"]["zh"],
                        r["summary"]["en"],
                        json.dumps(r.get("tags", []), ensure_ascii=False),
                        json.dumps(r.get("metrics", {}), ensure_ascii=False),
                        json.dumps(r.get("scores", {}), ensure_ascii=False),
                        json.dumps(r.get("signals", {}), ensure_ascii=False),
                        r.get("published_at", ""),
                    ),
                )

        # Seed queue (never overwrite runtime status changes!)
        queue_file = d_dir / "queue.json"
        if queue_file.exists():
            qdata = json.loads(queue_file.read_text(encoding="utf-8"))
            for q in qdata.get("items", []):
                conn.execute(
                    """
                    INSERT INTO content_queue_items (
                        id, content_type, status, tier, modality, source, url,
                        title, title_en, summary, summary_en, tags_json,
                        scores_json, signals_json, metrics_json, reject_reason,
                        created_at, confirmed_at, done_at, rejected_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    ON CONFLICT(id) DO NOTHING
                    """,
                    (
                        q["id"],
                        q["content_type"],
                        q.get("status", "pending"),
                        q.get("tier", "P1"),
                        q.get("modality", ""),
                        q.get("source", ""),
                        q["url"],
                        q.get("title", ""),
                        q.get("title_en", ""),
                        q.get("summary", ""),
                        q.get("summary_en", ""),
                        json.dumps(q.get("tags", []), ensure_ascii=False),
                        json.dumps(q.get("scores", {}), ensure_ascii=False),
                        json.dumps(q.get("signals", {}), ensure_ascii=False),
                        json.dumps(q.get("metrics", {}), ensure_ascii=False),
                        q.get("reject_reason"),
                        q.get("created_at"),
                        q.get("confirmed_at"),
                        q.get("done_at"),
                        q.get("rejected_at"),
                    ),
                )

        conn.commit()
    finally:
        conn.close()


def _format_paper_row(row: sqlite3.Row, include_detail: bool = False, lang: str = "zh") -> dict[str, Any]:
    out: dict[str, Any] = {
        "id": row["id"],
        "arxiv_id": row["arxiv_id"],
        "title": {"zh": row["title_zh"], "en": row["title_en"]},
        "summary": {"zh": row["summary_zh"], "en": row["summary_en"]},
        "authors": json.loads(row["authors_json"] or "[]"),
        "org": row["org"],
        "date": row["date"],
        "venue": row["venue"],
        "category": row["category"],
        "url": row["url"],
        "github_url": row["github_url"],
        "project_url": row["project_url"],
        "code_status": row["code_status"],
        "cover_image": row["cover_image"],
        "first_image": row["first_image"],
        "tags": json.loads(row["tags_json"] or "[]"),
        "highlights": json.loads(row["highlights_json"] or "{}"),
        "views": row["views"],
    }
    if include_detail:
        out["detail_html"] = row["detail_html_en"] if lang == "en" else row["detail_html_zh"]
        out["detail_html_zh"] = row["detail_html_zh"]
        out["detail_html_en"] = row["detail_html_en"]
    return out


def list_papers(
    db_path: Path | None = None,
    page: int = 1,
    page_size: int = 20,
    tag: str | None = None,
    category: str | None = None,
) -> dict[str, Any]:
    conn = get_conn(db_path)
    try:
        rows = conn.execute("SELECT * FROM papers WHERE published=1 ORDER BY date DESC").fetchall()
        items = [_format_paper_row(r, include_detail=False) for r in rows]
        if category and category != "all":
            items = [it for it in items if it["category"] == category]
        if tag:
            tl = tag.lower()
            items = [it for it in items if any(t.lower() == tl for t in it["tags"])]
        total = len(items)
        start = (max(1, page) - 1) * page_size
        paged = items[start : start + page_size]
        return {
            "items": paged,
            "total": total,
            "page": page,
            "page_size": page_size,
            "total_pages": max(1, math.ceil(total / page_size)),
        }
    finally:
        conn.close()


def get_paper(paper_id: str, lang: str = "zh", meta_only: bool = False, db_path: Path | None = None) -> dict[str, Any] | None:
    conn = get_conn(db_path)
    try:
        row = conn.execute("SELECT * FROM papers WHERE id=?", (paper_id,)).fetchone()
        if not row:
            return None
        if not meta_only:
            conn.execute("UPDATE papers SET views = views + 1 WHERE id=?", (paper_id,))
            conn.commit()
            row = conn.execute("SELECT * FROM papers WHERE id=?", (paper_id,)).fetchone()
        return _format_paper_row(row, include_detail=not meta_only, lang=lang)
    finally:
        conn.close()


def list_articles(db_path: Path | None = None, category: str | None = None) -> dict[str, Any]:
    conn = get_conn(db_path)
    try:
        rows = conn.execute("SELECT * FROM articles ORDER BY date DESC").fetchall()
        items = [
            {
                "id": r["id"],
                "title": {"zh": r["title_zh"], "en": r["title_en"]},
                "summary": {"zh": r["summary_zh"], "en": r["summary_en"]},
                "author": r["author"],
                "source_name": r["source_name"],
                "source_url": r["source_url"],
                "date": r["date"],
                "category": r["category"],
                "tags": json.loads(r["tags_json"] or "[]"),
                "reading_minutes": r["reading_minutes"],
                "views": r["views"],
            }
            for r in rows
        ]
        if category and category != "all":
            items = [x for x in items if x["category"] == category]
        return {"items": items, "total": len(items)}
    finally:
        conn.close()


def get_article(article_id: str, lang: str = "zh", meta_only: bool = False, db_path: Path | None = None) -> dict[str, Any] | None:
    conn = get_conn(db_path)
    try:
        r = conn.execute("SELECT * FROM articles WHERE id=?", (article_id,)).fetchone()
        if not r:
            return None
        if not meta_only:
            conn.execute("UPDATE articles SET views = views + 1 WHERE id=?", (article_id,))
            conn.commit()
            r = conn.execute("SELECT * FROM articles WHERE id=?", (article_id,)).fetchone()
        return {
            "id": r["id"],
            "title": {"zh": r["title_zh"], "en": r["title_en"]},
            "summary": {"zh": r["summary_zh"], "en": r["summary_en"]},
            "author": r["author"],
            "source_name": r["source_name"],
            "source_url": r["source_url"],
            "date": r["date"],
            "category": r["category"],
            "tags": json.loads(r["tags_json"] or "[]"),
            "reading_minutes": r["reading_minutes"],
            "views": r["views"],
            "body_html": "" if meta_only else (r["body_en"] if lang == "en" else r["body_zh"]),
            "body_zh": "" if meta_only else r["body_zh"],
            "body_en": "" if meta_only else r["body_en"],
        }
    finally:
        conn.close()


def list_radar(
    db_path: Path | None = None,
    tier: str | None = None,
    source: str | None = None,
    modality: str | None = None,
) -> dict[str, Any]:
    conn = get_conn(db_path)
    try:
        rows = conn.execute("SELECT * FROM radar_items").fetchall()
        items = [
            {
                "id": r["id"],
                "content_type": r["content_type"],
                "source": r["source"],
                "tier": r["tier"],
                "modality": r["modality"],
                "url": r["url"],
                "title": {"zh": r["title_zh"], "en": r["title_en"]},
                "summary": {"zh": r["summary_zh"], "en": r["summary_en"]},
                "tags": json.loads(r["tags_json"] or "[]"),
                "metrics": json.loads(r["metrics_json"] or "{}"),
                "scores": json.loads(r["scores_json"] or "{}"),
                "signals": json.loads(r["signals_json"] or "{}"),
                "published_at": r["published_at"],
            }
            for r in rows
        ]
        if tier and tier != "all":
            items = [x for x in items if x["tier"] == tier]
        if source and source != "all":
            items = [x for x in items if x["source"] == source]
        if modality and modality != "all":
            items = [x for x in items if x["modality"] == modality]
        items.sort(key=lambda x: (0 if x["tier"] == "P0" else 1, -(x["scores"].get("total") or 0)))
        return {"items": items, "total": len(items)}
    finally:
        conn.close()


def list_queue(status: str = "pending", db_path: Path | None = None) -> dict[str, Any]:
    conn = get_conn(db_path)
    try:
        counts = {}
        for st in ("pending", "confirmed", "done", "rejected"):
            c = conn.execute("SELECT COUNT(*) FROM content_queue_items WHERE status=?", (st,)).fetchone()[0]
            counts[st] = int(c)
        rows = conn.execute(
            "SELECT * FROM content_queue_items WHERE status=? ORDER BY created_at DESC",
            (status,),
        ).fetchall()
        items = [
            {
                "id": r["id"],
                "content_type": r["content_type"],
                "status": r["status"],
                "tier": r["tier"],
                "modality": r["modality"],
                "source": r["source"],
                "url": r["url"],
                "title": r["title"],
                "title_en": r["title_en"],
                "summary": r["summary"],
                "summary_en": r["summary_en"],
                "tags": json.loads(r["tags_json"] or "[]"),
                "scores": json.loads(r["scores_json"] or "{}"),
                "signals": json.loads(r["signals_json"] or "{}"),
                "metrics": json.loads(r["metrics_json"] or "{}"),
                "note": r["note"],
                "reject_reason": r["reject_reason"],
                "created_at": r["created_at"],
                "confirmed_at": r["confirmed_at"],
                "done_at": r["done_at"],
                "rejected_at": r["rejected_at"],
            }
            for r in rows
        ]
        items.sort(key=lambda x: -(x["scores"].get("total") or 0))
        return {"items": items, "counts": counts}
    finally:
        conn.close()


def update_queue_status(
    item_id: str,
    action: str,
    reason: str | None = None,
    db_path: Path | None = None,
) -> dict[str, Any] | None:
    conn = get_conn(db_path)
    try:
        row = conn.execute("SELECT id FROM content_queue_items WHERE id=?", (item_id,)).fetchone()
        if not row:
            return None
        now = utcnow_iso()
        if action == "confirm":
            conn.execute(
                "UPDATE content_queue_items SET status='confirmed', confirmed_at=? WHERE id=?",
                (now, item_id),
            )
        elif action == "done":
            conn.execute(
                "UPDATE content_queue_items SET status='done', done_at=? WHERE id=?",
                (now, item_id),
            )
        elif action == "reject":
            conn.execute(
                "UPDATE content_queue_items SET status='rejected', rejected_at=?, reject_reason=? WHERE id=?",
                (now, reason or "人工分诊驳回", item_id),
            )
        else:
            return None
        conn.commit()
        return {"ok": True, "id": item_id, "action": action}
    finally:
        conn.close()


def submit_candidate_to_queue(
    url: str,
    title: str,
    description: str = "",
    note: str = "",
    db_path: Path | None = None,
) -> dict[str, Any]:
    from scripts.daily_cron.triage_candidates import triage_one

    url_clean = url.strip()
    source = "paper"
    if "github.com" in url_clean.lower():
        source = "github"
    elif "huggingface.co" in url_clean.lower():
        source = "hf"
    elif "x.com" in url_clean.lower() or "twitter.com" in url_clean.lower() or "youtube.com" in url_clean.lower():
        source = "x_channel"
    elif "arxiv.org" not in url_clean.lower():
        source = "blog"

    triaged = triage_one(
        {
            "url": url_clean,
            "source": source,
            "title": title.strip() or url_clean,
            "description": description.strip(),
            "published_at": utcnow_iso(),
        }
    )
    qid = f"q-{triaged['id']}"
    conn = get_conn(db_path)
    try:
        existing = conn.execute("SELECT id, status FROM content_queue_items WHERE url=?", (url_clean,)).fetchone()
        if existing:
            return {"ok": True, "status": "already", "queue_id": existing["id"], "triage": triaged}
        conn.execute(
            """
            INSERT INTO content_queue_items (
                id, content_type, status, tier, modality, source, url,
                title, title_en, summary, summary_en, tags_json,
                scores_json, signals_json, metrics_json, note, created_at
            ) VALUES (?, ?, 'pending', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                qid,
                triaged["content_type"],
                triaged["tier"],
                triaged["modality"],
                triaged["source"],
                url_clean,
                triaged["title"]["zh"],
                triaged["title"]["en"],
                triaged["summary"]["zh"],
                triaged["summary"]["en"],
                json.dumps(triaged["tags"], ensure_ascii=False),
                json.dumps(triaged["scores"], ensure_ascii=False),
                json.dumps(triaged["signals"], ensure_ascii=False),
                json.dumps(triaged["metrics"], ensure_ascii=False),
                note.strip() or None,
                utcnow_iso(),
            ),
        )
        conn.commit()
        return {"ok": True, "status": "added", "queue_id": qid, "triage": triaged}
    finally:
        conn.close()


def create_consultation(
    payload: dict[str, Any],
    ip: str = "127.0.0.1",
    db_path: Path | None = None,
) -> dict[str, Any]:
    cid = f"consult-{uuid.uuid4().hex[:10]}"
    now = utcnow_iso()
    conn = get_conn(db_path)
    try:
        conn.execute(
            """
            INSERT INTO consultations (
                id, name, organization, email, topic, budget_or_stage,
                message, reference_url, lang, status, ip, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'open', ?, ?)
            """,
            (
                cid,
                payload["name"],
                payload.get("organization"),
                payload["email"],
                payload["topic"],
                payload.get("budget_or_stage"),
                payload["message"],
                payload.get("reference_url"),
                payload.get("lang", "zh"),
                ip,
                now,
            ),
        )
        conn.commit()
        total = conn.execute("SELECT COUNT(*) FROM consultations").fetchone()[0]
        return {"ok": True, "id": cid, "created_at": now, "total_consultations": int(total)}
    finally:
        conn.close()


def list_consultations(limit: int = 100, db_path: Path | None = None) -> dict[str, Any]:
    conn = get_conn(db_path)
    try:
        rows = conn.execute(
            "SELECT id, name, organization, email, topic, budget_or_stage, message, reference_url, lang, status, created_at "
            "FROM consultations ORDER BY created_at DESC LIMIT ?",
            (limit,),
        ).fetchall()
        return {"total": len(rows), "items": [dict(r) for r in rows]}
    finally:
        conn.close()


def add_waitlist_signup(
    product: str,
    email: str,
    lang: str | None = None,
    note: str | None = None,
    path: str | None = None,
    ip: str = "127.0.0.1",
    db_path: Path | None = None,
) -> dict[str, Any]:
    conn = get_conn(db_path)
    try:
        existing = conn.execute(
            "SELECT id FROM waitlist_signups WHERE product=? AND email=?",
            (product, email),
        ).fetchone()
        if existing:
            total = conn.execute("SELECT COUNT(*) FROM waitlist_signups WHERE product=?", (product,)).fetchone()[0]
            return {"ok": True, "status": "already", "position": int(total)}
        conn.execute(
            """
            INSERT INTO waitlist_signups (product, email, lang, note, path, ip, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            """,
            (product, email, lang, note, path, ip, utcnow_iso()),
        )
        conn.commit()
        total = conn.execute("SELECT COUNT(*) FROM waitlist_signups WHERE product=?", (product,)).fetchone()[0]
        return {"ok": True, "status": "added", "position": int(total)}
    finally:
        conn.close()


def _tokenize(text: str) -> list[str]:
    tl = text.lower()
    latin = re.findall(r"[a-z0-9_.\-+]{2,}", tl)
    cjk_chars = re.findall(r"[\u4e00-\u9fff]", tl)
    cjk_bigrams = [cjk_chars[i] + cjk_chars[i + 1] for i in range(len(cjk_chars) - 1)]
    return latin + cjk_chars + cjk_bigrams


def hybrid_search(
    query: str,
    lang: str = "zh",
    mode: str = "full",
    limit: int = 24,
    db_path: Path | None = None,
) -> list[dict[str, Any]]:
    q = (query or "").strip()
    if not q:
        return []

    conn = get_conn(db_path)
    try:
        docs: list[dict[str, Any]] = []
        for r in conn.execute("SELECT * FROM papers WHERE published=1").fetchall():
            tags = json.loads(r["tags_json"] or "[]")
            docs.append({
                "type": "paper",
                "id": r["id"],
                "title": {"zh": r["title_zh"], "en": r["title_en"]},
                "summary": {"zh": r["summary_zh"], "en": r["summary_en"]},
                "tags": tags,
                "category": r["category"],
                "url": f"/{lang}/papers/{r['id']}",
                "blob": f"{r['title_zh']} {r['title_en']} {r['summary_zh']} {r['summary_en']} {' '.join(tags)} {r['org'] or ''} {r['arxiv_id'] or ''}",
            })
        for r in conn.execute("SELECT * FROM articles").fetchall():
            tags = json.loads(r["tags_json"] or "[]")
            docs.append({
                "type": "article",
                "id": r["id"],
                "title": {"zh": r["title_zh"], "en": r["title_en"]},
                "summary": {"zh": r["summary_zh"], "en": r["summary_en"]},
                "tags": tags,
                "category": r["category"],
                "url": f"/{lang}/news/{r['id']}",
                "blob": f"{r['title_zh']} {r['title_en']} {r['summary_zh']} {r['summary_en']} {' '.join(tags)}",
            })
        for r in conn.execute("SELECT * FROM radar_items").fetchall():
            tags = json.loads(r["tags_json"] or "[]")
            docs.append({
                "type": "radar",
                "id": r["id"],
                "title": {"zh": r["title_zh"], "en": r["title_en"]},
                "summary": {"zh": r["summary_zh"], "en": r["summary_en"]},
                "tags": tags,
                "category": r["modality"],
                "url": r["url"],
                "blob": f"{r['title_zh']} {r['title_en']} {r['summary_zh']} {r['summary_en']} {' '.join(tags)} {r['source']}",
            })
    finally:
        conn.close()

    if not docs:
        return []

    q_tokens = _tokenize(q)
    if not q_tokens:
        return []

    # 1. BM25 Lexical Ranking
    doc_tokens = [_tokenize(d["blob"]) for d in docs]
    avgdl = sum(len(dt) for dt in doc_tokens) / max(1, len(doc_tokens))
    df: Counter[str] = Counter()
    for dt in doc_tokens:
        for tok in set(dt):
            df[tok] += 1
    n_docs = len(docs)
    k1, b = 1.5, 0.75

    bm25_scores: list[tuple[int, float]] = []
    ql = q.lower()
    for idx, dt in enumerate(doc_tokens):
        tf = Counter(dt)
        score = 0.0
        dl = len(dt)
        for qt in q_tokens:
            if tf[qt] == 0:
                continue
            idf = math.log(1.0 + (n_docs - df[qt] + 0.5) / (df[qt] + 0.5))
            score += idf * (tf[qt] * (k1 + 1.0)) / (tf[qt] + k1 * (1.0 - b + b * dl / max(1.0, avgdl)))
        if ql in docs[idx]["blob"].lower():
            score += 4.5
        if docs[idx]["type"] == "paper":
            score *= 1.25
        if score > 0:
            bm25_scores.append((idx, score))
    bm25_scores.sort(key=lambda x: -x[1])

    if mode == "fast":
        return [
            {k: v for k, v in {**docs[idx], "score": round(sc, 3)}.items() if k != "blob"}
            for idx, sc in bm25_scores[:limit]
        ]

    # 2. Semantic Concept Alias Expansion + RRF Fusion (k=60)
    expanded_terms: set[str] = set()
    for canonical, syns in SEMANTIC_ALIASES.items():
        group = [canonical] + syns
        if any(term in ql or ql in term for term in group):
            expanded_terms.update(group)

    sem_scores: list[tuple[int, float]] = []
    if expanded_terms:
        for idx, d in enumerate(docs):
            bl = d["blob"].lower()
            hits = sum(1 for term in expanded_terms if term in bl)
            if hits > 0:
                sem_scores.append((idx, float(hits)))
        sem_scores.sort(key=lambda x: -x[1])

    rrf_k = 60.0
    fused: Counter[int] = Counter()
    for rank, (idx, _) in enumerate(bm25_scores, 1):
        fused[idx] += 1.0 / (rrf_k + rank)
    for rank, (idx, _) in enumerate(sem_scores, 1):
        fused[idx] += 0.85 / (rrf_k + rank)

    ranked = sorted(fused.items(), key=lambda x: -x[1])[:limit]
    return [
        {k: v for k, v in {**docs[idx], "score": round(sc * 100, 3)}.items() if k != "blob"}
        for idx, sc in ranked
    ]


def get_stats(db_path: Path | None = None) -> dict[str, Any]:
    conn = get_conn(db_path)
    try:
        papers = conn.execute("SELECT COUNT(*) FROM papers WHERE published=1").fetchone()[0]
        articles = conn.execute("SELECT COUNT(*) FROM articles").fetchone()[0]
        radar = conn.execute("SELECT COUNT(*) FROM radar_items").fetchone()[0]
        p0_count = conn.execute("SELECT COUNT(*) FROM radar_items WHERE tier='P0'").fetchone()[0]
        queue_pending = conn.execute("SELECT COUNT(*) FROM content_queue_items WHERE status='pending'").fetchone()[0]
        consultations = conn.execute("SELECT COUNT(*) FROM consultations").fetchone()[0]
        waitlist = conn.execute("SELECT COUNT(*) FROM waitlist_signups").fetchone()[0]
        return {
            "papers": int(papers),
            "articles": int(articles),
            "radar_total": int(radar),
            "radar_p0": int(p0_count),
            "queue_pending": int(queue_pending),
            "consultations": int(consultations),
            "waitlist": int(waitlist),
        }
    finally:
        conn.close()
