/* Lead form. Works now: opens WhatsApp with the visitor's details filled in.
   To also save leads to a Google Sheet, paste your Apps Script web app URL into LEAD_ENDPOINT. */
(function(){
  var LEAD_ENDPOINT = ''; // e.g. 'https://script.google.com/macros/s/XXXX/exec'
  var WA_NUMBER = '918756680477';
  var form = document.getElementById('lead-form');
  if (!form) return;
  var status = document.getElementById('lead-status');
  form.addEventListener('submit', function(e){
    e.preventDefault();
    var name = form.elements['name'].value.trim();
    var phone = form.elements['phone'].value.trim();
    var interest = form.elements['interest'].value;
    if (!name || !phone) { status.textContent = 'Please enter your name and phone number.'; return; }
    var lead = { name: name, phone: phone, interest: interest,
                 source: (document.title || '').split('|')[0].trim(), page: location.pathname, time: new Date().toISOString() };
    if (LEAD_ENDPOINT) {
      fetch(LEAD_ENDPOINT, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify(lead) }).catch(function(){});
    }
    var msg = 'Hello, I am ' + name + ' (' + phone + '). Interested in: ' + interest + '. Source: ' + lead.source + '.';
    window.open('https://wa.me/' + WA_NUMBER + '?text=' + encodeURIComponent(msg), '_blank', 'noopener');
    status.textContent = 'Thank you. WhatsApp will open with your details.';
    form.reset();
  });
})();
