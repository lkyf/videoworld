"""真实全量语料端到端回归测试 — 验证 8 篇精读论文、6 篇专题深读、五源雷达与混合检索在真实数据下 100% 正常。"""
from __future__ import annotations

from pathlib import Path

from fastapi.testclient import TestClient

from app import store
from app.main import app


def test_real_corpus_boot_and_endpoints(tmp_path: Path, monkeypatch):
    real_data_dir = Path(__file__).resolve().parent.parent / "data"
    monkeypatch.setattr(store, "DATA_DIR", real_data_dir)
    monkeypatch.setattr(store, "DB_PATH", tmp_path / "real_corpus.db")

    with TestClient(app) as client:
        stats = client.get("/api/stats").json()
        assert stats["papers"] >= 9
        assert stats["articles"] >= 7
        assert stats["radar_total"] >= 50

        papers = client.get("/api/papers").json()
        assert papers["total"] == stats["papers"]

        for pid in [
            "paper-2612.26709",
            "paper-2503.20314",
            "paper-2501.03575",
            "paper-2409.02048",
            "paper-2408.06072",
            "paper-2407.21705",
            "paper-2405.12399",
            "paper-2404.02101",
            "paper-2402.15391",
        ]:
            p_zh = client.get(f"/api/papers/{pid}?lang=zh").json()
            p_en = client.get(f"/api/papers/{pid}?lang=en").json()
            assert len(p_zh["detail_html"]) > 15000
            assert len(p_en["detail_html"]) > 15000

        s_cam = client.get("/api/search?q=Plucker&lang=en").json()
        assert any(r["id"] == "paper-2404.02101" for r in s_cam["results"])

        s_aura = client.get("/api/search?q=AuraWorld&lang=en").json()
        assert any(r["id"] == "paper-2612.26709" for r in s_aura["results"])

        llms = client.get("/llms.txt")
        assert llms.status_code == 200
        assert "VideoWorld" in llms.text

        sm = client.get("/sitemap.xml")
        assert sm.status_code == 200
        assert "paper-2501.03575" in sm.text
        assert "paper-2612.26709" in sm.text
        assert "news-roblox-reality-first-player-preview" in sm.text
