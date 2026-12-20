/* Home-screen install for the job pages.
   Registers the service worker and shows any [data-install-app] button
   when the browser allows installing (Chrome/Edge on Android and desktop). */
(function () {
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('/sw.js').catch(function () {});
    });
  }
  var deferred = null;
  var buttons = function () { return document.querySelectorAll('[data-install-app]'); };
  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    deferred = e;
    buttons().forEach(function (b) { b.hidden = false; });
  });
  window.addEventListener('appinstalled', function () {
    deferred = null;
    buttons().forEach(function (b) { b.hidden = true; });
    if (window.gtag) window.gtag('event', 'pwa_installed');
  });
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-install-app]');
    if (!b || !deferred) return;
    e.preventDefault();
    deferred.prompt();
    deferred.userChoice.finally(function () { deferred = null; b.hidden = true; });
  });
  /* iPhone Safari has no install prompt: show a short tip instead. */
  var ios = /iphone|ipad|ipod/i.test(navigator.userAgent) && !window.navigator.standalone;
  if (ios) {
    document.querySelectorAll('[data-install-tip]').forEach(function (t) { t.hidden = false; });
  }
})();
