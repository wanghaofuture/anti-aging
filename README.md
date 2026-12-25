# 全球抗衰老护肤循证报告（静态部署包）

本目录为纯净生产发布包，零构建依赖、零外部 CDN，直接上传至 GitHub Pages 即可完整运行。

## 一键部署到 GitHub Pages
1. 在 GitHub 新建仓库（Public 或 Private 均可）。
2. 将本文件夹内的全部文件（含 `.nojekyll`、`index.html`、`404.html`、`prices.json` 及全部 `.html` 页面）上传至仓库根目录。
3. 进入仓库 **Settings → Pages → Build and deployment**，Source 选择 `Deploy from a branch`，Branch 选择 `main` / `/ (root)`，保存即可生效。
4. 访问根网址时 `index.html` 会自动进入交互式主研报（`anti_aging_report_v6.html`）。

## 目录结构（共 22 个文件）
- `index.html`：根目录自动入口
- `404.html`：统一风格错误回退页
- `anti_aging_report_v6.html`：交互式主研报（含全局搜索与 9 品牌矩阵）
- `anti_aging_atlas_v6.html`：可视化总览图谱
- `brand_*.html`（9 份）：Medik8 / SkinCeuticals / skinbetter / 珀莱雅 / HR / AB / POLA / 雅诗兰黛 / 海蓝之谜全产品线报告
- `ingredients.html`：核心活性成分档案库
- `matrix.html`：8×8 协同与冲突矩阵
- `dupes.html`：奢华面霜与院线标杆配方拆解
- `evidence.html`：30 条原始文献、研究边界与修订日志
- `tools.html`：肤质适配、多品成本测算、耐受日历与术后时间轴
- `shelf.html`：个人护肤档案（纯浏览器本地存储）
- `prices.json`：统一价格、容量、月耗与汇率数据源
- `.nojekyll`：关闭 GitHub Pages 的 Jekyll 解析

## 日常价格更新
仅需编辑 `prices.json` 中的 `updated_at`、`fx_rates` 或对应产品的 `retail` / `monthly_cost` 字段并提交，决策工具与个人护肤档案页会自动同步最新数据。
