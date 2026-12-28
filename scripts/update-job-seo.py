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
    # Google wants an expiry only when the employer gave one, so none is
    # invented here. A job that has closed carries validThrough in jobs.json.
    employer_closing = job.get("employerClosingDate", "")
    if DATE_RE.fullmatch(str(employer_closing)):
        valid = dt.date.fromisoformat(employer_closing)
    else:
        valid = None
    parts = []
    if job.get("description"):
        parts += ["<p>" + html.escape(line) + "</p>" for line in job["description"].split("\n") if line.strip()]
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
        **({"validThrough": valid.isoformat() + "T23:59:59+05:30"} if valid else {}),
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


def create_page(path, job):
    """First version of a job page. update_page() then adds the title, tags and schema."""
    e = html.escape
    url = SITE + job["detailUrl"]
    lines = "".join(f"<p>{e(x)}</p>" for x in str(job.get("description", "")).split("\n") if x.strip())
    buttons = ""
    if job.get("email"):
        buttons += f'<p>Recruitment email: {e(job["email"])}</p>'
    if job.get("phone"):
        buttons += f'<p>Recruitment phone: {e(job["phone"])}</p>'
    label = "Apply on the company website" if job.get("companyList") else "View hiring source / Apply"
    if str(job.get("applyUrl", "")).startswith("https://"):
        buttons += (f'<p><a href="{e(job["applyUrl"], quote=True)}" rel="noopener noreferrer" target="_blank" '
                    f'style="display:inline-block;background:#0b3d4f;color:#fff;font-weight:700;padding:13px 22px;border-radius:10px;text-decoration:none">{label}</a></p>')
    path.write_text(
        '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
        f'<title>{e(job["title"])}</title><link rel="canonical" href="{url}"><link rel="stylesheet" href="/css/site.css"><style>main p{{margin:0 0 14px;line-height:1.6}}main h1{{margin:14px 0 4px}}main h2{{margin:0 0 10px}}</style></head>'
        '<body><main class="wrap" style="max-width:850px;padding:32px 20px"><a href="/job-search.html">← Job Alerts</a>'
        f'<h1>{e(job["title"])}</h1><h2>{e(job["company"])}</h2><p>{e(job["location"])} · {e(job.get("experience", ""))}</p>{lines}'
        f'<p><strong>Skills:</strong> {e(job.get("skills", ""))}</p><p>{e(job.get("sourceDate", ""))}</p><p>{e(job.get("verification", ""))}</p>{buttons}'
        '<p>Independent job alert; confirm availability with the employer. Never pay to apply.</p></main></body></html>',
        encoding="utf-8")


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
        for landing in LANDINGS:
            dates[SITE + f"openings/{landing[0]}.html"] = newest
    for url, day in dates.items():
        if f"<loc>{url}</loc>" not in text:
            text = text.replace("</urlset>", f"  <url><loc>{url}</loc></url>\n</urlset>")
        text = re.sub(r"<url><loc>" + re.escape(url) + r"</loc>(?:<lastmod>[^<]*</lastmod>)?</url>",
                      f"<url><loc>{url}</loc><lastmod>{day}</lastmod></url>", text)
    path.write_text(text, encoding="utf-8")



def ensure_training_promotions():
    tag = '<script src="/js/presales-promo.js?v=20261223circle" defer></script>'
    excluded = {"admin.html", "admin-preview.html", "job-admin-demo.html", "post-job.html"}
    for page in ROOT.rglob("*.html"):
        # course/ is the paid course page; nothing is added to it here
        if page.name in excluded or any(p in {".git", "node_modules", "course", "lms"} for p in page.parts):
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
        if any(p in {".git", "node_modules", "course", "lms"} for p in page.parts):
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


# Shows itself from the day after the employer's closing date (India time).
CLOSED_NOTICE = ('<p class="job-closed" data-until="%s" hidden>This job has closed. '
                 '<a href="/job-search.html">See open jobs</a></p><script>(function(p){'
                 'var t=new Date(Date.now()+198e5).toISOString().slice(0,10);'
                 'if(t>p.dataset.until){p.hidden=false;document.body.classList.add("job-is-closed")}'
                 '})(document.currentScript.previousElementSibling)</script>')


def put_block(path, name, block, before="</main>"):
    """Write or replace a generated block just before </main>."""
    text = path.read_text(encoding="utf-8")
    wrapped = f"<!-- {name}:start -->{block}<!-- {name}:end -->"
    pattern = re.compile(f"<!-- {name}:start -->.*?<!-- {name}:end -->", re.S)
    if pattern.search(text):
        new = pattern.sub(lambda _: wrapped, text, count=1)
    else:
        i = text.rfind(before)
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


QUESTION_SETS = [
    (r"pharmacist|pharmacovigilance|clinical data",
     ["Which registration or certificate do you hold?", "How do you keep patient information private?", "Describe a busy shift and how you handled it.", "What would you do if you noticed an error?"]),
    (r"microbiolog|\bqc\b|validation roles",
     ["Which instruments or tests have you handled yourself?", "How do you record results and follow SOPs and GMP?", "What do you do when a result is out of specification?", "Are you comfortable with rotating shifts?"]),
    (r"data entry|back[- ]office",
     ["How fast and accurately can you type?", "Which Excel functions do you use?", "How do you check your work for mistakes?", "Are you comfortable with repetitive work and daily targets?"]),
    (r"trainer|instructor|faculty",
     ["How would you explain a hard topic from your subject to a beginner?", "What hands-on lab or exercise would you run in the first session?", "How do you check that learners have understood?", "How do you handle a batch with very different skill levels?"]),
    (r"pre-?sales|solution architect|bid manager",
     ["How do you run a discovery call with a new customer?", "How do you size a solution and state your assumptions?", "How do you handle a price or competitor objection?", "Walk through a proposal or demo you prepared."]),
    (r"devops|cloud|aws|azure|gcp|kubernetes|infrastructure",
     ["Explain a deployment or migration you worked on, step by step.", "How do you find the cause of a production problem?", "How do you control cloud cost and access?", "What do you automate, and with which tool?"]),
    (r"\bqa\b|test(er|ing)?\b|quality assurance",
     ["How do you write test cases from a requirement?", "What is the difference between severity and priority?", "What would you automate first, and why?", "Describe a defect you found that others missed."]),
    (r"security|network|system admin|windows|vmware|support engineer|helpdesk|soc\b",
     ["A user cannot connect: what do you check, in order?", "How do you prioritise several incidents at once?", "What do you do when you see a suspicious alert or login?", "How do you document a fix?"]),
    (r"data (analy|scien|engineer)|analytics|\bai\b|\bml\b|power bi",
     ["How do you clean and check a new dataset?", "Explain a report or model you built and who used it.", "Write or explain a query that joins two tables.", "How do you explain a result to a non-technical manager?"]),
    (r"developer|programmer|full stack|backend|android|ios|software engineer",
     ["Explain a feature you built from start to finish.", "How do you debug something you did not write?", "How do you make your code easy to maintain?", "How do you test before release?"]),
    (r"\bhr\b|recruit|talent",
     ["How do you find and screen candidates?", "How do you handle a candidate who drops out late?", "Which hiring numbers do you track?", "How do you handle an employee complaint?"]),
    (r"customer|voice|call|bpo|process associate",
     ["Introduce yourself in one minute.", "How would you calm an angry customer?", "Are you comfortable with shifts and targets?", "What would you do if you did not know an answer?"]),
    (r"sales|business development|relationship officer",
     ["Sell me a product you use every day.", "How do you find new customers?", "How do you handle a no?", "Are you comfortable with field work and targets?"]),
    (r"account|finance|audit|tax|billing",
     ["What is the difference between accounts payable and receivable?", "How do you reconcile a bank statement?", "Which accounting software and Excel functions do you use?", "What do you check before closing a month?"]),
    (r"production|quality control|\bqc\b|manufactur|pharma|r&d|chemist|packing|warehouse|logistics|purchase|design engineer",
     ["Which machines, processes or instruments have you worked on?", "How do you follow safety and quality rules on the floor?", "What do you do when a result or count does not match?", "Are you comfortable with rotating shifts?"]),
    (r"nurse|medical|clinical|health|clinic|pharmacist|doctor|coder",
     ["Which registration or certificate do you hold?", "How do you keep patient information private?", "Describe a busy shift and how you handled it.", "What would you do if you noticed an error?"]),
]
GENERAL_QUESTIONS = ["Introduce yourself and say why this role suits you.", "What work or project are you most proud of?", "Which of the listed skills have you used, and where?", "When can you join, and what salary do you expect?"]


def experience_note(text):
    m = re.match(r"\s*(\d+)", text or "")
    years = int(m.group(1)) if m else (0 if re.search("fresher", text or "", re.I) else None)
    if years is None:
        return "The listing does not state the experience needed, so compare the skills with your own work before you apply."
    if years <= 1:
        return "Freshers and early-career candidates can consider this opening. Show projects, training or internships that use the listed skills."
    if years <= 6:
        return f"This suits people with about {years} or more years of relevant work who can handle tasks on their own."
    return f"This is a senior opening ({years}+ years). Be ready to show projects you led and decisions you made."


# One short lesson on each matching job page, rotated so neighbouring pages differ.
JOB_SHORTS = [
    (r"pre-?sales|solution architect|bid", "/presales.html", [("SiIbzLWH6T8", "FTE calculation is a presales job"), ("jyMVZYnV8qM", "Discovery is not just CPU and RAM"), ("9VrIPrr2Wkg", "RFP: most people read it wrong"), ("fxvIcjUpT4c", "Presales interview: the question everyone gets")]),
    (r"delivery manager|service manager|\bsdm\b|managed services|operations manager", "/sdm.html", [("wS0X-5D2jM4", "SLA: never promise 100% uptime"), ("nTflbknr9ug", "Managed services: effort is not headcount"), ("BrQp_1pGPWw", "Managed services: you will be answerable")]),
    (r"cloud|devops|aws|azure|gcp|infrastructure|network|system", "/presales.html", [("hrZG4Z32phk", "Data centre vs cloud solutioning"), ("1OggvoZqhHQ", "Backup vs disaster recovery"), ("MS47sEPcUhY", "High availability: one firewall is a risk"), ("akjpndh28JM", "Right sizing: stop paying for idle servers")]),
]


def job_short(job):
    for pattern, course, videos in JOB_SHORTS:
        if re.search(pattern, str(job.get("title", "")), re.I):
            vid, title = videos[sum(map(ord, str(job.get("id") or job.get("title")))) % len(videos)]
            return ('<p style="display:flex;gap:14px;align-items:center;flex-wrap:wrap">'
                    f'<a href="https://www.youtube.com/shorts/{vid}" target="_blank" rel="noopener"><img src="https://i.ytimg.com/vi/{vid}/hqdefault.jpg" alt="{html.escape(title)}" width="96" height="170" loading="lazy" style="width:96px;height:170px;object-fit:cover;border-radius:10px;display:block"></a>'
                    f'<span style="flex:1;min-width:180px"><strong>▶ Short lesson: {html.escape(title)}</strong><br><a href="{course}">See the training behind it</a></span></p>')
    return ""


def job_guide(job):
    """Our own quick guide built from the job's fields; it adds no facts about the job.
    A hand-written `summary` / `whoShouldApply` in jobs.json replaces the automatic text."""
    e = html.escape
    title, company = job.get("title", ""), org_name(job.get("company"))
    where = str(job.get("location", "")).replace("(source hashtag)", "").strip()
    exp = job.get("experience", "")
    skills = [s.strip() for s in re.split("[,;]", job.get("skills", "")) if s.strip()]
    questions = next((q for text in (title, job.get("skills", "")) for rx, q in QUESTION_SETS
                      if re.search(rx, text, re.I)), GENERAL_QUESTIONS)
    summary = job.get("summary") or (
        f"{company} has an opening for {title}" + (f" in {where}" if where else "") + "."
        + (f" Experience asked: {exp}." if exp and not re.search("not (specified|stated)", exp, re.I) else "")
        + (f" The listing names {', '.join(skills[:6])}." if skills else ""))
    named = f" ({e(', '.join(skills[:3]))})" if skills else ""
    return ('<section style="margin-top:32px"><h2>Quick guide to this opening</h2>'
            f"<p>{e(summary)}</p><h3>Who should apply</h3><p>{e(job.get('whoShouldApply') or experience_note(exp))}</p>"
            "<h3>Practise these before the interview</h3><ul>"
            + "".join(f"<li>{e(q)}</li>" for q in questions)
            + f"</ul><h3>Before you apply</h3><ul><li>Put your matching skills{named} near the top of your resume.</li>"
            + ("<li>Write the job title in your email subject.</li>" if job.get("email") else "<li>Apply on the company's own website with the button above.</li>") +
            "<li>Check on the original listing that the vacancy is still open.</li>"
            "<li>Never pay anyone for a job or an interview.</li></ul></section>")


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
        put_block(page, "rbt-more", f'<div class="rbt-block">{block}</div>')
        closed = job.get("validThrough", "9999") < dt.date.today().isoformat()
        if job.get("validThrough"):
            put_block(page, "rbt-closed", CLOSED_NOTICE % job["validThrough"], before="<h1")
        put_block(page, "rbt-guide", "" if closed else f'<div class="rbt-block">{job_guide(job)}{job_short(job)}</div>', before="<!-- rbt-more:start -->")
    listing = ROOT / "jobs.html"
    if listing.is_file() and live:
        put_block(listing, "rbt-openings",
                  '<section id="allOpenings" style="padding:24px 0"><div class="wrap"><h2>All current openings</h2><ul>'
                  + "".join(job_link(j) for j in live) + "</ul><p>Browse by role or city: "
                  + " · ".join(f'<a href="/openings/{x[0]}.html">{html.escape(x[3])}</a>' for x in LANDINGS)
                  + "</p></div></section>")


# Search landing pages. The list is fixed: each was created only where there were
# at least five open jobs, so the site does not fill up with near-empty pages.
LANDINGS = [
    ("presales-jobs", "title", r"pre-?sales", "Presales Jobs in India",
     "Presales consultant and solution architect openings. Presales work turns a customer's need into a sized, priced and presented solution.", "/presales.html"),
    ("cloud-devops-jobs", "title", r"cloud|devops|aws|azure|gcp", "Cloud and DevOps Jobs in India",
     "Cloud, DevOps and platform openings across AWS, Azure and GCP. Be ready to explain deployments, migrations and production problems you handled.", "/career-roadmap.html"),
    ("it-trainer-jobs", "title", r"trainer|instructor", "IT Trainer Jobs in India",
     "Openings for people who teach cloud, data, AI and software skills. Keep a short demo session ready, because most employers ask for one.", "/trainers.html"),
    ("data-ai-jobs", "title", r"data|\bai\b|analytics", "Data and AI Jobs in India",
     "Data, analytics and AI openings. Bring one or two pieces of work you can explain from the question to the result.", "/career-roadmap.html"),
    ("it-jobs-bengaluru", "location", r"bengaluru|bangalore", "IT Jobs in Bengaluru",
     "Open IT roles that list Bengaluru, including hybrid and multi-city openings.", "/career-roadmap.html"),
    ("it-jobs-hyderabad", "location", r"hyderabad", "IT Jobs in Hyderabad",
     "Open IT roles that list Hyderabad, including multi-city openings.", "/career-roadmap.html"),
    ("it-jobs-chennai", "location", r"chennai", "IT Jobs in Chennai",
     "Open IT roles that list Chennai, including hybrid and multi-city openings.", "/career-roadmap.html"),
    ("it-jobs-noida", "location", r"noida", "IT Jobs in Noida",
     "Open IT roles that list Noida or Greater Noida.", "/career-roadmap.html"),
    ("it-jobs-gurugram", "location", r"gurugram|gurgaon", "IT Jobs in Gurugram",
     "Open IT roles that list Gurugram, including multi-city openings.", "/career-roadmap.html"),
    ("it-jobs-delhi", "location", r"delhi", "IT Jobs in Delhi NCR",
     "Open IT roles that list Delhi, including Delhi NCR openings.", "/career-roadmap.html"),
]


def landing_pages(jobs):
    e = html.escape
    live = open_jobs(jobs)
    (ROOT / "openings").mkdir(exist_ok=True)
    for slug, field, rx, heading, intro, learn in LANDINGS:
        found = [j for j in live if re.search(rx, str(j.get(field, "")), re.I)]
        url = SITE + f"openings/{slug}.html"
        title = f"{heading} with HR Contact"
        if len(title) > 60:
            title = heading
        desc = f"{heading}: current openings with the recruiter's contact or original post. Check each listing and apply directly."
        others = " · ".join(f'<a href="/openings/{x[0]}.html">{e(x[3])}</a>' for x in LANDINGS if x[0] != slug)
        items = "".join(
            '<li style="margin:14px 0">' + job_link(j)[len('<li style="margin:8px 0">'):-len("</li>")]
            + "<br><small>" + e(" · ".join(x for x in (j.get("experience", ""), j.get("skills", "")) if x)) + "</small></li>"
            for j in found) or "<li>No open listing right now. Please check all jobs.</li>"
        page = ROOT / "openings" / f"{slug}.html"
        old = page.read_text(encoding="utf-8") if page.is_file() else None
        new = ('<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
               f'<title>{e(title)}</title><meta name="description" content="{e(desc[:160])}"><link rel="canonical" href="{url}">'
               '<link rel="stylesheet" href="/css/site.css"></head><body><main class="wrap" style="max-width:850px;padding:32px 20px">'
               f'<a href="/job-search.html">← All job search</a><h1>{e(heading)}</h1><p>{e(intro)}</p><p><strong>{len(found)} open listings</strong></p>'
               f'<ul style="padding-left:20px">{items}</ul>'
               f'<p><a href="{learn}">Prepare for these roles</a> · <a href="/resume-checker.html">Check your resume</a></p>'
               '<p>Confirm the vacancy with the employer. Never pay to apply.</p>'
               f'<h2>More searches</h2><p>{others}</p></main>'
               '<script src="/js/presales-promo.js?v=20261223circle" defer></script></body></html>')
        # keep the tags that the later measurement step adds, so reruns do not churn
        if old is None or re.sub(r'<meta property="og:[^>]*>|<meta name="twitter:card"[^>]*>|<script src="/js/analytics.js" defer></script>', "", old) != new:
            page.write_text(new, encoding="utf-8")


def main():
    ensure_training_promotions()
    jobs = json.loads((ROOT / "jobs.json").read_text(encoding="utf-8"))
    for job in jobs:
        url = job.get("detailUrl")
        if not url or not job.get("publishedDate"):
            continue
        page = ROOT / url
        if not page.is_file():
            create_page(page, job)
            print("created page:", url)
        update_page(page, job)
    add_next_steps(jobs)
    landing_pages(jobs)
    ensure_measurement_and_sharing()
    update_sitemap(jobs)


if __name__ == "__main__":
    main()
