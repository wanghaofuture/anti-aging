#!/usr/bin/env python3
"""全自动后台数据更新机器人：每周自动拉取最新汇率与 PubMed 最新抗衰论文。"""
import datetime, json, urllib.request, urllib.parse, os

def fetch_json(url, timeout=12):
    req = urllib.request.Request(url, headers={"User-Agent": "DermaEvidenceBot/1.0"})
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return json.loads(resp.read().decode("utf-8"))

def main():
    os.makedirs("data", exist_ok=True)
    today = datetime.date.today().isoformat()
    feed = {"updated_at": today, "fx_cny": {}, "latest_pubmed": []}

    # 1. Live FX rates relative to CNY
    try:
        fx = fetch_json("https://open.er-api.com/v6/latest/CNY")
        rates = fx.get("rates", {})
        for code in ("USD", "GBP", "EUR", "JPY", "CHF"):
            if rates.get(code):
                feed["fx_cny"][code] = round(1.0 / rates[code], 4)
    except Exception as e:
        feed["fx_error"] = str(e)

    # 2. Latest PubMed anti-aging studies
    try:
        term = urllib.parse.quote("topical photoaging retinoid vitamin C clinical trial")
        sr = fetch_json(f"https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi?db=pubmed&retmode=json&retmax=6&sort=pub+date&term={term}")
        ids = sr.get("esearchresult", {}).get("idlist", [])
        if ids:
            mr = fetch_json(f"https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi?db=pubmed&retmode=json&id={','.join(ids)}")
            res = mr.get("result", {})
            for uid in ids:
                it = res.get(uid)
                if it:
                    feed["latest_pubmed"].append({
                        "pmid": uid,
                        "title": it.get("title", ""),
                        "source": it.get("source", ""),
                        "pubdate": it.get("pubdate", ""),
                        "url": f"https://pubmed.ncbi.nlm.nih.gov/{uid}/"
                    })
    except Exception as e:
        feed["pubmed_error"] = str(e)

    with open("data/live_feed.json", "w", encoding="utf-8") as f:
        json.dump(feed, f, ensure_ascii=False, indent=2)
    print(f"Updated data/live_feed.json ({today}): {len(feed['fx_cny'])} FX, {len(feed['latest_pubmed'])} PubMed")

if __name__ == "__main__":
    main()
