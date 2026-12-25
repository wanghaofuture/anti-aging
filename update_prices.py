#!/usr/bin/env python3
"""自动拉取最新公开汇率并重算 prices.json 统一单位成本（/10ml 或 /10g）与月均开销。"""
import json, urllib.request, datetime, pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
PRICES_PATH = ROOT / "prices.json"
API_URL = "https://open.er-api.com/v6/latest/CNY"

def main():
    data = json.loads(PRICES_PATH.read_text(encoding="utf-8"))
    with urllib.request.urlopen(API_URL, timeout=15) as resp:
        payload = json.loads(resp.read().decode("utf-8"))
    if payload.get("result") != "success":
        raise RuntimeError("FX API did not return success")

    r = payload["rates"]
    fx = {
        "CNY": 1.0,
        "USD": round(1 / r["USD"], 4),
        "GBP": round(1 / r["GBP"], 4),
        "CHF": round(1 / r["CHF"], 4),
        "JPY": round(1 / r["JPY"], 6),
        "EUR": round(1 / r["EUR"], 4),
    }
    data["updated_at"] = datetime.date.today().isoformat()
    data["fx_rates"] = fx
    data["fx_source"] = "open.er-api.com (automated weekly sync)"

    for it in data.get("products", []):
        cur = it.get("orig_currency")
        orig = it.get("orig_price")
        sz = it.get("size_val")
        unit_label = it.get("size_unit", "ml")
        months = it.get("months")
        if cur and orig and sz and cur in fx:
            cny_total = round(float(orig) * fx[cur])
            unit_10 = round((cny_total / float(sz)) * 10)
            it["price_cny"] = cny_total
            it["unit"] = f"¥{unit_10}/10{unit_label}"
            if months:
                it["monthly_cost"] = round(cny_total / float(months))

    PRICES_PATH.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Updated prices.json ({data['updated_at']}) with FX: {fx}")

if __name__ == "__main__":
    main()
