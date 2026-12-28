#!/usr/bin/env python3
"""一键校验 data/catalog.json 完整性、单价格式与品牌页串词/克隆残留。"""
import json, os, re, sys
from collections import Counter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CAT_PATH = os.path.join(ROOT, "data", "catalog.json")

with open(CAT_PATH, encoding="utf-8") as f:
    cat = json.load(f)

errors = []
warnings = []
ids = [x.get("id") for x in cat]
for k, v in Counter(ids).items():
    if v > 1:
        errors.append(f"重复 ID: {k} (x{v})")

required = ["id", "brand", "brandFile", "name", "actives", "slot", "retail", "unit", "monthly_cost", "ev", "score"]
for x in cat:
    cid = x.get("id", "<no-id>")
    for field in required:
        val = x.get(field)
        if val is None or val == "":
            errors.append(f"{cid} 缺少字段: {field}")
    bf = x.get("brandFile", "")
    if bf and not os.path.exists(os.path.join(ROOT, bf.lstrip("./"))):
        errors.append(f"{cid} 指向的品牌页不存在: {bf}")
    retail = str(x.get("retail", ""))
    if x.get("is_estimate") and "参考" not in retail and "估" not in retail:
        warnings.append(f"{cid} is_estimate=True 但 retail 未标注参考估算")
    if re.search(r'（[^）]*）（[^）]*参考', retail):
        warnings.append(f"{cid} retail 存在双括号格式: {retail}")
    if "待核验" in str(x.get("unit", "")):
        warnings.append(f"{cid} unit 仍为待核验: {x.get('unit')}")

# Check brand pages for template-clone contamination
allowed_lrp = {"brand_larocheposay.html"}
for fn in sorted(os.listdir(ROOT)):
    if fn.startswith("brand_") and fn.endswith(".html") and fn not in allowed_lrp:
        txt = open(os.path.join(ROOT, fn), encoding="utf-8").read()
        if "敏感肌防晒、B5 修护与温和维 A 入门首选" in txt:
            errors.append(f"{fn} 存在理肤泉模板串词残留！")


# Check brand pages for stray .stat-cell, '初评' placeholder in .stat-num, and duplicate H1
try:
    from bs4 import BeautifulSoup
    for fn in sorted(os.listdir(ROOT)):
        if fn.startswith("brand_") and fn.endswith(".html"):
            soup = BeautifulSoup(open(os.path.join(ROOT, fn), encoding="utf-8").read(), "html.parser")
            st = soup.select_one(".stat-strip")
            in_strip = len(st.select(".stat-cell")) if st else 0
            total_cells = len(soup.select(".stat-cell"))
            if total_cells != in_strip or in_strip != 4:
                errors.append(f"{fn} stat-strip 异常: in_strip={in_strip}, total_cells={total_cells}")
            if st and any("初评" in el.get_text(strip=True) for el in st.select(".stat-num")):
                errors.append(f"{fn} stat-strip 仍存在 '初评' 占位符！")
except ImportError:
    pass

brands = Counter(x.get("brand") for x in cat)
print(f"OK stats: {len(cat)} SKUs, {len(brands)} brands")
if warnings:
    print(f"WARNINGS ({len(warnings)}):")
    for w in warnings[:20]:
        print("  -", w)
if errors:
    print(f"ERRORS ({len(errors)}):")
    for e in errors[:30]:
        print("  !", e)
    sys.exit(1)
print("PASS: catalog.json 与品牌页串词校验全部通过！")
