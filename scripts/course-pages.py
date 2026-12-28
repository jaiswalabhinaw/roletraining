#!/usr/bin/env python3
"""Builds one plain page for Google for each course below, from the public course list.

The LMS itself is an app and Google cannot read it. These pages have the syllabus and
the free lesson, and send the visitor to the LMS. No fee and no private link is ever used.

  python3 scripts/course-pages.py       run it again after a lesson name changes
"""
import html, json, os, re, urllib.parse, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = "https://rolebasedtraining.in"
API = "https://firestore.googleapis.com/v1/projects/rolebasedtraining-7a27e/databases/(default)/documents/lmsCatalog/"
PAGES = {
    "rfp-response": dict(
        file="rfp-response-course.html", title="RFP Response Course: Tender to Award",
        desc="Answer a real-style RFP step by step: bid or no-bid, compliance matrix, sizing, pricing and proposal. 19 recorded lessons, first lessons free.",
        intro="A missed clause, a weak compliance answer or a late review can lose a bid. In this course you work on one tender from the day it arrives to the award.",
        faq=[("What is a compliance matrix?", "It is a table with every clause of the RFP, your answer to it and the place where the proof is. The evaluator uses it to check your bid quickly."),
             ("What does bid or no-bid mean?", "It is an early decision. You compare the RFP with what your company can prove and deliver, and you stop if the chance is too low.")],
        read=[("blog/how-to-handle-an-rfp.html", "How to handle an RFP"), ("blog/rfi-rfp-rfq-difference.html", "RFI, RFP and RFQ: the difference")]),
    "data-centre-design": dict(
        file="data-centre-design-course.html", title="Data Centre Design Course in 28 Days",
        desc="One data centre case from the first email to handover: server sizing, storage, network, rack power, cooling, BoM and quote. First lessons free.",
        intro="Design makes sense when you follow one case. Here a customer needs a home for 22 servers, and each day you solve one part of the design.",
        faq=[("What is the case about?", "A customer needs space, power, network and support for 22 servers in 6 racks. You go from the first sales email to acceptance and handover."),
             ("What is the difference between a BoM and a BoQ?", "In this course, the technical BoM lists the parts that the design needs. The commercial BoQ adds the quantities and prices for the quote.")],
        read=[("blog/data-centre-design-sizing-boq.html", "Data centre design, sizing and BoQ"), ("blog/data-centre-refresh.html", "Data centre refresh")]),
    "disaster-recovery": dict(
        file="disaster-recovery-course.html", title="Disaster Recovery Training Course",
        desc="Learn disaster recovery in plain English: backup, RPO, RTO, active-passive, active-active, cloud DR and ransomware, with three case studies.",
        intro="Disaster recovery sounds hard because of its words. This course explains each word with a daily example, and then uses it in a real situation.",
        faq=[("What is the difference between backup and disaster recovery?", "A backup is a copy of your data. Disaster recovery is the full plan to bring the service back: data, servers, network, people and steps."),
             ("What are RPO and RTO?", "RPO is how much data you can lose, measured in time. RTO is how long the service may stay down before it must work again.")],
        read=[("blog/backup-vs-disaster-recovery.html", "Backup and disaster recovery compared"), ("case-studies/dr-solution-case-study.html", "Case study: a DR solution")]),
}
e = lambda s: html.escape(str(s), quote=True)
q = urllib.parse.quote


def value(x):
    k, y = next(iter(x.items()))
    if k == "mapValue":
        return {a: value(b) for a, b in y.get("fields", {}).items()}
    if k == "arrayValue":
        return [value(a) for a in y.get("values", [])]
    return int(y) if k == "integerValue" else y


def course(i):
    with urllib.request.urlopen(API + i, timeout=30) as r:
        c = {a: value(b) for a, b in json.load(r)["fields"].items()}
    if c.get("public") is not True:
        raise SystemExit(i + " is hidden in the LMS. Nothing was changed.")
    return c


def shell():
    """The menu and the footer of the site, with links that work from every folder."""
    t = open(os.path.join(ROOT, "trainers.html"), encoding="utf-8").read()
    return re.search(r'<link rel="stylesheet"[^>]*>', t)[0], t[t.index("<body>"):t.index("<main>")], t[t.index("</main>") + 7:]


def build(i, p, c, others):
    url = SITE + "/" + p["file"]
    lessons = [l for m in c["modules"] for l in m["lessons"]]
    free = [l for l in lessons if l.get("free") and l.get("url")]
    vid = next((m[1] for m in (re.search(r"(?:youtu\.be/|v=)([\w-]{11})", l["url"]) for l in free) if m), "")
    ex = c.get("exam") or {}
    app = "/lms/#/c/" + q(i)
    buy = "https://wa.me/918756680477?text=" + q("Hi, I want to join the course: " + c["title"] + ".")
    share = "https://wa.me/?text=" + q(c["title"] + "\n" + c["line"] + "\n\n" + url)
    faq = p["faq"] + [
        ("Can I watch something before I join?", "Yes. %d %s free. You can watch %s without joining." % (len(free), "lesson is" if len(free) == 1 else "lessons are", "it" if len(free) == 1 else "them")),
        ("How do I join?", "Message us on WhatsApp and ask for the fee. After the payment we open the course for your Gmail, and you sign in with Google."),
        ("Is it live or recorded?", "The lessons are recorded, so you learn at your own time. You can ask a question in each lesson."),
    ]
    if c.get("cert"):
        faq.append(("Do I get a certificate?", "Yes. Finish all lessons and pass the final exam with %d%%. The exam has %d questions. We verify the certificate, and its QR code shows that it is valid." % (ex.get("pass", 70), ex.get("count", 10))))
    ld = [{"@context": "https://schema.org", "@type": "Course", "name": c["title"], "description": p["desc"], "url": url, "inLanguage": "en", "educationalLevel": c.get("level", ""), "teaches": c.get("learn", []),
           "provider": {"@type": "EducationalOrganization", "name": "RoleBasedTraining.in", "url": SITE + "/"}, "instructor": {"@type": "Person", "name": c.get("trainer", "")}},
          {"@context": "https://schema.org", "@type": "FAQPage", "mainEntity": [{"@type": "Question", "name": a, "acceptedAnswer": {"@type": "Answer", "text": b}} for a, b in faq]},
          {"@context": "https://schema.org", "@type": "BreadcrumbList", "itemListElement": [{"@type": "ListItem", "position": 1, "name": "Home", "item": SITE + "/"}, {"@type": "ListItem", "position": 2, "name": c["title"], "item": url}]}]
    css, top, foot = shell()
    title = p["title"] + " | RoleBasedTraining.in"
    assert len(title) <= 60 and len(p["desc"]) <= 160, (title, len(title), len(p["desc"]))
    img = SITE + "/assets/images/free-lms-share.jpg"
    n, rows = 0, ""
    for m in c["modules"]:
        items = ""
        for l in m["lessons"]:
            n += 1
            items += "<li><span>%d</span><div>%s%s</div></li>" % (n, e(l["title"]), (' <b class="free">Free</b>' + ("<small>%s</small>" % e(l["description"]) if l.get("description") else "")) if l.get("free") else "")
        rows += "<details open><summary>%s <small>%d %s</small></summary><ul>%s</ul></details>" % (e(m["title"]), len(m["lessons"]), "lesson" if len(m["lessons"]) == 1 else "lessons", items)
    main = f"""<main class="cp">
<div class="hero"><div class="w"><div><nav aria-label="Breadcrumb"><a href="/">Home</a> / <a href="/lms/">Courses</a></nav><h1>{e(c['title'])}</h1><p>{e(c['line'])}</p><a class="b y" href="{'#free' if vid else e(app)}">{'Watch a free lesson' if vid else 'Open the course'}</a><a class="b o" target="_blank" rel="noopener" href="{e(buy)}">Buy on WhatsApp</a></div>
<ul class="facts"><li><b>{len(lessons)}</b>recorded lessons</li><li><b>{len(c['modules'])}</b>modules</li><li><b>{c.get('questionCount', 0)}</b>quiz questions</li><li><b>{e(c.get('level', ''))}</b>level</li></ul></div></div>
<section><div class="w two"><div><h2>What you will do</h2><p>{e(p['intro'])}</p><p><b>For:</b> {e(c.get('who', ''))}.<br><b>Language:</b> {e(c.get('lang', 'English'))}.<br><b>Trainer:</b> {e(c.get('trainer', ''))}, 18 years in presales.</p></div><ul class="learn">{''.join('<li>%s</li>' % e(x) for x in c.get('learn', []))}</ul></div></section>
""" + (f"""<section id="free" class="soft2"><div class="w two"><div><h2>Watch a free lesson</h2><p><b>{e(free[0]['title'])}</b><br>{e(free[0].get('description', ''))}</p><a class="b n" href="{e(app)}">Open the course</a></div><div class="vid"><iframe loading="lazy" src="https://www.youtube-nocookie.com/embed/{vid}?rel=0" title="{e(free[0]['title'])}" allow="encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe></div></div></section>
""" if vid else "") + f"""<section><div class="w"><h2>Syllabus: {len(lessons)} lessons</h2><div class="syl">{rows}</div></div></section>
<section class="soft2"><div class="w"><h2>Questions</h2>{''.join('<details class="q"%s><summary>%s</summary><p>%s</p></details>' % (' open' if k == 0 else '', e(a), e(b)) for k, (a, b) in enumerate(faq))}</div></section>
<section><div class="w two"><div><h2>Read more</h2><ul class="links">{''.join('<li><a href="/%s">%s</a></li>' % (a, e(b)) for a, b in p['read'])}</ul></div><div><h2>Other courses</h2><ul class="links">{''.join('<li><a href="/%s">%s</a></li>' % (a, e(b)) for a, b in others)}<li><a href="/course/">Presales Masterclass</a></li></ul></div></div></section>
<section class="end"><div class="w"><h2>Start with the free lesson</h2><p>Ask for the fee on WhatsApp when you are ready.</p><a class="b n" href="{e(app)}">Open the course</a><a class="b g" target="_blank" rel="noopener" href="{e(buy)}">Buy on WhatsApp</a><a class="b n" target="_blank" rel="noopener" href="{e(share)}">Share this course</a></div></section>
</main>"""
    head = f"""<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>{e(title)}</title>
  <meta name="description" content="{e(p['desc'])}">
  <meta name="robots" content="index, follow, max-image-preview:large">
  <link rel="canonical" href="{url}">
  <meta property="og:type" content="website"><meta property="og:site_name" content="RoleBasedTraining.in"><meta property="og:title" content="{e(c['title'])}"><meta property="og:description" content="{e(p['desc'])}"><meta property="og:url" content="{url}"><meta property="og:image" content="{img.replace('free-lms-share', p['file'][:-5] + '-share')}">
  <meta name="twitter:card" content="summary_large_image">
  {css}
  <link rel="stylesheet" href="/css/course-page.css?v=20261228a">
  {''.join('<script type="application/ld+json">%s</script>' % json.dumps(x, ensure_ascii=False).replace('</', '<' + chr(92) + '/') for x in ld)}
</head>
"""
    open(os.path.join(ROOT, p["file"]), "w", encoding="utf-8").write(head + top + main + foot)
    print("built", p["file"], len(lessons), "lessons,", len(free), "free")


data = {i: course(i) for i in PAGES}
for i, p in PAGES.items():
    build(i, p, data[i], [(PAGES[k]["file"], data[k]["title"]) for k in PAGES if k != i])
