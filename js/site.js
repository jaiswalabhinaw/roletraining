(function () {
  // ==== CONFIGURE BEFORE LAUNCH ====
  var RC = {
    contactEmail: 'REPLACE-with-your-email@example.com',
    whatsappGroupLink: '',          // e.g. https://chat.whatsapp.com/...
    youtubeChannel: '',             // e.g. https://www.youtube.com/@yourchannel
    // Razorpay / Cashfree payment links, one per product. Leave blank until set.
    payment: {
      'book-presales': '',
      'book-sdm': '',
      'book-bundle': '',
      'batch-presales': '',
      'batch-sdm': ''
    }
  };

  // Mobile menu
  var btn = document.getElementById('menuBtn');
  var links = document.getElementById('navLinks');
  if (btn && links) {
    btn.addEventListener('click', function () {
      var open = links.classList.toggle('open');
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
  }

  // Community links from config (hidden when empty)
  document.querySelectorAll('[data-rc-link]').forEach(function (a) {
    var key = a.getAttribute('data-rc-link');
    var value = RC[key];
    if (value) { a.setAttribute('href', value); } else { a.style.display = 'none'; }
  });

  // Buy buttons: go to payment link if set, otherwise to the join page with the product noted
  document.querySelectorAll('[data-buy]').forEach(function (a) {
    var key = a.getAttribute('data-buy');
    var pay = RC.payment[key];
    if (pay) {
      a.setAttribute('href', pay);
      a.setAttribute('target', '_blank');
      a.setAttribute('rel', 'noopener');
    } else {
      a.setAttribute('href', 'join.html?audience=Learner&interest=' + encodeURIComponent(key));
    }
  });

  // Join page: audience cards and form
  var audience = document.getElementById('f-audience');
  var joinCards = document.querySelectorAll('.join-card');
  var form = document.getElementById('joinForm');
  if (audience && form) {
    var params = new URLSearchParams(window.location.search);
    var pre = params.get('audience');
    if (pre) { audience.value = pre; }
    var interest = params.get('interest');
    if (interest) {
      var msg = document.getElementById('f-msg');
      msg.value = 'Interested in: ' + interest.replace(/-/g, ' ');
    }
    function setActive(card) {
      joinCards.forEach(function (c) { c.classList.toggle('active', c === card); });
    }
    function findCard(value) {
      return Array.prototype.find.call(joinCards, function (c) {
        return c.getAttribute('data-audience') === value;
      }) || null;
    }
    setActive(findCard(audience.value));
    joinCards.forEach(function (card) {
      card.addEventListener('click', function () {
        audience.value = card.getAttribute('data-audience');
        setActive(card);
        form.scrollIntoView({ behavior: 'smooth', block: 'center' });
        document.getElementById('f-name').focus({ preventScroll: true });
      });
    });
    audience.addEventListener('change', function () { setActive(findCard(audience.value)); });

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var name = form.name.value.trim();
      var email = form.email.value.trim();
      if (!name || !email || !form.audience.value) {
        alert('Please fill in your name, email, and who you are joining as.');
        return;
      }
      var body = [
        'Name: ' + name,
        'Email: ' + email,
        'Phone: ' + form.phone.value.trim(),
        'Joining as: ' + form.audience.value,
        'Organisation: ' + form.organisation.value.trim(),
        '',
        form.message.value.trim()
      ].join('\n');
      var subject = 'RoleCraft join request: ' + form.audience.value;
      window.location.href = 'mailto:' + RC.contactEmail +
        '?subject=' + encodeURIComponent(subject) +
        '&body=' + encodeURIComponent(body);
    });
  }
})();
