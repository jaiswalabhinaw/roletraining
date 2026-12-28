#!/usr/bin/env python3
"""Tell Google about new and closed job pages (Indexing API).

Google allows this API only for pages with JobPosting markup, so each page is
opened on the live site first and skipped when the markup is missing. No other
page type may be sent. Default quota: 200 a day.

  python3 scripts/notify-google-jobs.py          jobs added since yesterday, and jobs that closed yesterday
  python3 scripts/notify-google-jobs.py --all    every open job (first run)
  python3 scripts/notify-google-jobs.py --dry    show the pages, send nothing

The service account key (JSON) is read from the environment variable
GOOGLE_INDEXING_KEY, a GitHub Actions secret. Never put it in a file here.
"""
import base64
import datetime as dt
import json
import os
import pathlib
import re
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.parse
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parents[1]
LIMIT = 150
AGENT = {"User-Agent": "Mozilla/5.0 (job page check)"}


def jobs():
    if (ROOT / "data/jobs.json").is_file():
        data = json.loads((ROOT / "data/jobs.json").read_text(encoding="utf-8"))
        rows = data if isinstance(data, list) else data["jobs"]
        return [(j, f"https://jobjila.com/job/{j['slug']}/") for j in rows if j.get("slug")]
    rows = json.loads((ROOT / "jobs.json").read_text(encoding="utf-8"))
    return [(j, "https://rolebasedtraining.in/" + j["detailUrl"]) for j in rows if j.get("detailUrl")]


def pick(everything):
    today = (dt.datetime.now(dt.timezone.utc) + dt.timedelta(hours=5, minutes=30)).date()
    yesterday = (today - dt.timedelta(days=1)).isoformat()
    today = today.isoformat()
    opened, closed = [], []
    for job, url in jobs():
        if not job.get("originalPostedDate"):
            continue  # no posting date, so no JobPosting markup
        end = job.get("employerClosingDate") or job.get("validThrough") or "9999"
        if end < today:
            if end == yesterday:
                closed.append(url)
        elif everything or job.get("publishedDate", "") >= yesterday:
            opened.append(url)
    return opened, closed


def page(url):
    try:
        with urllib.request.urlopen(urllib.request.Request(url, headers=AGENT), timeout=20) as r:
            return r.read().decode("utf-8", "ignore")
    except urllib.error.URLError:
        return ""


def b64(data):
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode()


def token(key, scope="https://www.googleapis.com/auth/indexing"):
    now = int(time.time())
    claims = {"iss": key["client_email"], "scope": scope,
              "aud": "https://oauth2.googleapis.com/token", "iat": now, "exp": now + 3000}
    unsigned = b64(b'{"alg":"RS256","typ":"JWT"}') + "." + b64(json.dumps(claims).encode())
    with tempfile.NamedTemporaryFile("w") as f:  # readable only by this user, removed at once
        f.write(key["private_key"])
        f.flush()
        sign = subprocess.run(["openssl", "dgst", "-sha256", "-sign", f.name], input=unsigned.encode(),
                              capture_output=True, check=True).stdout
    body = urllib.parse.urlencode({"grant_type": "urn:ietf:params:oauth:grant-type:jwt-bearer",
                                   "assertion": unsigned + "." + b64(sign)}).encode()
    with urllib.request.urlopen("https://oauth2.googleapis.com/token", body, timeout=20) as r:
        return json.load(r)["access_token"]


def send(url, auth):
    req = urllib.request.Request("https://indexing.googleapis.com/v3/urlNotifications:publish",
                                 json.dumps({"url": url, "type": "URL_UPDATED"}).encode(),
                                 {"Content-Type": "application/json", "Authorization": "Bearer " + auth})
    try:
        with urllib.request.urlopen(req, timeout=20) as r:
            return r.status, ""
    except urllib.error.HTTPError as e:
        try:
            return e.code, json.load(e)["error"]["message"][:200]
        except (ValueError, KeyError):
            return e.code, ""


def main():
    dry = "--dry" in sys.argv
    opened, closed = pick("--all" in sys.argv)
    ready = []
    for url in opened:
        html = page(url)
        if '"JobPosting"' in html and not re.search(r'name="robots"[^>]*noindex', html):
            ready.append(url)
        else:
            print("skip (not live, no job markup, or hidden from Google):", url)
    ready += closed
    print(f"{len(ready)} pages to send ({len(closed)} closed yesterday)")
    if dry:
        print("\n".join(ready))
        return 0
    secret = os.environ.get("GOOGLE_INDEXING_KEY", "").strip()
    if not secret:
        print("GOOGLE_INDEXING_KEY is not set yet, so nothing was sent.")
        return 0
    try:
        auth = token(json.loads(secret))
    except Exception as e:  # never print the key or the request
        print("Could not sign in with the service account key:", type(e).__name__)
        return 1
    failed = 0
    for url in ready[:LIMIT]:
        code, why = send(url, auth)
        print(code, url, why)
        failed += code != 200
        if code == 403:
            print("Add the service account as an Owner of this site in Search Console, and enable the Indexing API.")
            break
        if code == 429:
            print("Daily limit reached. The rest will be found through the sitemap.")
            break
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
