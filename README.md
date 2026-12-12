# RoleCraft / rolebasedtraining.in website

Static multi-page site. No build step is needed to view it.

## Pages
- `index.html` home (agenda, why RoleCraft, roles, tools, batch, join)
- `about.html`, `presales.html`, `sdm.html`, `day-one.html` (freshers), `tools.html`
- `books.html`, `live.html`, `colleges.html`, `companies.html`, `trainers.html`
- `join.html` (trainer, company, college, learner form)
- `terms.html`, `privacy.html`, `refunds.html` (drafts, need legal review)

## Files
- `css/site.css`: shared styles
- `js/site.js`: navigation, join form, and the **configuration block at the top** (contact email, WhatsApp, YouTube, payment links)
- `tools/`: downloadable templates (discovery questions, sizing, TCO/ROI, SLA tracker, RCA)

## Before launch
1. In `js/site.js`, set `contactEmail`, `whatsappGroupLink`, `youtubeChannel`, and the `payment` links (Razorpay or Cashfree).
2. Replace yellow placeholders: stats, prices, batch dates, testimonials, team profiles, legal entity details.
3. Have a lawyer or CA review the three legal pages.
4. Point rolebasedtraining.in at hosting.

## Preview locally
    python3 -m http.server 8000
Then open http://localhost:8000
