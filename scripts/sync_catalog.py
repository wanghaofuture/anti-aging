#!/usr/bin/env python3
"""单一数据源同步脚本：将 data/catalog.json 同步生成 data/catalog.js，
并批量更新全站所有 HTML 页面内联的 window.FULL_CATALOG，确保离线单文件与后台汇率永不脱节。"""
import glob, json, os, re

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
        f.write(f"/* catalog.js — 自动同步自 data/catalog.json（{len(items)} 款） */\nwindow.FULL_CATALOG = {compact};\n")

    pat = re.compile(r"window\.FULL_CATALOG\s*=\s*\[[\s\S]*?\];")
    updated = 0
    for path in sorted(glob.glob(os.path.join(ROOT, "*.html"))):
        txt = open(path, encoding="utf-8").read()
        if pat.search(txt):
            new_txt = pat.sub(lambda _: f"window.FULL_CATALOG = {compact};", txt, count=1)
            if new_txt != txt:
                with open(path, "w", encoding="utf-8") as f:
                    f.write(new_txt)
                updated += 1
    print(f"Synced data/catalog.json ({len(items)} SKUs) -> catalog.js + {updated} HTML files")

if __name__ == "__main__":
    main()
