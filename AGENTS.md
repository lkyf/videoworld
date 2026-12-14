# VideoWorld — Agent 工作规范与质量铁律

## 铁律一：论文详情页 6 轮逐篇精读 ⛔

每一篇收录进 `data/papers.json` 的可控视频生成或世界模型论文，必须经过完整 6 轮精读流程，并强制通过 `scripts/audit_paper_quality.py` 自动化门禁（CI 阻断级）：

1. **Round 1（获取全文）**：必须读取 `https://arxiv.org/html/<id>` 全文，严禁仅凭标题与摘要套模板编造。
2. **Round 2（核查源码）**：克隆或检视论文官方开源仓库，提取 ≥2 处「论文公式/模块 ↔ 真实源码文件路径与实现」对应解析；若官方未开源（如 Genie），必须明确声明并提供可复现附录规格与社区复现对照。
3. **Round 3（下载原图与双档派生）**：使用 `scripts/fetch_paper_figures.py` 下载 ≥3 张真实论文原图，离线生成 `.card.webp`（≤800px, q78）与 `.body.webp`（≤1400px, q80），缩放**只降不升**，保留原图供 `imageZoom` 放大检视。
4. **Round 4 & 5（撰写中英独立学术长文）**：
   - `detail_html_zh` 有效字词数 ≥ 4,000，`detail_html_en` 英文词数 ≥ 4,000；段落 `<p>` ≥ 20。
   - KaTeX 公式 ≥ 5 处，**公式内严禁出现未转义裸 `<` 或 `>`**（必须写作 `&lt;` / `&gt;` 或 `\le` / `\ge`）。
   - 真实实验数据表 `<table>` ≥ 2 张 + 交互式 `<pre class="echarts">` 柱状对比图 ≥ 1 处 + 论文专属 `<pre class="mermaid">` 架构图 ≥ 1 处。
   - 严禁中英混排（英文页零中文字符；中文页不得留未翻译纯英文段落）。
5. **Round 6（自动化质量审计）**：提交或构建前必跑 `python scripts/audit_paper_quality.py data/papers.json`，返回码必须为 `0`。

## 铁律二：标签国际化 Canonical 排序 ⛔

所有论文、专题与雷达情报的 `tags` 数组必须遵守 **“至少 3 个英文 Canonical 标签排前，中文检索别名排后”**。前端展示层由 `frontend/src/lib/i18n.ts::localizedTags` 按当前语言环境（`zh` / `en`）渲染。

## 铁律三：多源发现与人工闸门分诊 ⛔

`scripts/daily_cron/discover_sources.py`（五源发现）与 `triage_candidates.py`（四维打分：新颖 0.25 / 时效 0.25 / 相关 0.30 / 影响 0.20）只做轻量公开 API 富化并归入 `pending` / `confirmed` 队列，不自动批量生成论文精读正文。
