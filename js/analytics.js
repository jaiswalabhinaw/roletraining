/* Google Analytics (GA4). Set GA_ID to your Measurement ID (starts with G-). Empty = nothing is sent. */
(function(){
  var GA_ID = 'G-8BQCYCR3HR';
  if (!GA_ID) return;
  var s = document.createElement('script');
  s.async = true;
  s.src = 'https://www.googletagmanager.com/gtag/js?id=' + GA_ID;
  document.head.appendChild(s);
  window.dataLayer = window.dataLayer || [];
  window.gtag = function(){ window.dataLayer.push(arguments); };
  window.gtag('js', new Date());
  window.gtag('config', GA_ID);
  /* Count clicks on WhatsApp buttons, with the page they came from */
  document.addEventListener('click', function(e){
    var a = e.target.closest && e.target.closest('a[href*="wa.me"], a[href*="chat.whatsapp.com"]');
    if (!a) return;
    window.gtag('event', 'whatsapp_click', { page_path: location.pathname, link_url: a.href });
  });
})();
