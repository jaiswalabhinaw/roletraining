#!/usr/bin/env python3
"""Puts the one site footer (scripts/footer.html) on every public page.

To change the footer: edit scripts/footer.html and push. The bot runs this script.
Never touched: LMS, course app, admin and CRM pages.

  python3 scripts/apply-footer.py           update the pages
  python3 scripts/apply-footer.py --check   only say how many pages are not up to date
"""
import pathlib, re, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
FOOTER = (ROOT / "scripts/footer.html").read_text(encoding="utf-8").strip()
CSS = '<link rel="stylesheet" href="/css/footer.css?v=1">'
SKIP_FOLDERS = {".git", ".github", "lms", "course", "scripts", "node_modules"}
SKIP_FILES = re.compile(r"^(admin.*|job-admin.*|google[0-9a-f]+)\.html$")
if FOOTER.count("<footer") != 1 or not FOOTER.endswith("</footer>"):
    sys.exit("STOP. scripts/footer.html must hold exactly one <footer>. No page was changed.")

changed = 0
for page in sorted(ROOT.rglob("*.html")):
    rel = page.relative_to(ROOT)
    if rel.parts[0] in SKIP_FOLDERS or (len(rel.parts) == 1 and SKIP_FILES.match(rel.name)):
        continue
    with open(page, encoding="utf-8", newline="") as f:
        old = f.read()
    end = old.rfind("</body>")
    if end < 0:
        end = old.rfind("</html>")
    if end < 0:
        end = len(old)
    # Pages in the main folder use links without the first "/", as before. 404.html opens at any address.
    footer = FOOTER
    if len(rel.parts) == 1 and rel.name != "404.html":
        footer = re.sub(r'href="/([\w-]+\.html)"', r'href="\1"', footer)
    # The site footer is the last <footer> of the page.
    start = old.rfind("<footer", 0, end)
    if start >= 0:
        stop = old.index("</footer>", start) + len("</footer>")
        new = old[:start] + footer + old[stop:]
    else:
        new = old[:end] + footer + old[end:]
    new = re.sub(r'<link rel="stylesheet" href="/css/footer\.css[^>]*>', "", new, count=1)
    spot = "</head>" if "</head>" in new else "<footer class=\"ft\""
    new = new.replace(spot, CSS + spot, 1)
    if new != old:
        changed += 1
        if "--check" not in sys.argv:
            with open(page, "w", encoding="utf-8", newline="") as f:
                f.write(new)
print("Footer: %d pages %s" % (changed, "are not up to date" if "--check" in sys.argv else "updated"))
