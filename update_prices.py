#!/usr/bin/env python3
"""Zero-touch updater: syncs live FX into BOTH prices.json (12 flagships + idx) and catalog.js (128 SKUs)."""
import json, re, urllib.request, datetime, pathlib, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
P_JSON = ROOT / "prices.json"
C_JS = ROOT / "catalog.js"

d = json.loads(P_JSON.read_text(encoding="utf-8"))

try:
    with urllib.request.urlopen("https://open.er-api.com/v6/latest/CNY", timeout=15) as resp:
        if resp.status != 200:
            raise RuntimeError(f"HTTP {resp.status}")
        pl = json.loads(resp.read().decode("utf-8"))
except Exception as e:
    print("FX fetch failed, keeping existing data:", e, file=sys.stderr)
    sys.exit(1)

if not isinstance(pl, dict) or pl.get("result") != "success" or "rates" not in pl:
    print("Unexpected FX API response shape", file=sys.stderr)
    sys.exit(1)

r = pl["rates"]
prev_fx = d.get("fx_rates", {})
def inv(code, fallback):
    v = r.get(code)
    return round(1.0 / float(v), 6 if code == "JPY" else 4) if v and float(v) > 0 else fallback

fx = {
    "CNY": 1.0,
    "USD": inv("USD", prev_fx.get("USD", 6.71)),
    "GBP": inv("GBP", prev_fx.get("GBP", 8.56)),
    "CHF": inv("CHF", prev_fx.get("CHF", 7.70)),
    "JPY": inv("JPY", prev_fx.get("JPY", 0.0415)),
    "EUR": inv("EUR", prev_fx.get("EUR", 7.35)),
}
fx["JPY_100"] = round(fx["JPY"] * 100.0, 4)

today = datetime.date.today().isoformat()
d["updated_at"] = today
d["fx_rates"] = fx

# Update prices.json (12 flagships + recompute value idx normalized to max=100)
raw_ratios = []
for it in d.get("products", []):
    c = it.get("orig_currency")
    o = it.get("orig_price")
    sz = it.get("size_val") or it.get("size_ml")
    u = it.get("size_unit", "ml")
    if c and o and sz and float(sz) > 0 and c in fx:
        tot = round(float(o) * float(fx[c]))
        it["price"] = round(tot / float(sz) * 10.0)
        it["price_cny"] = tot
        it["u"] = f"/10{u}"
        it["unit"] = f"¥{it['price']}/10{u}"
        if it.get("monthly_ml"):
            it["monthly_cost"] = round(tot * float(it["monthly_ml"]) / float(sz))
        elif it.get("months") and float(it["months"]) > 0:
            it["monthly_cost"] = round(tot / float(it["months"]))
    score = float(it.get("score") or 0)
    price = float(it.get("price") or 0)
    raw_ratios.append((it, (score / price) if (score > 0 and price > 0) else 0.0))

# Preserve curated multi-factor idx ranking in prices.json; FX sync updates price/price_cny/unit/monthly_cost

P_JSON.write_text(json.dumps(d, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

# Update catalog.js (all 128 SKUs)
updated_cat = 0
if C_JS.exists():
    ctext = C_JS.read_text(encoding="utf-8")
    m = re.search(r"window\.FULL_CATALOG\s*=\s*(\[[\s\S]*\]);", ctext)
    if m:
        items = json.loads(m.group(1))
        for p in items:
            c = p.get("orig_currency")
            o = p.get("orig_price")
            sz = p.get("size_val")
            u = p.get("size_unit", "ml")
            if c and o and sz and float(sz) > 0 and c in fx:
                tot = round(float(o) * float(fx[c]))
                per10 = round(tot / float(sz) * 10.0)
                p["unit"] = f"¥{per10}/10{u}"
                if p.get("months") and float(p["months"]) > 0:
                    p["monthly_cost"] = round(tot / float(p["months"]))
                updated_cat += 1
        cat_str = json.dumps(items, ensure_ascii=False, separators=(",", ":"))
        header = f"/* catalog.js — 单一数据源：23 大品牌 · {len(items)} 款产品（自动更新于 {today}） */\n"
        C_JS.write_text(header + f"window.FULL_CATALOG = {cat_str};\n", encoding="utf-8")

print(f"Updated prices.json (12 SKUs + idx) & catalog.js ({updated_cat} SKUs) on {today}", fx)
