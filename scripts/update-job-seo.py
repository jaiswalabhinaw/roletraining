#!/usr/bin/env python3
"""Keep the job pages ready for Google Jobs.

Run from the repository root:  python3 scripts/update-job-seo.py

For every job in jobs.json that has a detailUrl it:
  1. writes (or replaces) a schema.org JobPosting block in the job page,
  2. shows the full recruitment email on the page (no masking),
and then it adds <lastmod> dates for the job pages in sitemap.xml.

It is safe to run again and again; it only rewrites its own parts.
The GitHub Action in .github/workflows/job-seo.yml runs it after each
change to jobs.json or jobs/ on main.
"""
import datetime as dt
import html
import json
import re
import sys
from pathlib import Path
from urllib.parse import urlsplit, urlunsplit, unquote, quote

ROOT = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(".")
SITE = "https://rolebasedtraining.in/"
VALID_DAYS = 30  # portal default listing window when no employer closing date is supplied
DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")
SCHEMA_ID = "job-posting-schema"

CITIES = {
    "noida": "Noida", "greater noida": "Greater Noida", "gurugram": "Gurugram", "gurgaon": "Gurugram",
    "delhi": "Delhi", "new delhi": "New Delhi", "bengaluru": "Bengaluru", "bangalore": "Bengaluru",
    "chennai": "Chennai", "hyderabad": "Hyderabad", "mumbai": "Mumbai", "navi mumbai": "Navi Mumbai",
    "pune": "Pune", "kolkata": "Kolkata", "ahmedabad": "Ahmedabad", "jaipur": "Jaipur",
    "chandigarh": "Chandigarh", "mohali": "Mohali", "jalandhar": "Jalandhar", "ludhiana": "Ludhiana",
    "indore": "Indore", "kochi": "Kochi", "coimbatore": "Coimbatore", "thiruvananthapuram": "Thiruvananthapuram",
    "lucknow": "Lucknow", "bhubaneswar": "Bhubaneswar", "nagpur": "Nagpur", "vadodara": "Vadodara",
}
STATES = ["Punjab", "Haryana", "Karnataka", "Maharashtra", "Tamil Nadu", "Telangana", "Uttar Pradesh",
          "Kerala", "Gujarat", "Rajasthan", "West Bengal", "Madhya Pradesh"]
COUNTRIES = {"uae": "AE", "united arab emirates": "AE", "dubai": "AE", "singapore": "SG", "usa": "US"}


def country_of(loc):
    low = loc.lower()
    for word, code in COUNTRIES.items():
        if re.search(r"\b" + re.escape(word) + r"\b", low):
            return code
    return "IN"


def places(loc):
    loc = loc or ""
    country = country_of(loc)
    low = loc.lower()
    found = []
    # longest names first so "greater noida" wins over "noida"
    for key in sorted(CITIES, key=len, reverse=True):
        if re.search(r"\b" + re.escape(key) + r"\b", low) and CITIES[key] not in found:
            if not any(key in other.lower() for other in found):
                found.append(CITIES[key])
            low = re.sub(r"\b" + re.escape(key) + r"\b", " ", low)
    region = next((s for s in STATES if re.search(r"\b" + s.lower() + r"\b", loc.lower())), None)
    out = []
    for city in found:
        addr = {"@type": "PostalAddress", "addressLocality": city, "addressCountry": country}
        if region:
            addr["addressRegion"] = region
        out.append({"@type": "Place", "address": addr})
    if not out:
        addr = {"@type": "PostalAddress", "addressCountry": country}
        if region:
            addr["addressRegion"] = region
        out.append({"@type": "Place", "address": addr})
    return out


def experience(text):
    text = text or ""
    m = re.match(r"\s*(\d+)", text)
    if m:
        return {"@type": "OccupationalExperienceRequirements", "monthsOfExperience": int(m.group(1)) * 12}
    if re.search(r"fresher", text, re.I) and not re.search(r"experienc", text, re.I):
        return "no requirements"
    return None


def org_name(company):
    return re.sub(r"\s*\(.*?\)\s*", " ", company or "").strip() or company


def schema_for(job):
    # publishedDate is when the portal listed the role, not necessarily when
    # the employer first posted it. Only emit Google JobPosting when an exact
    # original employer posting date has been verified in the source data.
    original_posted = job.get("originalPostedDate", "")
    if not DATE_RE.fullmatch(str(original_posted)):
        return None
    posted = dt.date.fromisoformat(original_posted)
    # A genuine employer closing date takes precedence. Otherwise use the
    # portal's 30-day listing window from its own publication date.
    employer_closing = job.get("employerClosingDate", "")
    if DATE_RE.fullmatch(str(employer_closing)):
        valid = dt.date.fromisoformat(employer_closing)
    else:
        valid = dt.date.fromisoformat(job["publishedDate"]) + dt.timedelta(days=VALID_DAYS)
    parts = []
    if job.get("description"):
        parts.append("<p>" + html.escape(job["description"]) + "</p>")
    for label, key in (("Skills", "skills"), ("Experience", "experience"), ("Location", "location")):
        if job.get(key):
            parts.append(f"<p>{label}: " + html.escape(job[key]) + "</p>")
    contact = []
    if job.get("email"):
        contact.append("email " + html.escape(job["email"]))
    if job.get("phone"):
        contact.append("phone " + html.escape(job["phone"]))
    if contact:
        parts.append("<p>Recruitment contact: " + ", ".join(contact) + ".</p>")
    data = {
        "@context": "https://schema.org/",
        "@type": "JobPosting",
        "title": job["title"],
        "description": "".join(parts) or html.escape(job["title"]),
        "datePosted": posted.isoformat(),
        "validThrough": valid.isoformat() + "T23:59:59+05:30",
        "hiringOrganization": {"@type": "Organization", "name": org_name(job.get("company"))},
        "jobLocation": places(job.get("location")),
        "directApply": False,
        "url": SITE + job["detailUrl"],
    }
    if job.get("skills"):
        data["skills"] = job["skills"]
    exp = experience(job.get("experience"))
    if exp:
        data["experienceRequirements"] = exp
    if re.search(r"\bremote\b", job.get("location", ""), re.I):
        data["jobLocationType"] = "TELECOMMUTE"
        data["applicantLocationRequirements"] = {"@type": "Country", "name": "India"}
    return data


def update_page(path, job):
    text = path.read_text(encoding="utf-8").replace(" (source hashtag)", "")
    # Keep generated job-page titles concise and descriptions within the
    # common search-snippet length, using only verified job data.
    role = str(job.get("title", "")).strip()
    company = org_name(job.get("company", ""))
    seo_title = f"{role} at {company}" if company else role
    if len(seo_title) > 60:
        seo_title = role[:60].rstrip()
    elif len(seo_title) < 30:
        seo_title = seo_title + " | RBT Jobs"
    location = str(job.get("location", "")).replace("(source hashtag)", "").strip()
    seo_description = f"{role} at {company} — {location}. Check vacancy status and apply using the listed source." if company else f"{role} — {location}. Check vacancy status and apply using the listed source."
    seo_description = seo_description[:157].rstrip()
    title_tag = "<title>" + html.escape(seo_title) + "</title>"
    if re.search(r"<title>.*?</title>", text, flags=re.I | re.S):
        text = re.sub(r"<title>.*?</title>", lambda _: title_tag, text, count=1, flags=re.I | re.S)
    else:
        text = text.replace("</head>", title_tag + "</head>", 1)
    description_tag = '<meta name="description" content="' + html.escape(seo_description, quote=True) + '">'
    if re.search(r"<meta\s+name=['\"]description['\"]", text, flags=re.I):
        text = re.sub(r"<meta\s+name=['\"]description['\"][^>]*>", lambda _: description_tag, text, count=1, flags=re.I)
    else:
        text = text.replace("</head>", description_tag + "</head>", 1)
    schema = schema_for(job)
    block = (f'<script type="application/ld+json" id="{SCHEMA_ID}">'
             + json.dumps(schema, ensure_ascii=False).replace("</", "<\\/")
             + "</script>") if schema else ""
    pattern = re.compile(r'<script type="application/ld\+json" id="' + SCHEMA_ID + r'">.*?</script>', re.S)
    if pattern.search(text):
        text = pattern.sub(lambda _: block, text, count=1)
    elif block:
        text = text.replace("</head>", block + "</head>", 1)
    if job.get("email"):
        local, _, domain = job["email"].partition("@")
        masked = re.compile(r"Recruitment email: " + re.escape(local[:1]) + r"•+@" + re.escape(domain))
        text = masked.sub("Recruitment email: " + html.escape(job["email"]), text)
    # Job detail pages live under /jobs/, but their shared header/footer links
    # refer to site-root pages and assets. Convert only references that exist
    # at the repository root; leave sibling-relative links and external URLs alone.
    def root_reference(match):
        prefix, quote, value = match.group(1), match.group(2), match.group(3)
        parts = urlsplit(value)
        if parts.scheme or parts.netloc or not parts.path or parts.path.startswith("/"):
            return match.group(0)
        decoded_path = unquote(parts.path)
        target = (ROOT / decoded_path).resolve()
        try:
            target.relative_to(ROOT.resolve())
        except ValueError:
            return match.group(0)
        if not target.exists():
            return match.group(0)
        rooted = "/" + parts.path.lstrip("/")
        return prefix + quote + urlunsplit(("", "", rooted, parts.query, parts.fragment)) + quote

    text = re.sub(r'((?:href|src)\s*=\s*)(["\'])(.*?)\2', root_reference, text, flags=re.I)

    # Preserve same-page section links after root-relative paths are normalized.
    page_ids = set(re.findall(r'\bid=["\']([^"\']+)["\']', text, flags=re.I))
    page_url = "/" + job["detailUrl"].lstrip("/")
    for anchor in page_ids:
        text = re.sub(r'(<a\b[^>]*\bhref=["\'])#' + re.escape(anchor) + r'(["\'])',
                      lambda m: m.group(1) + page_url + "#" + anchor + m.group(2), text, flags=re.I)
    path.write_text(text, encoding="utf-8")


def update_sitemap(jobs):
    path = ROOT / "sitemap.xml"
    text = path.read_text(encoding="utf-8")
    dates = {SITE + j["detailUrl"]: j["publishedDate"] for j in jobs if j.get("detailUrl") and j.get("publishedDate")}
    newest = max(dates.values()) if dates else None
    for page in ("jobs.html", "job-search.html", "trainer-jobs.html"):
        if newest:
            dates[SITE + page] = newest
    for url, day in dates.items():
        if f"<loc>{url}</loc>" not in text:
            text = text.replace("</urlset>", f"  <url><loc>{url}</loc></url>\n</urlset>")
        text = re.sub(r"<url><loc>" + re.escape(url) + r"</loc>(?:<lastmod>[^<]*</lastmod>)?</url>",
                      f"<url><loc>{url}</loc><lastmod>{day}</lastmod></url>", text)
    path.write_text(text, encoding="utf-8")



def ensure_training_promotions():
    tag = '<script src="/js/presales-promo.js?v=20261223circle" defer></script>'
    excluded = {"admin.html", "job-admin-demo.html", "post-job.html"}
    for page in ROOT.rglob("*.html"):
        if page.name in excluded or any(p in {".git", "node_modules"} for p in page.parts):
            continue
        old = page.read_text(encoding="utf-8")
        if "/js/presales-promo.js" in old:
            new = re.sub(r"/js/presales-promo\.js\?v=[^\"\s]+", "/js/presales-promo.js?v=20261223circle", old)
            if new != old:
                page.write_text(new, encoding="utf-8")
            continue
        new = re.sub(r"</body\s*>", lambda m: tag + m.group(0), old, count=1, flags=re.I)
        if new != old:
            page.write_text(new, encoding="utf-8")

WHATSAPP = "918756680477"
SHARE_IMAGE = SITE + "assets/images/share-card.jpg"


def public_pages():
    for page in ROOT.rglob("*.html"):
        if any(p in {".git", "node_modules"} for p in page.parts):
            continue
        if page.name.startswith(("admin", "job-admin", "career-kit")) or page.name == "404.html":
            continue
        yield page


def ensure_measurement_and_sharing():
    """Every indexable page is counted in GA4 and has its own share preview."""
    home_og = None
    home = ROOT / "index.html"
    if home.is_file():
        m = re.search(r'<meta property="og:title" content="([^"]*)"', home.read_text(encoding="utf-8"))
        home_og = m.group(1) if m else None
    for page in public_pages():
        old = text = page.read_text(encoding="utf-8")
        if re.search(r'<meta name="robots" content="[^"]*noindex', text):
            continue
        title = re.search(r"<title>(.*?)</title>", text, re.S)
        desc = re.search(r'<meta name="description" content="([^"]*)"', text)
        canon = re.search(r'<link rel="canonical" href="([^"]*)"', text)
        if title and desc and canon:
            t = title.group(1).strip().replace('"', "&quot;")
            d = desc.group(1)
            og = re.search(r'<meta property="og:title" content="([^"]*)"', text)
            if og and og.group(1) == home_og and page != home:
                # copied from the home page: use this page's own title and description
                text = text.replace(og.group(0), f'<meta property="og:title" content="{t}"', 1)
                text = re.sub(r'(<meta property="og:description" content=")[^"]*(")',
                              lambda m: m.group(1) + d + m.group(2), text, count=1)
            tags = ""
            for prop, value in (("og:title", t), ("og:description", d), ("og:type", "website"),
                                ("og:url", canon.group(1)), ("og:image", SHARE_IMAGE)):
                if f'property="{prop}"' not in text:
                    tags += f'<meta property="{prop}" content="{value}">'
            if 'name="twitter:card"' not in text:
                tags += '<meta name="twitter:card" content="summary_large_image">'
            if tags:
                text = text.replace("</head>", tags + "</head>", 1)
        if "js/analytics.js" not in text:
            text = re.sub(r"</body\s*>", lambda m: '<script src="/js/analytics.js" defer></script>' + m.group(0),
                          text, count=1, flags=re.I)
        if text != old:
            page.write_text(text, encoding="utf-8")


def put_block(path, name, block):
    """Write or replace a generated block just before </main>."""
    text = path.read_text(encoding="utf-8")
    wrapped = f"<!-- {name}:start -->{block}<!-- {name}:end -->"
    pattern = re.compile(f"<!-- {name}:start -->.*?<!-- {name}:end -->", re.S)
    if pattern.search(text):
        new = pattern.sub(lambda _: wrapped, text, count=1)
    else:
        i = text.rfind("</main>")
        new = text if i < 0 else text[:i] + wrapped + text[i:]
    if new != text:
        path.write_text(new, encoding="utf-8")


def open_jobs(jobs):
    today = dt.date.today().isoformat()
    live = [j for j in jobs if j.get("detailUrl") and (ROOT / j["detailUrl"]).is_file()
            and j.get("validThrough", "9999") >= today]
    return sorted(live, key=lambda j: j.get("publishedDate", ""), reverse=True)


def job_link(j):
    label = f"{j.get('title', '')} at {org_name(j.get('company'))}"
    where = str(j.get("location", "")).replace("(source hashtag)", "").strip()
    return (f'<li style="margin:8px 0"><a href="/{html.escape(j["detailUrl"])}">{html.escape(label)}</a>'
            + (f" — {html.escape(where)}" if where else "") + "</li>")


def add_next_steps(jobs):
    live = open_jobs(jobs)
    for job in jobs:
        page = ROOT / str(job.get("detailUrl", ""))
        if not job.get("detailUrl") or not page.is_file():
            continue
        others = [j for j in live if j["detailUrl"] != job["detailUrl"]]
        others.sort(key=lambda j: j.get("category") != job.get("category"))
        message = quote(f"Hi, I saw the {job.get('title', '')} job on RoleBasedTraining.in and want help preparing for it.")
        block = (f'<p style="margin-top:24px"><a href="https://wa.me/{WHATSAPP}?text={message}" rel="noopener">'
                 "Want help preparing for this role? Ask us on WhatsApp</a></p>")
        if others:
            block += ('<section style="margin-top:24px"><h2>More openings</h2><ul>'
                      + "".join(job_link(j) for j in others[:5])
                      + '</ul><p><a href="/job-search.html">Search all jobs</a></p></section>')
        put_block(page, "rbt-more", block)
    listing = ROOT / "jobs.html"
    if listing.is_file() and live:
        put_block(listing, "rbt-openings",
                  '<section id="allOpenings" style="padding:24px 0"><div class="wrap"><h2>All current openings</h2><ul>'
                  + "".join(job_link(j) for j in live) + "</ul></div></section>")


def main():
    ensure_training_promotions()
    jobs = json.loads((ROOT / "jobs.json").read_text(encoding="utf-8"))
    for job in jobs:
        url = job.get("detailUrl")
        if not url or not job.get("publishedDate"):
            continue
        page = ROOT / url
        if page.is_file():
            update_page(page, job)
        else:
            print("missing page:", url)
    add_next_steps(jobs)
    ensure_measurement_and_sharing()
    update_sitemap(jobs)


if __name__ == "__main__":
    main()
