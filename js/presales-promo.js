/* Presales Talk promotion — isolated, dismissible, no tracking. */
(function(){
function init(){
if(document.getElementById('pst-promo')||/\/(?:admin|job-admin-demo|post-job)(?:[./]|$)/i.test(location.pathname))return;
var s=document.createElement('style');s.textContent='#pst-promo{position:fixed;right:12px;top:110px;z-index:9999;max-width:min(245px,70vw);background:rgba(255,222,87,.88);backdrop-filter:blur(8px);color:#493500;border:1px solid #d5a519;border-radius:12px;padding:12px 15px;box-shadow:0 4px 18px #0003;font:600 13px/1.4 system-ui;text-align:center;min-width:180px;animation:none}#pst-promo a{color:#493500;text-decoration:none;display:block}#pst-promo button{position:absolute;right:5px;top:3px;background:none;border:0;color:white;font:22px system-ui;cursor:pointer}#pst-promo small{display:block;font-weight:400} .pst-role-promo{margin:20px 0;padding:16px;border:1px solid #cbd5e1;border-radius:12px;background:rgba(255,235,145,.65);color:#493500;font:15px/1.5 system-ui}.pst-role-promo a{color:#9b1720;font-weight:700;text-decoration:underline}@keyframes pstpulse{50%{box-shadow:0 0 0 6px #e5393540}}@media(prefers-reduced-motion:reduce){#pst-promo{animation:none}}@media(max-width:600px){#pst-promo{top:95px;max-width:190px;font-size:11px;padding:10px 12px}}';document.head.appendChild(s);
var yt='https://www.youtube.com/@presalestalk';
var closed=false;try{closed=sessionStorage.getItem('pst-dismissed')==='1'}catch(e){}
if(true){var b=document.createElement('aside');b.id='pst-promo';b.innerHTML='<a target="_blank" rel="noopener noreferrer" href="'+yt+'"><small>▶ PRESALES TALK</small><span id="pst-message">Presales &amp; Solution Architect Training</span><small id="pst-action">Watch free on YouTube →</small></a>';document.body.appendChild(b);var n=0;var frames=[['Presales & Solution Architect Training','Watch free on YouTube →',yt],['Want to enroll?','Contact for next live class →','https://wa.me/918756680477?text=I%20am%20interested%20in%20the%20next%20Presales%20live%20class']];setInterval(function(){n=(n+1)%frames.length;var a=b.querySelector('a');a.href=frames[n][2];b.querySelector('#pst-message').textContent=frames[n][0];b.querySelector('#pst-action').textContent=frames[n][1];if(!window.matchMedia('(prefers-reduced-motion: reduce)').matches&&b.animate)b.animate([{transform:'rotateX(-75deg)',opacity:.3},{transform:'rotateX(0)',opacity:1}],{duration:420});},5000);}
if(!/^\/(?:job\/[^/]+|jobs\/[^/]+\.html)/i.test(location.pathname))return;
var h=document.querySelector('h1');if(!h)return;var t=h.textContent.toLowerCase(),url='',label='';
if(/pre.?sales|solution architect/.test(t)){url=yt;label='Presales & Solution Architect Training';}
else if(/service delivery|\bsdm\b/.test(t)){url='https://rolebasedtraining.in/sdm.html';label='Service Delivery Management Training';}
else if(/itsm|itil|service management/.test(t)){url='https://jobjila.com/training/itsm-service-management/';label='IT Service Management Training';}
else if(/aws|amazon web/.test(t)){url='https://jobjila.com/training/';label='AWS Cloud Training';}
else if(/azure/.test(t)){url='https://jobjila.com/training/';label='Azure Cloud Training';}
else if(/\boci\b|oracle cloud/.test(t)){url='https://jobjila.com/training/';label='Oracle Cloud Training';}
else if(/cloud|infrastructure|it operations|devops|system admin/.test(t)){url='https://jobjila.com/training/it-infrastructure/';label='Cloud & IT Infrastructure Training';}
if(url){var a=document.createElement('aside');a.className='pst-role-promo';a.innerHTML='<strong>Prepare for your next role</strong><br><a target="_blank" rel="noopener noreferrer" href="'+url+'">'+label+' →</a><br><small>Optional training promotion — not a requirement to apply.</small>';var main=document.querySelector('main')||h.parentElement;h.insertAdjacentElement('afterend',a);}
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
