#!/usr/bin/env python3
"""全自动后台数据更新机器人：每周自动拉取最新汇率与 PubMed 6 大抗衰路径临床新论文，去重后同步至 data/refs.json 与 data/live_feed.json。"""
import datetime, json, urllib.request, urllib.parse, os, re

PATHWAY_QUERIES = [
    ("维 A 衍生物", "topical retinaldehyde OR retinol photoaging randomized clinical trial"),
    ("维 C 与抗氧化", "topical ascorbic acid ferulic acid skin aging clinical trial"),
    ("补骨脂酚", "bakuchiol topical skin aging clinical trial"),
    ("光老化防晒", "broad spectrum sunscreen UVA1 visible light photoaging clinical"),
    ("胜肽与屏障", "topical peptide OR copper peptide GHK skin aging clinical"),
    ("烟酰胺与修护", "topical niacinamide skin barrier photoaging clinical trial"),
]
MAX_NEW_PER_RUN = 12

def fetch_json(url, timeout=15):
    req = urllib.request.Request(url, headers={"User-Agent": "DermaEvidenceBot/1.1"})
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return json.loads(resp.read().decode("utf-8"))

def main():
    os.makedirs("data", exist_ok=True)
    today = datetime.date.today().isoformat()
    feed = {"updated_at": today, "fx_cny": {}, "latest_pubmed": [], "added_to_refs": 0}

    # 1. Live FX rates relative to CNY
    try:
        fx = fetch_json("https://open.er-api.com/v6/latest/CNY")
        rates = fx.get("rates", {})
        for code in ("USD", "GBP", "EUR", "JPY", "CHF"):
            if rates.get(code):
                feed["fx_cny"][code] = round(1.0 / float(rates[code]), 6 if code == "JPY" else 4)
    except Exception as e:
        feed["fx_error"] = str(e)

    # 2. Load existing refs.json for PMID deduplication
    refs_path = os.path.join("data", "refs.json")
    refs = []
    if os.path.exists(refs_path):
        try:
            with open(refs_path, "r", encoding="utf-8") as f:
                refs = json.load(f)
        except Exception:
            refs = []
    seen_pmids = {str(r.get("pmid", "")).strip() for r in refs if r.get("pmid")}
    existing_ids = {str(r.get("id", "")).strip() for r in refs if r.get("id")}
    auto_seq = sum(1 for r in refs if str(r.get("id", "")).startswith("A")) + 1

    # 3. Multi-pathway PubMed search (sort by newest pub date)
    new_entries = []
    for pathway, q in PATHWAY_QUERIES:
        try:
            term = urllib.parse.quote(q)
            sr = fetch_json(
                f"https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi"
                f"?db=pubmed&retmode=json&retmax=5&sort=pub+date&term={term}"
            )
            ids = sr.get("esearchresult", {}).get("idlist", [])
            if not ids:
                continue
            mr = fetch_json(
                f"https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi"
                f"?db=pubmed&retmode=json&id={','.join(ids)}"
            )
            res = mr.get("result", {})
            for uid in ids:
                it = res.get(uid)
                if not it:
                    continue
                pmid = str(uid).strip()
                title = (it.get("title") or "").strip().rstrip(".")
                source = (it.get("source") or "PubMed").strip()
                pubdate = (it.get("pubdate") or today[:4]).strip()
                ym = re.search(r"(20\d{2})", pubdate)
                year = ym.group(1) if ym else today[:4]
                url = f"https://pubmed.ncbi.nlm.nih.gov/{pmid}/"

                if len(feed["latest_pubmed"]) < 18:
                    feed["latest_pubmed"].append({
                        "pmid": pmid,
                        "pathway": pathway,
                        "title": title,
                        "source": source,
                        "pubdate": pubdate,
                        "url": url,
                    })

                if pmid and pmid not in seen_pmids and title and len(new_entries) < MAX_NEW_PER_RUN:
                    seen_pmids.add(pmid)
                    rid = f"A{auto_seq}"
                    while rid in existing_ids:
                        auto_seq += 1
                        rid = f"A{auto_seq}"
                    existing_ids.add(rid)
                    auto_seq += 1
                    new_entries.append({
                        "id": rid,
                        "year": year,
                        "grade": "新收录 · 待人工分级",
                        "pathway": pathway,
                        "cat": "自动抓取 · PubMed",
                        "journal": f"{source} · {pubdate}",
                        "pmid": pmid,
                        "title": title,
                        "summary": "由后台自动化机器人从 PubMed 实时索引抓取，未生成主观临床结论；可点击「查看原文」或「用大白话讲」阅读摘要要点。",
                        "limit": "新收录文献尚未经过人工循证分级复核，仅供参考追踪。",
                        "url": url,
                        "added_at": today,
                    })
        except Exception as e:
            feed.setdefault("pubmed_errors", []).append(f"{pathway}: {e}")

    if new_entries:
        refs = new_entries + refs
        with open(refs_path, "w", encoding="utf-8") as f:
            json.dump(refs, f, ensure_ascii=False, indent=2)
            f.write("\n")
        feed["added_to_refs"] = len(new_entries)

    with open(os.path.join("data", "live_feed.json"), "w", encoding="utf-8") as f:
        json.dump(feed, f, ensure_ascii=False, indent=2)
        f.write("\n")
    print(
        f"Updated live_feed.json ({today}): {len(feed['fx_cny'])} FX, "
        f"{len(feed['latest_pubmed'])} feed items, +{feed['added_to_refs']} new refs in refs.json (total={len(refs)})"
    )

if __name__ == "__main__":
    main()
