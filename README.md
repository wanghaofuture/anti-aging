# 全球抗衰老护肤循证报告（全自动静态部署包）

零构建、零外部图片/字体依赖，解压上传至 GitHub 仓库根目录即完成上线。

## 全自动汇率与统一单位成本机制
1. **浏览器端实时汇率（`live_fx.js`）**：访客打开页面时自动从公开免密钥汇率接口（`open.er-api.com`）拉取最新 `USD / GBP / CHF / JPY / EUR → CNY` 汇率（本地缓存 6 小时），离线或网络受限时自动回退至 `prices.json`。
2. **GitHub Actions 每周自动重算（`.github/workflows/update-prices.yml`）**：上传到 GitHub 后无需任何配置，每周一 UTC 01:00 自动运行 `scripts/update_prices.py`，重算 `prices.json` 中所有产品的折算人民币价格、`¥/10ml`（或 `¥/10g`）单位成本与月均花费并自动提交。
3. **关于官价的透明说明**：因各品牌官网普遍设有反爬机制且地区税率不同，官方外币零售价（MSRP）保留在 `prices.json` 的 `orig_price` 字段中作为可靠基线，确保不会抓到错误/促销/代购假价。

## 一键上线
将本包内全部文件（含隐藏文件夹 `.github/` 和 `.nojekyll`）上传至 GitHub 仓库根目录，在 **Settings → Pages** 选择 `main` / `/ (root)` 保存即可。
