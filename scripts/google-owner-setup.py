#!/usr/bin/env python3
"""Make the service account an owner of this site, without the "Add user" box.

Google gives a file name for this account and site. The file goes on the site,
then Google checks it. Both steps use the Site Verification API.

  python3 scripts/google-owner-setup.py file     create the verification file
  python3 scripts/google-owner-setup.py verify   ask Google to check it

The file is not a secret. Keep it on the site: Google checks it again later.
"""
import importlib.util
import json
import os
import pathlib
import re
import sys
import time
import urllib.error
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parents[1]
SITE = "https://jobjila.com/" if (ROOT / "data/jobs.json").is_file() else "https://rolebasedtraining.in/"
API = "https://www.googleapis.com/siteVerification/v1/"
spec = importlib.util.spec_from_file_location("notify", ROOT / "scripts/notify-google-jobs.py")
notify = importlib.util.module_from_spec(spec)
spec.loader.exec_module(notify)


def call(path, body, auth):
    req = urllib.request.Request(API + path, json.dumps(body).encode(),
                                 {"Content-Type": "application/json", "Authorization": "Bearer " + auth})
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            return json.load(r)
    except urllib.error.HTTPError as e:
        try:
            why = json.load(e)["error"]["message"]
        except (ValueError, KeyError):
            why = ""
        sys.exit(f"Google answered {e.code}: {why[:400]}")


def main():
    secret = os.environ.get("GOOGLE_INDEXING_KEY", "").strip()
    if not secret:
        sys.exit("The secret GOOGLE_INDEXING_KEY is not set in this repository.")
    try:
        auth = notify.token(json.loads(secret), "https://www.googleapis.com/auth/siteverification")
    except Exception as e:  # never print the key
        sys.exit("Could not sign in with the key. Paste the whole JSON file again. " + type(e).__name__)
    site = {"type": "SITE", "identifier": SITE}
    name = call("token", {"site": site, "verificationMethod": "FILE"}, auth)["token"]
    if not re.fullmatch(r"google[0-9a-z]+\.html", name):
        sys.exit("Unexpected file name from Google.")
    text = "google-site-verification: " + name
    if sys.argv[1:] == ["file"]:
        (ROOT / name).write_text(text, encoding="utf-8")
        print("Created", name)
        return
    for _ in range(30):
        if notify.page(SITE + name + "?t=" + str(int(time.time()))).strip() == text:
            break
        time.sleep(10)
    else:
        sys.exit("The file is not live yet. Wait five minutes and run this again.")
    call("webResource?verificationMethod=FILE", {"site": site}, auth)
    print("Done. The service account is now an owner of", SITE)


if __name__ == "__main__":
    main()
