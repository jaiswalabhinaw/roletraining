#!/usr/bin/env python3
"""Feature guard: stops a change that removes something by mistake.

It keeps a list of everything a visitor or the admin can use: functions, buttons,
headings, fields and links. If one is gone, this script fails and names it.

  python3 scripts/feature-guard.py                     check (run before every push)
  python3 scripts/feature-guard.py --accept "reason"   the OWNER agreed that these can go
"""
import datetime, glob, html, json, os, re, subprocess, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BASE = os.path.join(ROOT, "scripts", "feature-baseline.json")
LOG = os.path.join(ROOT, "scripts", "feature-removed.log")
# Files of one group may move things between them.
GROUPS = {
    "learning": ["course/index.html", "lms/*.html", "lms/*.js"],
    "crm": ["admin-preview.html"],
    "home": ["index.html"],
    "trainers": ["trainers.html"],
    "tools": ["career-kit.html", "presales-mock-assessment.html", "discovery-checklist.html", "career-assessment.html"],
    "shared": ["js/*.js"],
}


def words(s):
    s = re.sub(r"\$\{(?:[^{}]|\{[^{}]*\})*\}", " ", s)
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", s))).strip()[:70]


def features(paths):
    found = set()
    for pattern in paths:
        for path in sorted(glob.glob(os.path.join(ROOT, pattern))):
            t = open(path, encoding="utf-8").read()
            found |= {"function " + x for x in re.findall(r"function\s+(\w+)\s*\(", t)}
            found |= {"field " + x for x in re.findall(r"\bid=\\?[\"']([\w-]+)[\"']", t)}
            found |= {"action " + x for x in re.findall(r"<button[^>]*?\s(data-[a-z0-9]+)", t)}
            for tag, name in (("button", "button"), ("h2", "heading"), ("label", "label")):
                for x in re.findall(r"<%s\b[^>]*>(.*?)</%s>" % (tag, tag), t, re.S):
                    if re.search(r"[A-Za-z]{3}", words(x)):
                        found.add(name + " " + words(x))
            for attrs, x in re.findall(r"<a\b([^>]*)>(.*?)</a>", t, re.S):   # "Enroll Now" and "My Learning" are links that look like buttons
                if re.search(r"[A-Za-z]{3}", words(x)) and "job/" not in attrs and "jobs/" not in attrs:
                    found.add("link text " + words(x))
            if path.endswith(".html"):
                found |= {"link " + x for x in re.findall(r'href="(/?[\w/.-]+\.(?:html|xlsx|docx|csv|pdf))', t)}
    return found


# A page function with the name of a browser function replaces it: "open" once broke the Google sign-in window.
BROWSER = "open close print stop find focus blur alert confirm prompt fetch scroll scrollTo scrollBy moveTo resizeTo postMessage getSelection matchMedia requestAnimationFrame setTimeout setInterval".split()
clash = []
for path in sorted(glob.glob(os.path.join(ROOT, "lms", "*.js"))):
    text = open(path, encoding="utf-8").read()
    clash += ["%s: %s" % (os.path.relpath(path, ROOT), n) for n in BROWSER if re.search(r"(?m)^(?:async )?function %s\s*\(|^%s\s*=[^=]" % (n, n), text)]
if clash:
    print("STOP. These functions replace a browser function. Give them another name:\n  " + "\n  ".join(clash))
    sys.exit(1)

now = {g: sorted(features(p)) for g, p in GROUPS.items()}

# Nobody has to remember to add a page here: every file of the site is watched by itself.
listed = subprocess.run(["git", "ls-files", "-co", "--exclude-standard", "-z"], cwd=ROOT, capture_output=True, text=True, check=True).stdout.split("\0")
now["files"] = sorted("file " + f for f in listed if f and os.path.exists(os.path.join(ROOT, f)) and not f.startswith("scripts/feature-"))
named = {os.path.relpath(f, ROOT) for g in GROUPS.values() for p in g for f in glob.glob(os.path.join(ROOT, p))}
others = [f for f in listed if f.endswith((".html", ".js")) and "/" not in f and f not in named and os.path.exists(os.path.join(ROOT, f))]
now["other pages"] = sorted("%s: %s" % (f, x) for f in others for x in features([f]) if x.startswith(("function ", "field ", "action ", "button ", "link text ")))

# The checklist must name every tab and every module file.
checklist = open(os.path.join(ROOT, "CHECKLIST.md"), encoding="utf-8").read()
need = {os.path.relpath(f, ROOT) for f in glob.glob(os.path.join(ROOT, "lms", "*.js"))}
for page in ("lms/admin.html", "lms/studio.html"):
    for x in re.findall(r'<button data-v="[^"]*">(.*?)</button>', open(os.path.join(ROOT, page), encoding="utf-8").read(), re.S):
        need.add(re.sub(r"^\W+", "", words(x)))
missing = sorted(x for x in need if x not in checklist)
if missing:
    print("STOP. CHECKLIST.md does not name:\n  " + "\n  ".join(missing))
    sys.exit(1)
old = json.load(open(BASE, encoding="utf-8")) if os.path.exists(BASE) else {}
gone = {g: sorted(set(old.get(g, [])) - set(now[g])) for g in now}
gone = {g: x for g, x in gone.items() if x}
accept = sys.argv[2].strip() if len(sys.argv) > 2 and sys.argv[1] == "--accept" else ""
if gone and not accept:
    print("STOP. These things were there before and are gone now:")
    for g, x in gone.items():
        for i in x:
            print("  [%s] %s" % (g, i))
    print("Put them back, or ask the owner first and then run with --accept \"reason\".")
    sys.exit(1)
if gone:
    with open(LOG, "a", encoding="utf-8") as f:
        for g, x in gone.items():
            for i in x:
                f.write("%s\t%s\t%s\t%s\n" % (datetime.date.today(), g, i, accept))
if accept or not old or any(set(now[g]) - set(old.get(g, [])) for g in now):
    if "--check" not in sys.argv:
        json.dump(now, open(BASE, "w", encoding="utf-8"), indent=0, ensure_ascii=False)
print("OK. Nothing is missing. %d features are watched." % sum(len(x) for x in now.values()))
