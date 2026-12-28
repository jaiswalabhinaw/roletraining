(function () {
  // ==== CONFIGURE BEFORE LAUNCH ====
  var RC = {
    contactEmail: 'REPLACE-with-your-email@example.com',
    whatsappGroupLink: '',          // e.g. https://chat.whatsapp.com/...
    youtubeChannel: 'https://www.youtube.com/@presalestalk',             // e.g. https://www.youtube.com/@yourchannel
    // Razorpay / Cashfree payment links, one per product. Leave blank until set.
    payment: {
      'book-presales': '',
      'book-sdm': '',
      'book-bundle': '',
      'batch-presales': '',
      'batch-sdm': ''
    }
  };

  // Mobile menu
  var btn = document.getElementById('menuBtn');
  var links = document.getElementById('navLinks');
  if (btn && links) {
    btn.addEventListener('click', function () {
      var open = links.classList.toggle('open');
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      btn.setAttribute('aria-label', open ? 'Close navigation menu' : 'Open navigation menu');
    });
  }

  // Courses menu, filled from the public course list
  if (links && !document.querySelector('script[src^="/js/courses.js"]')) { var cs = document.createElement('script'); cs.src = '/js/courses.js?v=20261228f'; document.head.appendChild(cs); }

  // Community links from config (hidden when empty)
  document.querySelectorAll('[data-rc-link]').forEach(function (a) {
    var key = a.getAttribute('data-rc-link');
    var value = RC[key];
    if (value) { a.setAttribute('href', value); } else { a.style.display = 'none'; }
  });

  // Buy buttons: go to payment link if set, otherwise to the join page with the product noted
  document.querySelectorAll('[data-buy]').forEach(function (a) {
    var key = a.getAttribute('data-buy');
    var pay = RC.payment[key];
    if (pay) {
      a.setAttribute('href', pay);
      a.setAttribute('target', '_blank');
      a.setAttribute('rel', 'noopener');
    } else {
      a.setAttribute('href', 'join.html?audience=Learner&interest=' + encodeURIComponent(key));
    }
  });

  // Join page: audience cards and form
  var audience = document.getElementById('f-audience');
  var joinCards = document.querySelectorAll('.join-card');
  var form = document.getElementById('joinForm');
  if (audience && form) {
    var params = new URLSearchParams(window.location.search);
    var pre = params.get('audience');
    if (pre) { audience.value = pre; }
    var interest = params.get('interest');
    if (interest) {
      var msg = document.getElementById('f-msg');
      msg.value = 'Interested in: ' + interest.replace(/-/g, ' ');
    }
    function setActive(card) {
      joinCards.forEach(function (c) { c.classList.toggle('active', c === card); });
    }
    function findCard(value) {
      return Array.prototype.find.call(joinCards, function (c) {
        return c.getAttribute('data-audience') === value;
      }) || null;
    }
    setActive(findCard(audience.value));
    joinCards.forEach(function (card) {
      card.addEventListener('click', function () {
        audience.value = card.getAttribute('data-audience');
        setActive(card);
        form.scrollIntoView({ behavior: 'smooth', block: 'center' });
        document.getElementById('f-name').focus({ preventScroll: true });
      });
    });
    audience.addEventListener('change', function () { setActive(findCard(audience.value)); });

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var name = form.name.value.trim();
      var email = form.email.value.trim();
      if (!name || !email || !form.audience.value) {
        alert('Please fill in your name, email, and who you are joining as.');
        return;
      }
      var body = [
        'Name: ' + name,
        'Email: ' + email,
        'Phone: ' + form.phone.value.trim(),
        'Joining as: ' + form.audience.value,
        'Organisation: ' + form.organisation.value.trim(),
        '',
        form.message.value.trim()
      ].join('\n');
      var subject = 'rolebasedtraining.in join request: ' + form.audience.value;
      window.location.href = 'mailto:' + RC.contactEmail +
        '?subject=' + encodeURIComponent(subject) +
        '&body=' + encodeURIComponent(body);
    });
  }
})();

/* ===== Interactive layer ===== */
(function () {
  var inSub = /\/(blog|case-studies)\//.test(location.pathname);
  var base = inSub ? '../' : '';
  var page = (location.pathname.split('/').pop() || 'index.html');

  // ---- Theme ----
  document.body.classList.remove('dark');
  localStorage.removeItem('rc-theme');

  // ---- Floating buttons ----
  var fab = document.createElement('div');
  fab.className = 'rc-fab';
  fab.innerHTML = '<button type="button" id="rcSearchBtn">Search</button>';
  document.body.appendChild(fab);
  // ---- Search ----
  var INDEX = [
    ['Home', 'index.html', 'Overview, agenda, roles, free tools, join'],
    ['About rolebasedtraining.in', 'about.html', 'Agenda, team, credentials, certificates'],
    ['Cloud Presales track', 'presales.html', 'Discovery, sizing, proposals, demos, sales cycle, sizing calculator'],
    ['Service Delivery Manager track', 'sdm.html', 'SLA, escalation, RCA, service review, governance, SLA OLA UC'],
    ['Day 1 to Day 90 for freshers', 'day-one.html', 'First job, first 90 days, questions to ask, mistakes to avoid'],
    ['Tools library', 'tools.html', 'Discovery questions, sizing, TCO ROI, SLA tracker, RCA template, ROI calculator'],
    ['Books and workbooks', 'books.html', 'Cloud presales workbook, SDM playbook, full access'],
    ['Live training batches', 'live.html', 'Batch schedule, presales batch, SDM batch, enrol'],
    ['For colleges and universities', 'colleges.html', 'Campus workshop, alumni session, pre-placement readiness'],
    ['Presales training in UAE and the Gulf', 'gulf.html', 'UAE Dubai Saudi Riyadh Qatar Doha Kuwait Bahrain Oman live class time'],
    ['Online presales training: USA, UK, Singapore, Australia', 'online-presales-training.html', 'global abroad time zone sales engineer solutions engineer'],
    ['What is role-based training?', 'blog/what-is-role-based-training.html', 'definition examples learning development HR L&D'],
    ['Role-based onboarding: 30-60-90 day plan', 'blog/role-based-onboarding-30-60-90-day-plan.html', 'HR onboarding new joiner Excel template'],
    ['Training matrix by role', 'blog/role-based-training-matrix.html', 'skills matrix L&D Excel template'],
    ['For companies', 'companies.html', 'Team training, custom role paths, proposal'],
    ['For trainers', 'trainers.html', 'Teach on rolebasedtraining.in, trainer terms, revenue share'],
    ['Join rolebasedtraining.in', 'join.html', 'Trainer, company, college, learner form'],
    ['Blog and facts', 'blog.html', 'Posts grouped by course'],
    ['Case studies', 'case-studies.html', 'Practice cases for presales and SDM'],
    ['Post: What a discovery call is really for', 'blog/what-a-discovery-call-is-for.html', 'Presales facts discovery call'],
    ['Post: Sizing estimates, every number needs an assumption', 'blog/sizing-estimates-state-every-assumption.html', 'Presales facts sizing assumptions price date'],
    ['Post: SLA, OLA and underpinning contracts', 'blog/sla-ola-and-underpinning-contracts.html', 'SDM facts SLA OLA UC agreements'],
    ['Post: Root cause analysis without blame', 'blog/root-cause-analysis-without-blame.html', 'SDM facts RCA five whys blameless'],
    ['Post: Your first 30 days, what to ask', 'blog/your-first-30-days-what-to-ask.html', 'Freshers first month questions'],
    ['Post: TCO vs ROI, formulas and a worked example', 'blog/tco-and-roi-are-different-questions.html', 'Tools facts TCO ROI payback'],
    ['Post: Data centre modernization: steps, options and a worked example', 'blog/data-centre-modernization.html', 'Data centre What data centre modernization means, the five options, a step-by-step plan and a worked example with before and after numbers.'],
    ['Post: Greenfield migration: meaning, steps and a case study', 'blog/greenfield-migration.html', 'Migration Greenfield vs brownfield migration in simple words: when to build new, a 20-week plan, cutover checks and a worked case study.'],
    ['Case: DR solution case study: RPO, RTO, bandwidth and the first drill', 'case-studies/dr-solution-case-study.html', 'Case study A disaster recovery case study with application tiers, RPO and RTO, link bandwidth calculation, DR sizing and what the first drill taught.'],
    ['Post: Data centre refresh: plan, sizing and a worked example', 'blog/data-centre-refresh.html', 'Data centre How to plan a data centre refresh: when to replace servers, how to size new hosts from real use, power savings and a worked example.'],
    ['Post: How to handle an RFP end to end: a 21-day plan', 'blog/how-to-handle-an-rfp.html', 'Bids How to respond to an RFP from first reading to submission: go or no-go score, compliance matrix, 21-day plan, roles and a worked example.'],
    ['Case: Bid management story: how a small team won a ₹4 crore bid', 'case-studies/bid-management-story.html', 'Case study A bid management case study told day by day: roles, price build, margin, a missed clause, the final review and what won the deal.'],
    ['Post: Cloud migration strategy: the 7 Rs, waves and a case study', 'blog/cloud-migration-strategy.html', 'Migration Build a cloud migration strategy: the 7 Rs explained, how to plan waves, data transfer time and a case study with 120 applications.'],
    ['Post: Data centre design: rack, power and cooling sizing with a BOQ', 'blog/data-centre-design-sizing-boq.html', 'Data centre Size servers, racks, power, UPS and cooling step by step for a 400 VM example, and turn the result into a bill of quantities (BOQ).'],
    ['Post: Manpower estimation for TCO: how many people and what they cost', 'blog/tco-manpower-estimation.html', 'Cost Estimate support manpower for a TCO: people for a 24x7 seat, team size from tickets, loaded cost and a three-year worked example.'],
    ['Post: IT cost optimization: practical steps and a case study', 'blog/it-cost-optimization.html', 'Cost IT and cloud cost optimization in the right order: remove, right-size, schedule, commit. A case study cuts a ₹20 lakh monthly bill by 29%.'],
    ['Post: RFI vs RFP vs RFQ: the difference, with a case study', 'blog/rfi-rfp-rfq-difference.html', 'Bids RFI, RFP and RFQ explained in simple words: purpose, order, what to send back, how scoring works and one case study through all three.'],
    ['Post: Backup vs disaster recovery: the difference, with a case study', 'blog/backup-vs-disaster-recovery.html', 'DR Backup, DC, DR and high availability explained simply, with RPO, RTO, backup storage sizing and a ransomware case study.'],
    ['Case: A cost-sensitive buyer', 'case-studies/cost-sensitive-buyer-proposal.html', 'Presales case proposal value risk'],
    ['Case: A missed SLA in its second month', 'case-studies/missed-sla-second-month.html', 'SDM case SLA breach recovery'],
    ['Case: Handover across shifts', 'case-studies/handover-across-shifts-major-incident.html', 'SDM case major incident handover'],
    ['Case: Recovering after a failed demo', 'case-studies/failed-demo-recovery.html', 'Presales case demo recovery'],
    ['Download: Discovery Question Set', 'tools/discovery-question-set.md', 'Free download presales'],
    ['Download: Sizing Estimate Template', 'tools/sizing-estimate-template.csv', 'Free download presales'],
    ['Download: TCO and ROI Worksheet', 'tools/tco-roi-worksheet.csv', 'Free download'],
    ['Download: SLA Tracker', 'tools/sla-tracker.csv', 'Free download SDM'],
    ['Download: RCA Template', 'tools/rca-template.md', 'Free download SDM'],
    ['Terms of use', 'terms.html', 'Legal'], ['Privacy policy', 'privacy.html', 'Legal'], ['Refund policy', 'refunds.html', 'Legal']
  ];
  var modal = document.createElement('div');
  modal.className = 'rc-modal';
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-label', 'Search rolebasedtraining.in');
  modal.innerHTML = '<div class="box"><input type="search" id="rcQuery" placeholder="Search tracks, tools, posts, cases..." aria-label="Search"><ul class="rc-results" id="rcResults"></ul></div>';
  document.body.appendChild(modal);
  var q = document.getElementById('rcQuery');
  var results = document.getElementById('rcResults');
  function render() {
    var term = q.value.trim().toLowerCase();
    var items = INDEX.filter(function (r) {
      return !term || (r[0] + ' ' + r[2]).toLowerCase().indexOf(term) !== -1;
    }).slice(0, 25);
    results.innerHTML = items.length ? items.map(function (r) {
      return '<li><a href="' + base + r[1] + '"><b>' + r[0] + '</b><small>' + r[2] + '</small></a></li>';
    }).join('') : '<li class="none">No match. Try "SLA", "sizing", or "fresher".</li>';
  }
  function openSearch() { modal.classList.add('open'); q.value = ''; render(); q.focus(); }
  function closeSearch() { modal.classList.remove('open'); }
  document.getElementById('rcSearchBtn').addEventListener('click', openSearch);
  q.addEventListener('input', render);
  modal.addEventListener('click', function (e) { if (e.target === modal) closeSearch(); });
  document.addEventListener('keydown', function (e) {
    if (e.key === '/' && document.activeElement.tagName !== 'INPUT' && document.activeElement.tagName !== 'TEXTAREA') { e.preventDefault(); openSearch(); }
    if (e.key === 'Escape') closeSearch();
  });

  // ---- Scroll reveal ----
  var targets = document.querySelectorAll('.card,.kpi,.rc-role,.rc-person,.rc-tile,.rc-q,.rc-stat,.day,.step,.node,.rung,.flow .step,.new-home .home-why .wrap,.new-home .home-soft .home-grid,.new-home .home-course .wrap,.new-home .home-paths > *,.new-home .home-connect article');
  targets.forEach(function (el) { el.classList.add('rc-reveal'); });
  if ('IntersectionObserver' in window && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } });
    }, { threshold: 0.12 });
    targets.forEach(function (el) { io.observe(el); });
  } else {
    targets.forEach(function (el) { el.classList.add('in'); });
  }

  // ---- Widgets, placed before the footer on the right pages ----
  var ROUTES = { 'presales.html': ['sizing'], 'tools.html': ['sizing','roi'], 'index.html': [], '': [] };
  function mount(html) {
    var footer = document.querySelector('footer') || document.querySelector('.rc-foot');
    var sec = document.createElement('section');
    sec.className = 'soft';
    sec.innerHTML = '<div class="wrap">' + html + '</div>';
    if (footer) footer.parentNode.insertBefore(sec, footer); else document.querySelector('main').appendChild(sec);
    return sec;
  }
  function money(n) { return '₹' + Math.round(n).toLocaleString('en-IN'); }

  function sizingWidget() {
    var rows = [
      { item: 'Compute (VMs)', qty: 10, unit: 4200, note: '4 vCPU, 16 GB each' },
      { item: 'Storage (TB)', qty: 5, unit: 1800, note: '20% growth a year' },
      { item: 'Backup (TB)', qty: 5, unit: 900, note: 'Daily, 30-day retention' },
      { item: 'Network egress (TB)', qty: 2, unit: 2500, note: 'Internet traffic' }
    ];
    var sec = mount('<div class="rc-widget" id="sizingW"><h2>Try it: sizing estimate</h2><p class="note">Edit any number. Totals update as you type. All values are examples. Replace them with validated inputs.</p>' +
      '<div style="overflow-x:auto"><table><thead><tr><th>Item</th><th>Qty</th><th>Unit ₹/month</th><th class="n">Monthly ₹</th><th>Assumption</th></tr></thead><tbody id="sRows"></tbody>' +
      '<tfoot><tr><td colspan="3">Total per month</td><td class="n" id="sTotal"></td><td></td></tr></tfoot></table></div>' +
      '<div class="actions"><button class="btn btn-ghost" type="button" id="sAdd">Add a line</button><button class="btn" type="button" id="sCsv">Download as CSV</button></div></div>');
    var body = sec.querySelector('#sRows');
    function draw() {
      body.innerHTML = rows.map(function (r, i) {
        return '<tr><td><input data-k="item" data-i="' + i + '" value="' + r.item.replace(/"/g, '&quot;') + '"></td>' +
          '<td style="width:90px"><input type="number" min="0" data-k="qty" data-i="' + i + '" value="' + r.qty + '"></td>' +
          '<td style="width:130px"><input type="number" min="0" data-k="unit" data-i="' + i + '" value="' + r.unit + '"></td>' +
          '<td class="n">' + money(r.qty * r.unit) + '</td>' +
          '<td><input data-k="note" data-i="' + i + '" value="' + r.note.replace(/"/g, '&quot;') + '"></td></tr>';
      }).join('');
      var total = rows.reduce(function (s, r) { return s + r.qty * r.unit; }, 0);
      sec.querySelector('#sTotal').textContent = money(total);
    }
    body.addEventListener('input', function (e) {
      var i = +e.target.getAttribute('data-i'), k = e.target.getAttribute('data-k');
      if (k === 'qty' || k === 'unit') rows[i][k] = parseFloat(e.target.value) || 0; else rows[i][k === 'item' ? 'item' : 'note'] = e.target.value;
      var cells = e.target.closest('tr').querySelector('td.n');
      cells.textContent = money(rows[i].qty * rows[i].unit);
      sec.querySelector('#sTotal').textContent = money(rows.reduce(function (s, r) { return s + r.qty * r.unit; }, 0));
    });
    sec.querySelector('#sAdd').addEventListener('click', function () { rows.push({ item: 'New item', qty: 1, unit: 0, note: 'Assumption' }); draw(); });
    sec.querySelector('#sCsv').addEventListener('click', function () {
      var lines = ['Item,Qty,Unit ₹/month,Monthly ₹,Assumption'];
      rows.forEach(function (r) { lines.push([r.item, r.qty, r.unit, r.qty * r.unit, r.note].map(function (v) { return '"' + String(v).replace(/"/g, '""') + '"'; }).join(',')); });
      var blob = new Blob([lines.join('\n')], { type: 'text/csv' });
      var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'sizing-estimate.csv'; a.click();
    });
    draw();
  }

  function roiWidget() {
    var sec = mount('<div class="rc-widget"><h2>Try it: ROI and payback</h2><p class="note">Enter yearly costs and the one-time cost of the change. Results update live. Illustrative only.</p>' +
      '<div class="rc-grid2">' +
      '<div class="rc-field"><label for="rCur">Current annual cost (₹)</label><input id="rCur" type="number" min="0" value="1800000"></div>' +
      '<div class="rc-field"><label for="rNew">Proposed annual cost (₹)</label><input id="rNew" type="number" min="0" value="1200000"></div>' +
      '<div class="rc-field"><label for="rOne">One-time cost of the change (₹)</label><input id="rOne" type="number" min="0" value="900000"></div>' +
      '<div class="rc-field"><label for="rYrs">Years to compare</label><input id="rYrs" type="number" min="1" max="10" value="3"></div></div>' +
      '<div class="rc-out"><div><b id="oSave"></b><span>Annual saving</span></div><div><b id="oPay"></b><span>Payback period</span></div><div><b id="oNet"></b><span>Net benefit over the period</span></div><div><b id="oRoi"></b><span>ROI over the period</span></div></div>' +
      '<p class="rc-formula">Annual saving = current minus proposed. Payback = one-time cost divided by annual saving. Net benefit = annual saving times years, minus one-time cost. ROI = net benefit divided by one-time cost.</p></div>');
    function calc() {
      var cur = +sec.querySelector('#rCur').value || 0, nw = +sec.querySelector('#rNew').value || 0;
      var one = +sec.querySelector('#rOne').value || 0, yrs = +sec.querySelector('#rYrs').value || 1;
      var save = cur - nw;
      sec.querySelector('#oSave').textContent = money(save);
      sec.querySelector('#oPay').textContent = save > 0 ? (one / save).toFixed(1) + ' years' : 'No saving';
      var net = save * yrs - one;
      sec.querySelector('#oNet').textContent = money(net);
      sec.querySelector('#oRoi').textContent = one > 0 ? Math.round(net / one * 100) + '%' : 'n/a';
    }
    sec.querySelectorAll('input').forEach(function (i) { i.addEventListener('input', calc); });
    calc();
  }

  function quizWidget() {
    var Q = [
      { q: 'What do you enjoy most?', a: [['Talking to customers and shaping their problem', 'presales'], ['Keeping a service running and fixing what breaks', 'sdm'], ['Designing how systems fit together', 'architect'], ['Explaining things and helping others learn', 'trainer']] },
      { q: 'Where are you right now?', a: [['Student or fresher (0 to 2 years)', 'fresher'], ['Junior (2 to 5 years)', 'junior'], ['Mid-level (5 or more years)', 'mid']] },
      { q: 'What is your goal for the next six months?', a: [['Get my first job', 'fresher'], ['Move into a new role', 'switch'], ['Take on more responsibility', 'mid']] }
    ];
    var msg = {
      presales: ['Cloud Presales', 'You like the customer conversation and shaping the answer. Start with the Presales track, then use the discovery and sizing tools.', 'presales.html'],
      sdm: ['Service Delivery Manager', 'You like keeping services healthy and solving problems. Start with the SDM track, then the SLA tracker and RCA template.', 'sdm.html'],
      architect: ['Solution Architect (coming soon)', 'Architecture is the next step after presales. Start with the Presales track, which builds the proposal and design habits you need.', 'presales.html'],
      trainer: ['Trainer', 'You enjoy explaining the work. You could teach on rolebasedtraining.in. See the trainer programme.', 'trainers.html'],
      fresher: ['Freshers: Day 1 to Day 90', 'Start with the fresher path to learn what the first months look like, then the presales or SDM track.', 'day-one.html']
    };
    var html = '<div class="rc-widget" id="quizW"><h2>Which role suits you?</h2><p class="note">Three quick questions. Takes under a minute. Guidance only, not a guarantee of any job.</p><form id="quizF">';
    Q.forEach(function (item, i) {
      html += '<fieldset class="rc-q" style="border:0;padding:0"><legend><p>' + (i + 1) + '. ' + item.q + '</p></legend>';
      item.a.forEach(function (opt, j) {
        html += '<label><input type="radio" name="q' + i + '" value="' + opt[1] + '" required> ' + opt[0] + '</label>';
      });
      html += '</fieldset>';
    });
    html += '<button class="btn" type="submit">Show my path</button></form><div id="quizOut"></div></div>';
    var sec = mount(html);
    sec.querySelector('#quizF').addEventListener('submit', function (e) {
      e.preventDefault();
      var picks = [];
      Q.forEach(function (_, i) { picks.push(new FormData(e.target).get('q' + i)); });
      var score = { presales: 0, sdm: 0, architect: 0, trainer: 0, fresher: 0, junior: 0, mid: 0, switch: 0 };
      picks.forEach(function (p) { if (p in score) score[p]++; });
      var role = ['presales', 'sdm', 'architect', 'trainer'].reduce(function (best, k) { return score[k] > score[best] ? k : best; }, 'presales');
      if (picks[0] === 'fresher' || picks[1] === 'fresher') role = role; // keep role choice; level shown below
      var m = msg[role];
      var level = picks[1] === 'fresher' ? 'Start with the Day 1 to 90 guide.' : (picks[1] === 'mid' ? 'At your level, look at the case studies and mock discussions.' : 'Work through the case studies and tools in order.');
      sec.querySelector('#quizOut').innerHTML = '<div class="rc-result"><h3>' + m[0] + '</h3><p>' + m[1] + '</p><p style="margin-top:6px;color:var(--muted)">' + level + '</p><div class="btn-row"><a class="btn" href="' + base + m[2] + '">Open this track</a><a class="btn btn-ghost" href="' + base + 'tools.html">Get free tools</a></div></div>';
    });
  }

  var want = ROUTES[page];
  if (want) {
    want.forEach(function (w) {
      if (w === 'sizing') sizingWidget();
      if (w === 'roi') roiWidget();
      if (w === 'quiz') quizWidget();
    });
  }
})();

/* Interactive Presales role preview: illustrative, independent from the video. */
(function () {
  var root = document.getElementById('day-in-role');
  if (!root) return;
  var stages = [
    {eyebrow:'The brief',heading:'A healthcare team needs a new cloud environment.',description:'The customer has shared a goal, but several details are missing. Your first task is to understand the applications, users, availability needs and constraints before proposing a design.',artifact:['Customer brief','New environment requested','Workloads · to discover','Availability · to clarify','Next step · discovery call'],guidance:'What would you ask first?'},
    {eyebrow:'The decision',heading:'Ask before you size.',description:'Choose the questions that shape the solution: which systems are critical, what data must be protected, who uses them, and what recovery expectations apply?',artifact:['Discovery priorities','Applications and dependencies','User locations and access','Availability and recovery','Security requirements'],guidance:'What information changes your design?'},
    {eyebrow:'The work',heading:'Turn answers into a first solution outline.',description:'Document assumptions, sketch the environment, and map requirements to compute, storage, network, security and recovery choices. Flag anything that still needs validation.',artifact:['Solution outline','Requirements → design choice','Sizing assumptions','Open questions','Customer review'],guidance:'Can another team follow your reasoning?'},
    {eyebrow:'The review',heading:'Defend the approach with a practitioner.',description:'Walk through your choices, discuss alternatives and risks, and revise the outline using feedback. This is where role knowledge becomes practical judgement.',artifact:['Practitioner feedback','What is well supported?','What remains uncertain?','What would you change?','Next revision'],guidance:'See how experienced teams think through the work.'}
  ];
  var buttons = Array.prototype.slice.call(root.querySelectorAll('[data-preview-step]'));
  var next = root.querySelector('#preview-next');
  var current = 0;
  function render(i) {
    current = i;
    var x = stages[i];
    root.querySelector('#preview-count').textContent = '0' + (i + 1) + ' / 04';
    root.querySelector('#preview-eyebrow').textContent = x.eyebrow;
    root.querySelector('#preview-heading').textContent = x.heading;
    root.querySelector('#preview-description').textContent = x.description;
    root.querySelector('#preview-guidance').textContent = x.guidance;
    var card = root.querySelector('#preview-artifact');
    card.replaceChildren();
    x.artifact.forEach(function (line, n) { var el = document.createElement(n ? 'span' : 'b'); el.textContent = line; card.appendChild(el); });
    buttons.forEach(function (b, n) { b.classList.toggle('is-active', n === i); b.setAttribute('aria-pressed', n === i ? 'true' : 'false'); });
    next.textContent = i === stages.length - 1 ? 'Start again ↻' : 'Next step →';
  }
  buttons.forEach(function (b, i) { b.addEventListener('click', function () { render(i); }); });
  next.addEventListener('click', function () { render((current + 1) % stages.length); });
})();
(function(){var select=document.getElementById('dw-role');if(!select)return;var shell=document.querySelector('.preview-shell');var note=document.getElementById('dw-role-description');var copy={presales:'Presales: explore a customer brief, discovery priorities, solution outline and review.',service:'Service Delivery preview: review service health, investigate an SLA risk, prepare an action plan and discuss customer governance.',coe:'CoE Practice Lead · planned preview: identify a practice gap, define reusable standards, plan adoption and review business value.'};var preview=document.createElement('div');preview.className='dw-role-summary';preview.hidden=true;select.parentNode.after(preview);select.addEventListener('change',function(){note.textContent=copy[select.value];shell.hidden=select.value!=='presales';preview.hidden=select.value==='presales';preview.textContent=copy[select.value]+' A detailed interactive scenario will be added as this pathway develops.';});})();

(function(){
var root=document.querySelector('.role-slider');if(!root)return;
var track=root.querySelector('.role-slider-track'),slides=Array.from(root.querySelectorAll('.role-slide')),index=0,timer=null,paused=false;

function show(n){index=(n+slides.length)%slides.length;track.style.transform='translateX('+(-index*100)+'%)';slides.forEach(function(s,i){s.setAttribute('aria-hidden',i===index?'false':'true');});document.getElementById('role-slide-count').textContent=(index+1)+' / '+slides.length;}
function stop(){clearInterval(timer);timer=null;}
function run(){stop();if(!paused&&!document.hidden)timer=setInterval(function(){show(index+1);},3000);}

document.getElementById('role-slide-prev').onclick=function(){show(index-1);run();};
document.getElementById('role-slide-next').onclick=function(){show(index+1);run();};



document.addEventListener('visibilitychange',run);show(0);run();
})();

/* Site-wide job navigation fallback */
(function(){function add(){var nav=document.getElementById('navLinks'),btn=document.getElementById('menuBtn');if(nav&&!nav.querySelector('a[href$="jobs.html"]')){var a=document.createElement('a');a.href='/jobs.html';a.textContent='Job Alerts';a.className='job-desktop';nav.prepend(a)}if(btn&&!document.querySelector('.job-alert-link')){var a=document.createElement('a');a.href='/jobs.html';a.textContent='Job Alerts';a.className='job-alert-link';btn.before(a)}var s=document.createElement('style');s.textContent='.job-alert-link{display:none;background:#92e9d7;color:#09243b!important;border-radius:9px;padding:8px;font:700 .8rem system-ui;white-space:nowrap}.site-nav .job-desktop{font-weight:800}@media(max-width:1040px){.job-alert-link{display:inline-flex;margin-left:auto}.site-nav .job-desktop{display:none}}@media(max-width:420px){.nav-shell{gap:6px}.menu-label{display:none}.site-brand .brand-domain{font-size:.86rem}}';document.head.append(s)}if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',add);else add()})();
