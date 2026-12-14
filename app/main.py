"""VideoWorld FastAPI 主入口 — 论文深度解读、多源资讯雷达、分诊队列、研究咨询与情报订阅 API。"""
from __future__ import annotations

import re
import time
from collections import defaultdict, deque
from contextlib import asynccontextmanager
from typing import Optional

from fastapi import FastAPI, HTTPException, Query, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import PlainTextResponse, Response
from pydantic import BaseModel, Field

from .store import (
    add_waitlist_signup,
    create_consultation,
    get_article,
    get_paper,
    get_stats,
    hybrid_search,
    init_and_seed_db,
    list_articles,
    list_consultations,
    list_papers,
    list_queue,
    list_radar,
    submit_candidate_to_queue,
    update_queue_status,
)

SITE_URL = "https://lkyf.github.io/videoworld"
EMAIL_MAX_LEN = 254
_EMAIL_RE = re.compile(r"^[^@\s,;:<>()\[\]]+@[^@\s,;:<>()\[\]]+\.[^@\s,;:<>()\[\]]+$")

ALLOWED_PRODUCTS = {"videoworld-weekly", "videoworld-api"}
ALLOWED_TOPICS = {
    "camera-3d-control",
    "trajectory-motion-control",
    "interactive-world-model",
    "physical-ai-simulation",
    "paper-deep-dive-request",
    "enterprise-collaboration",
}

_RATE_LIMIT = 8
_RATE_WINDOW_SEC = 600
_rate_buckets: dict[str, deque[float]] = defaultdict(deque)


def _check_rate_limit(ip: str) -> bool:
    now = time.monotonic()
    bucket = _rate_buckets[ip]
    while bucket and now - bucket[0] > _RATE_WINDOW_SEC:
        bucket.popleft()
    if len(bucket) >= _RATE_LIMIT:
        return True
    bucket.append(now)
    return False


def _normalize_email(raw: str) -> str:
    email = (raw or "").strip().lower()
    if len(email) > EMAIL_MAX_LEN or not _EMAIL_RE.match(email):
        raise HTTPException(status_code=422, detail="Invalid email format")
    return email


def _client_ip(request: Request) -> str:
    xff = request.headers.get("x-forwarded-for")
    if xff:
        return xff.split(",")[0].strip()
    return request.client.host if request.client else "127.0.0.1"


@asynccontextmanager
async def lifespan(_app: FastAPI):
    init_and_seed_db()
    yield


app = FastAPI(
    title="VideoWorld API",
    description="Controllable Video Generation & World Models — Deep Paper Interpretations & Multi-Source Intelligence Hub",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def api_no_store_middleware(request: Request, call_next):
    response = await call_next(request)
    if request.url.path.startswith("/api/"):
        response.headers["Cache-Control"] = "no-store"
    return response


class WaitlistPayload(BaseModel):
    product: str = Field(default="videoworld-weekly", max_length=64)
    email: str = Field(max_length=320)
    lang: Optional[str] = Field(default="zh", max_length=8)
    note: Optional[str] = Field(default=None, max_length=1000)
    path: Optional[str] = Field(default=None, max_length=512)


class ConsultationPayload(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    organization: Optional[str] = Field(default=None, max_length=160)
    email: str = Field(max_length=320)
    topic: str = Field(max_length=64)
    budget_or_stage: Optional[str] = Field(default=None, max_length=120)
    message: str = Field(min_length=10, max_length=4000)
    reference_url: Optional[str] = Field(default=None, max_length=1024)
    lang: Optional[str] = Field(default="zh", max_length=8)


class QueueSubmitPayload(BaseModel):
    url: str = Field(min_length=8, max_length=1024)
    title: str = Field(default="", max_length=300)
    description: str = Field(default="", max_length=2000)
    note: str = Field(default="", max_length=500)


class QueueRejectPayload(BaseModel):
    reason: Optional[str] = Field(default="", max_length=500)


class BatchConfirmPayload(BaseModel):
    ids: list[str]


@app.get("/api/stats")
def api_stats():
    return get_stats()


@app.get("/api/papers")
def api_list_papers(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    tag: Optional[str] = None,
    category: Optional[str] = None,
):
    return list_papers(page=page, page_size=page_size, tag=tag, category=category)


@app.get("/api/papers/{paper_id}")
def api_get_paper(
    paper_id: str,
    lang: str = Query(default="zh"),
    meta: bool = Query(default=False),
):
    item = get_paper(paper_id, lang=lang, meta_only=meta)
    if not item:
        raise HTTPException(status_code=404, detail="Paper not found")
    return item


@app.get("/api/articles")
def api_list_articles(category: Optional[str] = None):
    return list_articles(category=category)


@app.get("/api/articles/{article_id}")
def api_get_article(
    article_id: str,
    lang: str = Query(default="zh"),
    meta: bool = Query(default=False),
):
    item = get_article(article_id, lang=lang, meta_only=meta)
    if not item:
        raise HTTPException(status_code=404, detail="Article not found")
    return item


@app.get("/api/radar")
def api_list_radar(
    tier: Optional[str] = None,
    source: Optional[str] = None,
    modality: Optional[str] = None,
):
    return list_radar(tier=tier, source=source, modality=modality)


@app.get("/api/queue")
def api_list_queue(status: str = Query(default="pending")):
    if status not in ("pending", "confirmed", "done", "rejected"):
        raise HTTPException(status_code=422, detail="Invalid status")
    return list_queue(status=status)


@app.post("/api/queue/submit")
def api_submit_queue(body: QueueSubmitPayload, request: Request):
    ip = _client_ip(request)
    if _check_rate_limit(ip):
        raise HTTPException(status_code=429, detail="Too many submissions, please try again later")
    if not body.url.startswith(("http://", "https://")):
        raise HTTPException(status_code=422, detail="URL must start with http:// or https://")
    return submit_candidate_to_queue(
        url=body.url,
        title=body.title,
        description=body.description,
        note=body.note,
    )


@app.post("/api/queue/batch-confirm")
def api_batch_confirm(body: BatchConfirmPayload):
    updated = 0
    for qid in body.ids:
        if update_queue_status(qid, "confirm"):
            updated += 1
    return {"ok": True, "updated": updated}


@app.post("/api/queue/{item_id}/{action}")
def api_act_queue(item_id: str, action: str, body: Optional[QueueRejectPayload] = None):
    if action not in ("confirm", "reject", "done"):
        raise HTTPException(status_code=422, detail="Invalid queue action")
    res = update_queue_status(item_id, action, reason=(body.reason if body else None))
    if not res:
        raise HTTPException(status_code=404, detail="Queue item not found")
    return res


@app.post("/api/consultations")
def api_create_consultation(body: ConsultationPayload, request: Request):
    ip = _client_ip(request)
    if _check_rate_limit(ip):
        raise HTTPException(status_code=429, detail="Too many attempts, please try later")
    topic = body.topic.strip().lower()
    if topic not in ALLOWED_TOPICS:
        raise HTTPException(status_code=422, detail=f"Unsupported consultation topic: {body.topic}")
    email = _normalize_email(body.email)
    return create_consultation(
        {
            "name": body.name.strip(),
            "organization": (body.organization or "").strip() or None,
            "email": email,
            "topic": topic,
            "budget_or_stage": (body.budget_or_stage or "").strip() or None,
            "message": body.message.strip(),
            "reference_url": (body.reference_url or "").strip() or None,
            "lang": (body.lang or "zh").strip().lower(),
        },
        ip=ip,
    )


@app.get("/api/consultations")
def api_list_consultations(limit: int = Query(default=50, ge=1, le=200)):
    return list_consultations(limit=limit)


@app.post("/api/waitlist")
def api_join_waitlist(body: WaitlistPayload, request: Request):
    product = (body.product or "").strip().lower()
    if product not in ALLOWED_PRODUCTS:
        raise HTTPException(status_code=422, detail=f"Unknown product: {body.product}")
    ip = _client_ip(request)
    if _check_rate_limit(ip):
        raise HTTPException(status_code=429, detail="Too many attempts, please try later")
    email = _normalize_email(body.email)
    return add_waitlist_signup(
        product=product,
        email=email,
        lang=(body.lang or "zh").strip().lower(),
        note=(body.note or "").strip() or None,
        path=(body.path or "").strip() or None,
        ip=ip,
    )


@app.get("/api/search")
def api_search(
    q: str = Query(default=""),
    lang: str = Query(default="zh"),
    mode: str = Query(default="full"),
    limit: int = Query(default=24, ge=1, le=50),
):
    return {"query": q, "mode": mode, "results": hybrid_search(q, lang=lang, mode=mode, limit=limit)}


@app.get("/llms.txt", response_class=PlainTextResponse)
def llms_txt():
    stats = get_stats()
    return (
        "# VideoWorld — Controllable Video Generation & World Models\n\n"
        "> Bilingual (Chinese & English) deep paper interpretation and multi-source intelligence platform "
        "dedicated to Controllable Video Generation (Camera Pose, Motion Trajectory, 3D Geometry) "
        "and Interactive / Physical World Models.\n\n"
        f"- Canonical Site: {SITE_URL}\n"
        f"- Deep-Dive Papers ({stats['papers']}): {SITE_URL}/en/papers (Chinese: {SITE_URL}/zh/papers)\n"
        f"- Technical Synthesis Articles ({stats['articles']}): {SITE_URL}/en/news\n"
        f"- Multi-Source Intelligence Radar ({stats['radar_total']}): {SITE_URL}/en/radar\n"
        f"- Paradigm Evolution Lineage: {SITE_URL}/en/lineage\n"
        f"- Triage Workbench & Consultation Intake: {SITE_URL}/en/queue | {SITE_URL}/en/consult\n"
    )


@app.get("/robots.txt", response_class=PlainTextResponse)
def robots_txt():
    return f"User-agent: *\nAllow: /\nSitemap: {SITE_URL}/sitemap.xml\n"


@app.get("/sitemap.xml")
def sitemap_xml():
    papers = list_papers(page=1, page_size=100)["items"]
    articles = list_articles()["items"]
    urls: list[str] = []
    for lang in ("zh", "en"):
        for route in ("", "/papers", "/radar", "/news", "/lineage", "/queue", "/consult"):
            urls.append(f"{SITE_URL}/{lang}{route}")
        for p in papers:
            urls.append(f"{SITE_URL}/{lang}/papers/{p['id']}")
        for a in articles:
            urls.append(f"{SITE_URL}/{lang}/news/{a['id']}")
    body = (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
        + "\n".join(f"  <url><loc>{u}</loc></url>" for u in urls)
        + "\n</urlset>\n"
    )
    return Response(content=body, media_type="application/xml")
