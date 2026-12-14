# VideoWorld · 视界模型 (可控视频生成与世界模型深度解读与情报站)

> 聚焦 **可控视频生成 (Controllable Video Generation)** 与 **交互式 / 物理世界模型 (Interactive & Physical World Models)** 的中英双语学术深度解读与五源前沿情报平台。  
> 架构与内容质量门禁参考并演进自 [RobotWorld](https://github.com/flowinginthewind700/robotworld)。

**线上地址 (GitHub Pages)**：<https://lkyf.github.io/videoworld/>

---

## 核心定位与五大技术支柱

VideoWorld 专注于视频生成模型从「被动文本渲染」走向「几何/动作可控」直至「可交互物理世界模拟器」的技术收敛主线：

1. **相机姿态与 3D 几何控制 (`camera-control`)**：Plücker 6D 像素射线场（CameraCtrl）、DUSt3R 显式三维点云重投影引导（ViewCrafter）、3D 时空特征缓存（GEN3C / ReCamMaster）。
2. **点轨迹与主体动力学控制 (`trajectory-control`)**：高斯光流稠密化、同构 3D VAE 轨迹压缩与自适应归一化运动融合器（Tora / DragNUWA / MotionCtrl）。
3. **动作条件交互式 / 可玩世界模型 (`interactive-world-model`)**：无标注视频潜动作发现（Genie ST-ViViT + VQ-LAM）、连续分数扩散像素细节保持（DIAMOND EDM 3-NFE）、扩散自回归实时环境（GameNGen / Oasis / Genie 3）。
4. **物理 AI 世界基础模型 (`world-foundation-model`)**：大规模物理视频策展、因果小波连续/离散视频分词器、自动驾驶与具身机器人后训练（NVIDIA Cosmos / GAIA / V-JEPA 2）。
5. **视频 DiT 与因果 3D VAE 底座 (`video-dit`)**：全三维时空自注意力 + 3D RoPE + 无限长特征缓存因果 VAE + Flow Matching（CogVideoX / Wan2.1 / HunyuanVideo）。

---

## 核心模块

| 模块 | 路由 (`/{zh,en}/…`) | 核心能力说明 |
|------|---------------------|--------------|
| **论文深度精读库** | `papers` / `papers/[id]` | 严格执行 **6 轮全文精读 SOP**：真实爬取 arXiv HTML 全文、下载论文原图并生成两档 WebP 派生图、提取 ≥5 处 KaTeX 公式、绘制论文专属 Mermaid 架构图、ECharts 交互式实验对比图，并映射开源 GitHub 核心源码文件与行号。中英双语各自独立撰写（每篇 ≥4,000 字/词，零混排、零摘要幻觉）。 |
| **五线演化谱系** | `lineage` | 交互式 SVG 1990–2026 五泳道演化时间轴 + 四族概率建模分类学（从 $p(x_{1:T}\mid c)$ 到因果转移 $\prod_t p(x_{t+1}\mid x_{\le t}, a_t)$），节点直链站内精读页。 |
| **五源前沿资讯雷达** | `radar` | 自动采集 **arXiv + GitHub + HuggingFace + 官方技术博客 RSS + 重点实验室频道**，经四维分诊打分（新颖度 0.25 / 时效性 0.25 / 相关度 0.30 / 影响力 0.20）输出 P0 重磅与 P1 常规情报流。 |
| **专题技术深读** | `news` / `news/[id]` | 跨论文范式横评（实时可玩世界模型三代架构、相机控制三路线、像素生成 vs V-JEPA 表征争鸣、开源视频 DiT 底座选型）。 |
| **多维分诊工作台** | `queue` | 对标 RobotWorld 分诊状态机（`待确认 Pending` → `确认采集 Confirmed` → `已发布 Published` / `已驳回 Rejected`），支持浏览器端一键实时巡检 GitHub & HuggingFace API、批量确认与 JSON 导出。 |
| **技术咨询与线索收集** | `consult` | 集「可控视频与世界模型架构选型 / 定制精读研究咨询（RFC 5321 校验 + CSV 导出）」、「新论文/仓库实时四维自动分诊投递」与「每周 P0 核心情报订阅候补名单」于一体。 |
| **全局混合检索** | `⌘K` / `Ctrl+K` | 支持中文输入法组合期防抖（IME Guard）与中英专业概念同义词扩展（如搜“潜动作”命中 Genie，搜“运镜”命中 CameraCtrl/ViewCrafter）。 |

---

## 技术栈与双模架构

- **前端**：Next.js 14 (App Router, TypeScript, Tailwind CSS)、按需动态加载 KaTeX + `beautiful-mermaid` / `mermaid` + ECharts + 全屏滚轮拖拽缩放 Lightbox (`imageZoom`)。
- **后端与采集管线**：FastAPI (Python 3.12) + SQLite WAL 持久化（幂等 JSON 种子 bootstrap）+ `httpx` 异步五源发现 (`scripts/daily_cron/discover_sources.py`) + 四维分诊引擎 (`triage_candidates.py`) + Round 6 论文质量门禁审计器 (`scripts/audit_paper_quality.py`)。
- **双模部署**：
  1. **全栈动态模式**（本地 / Docker / 云主机）：Next.js `/api/*` 代理至 FastAPI (`:8000`)，SQLite 存储实时浏览量、分诊状态变更、咨询单与订阅名单。
  2. **GitHub Pages 静态导出模式**（`GITHUB_PAGES=true`）：预渲染全站中英双语静态路由，自动将正文原图重写为离线 `.body.webp` 并保留 `data-full-src` 高清放大原图，结合浏览器持久化与公开 CORS API 保持 `⌘K` 检索、实时分诊、外部源巡检与咨询收集 100% 可交互。

---

## 快速开始

### 1. 本地开发（前后端全栈）

```bash
# 1) 初始化 Python 虚拟环境并运行质量门禁与后端测试
python -m venv .venv
# Windows: .venv\Scripts\pip install -r requirements.txt
# Linux/macOS: .venv/bin/pip install -r requirements.txt
.venv/bin/python scripts/audit_paper_quality.py data/papers.json
.venv/bin/pytest tests/ -v

# 启动 FastAPI (:8000)
.venv/bin/uvicorn app.main:app --reload --port 8000

# 2) 启动 Next.js 前端 (:3000)
cd frontend
npm ci
npm test
npm run dev
```

### 2. 运行五源发现与四维分诊管线

```bash
.venv/bin/python scripts/daily_cron/discover_sources.py --days 90 --output data/discovered_candidates.json
.venv/bin/python scripts/daily_cron/triage_candidates.py --input data/discovered_candidates.json --radar-out data/radar.json --queue-out data/queue.json
.venv/bin/python scripts/generate_static_seo.py
```

### 3. 构建 GitHub Pages 静态包

```bash
cd frontend
GITHUB_PAGES=true npm run build
# 产物位于 frontend/out/
```

---

## 许可与学术声明

本站代码基于 MIT 协议开源；所收录论文的原文图表与知识产权归原作者及 arXiv 所有，站内双语深度解读遵循学术研究公允引用（Fair Use）规范并附完整原始链接与 BibTeX 引用。
