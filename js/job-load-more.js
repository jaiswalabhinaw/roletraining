/* Job search: show 20 cards at a time. Every card stays on the page, so search,
   filters, saved jobs and links work as before; extra cards are only hidden. */
(function(){
  var STEP = 20, shown = STEP;
  var list = document.getElementById('jobList');
  if (!list) return;
  var style = document.createElement('style');
  style.textContent = '#jobList .job-card[hidden]{display:none!important}#jobMore{display:block;margin:20px auto;padding:13px 28px;border:0;border-radius:999px;background:#92e9d7;color:#09243b;font:800 1rem system-ui;cursor:pointer}#jobMore[hidden]{display:none}';
  document.head.appendChild(style);
  var more = document.createElement('button');
  more.type = 'button';
  more.id = 'jobMore';
  list.after(more);
  function apply(){
    var cards = list.querySelectorAll('.job-card');
    cards.forEach(function(card, i){ card.hidden = i >= shown; });
    var left = cards.length - shown;
    more.hidden = left <= 0;
    more.textContent = 'Load more jobs (' + left + ' more)';
  }
  more.addEventListener('click', function(){ shown += STEP; apply(); });
  /* A new search or filter redraws the list: start again from the top 20. */
  new MutationObserver(function(){ shown = STEP; apply(); }).observe(list, {childList: true});
  apply();
})();
