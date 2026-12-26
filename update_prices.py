#!/usr/bin/env python3
import json, urllib.request, datetime, pathlib
ROOT = pathlib.Path(__file__).resolve().parent.parent
P = ROOT / "prices.json"
d = json.loads(P.read_text(encoding="utf-8"))
with urllib.request.urlopen("https://open.er-api.com/v6/latest/CNY", timeout=15) as resp:
    pl = json.loads(resp.read().decode("utf-8"))
r = pl["rates"]
fx = {"CNY":1.0,"USD":round(1/r["USD"],4),"GBP":round(1/r["GBP"],4),"CHF":round(1/r["CHF"],4),"JPY":round(1/r["JPY"],6),"EUR":round(1/r["EUR"],4)}
d["updated_at"] = datetime.date.today().isoformat()
d["fx_rates"] = fx
for it in d.get("products", []):
    c, o, sz, u, mo = it.get("orig_currency"), it.get("orig_price"), it.get("size_val"), it.get("size_unit","ml"), it.get("months")
    if c and o and sz and c in fx:
        tot = round(float(o)*fx[c])
        it["price"] = round(tot/float(sz)*10)
        it["price_cny"] = tot
        it["unit"] = f"¥{it['price']}/10{u}"
        if mo: it["monthly_cost"] = round(tot/float(mo))
P.write_text(json.dumps(d, ensure_ascii=False, indent=2)+"\n", encoding="utf-8")
print("Updated prices.json:", d["updated_at"], fx)
