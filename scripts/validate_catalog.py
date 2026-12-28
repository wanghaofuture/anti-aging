#!/usr/bin/env python3
"""一键校验 data/catalog.json 完整性与品牌页对应关系。"""
import json, os, sys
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
    if x.get("is_estimate") and "参考" not in str(x.get("retail", "")) and "估" not in str(x.get("retail", "")):
        warnings.append(f"{cid} is_estimate=True 但 retail 未标注参考估算")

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
print("PASS: catalog.json 校验通过！")
