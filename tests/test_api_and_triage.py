"""VideoWorld 后端 API、多源分诊打分与混合检索单元测试。"""
from __future__ import annotations

import json
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app import store
from app.main import _rate_buckets, app
from scripts.daily_cron.triage_candidates import triage_one


@pytest.fixture()
def isolated_client(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    data_dir = tmp_path / "data"
    data_dir.mkdir()
    sample_papers = {
        "items": [
            {
                "id": "paper-2404.02101",
                "arxiv_id": "2404.02101",
                "title": {"zh": "CameraCtrl：视频扩散相机姿态控制", "en": "CameraCtrl: Enabling Camera Control for Video Diffusion Models"},
                "summary": {"zh": "采用 Plücker 射线嵌入实现精准相机轨迹控制。", "en": "Precise camera pose control via Plucker ray embeddings."},
                "authors": ["Hao He", "Yinghao Xu"],
                "org": "CUHK / Stanford",
                "date": "2024-04-02",
                "venue": "ICLR 2025",
                "category": "camera-control",
                "url": "https://arxiv.org/abs/2404.02101",
                "github_url": "https://github.com/hehao13/CameraCtrl",
                "code_status": "open-source",
                "tags": ["Camera Control", "Plucker Embedding", "Video Diffusion", "相机控制"],
                "detail_html_zh": "<h2>方法</h2><p>Plücker 嵌入细节。</p>",
                "detail_html_en": "<h2>Method</h2><p>Plucker embedding details.</p>",
            }
        ]
    }
    sample_articles = {
        "items": [
            {
                "id": "news-1",
                "title": {"zh": "交互式世界模型综述", "en": "Interactive World Models Review"},
                "summary": {"zh": "从 Genie 到实时仿真。", "en": "From Genie to real-time simulation."},
                "date": "2026-11-28",
                "category": "interactive-world-model",
                "tags": ["Interactive World Model", "Genie", "交互式世界模型"],
                "body_zh": "<p>中文正文</p>",
                "body_en": "<p>English body</p>",
            }
        ]
    }
    (data_dir / "papers.json").write_text(json.dumps(sample_papers, ensure_ascii=False), encoding="utf-8")
    (data_dir / "articles.json").write_text(json.dumps(sample_articles, ensure_ascii=False), encoding="utf-8")
    (data_dir / "radar.json").write_text(json.dumps({"items": []}, ensure_ascii=False), encoding="utf-8")
    (data_dir / "queue.json").write_text(json.dumps({"items": []}, ensure_ascii=False), encoding="utf-8")

    db_path = tmp_path / "test_videoworld.db"
    monkeypatch.setattr(store, "DATA_DIR", data_dir)
    monkeypatch.setattr(store, "DB_PATH", db_path)
    _rate_buckets.clear()
    with TestClient(app) as client:
        yield client


def test_papers_meta_does_not_double_count_views(isolated_client: TestClient):
    r_meta = isolated_client.get("/api/papers/paper-2404.02101?lang=zh&meta=true")
    assert r_meta.status_code == 200
    views_before = r_meta.json()["views"]
    assert "detail_html" not in r_meta.json()

    r_full = isolated_client.get("/api/papers/paper-2404.02101?lang=en")
    assert r_full.status_code == 200
    assert r_full.json()["views"] == views_before + 1
    assert "Plucker embedding details" in r_full.json()["detail_html"]
    assert r_full.headers.get("cache-control") == "no-store"


def test_queue_submission_and_state_machine(isolated_client: TestClient):
    sub = isolated_client.post(
        "/api/queue/submit",
        json={
            "url": "https://github.com/nvidia-cosmos/cosmos-predict1",
            "title": "nvidia-cosmos/cosmos-predict1",
            "description": "Cosmos World Foundation Model for Physical AI video generation",
        },
    )
    assert sub.status_code == 200
    data = sub.json()
    assert data["status"] == "added"
    qid = data["queue_id"]
    assert data["triage"]["tier"] == "P0"

    q_pending = isolated_client.get("/api/queue?status=pending").json()
    assert q_pending["counts"]["pending"] == 1

    act = isolated_client.post(f"/api/queue/{qid}/confirm")
    assert act.status_code == 200
    q_conf = isolated_client.get("/api/queue?status=confirmed").json()
    assert q_conf["counts"]["confirmed"] == 1


def test_consultation_and_waitlist_validation(isolated_client: TestClient):
    bad = isolated_client.post(
        "/api/waitlist",
        json={"product": "videoworld-weekly", "email": "not-an-email"},
    )
    assert bad.status_code == 422

    ok1 = isolated_client.post(
        "/api/waitlist",
        json={"product": "videoworld-weekly", "email": "Researcher@Example.com", "lang": "en"},
    )
    assert ok1.status_code == 200
    assert ok1.json() == {"ok": True, "status": "added", "position": 1}

    ok2 = isolated_client.post(
        "/api/waitlist",
        json={"product": "videoworld-weekly", "email": "researcher@example.com", "lang": "en"},
    )
    assert ok2.status_code == 200
    assert ok2.json()["status"] == "already"

    c_resp = isolated_client.post(
        "/api/consultations",
        json={
            "name": "Dr. Lin",
            "organization": "Spatial Lab",
            "email": "lin@spatiallab.ai",
            "topic": "camera-3d-control",
            "message": "Need architectural advice on Plucker ray injection into 14B Flow-Matching Video DiT.",
        },
    )
    assert c_resp.status_code == 200
    assert c_resp.json()["ok"] is True

    listed = isolated_client.get("/api/consultations").json()
    assert listed["total"] == 1
    assert listed["items"][0]["topic"] == "camera-3d-control"


def test_hybrid_search_bilingual_and_semantic_expansion(isolated_client: TestClient):
    # Querying Chinese '运镜控制' expands via SEMANTIC_ALIASES to hit CameraCtrl
    res = isolated_client.get("/api/search?q=运镜控制&lang=zh&mode=full").json()
    ids = [r["id"] for r in res["results"]]
    assert "paper-2404.02101" in ids


def test_triage_canonical_english_tags_first():
    item = triage_one(
        {
            "url": "https://arxiv.org/abs/2501.03575",
            "source": "paper",
            "title": "Cosmos World Foundation Model for Camera Control and 3D Consistent Video",
            "description": "World simulator with causal video tokenizer and diffusion transformer",
            "authors": ["NVIDIA"],
        }
    )
    tags = item["tags"]
    assert len(tags) >= 3
    # Verify all English tags precede any CJK alias
    seen_cjk = False
    for t in tags:
        has_cjk = any("\u4e00" <= ch <= "\u9fff" for ch in t)
        if has_cjk:
            seen_cjk = True
        else:
            assert not seen_cjk, f"English tag {t} appeared after Chinese tag in {tags}"
