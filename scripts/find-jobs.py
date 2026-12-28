#!/usr/bin/env python3
"""Find fresh India IT jobs in companies' own public career lists.

  python3 scripts/find-jobs.py                    rolebasedtraining.in: today's mix of 5
  python3 scripts/find-jobs.py --site jobjila     jobjila.com: internships, freshers, non-IT
  python3 scripts/find-jobs.py --count 10         a longer shortlist, at most 2 per company
  python3 scripts/find-jobs.py --all              every match, newest first
  python3 scripts/find-jobs.py --days 14          look further back (default 10)
  python3 scripts/find-jobs.py --show URL         full text of one job, for writing it up
  python3 scripts/find-jobs.py --closed           posted jobs the company has taken down
  python3 scripts/find-jobs.py --closed --mark    ... and mark them closed in jobs.json

Reads the public Greenhouse and Lever lists named in data/career-lists.json. These
are published by each company for job seekers; no login is used. The posting date is
the company's own. It only finds jobs: write them up by JOB-RULES.md in the jobjila
repository, then run update-job-seo.py.
"""
import argparse
import datetime as dt
import html
import json
import re
import sys
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
INDIA = re.compile(r"\bindia\b|bengaluru|bangalore|gurugram|gurgaon|noida|hyderabad|mumbai|pune|chennai|delhi|kolkata|ahmedabad", re.I)
IT = re.compile(r"engineer|developer|architect|devops|\bsre\b|reliability|cloud|security|data|machine learning|\bai\b|\bml\b|presales|pre-sales|solutions? consultant|technical|software|platform|infrastructure|network|\bqa\b|\bsdet\b|test|sap\b|salesforce|\bit\b|support|service delivery|product manager|program manager", re.I)
NOT_IT = re.compile(r"account(ing|ant| executive| manager)|recruit|talent|\bhr\b|human resources|finance|legal|counsel|marketing|payroll|tax|facilities|office manager|sales development|collections|warehouse|content|field sales|relationship manager|category", re.I)
LEAD = re.compile(r"\b(director|head|vp|vice president|principal|cto|cio|(senior|sr\.?|engineering|delivery|group) manager|manager,? engineering)\b", re.I)
# jobjila.com: internships and entry level first, then non-IT office, sales and support work
ENTRY = re.compile(r"\bintern\b|internship|trainee|graduate|fresher|apprentice|junior|\bjr\b|(?<!senior )(?<!sr )(?<!sr. )\bassociate\b(?! (director|staff|partner|legal))", re.I)
NON_IT = re.compile(r"customer support|business development|field sales|sales (executive|specialist|assistant)|operations (associate|specialist|executive)|accounts? (receivable|payable)|payroll|recruit|talent|people (support|operations|experience)|seller|content|office|warehouse|collections|telecall", re.I)
SENIOR = re.compile(r"\b(senior|sr\.?|staff|principal|lead|head|director|vp|manager)\b", re.I)
CLOUD = re.compile(r"cloud|presales|pre-sales|solutions? (architect|engineer|consultant)|sales engineer|service delivery|infrastructure|technical account|customer (success )?engineer", re.I)
# the changing skill of the day, Monday first
SKILLS = [("AI and data", r"data|machine learning|\bai\b|\bml\b|analytics"), ("Cyber security", r"security|threat|\bsoc\b"),
          ("DevOps", r"devops|\bsre\b|reliability|platform"), ("QA", r"\bqa\b|\bsdet\b|test|quality"),
          ("SAP or Salesforce", r"\bsap\b|salesforce|oracle"), ("Support", r"support|technical services"), ("AI and data", r"data|machine learning|\bai\b|\bml\b")]


def key(url):
    """Some companies use one page for every job and only change gh_jid, so keep that number."""
    m = re.search(r"[?&]gh_jid=(\d+)", url)
    return url.split("?")[0].rstrip("/") + ("#" + m.group(1) if m else "")


def get(url):
    for _ in range(2):  # one retry: a list sometimes fails for a moment
        try:
            request = urllib.request.Request(url, headers={"User-Agent": "job-finder/1.0"})
            with urllib.request.urlopen(request, timeout=15) as response:
                return json.load(response)
        except Exception:
            pass
    return None


def plain(text):
    text = html.unescape(html.unescape(text or ""))
    text = re.sub(r"<(br|/p|/li|/h\d|/div)[^>]*>", "\n", text, flags=re.I)
    return re.sub(r"\n\s*\n+", "\n", re.sub(r"[ \t\xa0]+", " ", re.sub(r"<[^>]+>", " ", text))).strip()


def company_jobs(c):
    """All India jobs of one company, or None when its list could not be read."""
    out = []
    if c["list"] == "greenhouse":
        data = get(f"https://boards-api.greenhouse.io/v1/boards/{c['board']}/jobs")
        if not data or "jobs" not in data:
            return None
        for j in data["jobs"]:
            where = (j.get("location") or {}).get("name") or ""
            if INDIA.search(where):
                out.append({"date": (j.get("first_published") or "")[:10], "title": j["title"].strip(), "where": where, "url": j["absolute_url"],
                            "api": f"https://boards-api.greenhouse.io/v1/boards/{c['board']}/jobs/{j['id']}"})
    else:
        data = get(f"https://api.lever.co/v0/postings/{c['board']}?mode=json")
        if not isinstance(data, list):
            return None
        for j in data:
            where = (j.get("categories") or {}).get("location") or ""
            if j.get("country") == "IN" or INDIA.search(where):
                day = dt.datetime.fromtimestamp(j["createdAt"] / 1000, dt.timezone.utc).date().isoformat()
                out.append({"date": day, "title": j["text"].strip(), "where": where or "India", "url": j["hostedUrl"],
                            "api": f"https://api.lever.co/v0/postings/{c['board']}/{j['id']}"})
    for j in out:
        j["company"], j["startup"] = c["name"], bool(c.get("startup"))
    return out


def same(a, b):
    clean = lambda s: re.sub(r"[^a-z0-9]", "", re.sub(r"\(.*?\)", "", str(s).lower()))
    return clean(a["company"])[:12] == clean(b["company"])[:12] and clean(a["title"]) == clean(b["title"])


def full_text(job):
    data = get(job["api"]) or {}
    if "content" in data:
        return plain(data["content"])
    parts = [data.get("descriptionPlain") or ""] + [f"{x.get('text', '')}\n{plain(x.get('content'))}" for x in data.get("lists", [])] + [plain(data.get("additional"))]
    return "\n".join(p for p in parts if p).strip()


def pick(jobs, today, site="rbt", total=5):
    """RoleBasedTraining: 1 leadership, 1 startup, 2 cloud or presales, 1 changing skill.
    Jobjila: internships and entry level, then non-IT. One job per company, two in a long list."""
    chosen, used = [], []
    per_company = 1 if total <= 5 else 2

    def take(kind, test, count=1):
        for j in jobs:
            # some lists carry placeholders ("TBD"); a real job has a real description
            if count and j not in used and sum(u["company"] == j["company"] for u in used) < per_company and test(j) and len(full_text(j).split()) >= 150:
                chosen.append({**j, "kind": kind})
                used.append(j)
                count -= 1

    if site == "jobjila":
        take("Fresher or internship", lambda j: ENTRY.search(j["title"]), (total + 1) // 2)
        take("Non-IT", lambda j: True, total - len(chosen))
        return chosen
    skill, rx = SKILLS[today.weekday()]
    take("IT leadership", lambda j: LEAD.search(j["title"]))
    take("Startup", lambda j: j["startup"] and not LEAD.search(j["title"]))
    take("Cloud or presales", lambda j: CLOUD.search(j["title"]) and not LEAD.search(j["title"]), 2)
    take(skill, lambda j: re.search(rx, j["title"], re.I) and not LEAD.search(j["title"]))
    take("Other IT", lambda j: not LEAD.search(j["title"]), max(0, total - len(chosen)))
    return chosen


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--all", action="store_true")
    ap.add_argument("--days", type=int, default=10)
    ap.add_argument("--site", choices=["rbt", "jobjila"], default="rbt")
    ap.add_argument("--count", type=int, default=5)
    ap.add_argument("--jobjila", default=str(ROOT.parent / "jobjila"), help="folder of the jobjila repository")
    ap.add_argument("--show")
    ap.add_argument("--closed", action="store_true")
    ap.add_argument("--mark", action="store_true")
    a = ap.parse_args()
    companies = json.loads((ROOT / "data/career-lists.json").read_text(encoding="utf-8"))
    with ThreadPoolExecutor(12) as pool:
        results = list(pool.map(company_jobs, companies))
    failed = [c["name"] for c, r in zip(companies, results) if r is None]
    found = [j for r in results if r for j in r]
    lists = {"rbt": ROOT / "jobs.json", "jobjila": Path(a.jobjila) / "data" / "jobs.json"}
    if not lists["jobjila"].is_file():
        sys.exit("The jobjila repository is needed next to this one, so no job goes on both sites.")
    path = lists[a.site]
    ours = json.loads(path.read_text(encoding="utf-8"))
    posted = [j for p in lists.values() for j in json.loads(p.read_text(encoding="utf-8"))]
    today = (dt.datetime.now(dt.timezone.utc) + dt.timedelta(hours=5.5)).date()

    if a.show:
        job = next((j for j in found if key(j["url"]) == key(a.show)), None)
        if not job:
            sys.exit("Not in the company's list any more. Do not post it.")
        print(f"{job['title']}\n{job['company']} | {job['where']} | posted {job['date']}\n{job['url']}\n\n{full_text(job)}")
        return

    if a.closed:
        live = {key(j["url"]) for j in found}
        gone = [j for j in ours if j.get("companyList") and j["companyList"] not in failed
                and key(j["applyUrl"]) not in live and j.get("validThrough", "9999") >= today.isoformat()]
        for j in gone:
            print(f"CLOSED {j['title']} | {j['company']}")
            if a.mark:
                j["validThrough"] = j["employerClosingDate"] = (today - dt.timedelta(days=1)).isoformat()
        if gone and a.mark:
            path.write_text(json.dumps(ours, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        print(f"{len(gone)} posted jobs are no longer on the company's list.")
    else:
        since = (today - dt.timedelta(days=a.days)).isoformat()
        def fits(title):
            if a.site == "jobjila":
                return not SENIOR.search(title) and bool(ENTRY.search(title) or NON_IT.search(title))
            return bool(IT.search(title)) and not NOT_IT.search(title)
        fresh = [j for j in found if j["date"] >= since and fits(j["title"])
                 and not any(same(j, o) or key(j["url"]) == key(str(o.get("applyUrl", ""))) for o in posted)]
        fresh.sort(key=lambda j: j["date"], reverse=True)
        for j in (fresh if a.all else pick(fresh, today, a.site, a.count)):
            print(f"{j['date']} | {j.get('kind', '')} | {j['title']} | {j['company']} | {j['where']}\n    {j['url']}")
        print(f"\n{len(found)} India jobs in {len(companies) - len(failed)} companies; {len(fresh)} fresh jobs for this site since {since}.")
    if failed:
        print("Could not read:", ", ".join(failed))


if __name__ == "__main__":
    main()
