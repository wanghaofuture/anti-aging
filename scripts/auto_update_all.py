
def fetch_pubmed_abstract(pmid):
    """Fetch real AbstractText from PubMed efetch XML (empty string on failure)."""
    import urllib.request, xml.etree.ElementTree as ET
    try:
        url = f"https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi?db=pubmed&id={pmid}&retmode=xml"
        req = urllib.request.Request(url, headers={"User-Agent": "DermaEvidenceBot/1.0"})
        with urllib.request.urlopen(req, timeout=12) as resp:
            xml_bytes = resp.read()
        root = ET.fromstring(xml_bytes)
        parts = ["".join(n.itertext()).strip() for n in root.findall(".//AbstractText")]
        return " ".join(p for p in parts if p)[:900]
    except Exception:
        return ""

#!/usr/bin/env python3
"""全自动后台数据更新机器人：每周自动拉取最新汇率与 PubMed 6 大抗衰路径临床新论文，
按研究类型/标题关键词自动初评循证等级，去重后同步至 data/refs.json 与 data/live_feed.json，
并自动回填历史「待人工分级」条目的初评等级。"""
import datetime, json, urllib.request, urllib.parse, os, re

PATHWAY_QUERIES = [
    ("维 A 衍生物", "topical retinaldehyde OR retinol photoaging randomized clinical trial"),
    ("维 C 与抗氧化", "topical ascorbic acid ferulic acid skin aging clinical trial"),
    ("补骨脂酚", "bakuchiol topical skin aging clinical trial"),
    ("光老化防晒", "broad spectrum sunscreen UVA1 visible light photoaging clinical"),
    ("胜肽与屏障", "(topical peptide OR GHK-Cu OR palmitoyl peptide) AND (skin aging OR wrinkle OR photoaging) AND clinical"),
    ("烟酰胺与修护", "topical niacinamide AND (skin barrier OR photoaging OR hyperpigmentation) AND clinical trial"),
]
MAX_NEW_PER_RUN = 12

def fetch_json(url, timeout=15):
    req = urllib.request.Request(url, headers={"User-Agent": "DermaEvidenceBot/1.2"})
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return json.loads(resp.read().decode("utf-8"))


SKIN_WHITELIST_RE = re.compile(
    r"(?:skin|photoag|wrinkl|facial|dermal|epiderm|barrier|retin|bakuchiol|ascorb|vitamin\s*c|"
    r"niacinamide|sunscreen|photoprotect|\buva\b|\buvb\b|melasma|hyperpigment|collagen|elastin|"
    r"cosmeceut|dermocosmet|stratum\s*corneum|anti[\s\-]?ag|aging\s*skin|ageing\s*skin)",
    re.I
)
NOISE_BLACKLIST_RE = re.compile(
    r"(?:virulence|pathogen|biofilm|gut\s*microbi|intestinal|colitis|tumor|tumour|carcinoma|melanoma\s*cell|antibiotic)|kills?\s+bacteria|virulence|qsec|limosilactobacillus|antimicrobial|antibacterial|psoriasiform|psoriasis|langerhans|chitosan-coated|il-10-loaded|plga\s+nanoparticles|gut\s+microbial|jak2/stat3|th17|vet\s+res|veterinary|in\s+vitro\s+evaluation.*apoptosis|carcinoma|melanoma|glioma|hepatocyte|arthritis|diabetic\s+wound",
    re.I
)
def is_skincare_relevant(title):
    t = title or ""
    if not SKIN_WHITELIST_RE.search(t):
        return False
    if NOISE_BLACKLIST_RE.search(t):
        return False
    return True

def classify_grade(title, pubtypes=None):
    """根据 PubMed 文献类型与标题关键词进行客观自动初评（标注「自动初评」保持透明）。"""
    t = (title or "").lower()
    pt = " ".join(str(x).lower() for x in (pubtypes or []))
    hay = t + " " + pt

    if "network meta-analysis" in hay or "meta-analysis" in hay:
        return "A 级（Meta 分析 · 自动初评）"
    if "systematic review" in hay:
        return "A 级（系统综述 · 自动初评）"
    if ("double-blind" in hay or "double blind" in hay) and ("randomized" in hay or "randomised" in hay):
        return "A 级（双盲 RCT · 自动初评）"
    if "randomized controlled trial" in hay or "randomised controlled trial" in hay or re.search(r"\brct\b", t):
        return "A 级（随机对照 · 自动初评）"
    if "split-face" in hay or "split face" in hay or "half-face" in hay:
        return "B 级（分脸对照 · 自动初评）"
    if "vehicle-controlled" in hay or "placebo-controlled" in hay or "controlled study" in hay or "clinical trial" in hay or "prospective" in hay or "comparative study" in hay:
        return "B 级（临床对照 · 自动初评）"
    if "review" in pt or re.search(r"\breview\b", t):
        return "综述（自动初评）"
    if any(k in hay for k in ["proteomic", "transcriptomic", "mechanism", "molecular", "penetration", "permeation", "formulation", "stability", "stratum corneum", "in vitro", "ex vivo", "histolog"]):
        return "机制研究（自动初评）"
    if any(k in hay for k in ["pilot", "open-label", "open label", "case report", "case series", "survey", "observational"]):
        return "初步观察（自动初评）"
    return "新收录（自动初评）"

def main():
    os.makedirs("data", exist_ok=True)
    today = datetime.date.today().isoformat()
    feed = {"updated_at": today, "fx_cny": {}, "latest_pubmed": [], "added_to_refs": 0, "auto_graded_existing": 0}

    # 1. Live FX rates relative to CNY
    try:
        fx = fetch_json("https://open.er-api.com/v6/latest/CNY")
        rates = fx.get("rates", {})
        for code in ("USD", "GBP", "EUR", "JPY", "CHF"):
            if rates.get(code):
                feed["fx_cny"][code] = round(1.0 / float(rates[code]), 6 if code == "JPY" else 4)
    except Exception as e:
        feed["fx_error"] = str(e)

    # 2. Load existing refs.json & retroactively auto-grade any pending items
    refs_path = os.path.join("data", "refs.json")
    refs = []
    if os.path.exists(refs_path):
        try:
            with open(refs_path, "r", encoding="utf-8") as f:
                refs = json.load(f)
        except Exception:
            refs = []

    # Remove clearly off-topic previously auto-fetched entries (keeps all curated core/N/C refs untouched)
    before_n = len(refs)
    refs = [r for r in refs if not (str(r.get("id","")).startswith("A") and not is_skincare_relevant(r.get("title","")))]
    pruned_noise = before_n - len(refs)
    feed["pruned_offtopic"] = pruned_noise
    graded_existing = 0
    for r in refs:
        g = str(r.get("grade", ""))
        if not g or "待人工分级" in g or "待分级" in g:
            r["grade"] = classify_grade(r.get("title", ""), r.get("pubtypes"))
            r["summary"] = "已由后台机器人按研究类型自动初评等级，未人工改写临床结论；可点击「查看原文」或「用大白话讲」阅读摘要要点。"
            r["limit"] = "自动初评基于 PubMed 文献类型与标题关键词，不等同于专家全文复核。"
            graded_existing += 1
    feed["auto_graded_existing"] = graded_existing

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
                pubtypes = it.get("pubtype") or []
                ym = re.search(r"(20\d{2})", pubdate)
                year = ym.group(1) if ym else today[:4]
                url = f"https://pubmed.ncbi.nlm.nih.gov/{pmid}/"
                auto_grade = classify_grade(title, pubtypes)

                if len(feed["latest_pubmed"]) < 18:
                    feed["latest_pubmed"].append({
                        "pmid": pmid,
                        "pathway": pathway,
                        "grade": auto_grade,
                        "title": title,
                        "source": source,
                        "pubdate": pubdate,
                        "url": url,
                    })

                if pmid and pmid not in seen_pmids and title and is_skincare_relevant(title) and len(new_entries) < MAX_NEW_PER_RUN:
                    seen_pmids.add(pmid)
                    rid = f"A{auto_seq}"
                    while rid in existing_ids:
                        auto_seq += 1
                        rid = f"A{auto_seq}"
                    existing_ids.add(rid)
                    auto_seq += 1
                    abs_txt = fetch_pubmed_abstract(pmid)
                    if abs_txt:
                        time.sleep(0.35)
                    new_entries.append({
                        "id": rid,
                        "year": year,
                        "grade": auto_grade,
                        "pathway": pathway,
                        "cat": "自动抓取 · PubMed",
                        "journal": f"{source} · {pubdate}",
                        "pmid": pmid,
                        "title": title,
                        "abstract": abs_txt,
                        "summary": (abs_txt[:220] + ("…" if len(abs_txt) > 220 else "")) if abs_txt else "已由后台机器人从 PubMed 实时抓取并按研究类型自动初评等级，未人工改写临床结论；可点击「查看原文」或「用大白话讲」阅读摘要要点。",
                        "limit": "自动初评基于 PubMed 文献类型与标题关键词，不等同于专家全文复核。",
                        "url": url,
                        "added_at": today,
                    })
        except Exception as e:
            feed.setdefault("pubmed_errors", []).append(f"{pathway}: {e}")

    # Backfill real PubMed AbstractText for up to 10 existing auto-fetched refs missing abstract
    backfilled_abs = 0
    for r in refs:
        if backfilled_abs >= 10:
            break
        if r.get("pmid") and not r.get("abstract") and "自动抓取" in str(r.get("cat", "")):
            abs_txt = fetch_pubmed_abstract(str(r["pmid"]).strip())
            if abs_txt:
                r["abstract"] = abs_txt
                if str(r.get("summary", "")).startswith("已由后台机器人从 PubMed 实时抓取"):
                    r["summary"] = abs_txt[:220] + ("…" if len(abs_txt) > 220 else "")
                backfilled_abs += 1
            time.sleep(0.35)
    feed["backfilled_abstracts"] = backfilled_abs

    if new_entries or graded_existing or pruned_noise or backfilled_abs:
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
        f"+{feed['added_to_refs']} new refs, auto-graded {graded_existing}, backfilled {backfilled_abs} abstracts (total={len(refs)})"
    )

if __name__ == "__main__":
    main()
