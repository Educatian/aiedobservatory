"""Re-check the primary source behind every record the canonical file marks as verified.

For each record with verification_status == "supported":
  - each evidence span: fetch its source_url, check the stored quote appears verbatim
    (whitespace/case/quote-mark normalised). If the live page fails or lacks the quote,
    try the repo snapshot (raw_file), then the Internet Archive's closest capture.
  - records with no evidence spans: check each source document resolves (live, snapshot
    or archive) and store an AI-mentioning sentence from it as an anchor quote.

Writes data/canonical/provenance-ledger.json. Never upgrades a record: it only confirms
or downgrades. Run: python scripts/verify_provenance.py
"""
import concurrent.futures as cf
import datetime as dt
import hashlib
import io
import json
import re
import sys
import urllib.parse
from pathlib import Path

import requests
from bs4 import BeautifulSoup
from pypdf import PdfReader
from rapidfuzz import fuzz

ROOT = Path(__file__).resolve().parent.parent
RECORDS = ROOT / "data" / "canonical" / "policy-records.json"
OUT = ROOT / "data" / "canonical" / "provenance-ledger.json"
UA = {"User-Agent": "Mozilla/5.0 (compatible; AIED-Observatory-Provenance/1.0; +https://github.com/Educatian/aiedobservatory)"}
AI_RE = re.compile(r"\b(artificial intelligence|generative ai|genai|\bai\b|chatgpt)", re.I)


def norm(s: str) -> str:
    s = s.replace("’", "'").replace("‘", "'").replace("“", '"').replace("”", '"')
    s = s.replace("–", "-").replace("—", "-").replace(" ", " ").replace("&#8211;", "-")
    return re.sub(r"\s+", " ", re.sub(r"[^\w\s'\"-]", " ", s.lower())).strip()


def to_text(body: bytes, ctype: str, url: str) -> str:
    if body[:5] == b"%PDF-" or "pdf" in (ctype or "") or url.lower().endswith(".pdf"):
        try:
            return "\n".join((p.extract_text() or "") for p in PdfReader(io.BytesIO(body)).pages)
        except Exception:
            return ""
    soup = BeautifulSoup(body, "html.parser")
    for t in soup(["script", "style", "noscript"]):
        t.decompose()
    return soup.get_text(" ")


def fetch(url: str):
    try:
        r = requests.get(url, headers=UA, timeout=30, allow_redirects=True)
        return {"status": r.status_code, "final_url": r.url, "ok": r.ok and len(r.content) > 200,
                "sha256": hashlib.sha256(r.content).hexdigest(), "text": to_text(r.content, r.headers.get("content-type", ""), url) if r.ok else ""}
    except Exception as e:  # network failure is a result, not a crash
        return {"status": None, "final_url": None, "ok": False, "error": type(e).__name__, "text": ""}


def archive(url: str):
    try:
        j = requests.get("https://archive.org/wayback/available", params={"url": url}, headers=UA, timeout=30).json()
        snap = j.get("archived_snapshots", {}).get("closest")
        if not snap or not snap.get("available"):
            return None
        raw = re.sub(r"/web/(\d+)/", r"/web/\1id_/", snap["url"])  # id_ = original bytes, no toolbar
        f = fetch(raw)
        f["archive_url"], f["archive_timestamp"] = snap["url"], snap["timestamp"]
        return f if f["ok"] else None
    except Exception:
        return None


def snapshot(raw_file):
    if not raw_file:
        return None
    p = ROOT / raw_file
    if not p.exists():
        return None
    b = p.read_bytes()
    return {"path": raw_file, "sha256": hashlib.sha256(b).hexdigest(), "text": to_text(b, "", raw_file)}


FUZZY_MIN = 90  # partial_ratio floor for a quote that differs only in formatting


def score(text: str, quote: str) -> float:
    t, q = norm(text), norm(quote)
    return fuzz.partial_ratio(q, t) if t and q else 0.0


def contains(text: str, quote: str) -> bool:
    t, q = norm(text), norm(quote)
    if not q:
        return False
    if q in t or (len(q) >= 40 and fuzz.partial_ratio(q, t) >= FUZZY_MIN):
        return True
    # PDFs break lines/hyphenate: accept if every 8-word window of the quote is present
    words = q.split()
    if len(words) < 8:
        return False
    wins = [" ".join(words[i:i + 8]) for i in range(0, len(words) - 7, 4)]
    return all(w in t for w in wins)


def anchor_sentence(text: str):
    for s in re.split(r"(?<=[.!?])\s+", re.sub(r"\s+", " ", text)):
        if AI_RE.search(s) and 40 <= len(s) <= 320:
            return s.strip()
    return None


def main():
    records = json.loads(RECORDS.read_text(encoding="utf-8"))
    today = dt.date.today().isoformat()
    targets = [r for r in records if r.get("verification_status") == "supported"]
    raw_by_url = {d["url"]: d.get("raw_file") for r in records for d in r["source_documents"]}
    urls = sorted({e["source_url"] for r in targets for e in (r.get("evidence_spans") or [])}
                  | {d["url"] for r in targets if not r.get("evidence_spans") for d in r["source_documents"]})
    print(f"fetching {len(urls)} urls", file=sys.stderr)
    with cf.ThreadPoolExecutor(12) as ex:
        live = dict(zip(urls, ex.map(fetch, urls)))
    arch_cache, snap_cache = {}, {}

    def get_arch(u):
        if u not in arch_cache:
            arch_cache[u] = archive(u)
        return arch_cache[u]

    def get_snap(u):
        if u not in snap_cache:
            snap_cache[u] = snapshot(raw_by_url.get(u))
        return snap_cache[u]

    def check(url, quote):
        """Return (status, evidence) for one quote against live -> snapshot -> archive."""
        lv = live[url]
        ev = {"url": url, "retrieved_at": today, "http_status": lv["status"], "final_url": lv.get("final_url"),
              "live_sha256": lv.get("sha256") if lv["ok"] else None}
        if lv["ok"] and (quote is None or contains(lv["text"], quote)):
            if quote is not None:
                ev["match_score"] = round(score(lv["text"], quote))
            return "verified_live", ev, lv["text"]
        sn = get_snap(url)
        if sn and (quote is None or contains(sn["text"], quote)):
            ev.update(snapshot_path=sn["path"], snapshot_sha256=sn["sha256"])
            return ("verified_live" if lv["ok"] and quote is None else "verified_snapshot"), ev, sn["text"]
        ar = get_arch(url)
        if ar and (quote is None or contains(ar["text"], quote)):
            ev.update(archive_url=ar["archive_url"], archive_timestamp=ar["archive_timestamp"])
            return "verified_archive", ev, ar["text"]
        texts = [d["text"] for d in (lv, sn, ar) if d and d.get("text")]
        if quote is not None and texts:
            ev["match_score"] = round(max(score(t, quote) for t in texts))
            ev["failure"] = "paraphrase_not_in_source" if ev["match_score"] < 75 else "quote_not_found"
        else:
            ev["failure"] = "no_readable_text" if (lv["ok"] or sn or ar or lv["status"] in (200, 403)) else "source_unreachable"
        return "unverified", ev, ""

    ledger = []
    for r in targets:
        items = []
        spans = r.get("evidence_spans") or []
        if spans:
            for s in spans:
                st, ev, _ = check(s["source_url"], s["quote"])
                items.append({"kind": "evidence_span", "field": s["field"], "quote": s["quote"], "status": st, **ev})
        else:
            for d in r["source_documents"]:
                st, ev, text = check(d["url"], None)
                anchor = anchor_sentence(text) if text else None
                if st != "unverified" and not anchor:
                    st, ev["failure"] = "unverified", "no_ai_text_in_source"
                items.append({"kind": "source_document", "document_id": d.get("document_id"), "title": d.get("title"),
                              "quote": anchor, "quote_origin": "extracted_anchor" if anchor else None, "status": st, **ev})
        n_ok = sum(i["status"] != "unverified" for i in items)
        status = "verified" if items and n_ok == len(items) else ("partially_verified" if n_ok else "unverified")
        ledger.append({"record_id": r["record_id"], "state_abbr": r["state_abbr"], "jurisdiction_name": r["jurisdiction_name"],
                       "prior_status": "supported", "status": status, "items_checked": len(items), "items_verified": n_ok,
                       "items": items})
    for r in records:
        if r.get("verification_status") != "supported":
            ledger.append({"record_id": r["record_id"], "state_abbr": r["state_abbr"], "jurisdiction_name": r["jurisdiction_name"],
                           "prior_status": r.get("verification_status"), "status": "unverified", "items_checked": 0,
                           "items_verified": 0, "items": [], "note": "Not marked verified before this audit; not upgraded."})
    out = {"generated_at": dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds"),
           "method": "Live fetch, then repository snapshot, then Internet Archive closest capture. A quote counts as found when it appears after whitespace, case and punctuation normalisation, when all its 8-word windows appear, or at 90% partial similarity for quotes of 40+ characters.",
           "records": ledger}
    OUT.write_text(json.dumps(out, indent=1, ensure_ascii=False), encoding="utf-8")
    from collections import Counter
    print(Counter(x["status"] for x in ledger), Counter(i["status"] for x in ledger for i in x["items"]))


if __name__ == "__main__":
    main()
