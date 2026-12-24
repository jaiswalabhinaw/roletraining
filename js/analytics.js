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
  window.gtag('config', GA_ID, {page_location:location.origin+location.pathname});
  /* Count clicks on WhatsApp buttons, with the page they came from */
  document.addEventListener('click', function(e){
    var a = e.target.closest && e.target.closest('a[href*="wa.me"], a[href*="chat.whatsapp.com"]');
    if (!a) return;
    window.gtag('event', 'whatsapp_click', { page_path: location.pathname, site_name: 'rolebasedtraining' });
  });
})();

document.addEventListener('click',function(e){var a=e.target.closest&&e.target.closest('a');if(!a||typeof window.gtag!=='function')return;var u;try{u=new URL(a.href,location.href)}catch{return}var name='';if(u.hostname==='jobjila.com')name='job_site_click';else if(u.origin===location.origin&&/^\/jobs\//.test(u.pathname))name='job_detail_click';else if(/^mailto:|^tel:/.test(a.href)||a.matches('[data-apply]')||/^apply\b/i.test(a.textContent.trim()))name='contact_or_apply_click';if(name)window.gtag('event',name,{site_name:'rolebasedtraining',page_path:location.pathname});});