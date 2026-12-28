/* Every published course in one place: the "Courses" menu, the home page and the learner home.
   Reads only the public course list. Private lessons and links are never in it. */
(function () {
  var URL_ = 'https://firestore.googleapis.com/v1/projects/rolebasedtraining-7a27e/databases/(default)/documents/lmsCatalog?pageSize=50' +
    ['title', 'line', 'level', 'lessonCount', 'cover', 'public'].map(function (f) { return '&mask.fieldPaths=' + f; }).join('');
  var KEY = 'rbt-courses-v2', PRESALES = 'presales-final', job = null;
  var COLOURS = ['#09243b,#14507a', '#065f46,#0d9488', '#5b21b6,#8b5cf6', '#9a3412,#c2570c'];
  var FIRST = { id: PRESALES, title: 'Presales Masterclass', line: 'From qualification and discovery to sizing, RFP bids and commercial proposals.', level: '', lessons: 47, cover: 1, href: '/course/' };

  function val(f, k) { var v = f && f[k]; return v ? (v.stringValue != null ? v.stringValue : v.integerValue) || '' : ''; }
  function parse(d) {
    var list = (d.documents || []).map(function (x) {
      var id = x.name.split('/').pop(), f = x.fields;
      return { id: id, open: !!(f && f.public && f.public.booleanValue === true), title: val(f, 'title') || id, line: val(f, 'line'), level: val(f, 'level'), lessons: +val(f, 'lessonCount') || 0, cover: +val(f, 'cover') || 0, href: id === PRESALES ? '/course/' : '/lms/#/c/' + encodeURIComponent(id) };
    });
    list = list.filter(function (c) { return c.open || c.id === PRESALES; });   // a course is shown only after the admin opens it for everyone
    var first = list.filter(function (c) { return c.id === PRESALES; });
    return (first.length ? first : [FIRST]).concat(list.filter(function (c) { return c.id !== PRESALES; }));
  }
  /* Courses of the student who is signed in on this browser. They come first. */
  function withMine(list) {
    var mine = []; try { mine = JSON.parse(localStorage.getItem('rbt-my-courses-v1')) || []; } catch (e) {}
    mine = mine.filter(function (c) { return c && c.id && /^\/lms\/#\/c\//.test(c.href); });
    var ids = mine.map(function (c) { return c.id; });
    return mine.map(function (c) {
      var pub = list.filter(function (x) { return x.id === c.id; })[0], o = Object.assign({}, c, pub || {}); o.mine = true; return o;
    }).concat(list.filter(function (c) { return ids.indexOf(c.id) < 0; }));
  }
  function load() { return loadPublic().then(withMine); }
  function loadPublic() {
    if (job) return job;
    try { var s = JSON.parse(sessionStorage.getItem(KEY)); if (s && Date.now() - s.at < 60000) return (job = Promise.resolve(s.list)); } catch (e) {}
    job = fetch(URL_).then(function (r) { if (!r.ok) throw Error(r.status); return r.json(); }).then(function (d) {
      var list = parse(d); try { sessionStorage.setItem(KEY, JSON.stringify({ at: Date.now(), list: list })); } catch (e) {} return list;
    }).catch(function () { job = null; return [FIRST]; });
    return job;
  }
  function el(tag, text, cls) { var n = document.createElement(tag); if (text) n.textContent = text; if (cls) n.className = cls; return n; }
  function link(text, href) { var a = el('a', text); a.href = href; return a; }

  /* "Courses" in the website menu. The list loads when the visitor opens it. */
  var nav = document.getElementById('navLinks');
  if (nav && !document.getElementById('coursesMenu')) {
    var box = el('details', '', 'nav-group'), panel = el('div', '', 'nav-panel'); box.id = 'coursesMenu'; panel.style.cssText = 'max-height:calc(100vh - 90px);overflow-y:auto';   // a long menu can scroll on a small screen
    box.append(el('summary', 'Courses'), panel);
    var fill = function (list) { panel.replaceChildren.apply(panel, [link('All courses', '/lms/')].concat(list.map(function (c) { return link(c.title, c.href); }), [link('My Learning', '/lms/#/home'), link('Teach with us', '/lms/studio.html'), link('Free LMS for trainers', '/free-lms.html'), link('RFP syllabus', '/rfp-response-course.html'), link('Data Centre syllabus', '/data-centre-design-course.html'), link('Disaster Recovery syllabus', '/disaster-recovery-course.html')])); };
    fill([FIRST]);
    box.addEventListener('toggle', function () { if (box.open) load().then(fill); });
    nav.insertBefore(box, nav.children[1] || null);
  }

  /* Cards: <div data-course-cards></div>, or data-course-cards="new" to leave out the Presales course. */
  function cards(box) {
    load().then(function (list) {
      if (box.getAttribute('data-course-cards') === 'new') list = list.filter(function (c) { return c.id !== PRESALES; });
      box.replaceChildren.apply(box, list.map(function (c) {
        var a = link('', c.href), top = el('strong', c.title), body = el('span', c.line), info = el('small', [c.lessons ? c.lessons + (c.lessons === 1 ? ' lesson' : ' lessons') : '', c.level].filter(Boolean).join(' · ')), own = c.mine ? el('em', '✓ Your course') : '';
        a.className = 'rbt-course'; top.style.background = 'linear-gradient(135deg,' + (COLOURS[c.cover] || COLOURS[0]) + ')';
        a.append(top, own, body, info, el('b', c.mine ? 'Continue learning →' : 'See the course →'));
        var cell = el('div', '', 'rbt-cell'); cell.append(a);
        if (c.open || c.id === PRESALES) {   // only courses that everyone can see are shared
          var s = link('↗ Share on WhatsApp', 'https://wa.me/?text=' + encodeURIComponent('*' + c.title + '*\n' + (c.line ? c.line + '\n' : '') + '\nhttps://rolebasedtraining.in' + (c.id === PRESALES ? '/course/' : '/lms/#/c/' + encodeURIComponent(c.id))));
          s.className = 'rbt-share'; s.target = '_blank'; s.rel = 'noopener'; s.setAttribute('aria-label', 'Share ' + c.title + ' on WhatsApp'); cell.append(s);
        }
        return cell;
      }));
      var wrap = box.closest('[data-hide-empty]'); if (wrap) wrap.hidden = !list.length;
    });
  }
  var st = el('style'); st.textContent = '@media(min-width:1041px) and (max-width:1400px){.site-nav{gap:14px!important}.site-nav .nav-cta{display:none!important}}[data-course-cards]{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,260px),1fr));gap:16px}.rbt-cell{display:flex;flex-direction:column;gap:8px}.rbt-cell .rbt-course{flex:1}.rbt-share{align-self:flex-start;background:#128c4a;color:#fff!important;text-decoration:none!important;font-weight:700;font-size:.88rem;border-radius:99px;padding:9px 16px}.rbt-course{display:flex;flex-direction:column;gap:8px;background:#fff;border:1px solid #d8e2e6;border-radius:16px;overflow:hidden;color:#17324a!important;text-decoration:none!important;padding-bottom:16px}.rbt-course>*{margin:0 16px}.rbt-course strong{margin:0;padding:44px 16px 14px;color:#fff;font-size:1.12rem;line-height:1.25;overflow-wrap:anywhere}.rbt-course span{font-size:.94rem;overflow-wrap:anywhere}.rbt-course small{color:#526478;font-size:.85rem}.rbt-course em{font-style:normal;font-weight:700;font-size:.85rem;color:#065f46;background:#d1fae5;border-radius:99px;padding:3px 12px;align-self:flex-start}.rbt-course b{margin-top:auto;color:#0f766e}.rbt-course:hover,.rbt-course:focus-visible{border-color:#0f766e;box-shadow:0 8px 24px rgba(15,42,68,.12)}';
  document.head.append(st);
  document.querySelectorAll('[data-course-cards]').forEach(cards);
})();
