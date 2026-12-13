/* Lead form: saves the lead to Firestore, then opens WhatsApp with the details filled in. */
(function(){
  var WA_NUMBER = '918756680477';
  var form = document.getElementById('lead-form');
  if (!form) return;
  var status = document.getElementById('lead-status');

  form.addEventListener('submit', async function(e){
    e.preventDefault();
    var name = form.elements['name'].value.trim();
    var phone = form.elements['phone'].value.trim();
    var interest = form.elements['interest'].value;
    if (!name || !phone) { status.textContent = 'Please enter your name and phone number.'; return; }
    var source = (document.title || '').split('|')[0].trim();

    // 1. Save the lead (if the database is reachable)
    var saved = true;
    try {
      var fb = await import('./js/firebase.js');
      var fs = await import('https://www.gstatic.com/firebasejs/13.5.0/firebase-firestore.js');
      await fs.addDoc(fs.collection(fb.db, 'leads'), {
        name: name.slice(0, 100), phone: phone.slice(0, 20), interest: interest.slice(0, 100),
        source: source.slice(0, 150), page: location.pathname.slice(0, 150), createdAt: fs.serverTimestamp()
      });
    } catch (err) { saved = false; console.error('Lead save failed:', err); }

    // 2. Open WhatsApp with the details filled in
    var msg = 'Hello, I am ' + name + ' (' + phone + '). Interested in: ' + interest + '. Source: ' + source + '.';
    window.open('https://wa.me/' + WA_NUMBER + '?text=' + encodeURIComponent(msg), '_blank', 'noopener');
    status.textContent = saved
      ? 'Thank you. WhatsApp will open with your details.'
      : 'WhatsApp will open with your details. (Online save did not work; please also send the message on WhatsApp.)';
    form.reset();
  });
})();
