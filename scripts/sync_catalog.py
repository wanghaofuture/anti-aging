#!/usr/bin/env python3
"""单一数据源同步脚本：将 data/catalog.json 同步生成压缩后的 data/catalog.js。
全站 32 个 HTML 页面统一通过 <script src="./data/catalog.js"></script> 共享同一份缓存，零重复体积、永不脱节。"""
import json, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CAT_JSON = os.path.join(ROOT, "data", "catalog.json")
CAT_JS = os.path.join(ROOT, "data", "catalog.js")

def main():
    if not os.path.exists(CAT_JSON):
        print("data/catalog.json not found, skipping sync.")
        return
    with open(CAT_JSON, "r", encoding="utf-8") as f:
        items = json.load(f)
    compact = json.dumps(items, ensure_ascii=False, separators=(",", ":"))
    with open(CAT_JS, "w", encoding="utf-8") as f:
        f.write(f"/* catalog.js — 单一数据源（自动同步自 data/catalog.json，{len(items)} 款） */\nwindow.FULL_CATALOG = {compact};\n")
    print(f"Synced data/catalog.json ({len(items)} SKUs) -> data/catalog.js ({len(compact)//1024} KB)")

if __name__ == "__main__":
    main()
