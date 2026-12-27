#!/usr/bin/env python3
"""Zero-touch updater: syncs live FX into BOTH data/prices.json (preserving curated idx) and data/catalog.js (128 SKUs)."""
import json, re, urllib.request, datetime, pathlib, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
P_JSON = ROOT / "data" / "prices.json"
C_JS = ROOT / "data" / "catalog.js"
C_JSON = ROOT / "data" / "catalog.json"

d = json.loads(P_JSON.read_text(encoding="utf-8"))
try:
    with urllib.request.urlopen("https://open.er-api.com/v6/latest/CNY", timeout=15) as resp:
        if resp.status != 200: raise RuntimeError(f"HTTP {resp.status}")
        pl = json.loads(resp.read().decode("utf-8"))
except Exception as e:
    print("FX fetch failed, keeping existing data:", e, file=sys.stderr)
    sys.exit(1)

if not isinstance(pl, dict) or pl.get("result") != "success" or "rates" not in pl:
    sys.exit(1)

r = pl["rates"]
prev = d.get("fx_rates", {})
def inv(c, fb):
    v = r.get(c)
    return round(1.0 / float(v), 6 if c == "JPY" else 4) if v and float(v) > 0 else fb

fx = {
    "CNY": 1.0,
    "USD": inv("USD", prev.get("USD", 6.71)),
    "GBP": inv("GBP", prev.get("GBP", 8.56)),
    "CHF": inv("CHF", prev.get("CHF", 7.70)),
    "JPY": inv("JPY", prev.get("JPY", 0.0415)),
    "EUR": inv("EUR", prev.get("EUR", 7.35)),
}
fx["JPY_100"] = round(fx["JPY"] * 100.0, 4)

today = datetime.date.today().isoformat()
d["updated_at"] = today
d["fx_rates"] = fx

for it in d.get("products", []):
    c, o = it.get("orig_currency"), it.get("orig_price")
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

P_JSON.write_text(json.dumps(d, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

if C_JS.exists():
    ct = C_JS.read_text(encoding="utf-8")
    m = re.search(r"window\.FULL_CATALOG\s*=\s*(\[[\s\S]*\]);", ct)
    if m:
        items = json.loads(m.group(1))
        for p in items:
            c, o, sz = p.get("orig_currency"), p.get("orig_price"), p.get("size_val")
            u = p.get("size_unit", "ml")
            if c and o and sz and float(sz) > 0 and c in fx:
                tot = round(float(o) * float(fx[c]))
                p["unit"] = f"¥{round(tot / float(sz) * 10.0)}/10{u}"
                if p.get("months") and float(p["months"]) > 0:
                    p["monthly_cost"] = round(tot / float(p["months"]))
        if C_JSON.exists():
            C_JSON.write_text(json.dumps(items, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        cat_str = json.dumps(items, ensure_ascii=False, separators=(",", ":"))
        C_JS.write_text(f"/* catalog.js — 自动更新于 {today} */\nwindow.FULL_CATALOG = {cat_str};\n", encoding="utf-8")
print(f"Synced prices.json & catalog.js on {today}")


def _record_price_delta(item, new_retail):
    try:
        old_r = float(item.get("retail") or 0)
        new_r = float(new_retail or 0)
        if old_r > 0 and new_r > 0:
            pct = round((new_r - old_r) / old_r * 100.0, 1)
            if abs(pct) >= 5.0:
                item["prev_retail"] = round(old_r, 0)
                item["price_delta_pct"] = pct
    except Exception:
        pass
