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

/* WhatsApp buttons: add an English message that names the page the visitor came from */
(function(){
  var pageName = (document.title || '').split('|')[0].trim() || 'website';
  document.querySelectorAll('a[href*="wa.me/918756680477"]').forEach(function(a){
    try {
      var u = new URL(a.href);
      var old = u.searchParams.get('text');
      var msg = old ? old + ' (Source: ' + pageName + ')'
                    : 'Hello, I came from the "' + pageName + '" page on rolebasedtraining.in. Please share the details.';
      u.searchParams.set('text', msg);
      a.href = u.toString().replace(/\+/g, '%20');
    } catch (e) {}
  });
})();
