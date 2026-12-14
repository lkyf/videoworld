#!/usr/bin/env python3
"""VideoWorld 论文深度解读质量门禁审计器 (Round 6 Quality Inspector)。

严格对齐 RobotWorld AGENTS.md & paper-detail-generator 硬标准:
  1. 字数门禁: detail_html_zh 纯正文有效字符数 >= 4000; detail_html_en 纯英文词数 >= 4000
  2. 段落门禁: 中英文各自 <p> 段落数 >= 20
  3. 公式门禁: 中英文各自 KaTeX 公式数 >= 5，且公式内不得含未转义裸 '<'
  4. 原图门禁: 中英文各自引用真实论文原图 <img src="/static/img/papers/..."> >= 3，且物理文件存在
  5. 表格门禁: 中英文各自实验数据表 <table> >= 2
  6. 架构图门禁: 中英文各自包含至少 1 个 <pre class="mermaid"> 真实架构图
  7. 数据图门禁: 中英文各自包含至少 1 个 <pre class="echarts"> 合法 JSON 实验图表
  8. 语言纯净度门禁: 英文版不得混入中文字符；中文版不得出现大段纯英文自然段
  9. 标签国际化门禁: tags 前 3 项必须为英文 canonical 标签，中文别名只能排在英文标签之后

用法:
  python scripts/audit_paper_quality.py data/papers.json
"""
from __future__ import annotations

import json
import re
import sys
from pathlib import Path

CJK_RE = re.compile(r"[\u4e00-\u9fff]")


def strip_non_prose(html: str) -> str:
    s = re.sub(r'<pre[^>]*class=["\'][^"\']*(?:mermaid|echarts)[^"\']*["\'][^>]*>[\s\S]*?</pre>', " ", html, flags=re.I)
    s = re.sub(r"<style[^>]*>[\s\S]*?</style>", " ", s, flags=re.I)
    s = re.sub(r"<script[^>]*>[\s\S]*?</script>", " ", s, flags=re.I)
    s = re.sub(r"<[^>]+>", " ", s)
    s = s.replace("&lt;", "<").replace("&gt;", ">").replace("&amp;", "&").replace("&nbsp;", " ")
    return re.sub(r"\s+", " ", s).strip()


def count_zh_units(html: str) -> int:
    text = strip_non_prose(html)
    cjk_chars = len(CJK_RE.findall(text))
    non_cjk_words = len(re.findall(r"[A-Za-z0-9_.\-+]+", CJK_RE.sub(" ", text)))
    return cjk_chars + non_cjk_words


def count_en_words(html: str) -> int:
    text = strip_non_prose(html)
    return len(re.findall(r"[A-Za-z0-9_.\-+]+", text))


def extract_formulas(html: str) -> list[str]:
    cleaned = re.sub(r"<pre[\s\S]*?</pre>", " ", html, flags=re.I)
    cleaned = re.sub(r"<code[\s\S]*?</code>", " ", cleaned, flags=re.I)
    blocks = re.findall(r"\$\$([\s\S]+?)\$\$", cleaned)
    rem = re.sub(r"\$\$[\s\S]+?\$\$", " ", cleaned)
    inlines = re.findall(r"(?<!\$)\$(?!\$)([^\$\n]+?)(?<!\$)\$(?!\$)", rem)
    return blocks + inlines


def audit_html(paper_id: str, lang: str, html: str, public_dir: Path) -> list[str]:
    errors: list[str] = []
    if not html or not html.strip():
        return [f"[{paper_id}][{lang}] detail_html is empty"]

    # 1. Word count
    if lang == "zh":
        wc = count_zh_units(html)
        if wc < 4000:
            errors.append(f"[{paper_id}][zh] 字数不足: {wc} < 4000")
    else:
        wc = count_en_words(html)
        if wc < 4000:
            errors.append(f"[{paper_id}][en] Word count insufficient: {wc} < 4000")

    # 2. Paragraphs
    p_tags = re.findall(r"<p\b[^>]*>([\s\S]*?)</p>", html, flags=re.I)
    if len(p_tags) < 20:
        errors.append(f"[{paper_id}][{lang}] 段落数不足: {len(p_tags)} < 20")

    # 3. Formulas & raw '<' check
    formulas = extract_formulas(html)
    if len(formulas) < 5:
        errors.append(f"[{paper_id}][{lang}] KaTeX 公式不足: {len(formulas)} < 5")
    for f in formulas:
        if "<" in f:
            errors.append(f"[{paper_id}][{lang}] 公式含未转义裸 '<' (会被 HTML 截断): {f[:60]}")
            break

    # 4. Real figures
    imgs = re.findall(r'<img[^>]+src=["\']([^"\']+)["\']', html, flags=re.I)
    if len(imgs) < 3:
        errors.append(f"[{paper_id}][{lang}] 论文原图引用不足: {len(imgs)} < 3")
    for src in imgs:
        rel = src.lstrip("/")
        if rel.startswith("videoworld/"):
            rel = rel[len("videoworld/"):]
        fpath = public_dir / rel
        if not fpath.exists():
            errors.append(f"[{paper_id}][{lang}] 引用图片不存在: {src} -> {fpath}")

    # 5. Tables
    tables = re.findall(r"<table\b", html, flags=re.I)
    if len(tables) < 2:
        errors.append(f"[{paper_id}][{lang}] 实验数据表不足: {len(tables)} < 2")

    # 6. Mermaid
    mermaids = re.findall(r'<pre[^>]*class=["\'][^"\']*mermaid[^"\']*["\'][^>]*>([\s\S]*?)</pre>', html, flags=re.I)
    if len(mermaids) < 1:
        errors.append(f"[{paper_id}][{lang}] 缺少 <pre class=\"mermaid\"> 架构图")

    # 7. ECharts
    echarts_blocks = re.findall(r'<pre[^>]*class=["\'][^"\']*echarts[^"\']*["\'][^>]*>([\s\S]*?)</pre>', html, flags=re.I)
    if len(echarts_blocks) < 1:
        errors.append(f"[{paper_id}][{lang}] 缺少 <pre class=\"echarts\"> 实验可视化图")
    for eb in echarts_blocks:
        raw_json = eb.strip().replace("&quot;", '"').replace("&amp;", "&")
        try:
            json.loads(raw_json)
        except Exception as exc:
            errors.append(f"[{paper_id}][{lang}] ECharts JSON 解析失败: {exc}")

    # 8. Language purity
    if lang == "en":
        prose_only = re.sub(r"<pre[\s\S]*?</pre>", " ", html, flags=re.I)
        cjk_hits = CJK_RE.findall(prose_only)
        if cjk_hits:
            errors.append(f"[{paper_id}][en] 英文解读混入中文字符 ({len(cjk_hits)} chars): {''.join(cjk_hits[:15])}")
    else:
        en_heavy = 0
        for p in p_tags:
            pt = re.sub(r"<[^>]+>", " ", p)
            pt = re.sub(r"\$\$[\s\S]+?\$\$|\$[^\$]+\$", " ", pt).strip()
            if len(pt) > 120 and len(CJK_RE.findall(pt)) == 0:
                en_heavy += 1
        if en_heavy > 0:
            errors.append(f"[{paper_id}][zh] 中文解读出现 {en_heavy} 个纯英文长段落（违反禁混排铁律）")

    return errors


def audit_tags(paper_id: str, tags: list[str]) -> list[str]:
    errors: list[str] = []
    if len(tags) < 3:
        return [f"[{paper_id}] tags 数量不足 3 个: {tags}"]
    seen_cjk = False
    en_count = 0
    for t in tags:
        has_cjk = bool(CJK_RE.search(t))
        if has_cjk:
            seen_cjk = True
        else:
            en_count += 1
            if seen_cjk:
                errors.append(f"[{paper_id}] 英文标签 '{t}' 排在了中文别名之后（违反英文 canonical 在前铁律）")
    if en_count < 3:
        errors.append(f"[{paper_id}] 英文 canonical 标签不足 3 个: {tags}")
    return errors


def main() -> int:
    papers_path = Path(sys.argv[1] if len(sys.argv) > 1 else "data/papers.json")
    public_dir = Path("frontend/public")
    data = json.loads(papers_path.read_text(encoding="utf-8"))
    items = data.get("items", [])
    if not items:
        print("FAIL: data/papers.json contains 0 papers")
        return 1

    all_errors: list[str] = []
    for item in items:
        pid = item["id"]
        all_errors.extend(audit_tags(pid, item.get("tags", [])))
        zh_html = item.get("detail_html_zh") or ""
        en_html = item.get("detail_html_en") or ""
        all_errors.extend(audit_html(pid, "zh", zh_html, public_dir))
        all_errors.extend(audit_html(pid, "en", en_html, public_dir))
        print(
            f"[AUDIT] {pid}: zh_units={count_zh_units(zh_html)}, en_words={count_en_words(en_html)}, "
            f"zh_eq={len(extract_formulas(zh_html))}, en_eq={len(extract_formulas(en_html))}"
        )

    if all_errors:
        print(f"\nFAILED with {len(all_errors)} quality gate violations:")
        for e in all_errors:
            print("  -", e)
        return 1

    print(f"\nALL {len(items)} PAPERS PASSED 100% OF ROBOTWORLD/VIDEOWORLD QUALITY GATES!")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
