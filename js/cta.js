/* Mobile call-out: blinking link to the discovery checklist */
(function(){
  if (/discovery-checklist\.html$/.test(location.pathname)) return;
  if (document.querySelector('.rc-blink-cta')) return;
  var prefix = /\/(blog|case-studies)\//.test(location.pathname) ? '../' : '';
  var a = document.createElement('a');
  a.href = prefix + 'discovery-checklist.html';
  a.className = 'rc-blink-cta';
  a.textContent = 'Free sizing calculators →';
  document.body.appendChild(a);
})();
