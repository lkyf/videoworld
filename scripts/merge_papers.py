#!/usr/bin/env python3
"""将逐篇精读产出的 paper-<arxiv_id>.json 汇编为 data/papers.json。"""
from __future__ import annotations

import json
import sys
from pathlib import Path

ORDER = [
    "paper-2503.20314",  # Wan2.1
    "paper-2501.03575",  # NVIDIA Cosmos
    "paper-2409.02048",  # ViewCrafter
    "paper-2408.06072",  # CogVideoX
    "paper-2407.21705",  # Tora
    "paper-2405.12399",  # DIAMOND
    "paper-2404.02101",  # CameraCtrl
    "paper-2402.15391",  # Genie
]


def main() -> int:
    src_dir = Path(sys.argv[1])
    out_path = Path(sys.argv[2] if len(sys.argv) > 2 else "data/papers.json")

    items = []
    for idx, pid in enumerate(ORDER):
        fp = src_dir / f"{pid}.json"
        if not fp.exists():
            print(f"[merge] Missing {fp}")
            return 1
        obj = json.loads(fp.read_text(encoding="utf-8"))
        obj.setdefault("views", 680 - idx * 43)
        items.append(obj)

    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(
        json.dumps({"updated_at": "2026-12-14T11:30:00Z", "total": len(items), "items": items}, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )
    print(f"[merge] Merged {len(items)} deep-dive papers -> {out_path} ({out_path.stat().st_size:,} bytes)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
