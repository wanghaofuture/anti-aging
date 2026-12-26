#!/usr/bin/env python3
import json, urllib.request, datetime, pathlib, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
P = ROOT / "prices.json"
d = json.loads(P.read_text(encoding="utf-8"))

try:
    with urllib.request.urlopen("https://open.er-api.com/v6/latest/CNY", timeout=15) as resp:
        if resp.status != 200:
            raise RuntimeError(f"HTTP {resp.status}")
        pl = json.loads(resp.read().decode("utf-8"))
except Exception as e:
    print("FX fetch failed, keeping existing prices.json:", e, file=sys.stderr)
    sys.exit(1)

if not isinstance(pl, dict) or pl.get("result") != "success" or "rates" not in pl:
    print("Unexpected FX API response shape", file=sys.stderr)
    sys.exit(1)

r = pl["rates"]
def inv(code, fallback):
    v = r.get(code)
    return round(1.0 / float(v), 6 if code == "JPY" else 4) if v and float(v) > 0 else fallback

prev_fx = d.get("fx_rates", {})
fx = {
    "CNY": 1.0,
    "USD": inv("USD", prev_fx.get("USD", 6.71)),
    "GBP": inv("GBP", prev_fx.get("GBP", 8.56)),
    "CHF": inv("CHF", prev_fx.get("CHF", 7.70)),
    "JPY": inv("JPY", prev_fx.get("JPY", 0.0415)),
    "EUR": inv("EUR", prev_fx.get("EUR", 7.35)),
}
fx["JPY_100"] = round(fx["JPY"] * 100.0, 4)

d["updated_at"] = datetime.date.today().isoformat()
d["fx_rates"] = fx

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

P.write_text(json.dumps(d, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
print("Updated prices.json:", d["updated_at"], fx)
