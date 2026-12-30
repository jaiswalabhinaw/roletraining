/* Runs one calculator page. Nothing the visitor types leaves the browser. */
(function () {
  var box = document.getElementById('calc'); if (!box) return;
  var t = window.RBT_TOOLS.filter(function (x) { return x.id === box.dataset.tool; })[0], kept = null, last = null, counted = false;
  var $ = function (i) { return document.getElementById(i); };
  var fmt = function (o) { return typeof o.value === 'string' ? o.value : isFinite(o.value) ? o.value.toLocaleString('en-IN', { maximumFractionDigits: o.dp }) : 'Not available'; };
  var full = function (o) { return o.unit === '₹' ? '₹' + fmt(o) : fmt(o) + (o.unit ? ' ' + o.unit : ''); };
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  function read() {
    var v = {};
    t.fields.forEach(function (f) {
      var e = $('f-' + f.k), bad = '';
      if (f.type === 'number') {
        v[f.k] = parseFloat(e.value);
        if (e.value === '' || isNaN(v[f.k])) bad = 'Enter a number in "' + f.label + '".';
        else if (v[f.k] < f.min) bad = '"' + f.label + '" ' + (f.min === 0.0001 ? 'must be more than 0.' : 'must be ' + f.min + ' or more.');
        else if (f.max !== undefined && v[f.k] > f.max) bad = '"' + f.label + '" must be ' + f.max + ' or less.';
        else if (f.step === 1 && v[f.k] % 1) bad = '"' + f.label + '" must be a whole number.';
      } else v[f.k] = e.value;
      e.setAttribute('aria-invalid', bad ? 'true' : 'false');
      if (bad) { var x = new Error(bad); x.field = e; throw x; }
    });
    return v;
  }
  function run() {
    var v, r;
    try { v = read(); r = t.calc(v); } catch (e) { last = null; $('msg').textContent = e.message; $('out').classList.add('stale'); $('effect').innerHTML = ''; return; }
    $('msg').textContent = ''; $('out').classList.remove('stale'); last = { v: v, r: r };
    $('out').innerHTML = r.map(function (o, i) {
      var c = /^(Pass|Yes)$/.test(fmt(o)) ? ' ok' : /^(Fail|No)$/.test(fmt(o)) ? ' no' : '';
      if (o.label === 'Condensation on that surface') c = o.value === 'Yes' ? ' no' : ' ok';
      var k = kept && kept.r[i] && kept.r[i].label === o.label ? '<small>Before: ' + esc(full(kept.r[i])) + '</small>' : '';
      return '<div class="r' + (i ? '' : ' main') + c + '"><dt>' + esc(o.label) + '</dt><dd>' + esc(full(o)) + k + '</dd></div>';
    }).join('');
    effect(v, r);
  }
  function effect(v, r) {
    var b = r.filter(function (o) { return typeof o.value === 'number' && o.value; })[0], h = [];
    if (b && t.id !== 'subnet') t.fields.forEach(function (f) {
      if (f.type !== 'number' || !v[f.k]) return;
      var w = Object.assign({}, v); w[f.k] = f.step === 1 ? v[f.k] + Math.max(1, Math.round(v[f.k] * .1)) : v[f.k] * 1.1;
      if (f.max !== undefined && w[f.k] > f.max) return;
      try { var n = t.calc(w).filter(function (o) { return o.label === b.label && o.unit === b.unit; })[0], p = (n.value - b.value) / Math.abs(b.value) * 100; h.push([f.label, v[f.k], w[f.k], p]); } catch (e) {}
    });
    h.sort(function (a, c) { return Math.abs(c[3]) - Math.abs(a[3]); });
    $('effect').innerHTML = h.length ? '<h2>What changes the result most?</h2><p>Each value is raised by about 10%, one at a time. The effect is on: ' + esc(b.label) + '.</p><div class="tw"><table><thead><tr><th>If you change</th><th>From</th><th>To</th><th>Effect</th></tr></thead><tbody>' + h.map(function (x) {
      return '<tr><td>' + esc(x[0]) + '</td><td>' + +x[1].toFixed(3) + '</td><td>' + +x[2].toFixed(3) + '</td><td>' + (Math.abs(x[3]) < .05 ? 'No change' : (x[3] > 0 ? '+' : '−') + Math.abs(x[3]).toFixed(1) + '%') + '</td></tr>'; }).join('') + '</tbody></table></div>' : '';
  }
  function link() { var p = new URLSearchParams(); t.fields.forEach(function (f) { p.set(f.k, $('f-' + f.k).value); }); return location.origin + location.pathname + '?' + p; }
  function text() { return t.name + '\n' + last.r.map(function (o) { return o.label + ': ' + full(o); }).join('\n'); }
  function say(s) { $('done').textContent = s; clearTimeout(say.t); say.t = setTimeout(function () { $('done').textContent = ''; }, 3500); }
  function copy(s, m) { try { navigator.clipboard.writeText(s).then(function () { say(m); }, function () { say('Copy is blocked in this browser.'); }); } catch (e) { say('Copy is blocked in this browser.'); } }
  var act = {
    copy: function () { copy(text(), 'Result copied.'); },
    link: function () { copy(link(), 'Link with your values copied.'); },
    wa: function () { window.open('https://wa.me/?text=' + encodeURIComponent(text() + '\n' + link()), '_blank', 'noopener'); },
    csv: function () {
      var q = function (a) { return a.map(function (c) { return '"' + String(c).replace(/"/g, '""') + '"'; }).join(','); };
      var rows = [q([t.name]), '', q(['Input', 'Value', 'Unit'])].concat(t.fields.map(function (f) { var e = $('f-' + f.k); return q([f.label, f.type === 'select' ? e.options[e.selectedIndex].text : e.value, f.unit || '']); }), ['', q(['Result', 'Value', 'Unit'])], last.r.map(function (o) { return q([o.label, typeof o.value === 'number' ? +o.value.toFixed(o.dp) : o.value, o.unit]); }), ['', q(['Source', link()])]);
      var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + rows.join('\r\n')], { type: 'text/csv;charset=utf-8' })); a.download = t.slug + '.csv'; document.body.appendChild(a); a.click(); a.remove(); say('Excel file (CSV) saved.');
    },
    print: function () { window.print(); },
    keep: function () { kept = last; run(); say('Saved. Change any value to compare.'); },
    reset: function () { kept = null; t.fields.forEach(function (f) { $('f-' + f.k).value = f.def; }); try { history.replaceState(null, '', location.pathname); } catch (e) {} run(); }
  };
  box.addEventListener('click', function (e) { var b = e.target.closest('[data-do]'); if (!b) return; if (!last && b.dataset.do !== 'reset') { say('Correct the value first.'); return; } act[b.dataset.do](); });
  var q = new URLSearchParams(location.search);
  t.fields.forEach(function (f) { var e = $('f-' + f.k); if (q.has(f.k)) { var old = e.value; e.value = q.get(f.k); if (f.type === 'select' && e.selectedIndex < 0) e.value = old; } else if (f.type === 'date') e.value = new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10); });
  $('form').addEventListener('submit', function (e) { e.preventDefault(); });
  $('form').addEventListener('input', function () { run(); if (!counted && window.gtag) { counted = true; window.gtag('event', 'calculator_use', { calculator: t.slug }); } });
  run();
})();
