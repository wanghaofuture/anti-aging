# 全球抗衰老护肤循证研究站（零负担全自动版）

纯静态、零构建、零依赖网站，包含 **22 个 HTML 页面** 与共享资源共 **33 个洁净文件**（23 大品牌 · 128 款单品，含 25 款主核验单品 + 103 款参考估算单品；9 大核心品牌全产品线 4 维评分档案；本地 5 区 CIE Lab AI 肤况初筛；交互式省钱平替判决器；防晒足量计算器）。

## 3 步上线（上传即可用，无需任何手动维护）
1. 将本压缩包解压后的**全部文件**（含 `.nojekyll` 与 `.github/` 文件夹）上传至你的 GitHub 仓库根目录（`main` 分支）。
2. 在仓库 `Settings → Pages` 中选择 `Deploy from a branch` → `main` / `/ (root)` 保存。
3. 在仓库 `Settings → Actions → General → Workflow permissions` 勾选 `Read and write permissions` 保存——之后**每周一北京时间 09:00** 会全自动同步最新汇率，并同时更新 `prices.json`（含性价比指数 `idx`）与 `catalog.js`（全站 128 款产品单价与月均成本）。

## 核心文件说明
- `index.html`：自动跳转至主研报 `anti_aging_report_v6.html`
- `ea-system.css` / `ea-motion.js`：全站统一设计系统、无障碍焦点环、阅读进度导轨与克制悬停微交互
- `catalog.js` / `prices.json`：全站单一数据源（128 款产品 + 12 款核心旗舰基准）
- `live_fx.js`：前端 4 秒超时熔断实时汇率引擎（自动回退至 `prices.json` 离线基线）
- `scripts/update_prices.py` + `.github/workflows/update-prices.yml`：每周自动更新任务
