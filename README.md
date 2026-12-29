# 循证肌研所 · DERMA EVIDENCE（全新重构零负担上线版）

完全重新设计与构建的现代编辑风格抗衰老护肤循证研究站，纯静态、零构建、零依赖。
共 **67 个文件（35 个 HTML 页面）**，完整承载 **26 大品牌 · 137 款单品**（v50：四维权重 45/25/15/15 · 9 大规范功效标签 · 瑞士国际主义视觉体系）、9 大核心品牌全线评分、30 条原始文献、早晚冲突检测、防晒足量计算、本地 5 区 CIE Lab AI 肤况初筛、贵妇平替一年省钱判决器与个人护肤档案。

## 3 步上线 GitHub Pages（零手动维护）
1. 将本压缩包解压后的**全部文件**（含 `.nojekyll`、`assets/`、`data/`、`scripts/`、`.github/`）上传到你的 GitHub 仓库根目录（`main` 分支）。
2. 在仓库 `Settings → Pages` 中选择 `Deploy from a branch` → `main` / `/ (root)` 保存。
3. 在仓库 `Settings → Actions → General → Workflow permissions` 勾选 `Read and write permissions` 保存——之后**每周一北京时间 09:00** 自动同步汇率并更新 `data/prices.json` 与 `data/catalog.js`。

> **重要提示**：上传到 GitHub 仓库时，请务必保持 `assets/`、`data/`、`scripts/`、`.github/` 文件夹结构完整（不要只单独上传 `.html` 文件），否则样式表与产品数据库无法加载。
