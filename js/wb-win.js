/* What we build: the two "Win customers" demonstrations. Both are illustrations that work: nothing leaves the page. */
(function () {
  'use strict';
  var snd = function (n) { var S = window.EK && window.EK.sound; if (S && S[n]) S[n](); };
  var EK = window.EK || {};

  /* ---------- Marketing: choose the idea; the ad, the page and the list of enquiries follow ---------- */
  var mk = document.querySelector('[data-wb-mk]');
  if (mk) {
    var MSG = [
      { short: 'The one dish message', tag: 'One dish', go: 'See the dates', book: 'Book a place', what: '1 place, Thursday', page: 'You cook it yourself, with a teacher beside you.',
        facts: ['One dish per class', 'Eight people at most', 'Thursday evenings'],
        ad: [['Learn one dish properly', 'Fresh pasta, start to finish, in one evening.'], ['Make pasta you would serve to guests', 'One evening, one dish, done properly.'], ['One evening. One dish. Yours for good.', 'Small classes, every Thursday.']] },
      { short: 'The night out message', tag: 'Night out', go: 'See Friday evenings', book: 'Book for two', what: '2 places, Friday', page: 'Come as a pair or a group. You cook, then you sit down and eat it.',
        facts: ['Classes for two or more', 'Dinner at the long table after', 'Friday evenings'],
        ad: [['A night out that ends with dinner', 'Cook together, then sit down and eat it.'], ['Skip the restaurant. Cook the dinner.', 'An evening class for two, with a table at the end.'], ['Dinner tastes better when you made it', 'Friday evening classes for couples and friends.']] },
      { short: 'The gift message', tag: 'Gift', go: 'Choose a gift class', book: 'Buy the gift', what: '1 gift class', page: 'You choose the class. They choose the Saturday.',
        facts: ['A card sent to you or to them', 'They pick the date', 'Saturday mornings'],
        ad: [['Give someone a Saturday class', 'A gift they will still be using next year.'], ['The gift that gets cooked', 'A Saturday class, with a card to hand over.'], ['Better than another cookbook', 'Give a Saturday morning at the stove.']] }
    ];
    var q = function (s) { return mk.querySelector(s); }, qa = function (s) { return [].slice.call(mk.querySelectorAll(s)); };
    var opts = qa('[data-mk-msg]'), arts = qa('[data-mk-art]'), rows = qa('[data-mk-row]');
    var adH = q('[data-mk-ad-h]'), adP = q('[data-mk-ad-p]'), goT = q('[data-mk-go-t]'), pageH = q('[data-mk-page-h]'), pageP = q('[data-mk-page-p]');
    var facts = q('[data-mk-facts]'), bookT = q('[data-mk-book-t]'), varT = q('[data-mk-var]'), sum = q('[data-mk-sum]'), live = q('[data-mk-live]'), page = q('[data-mk-page]');
    var list = q('[data-mk-list]'), reset = q('[data-mk-reset]'), startList = list.innerHTML, SHOWN = 7;
    var m = 0, v = [0, 0, 0], lit = 0, mine = 0;
    /* the list is the record. The bars and the summary only ever count what is in it. */
    var counts = function () {
      var items = [].slice.call(list.querySelectorAll('li[data-m]')), n = [0, 0, 0], total = items.length;
      items.forEach(function (li, i) { n[+li.getAttribute('data-m')]++; li.hidden = i >= SHOWN; });
      var more = list.querySelector('[data-mk-more]');
      if (total > SHOWN) {
        if (!more) { more = document.createElement('li'); more.setAttribute('data-mk-more', ''); more.className = 'wb-mk__more'; list.appendChild(more); }
        more.textContent = 'and ' + (total - SHOWN) + ' earlier, still counted';
      } else if (more) more.parentNode.removeChild(more);
      var max = Math.max.apply(null, n), tops = [];
      rows.forEach(function (r, i) {
        r.classList.toggle('is-on', i === m);
        r.querySelector('i').style.setProperty('--v', max ? Math.round(n[i] / max * 100) : 0);
        r.querySelector('b').textContent = n[i];
        if (n[i] === max) tops.push(i);
      });
      var lead = tops.length === 1 ? MSG[tops[0]].short + ' brought ' + max + ' of them.'
        : tops.length === 2 ? MSG[tops[0]].short + ' and ' + MSG[tops[1]].short.toLowerCase() + ' are level at ' + max + ' each.'
        : 'All three messages are level at ' + max + ' each.';
      sum.textContent = total + ' enquiries are listed. ' + lead + ' What to do with that is your decision.';
      return n;
    };
    var paint = function () {
      var d = MSG[m], w = d.ad[v[m]];
      opts.forEach(function (b, i) { b.setAttribute('aria-pressed', i === m ? 'true' : 'false'); });
      arts.forEach(function (c, i) { c.hidden = i !== m; if (i === m && c._ek) c._ek.redraw(); });
      adH.textContent = w[0]; adP.textContent = w[1]; goT.textContent = d.go;
      pageH.textContent = w[0]; pageP.textContent = d.page; bookT.textContent = d.book;
      facts.innerHTML = d.facts.map(function (f) { return '<li>' + f + '</li>'; }).join('');
      varT.textContent = (v[m] + 1) + ' of ' + d.ad.length;
      counts();
    };
    var dirty = function () { if (reset) reset.hidden = !(m || v[0] || v[1] || v[2] || mine); };
    /* buttons that have their own sound do not also ring the general one */
    ['[data-mk-go]', '[data-mk-book]'].forEach(function (k) { var b = q(k); if (b) b.setAttribute('data-quiet', ''); });
    opts.forEach(function (b, i) { b.addEventListener('click', function () { m = i; paint(); dirty(); }); });
    q('[data-mk-again]').addEventListener('click', function () { v[m] = (v[m] + 1) % MSG[m].ad.length; paint(); dirty(); });
    /* the ad's button does what an ad's button does: it takes you to the page */
    q('[data-mk-go]').addEventListener('click', function () {
      snd('move');
      clearTimeout(lit); page.classList.add('is-lit'); lit = setTimeout(function () { page.classList.remove('is-lit'); }, 1600);
      var r = page.getBoundingClientRect();
      if (r.top < 90 || r.bottom > window.innerHeight) page.scrollIntoView({ block: 'center', behavior: EK.reduced && EK.reduced() ? 'auto' : 'smooth' });
      var b = q('[data-mk-book]'); if (b) b.focus({ preventScroll: true });
    });
    /* and the page's button adds an enquiry to the list, recorded against the message that brought it */
    q('[data-mk-book]').addEventListener('click', function () {
      mine += 1; snd('good');
      var li = document.createElement('li'); li.setAttribute('data-m', m); li.className = 'is-new';
      li.innerHTML = '<b>You' + (mine > 1 ? ', again' : '') + '</b><span>' + MSG[m].what + ', just now</span><em>' + MSG[m].tag + '</em>';
      [].forEach.call(list.querySelectorAll('.is-new'), function (o) { o.classList.remove('is-new'); });
      list.insertBefore(li, list.firstChild);
      var n = counts(), row = rows[m]; row.classList.add('is-hit'); setTimeout(function () { row.classList.remove('is-hit'); }, 900);
      if (live) live.textContent = 'Your enquiry was added to the list against ' + MSG[m].short.toLowerCase() + ', which now has ' + n[m] + '.';
      dirty();
    });
    if (reset) reset.addEventListener('click', function () {
      m = 0; v = [0, 0, 0]; mine = 0; list.innerHTML = startList; paint(); dirty(); snd('close');
      if (live) live.textContent = 'The example is back to how it started.';
      opts[0].focus();
    });
    paint();
  }

  /* ---------- Websites: three directions, two screens. The miniature is real HTML, scaled to fit its frame. ---------- */
  var ws = document.querySelector('[data-wb-ws]');
  if (ws) {
    var frame = ws.querySelector('[data-ws-frame]'), fit = ws.querySelector('[data-ws-fit]'), site = ws.querySelector('[data-ws-site]');
    var dirs = [].slice.call(ws.querySelectorAll('[data-ws-dir]')), views = [].slice.call(ws.querySelectorAll('[data-ws-view]')), whys = [].slice.call(ws.querySelectorAll('[data-ws-why]'));
    var viewBox = ws.querySelector('[data-ws-views]'), view = '';
    var W = { desktop: 1040, phone: 375 };
    var layout = function () {
      var avail = frame.clientWidth; if (!avail) return;
      var w = W[view], room = view === 'phone' ? avail - 24 : avail, s = Math.min(1, room / w);
      site.style.width = w + 'px'; site.style.transform = s < 1 ? 'scale(' + s.toFixed(4) + ')' : '';
      fit.style.width = Math.round(w * s) + 'px'; fit.style.height = Math.round(site.offsetHeight * s) + 'px';
    };
    var setView = function (v) {
      view = v; ws.setAttribute('data-view', v);
      views.forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-ws-view') === v ? 'true' : 'false'); });
      layout(); requestAnimationFrame(layout);
    };
    var setDir = function (d) {
      ws.setAttribute('data-dir', d);
      dirs.forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-ws-dir') === d ? 'true' : 'false'); });
      whys.forEach(function (w) { w.classList.toggle('is-on', w.getAttribute('data-ws-why') === d); });
      layout(); requestAnimationFrame(layout);
    };
    dirs.forEach(function (b) { b.addEventListener('click', function () { setDir(b.getAttribute('data-ws-dir')); }); });
    views.forEach(function (b) { b.addEventListener('click', function () { setView(b.getAttribute('data-ws-view')); }); });
    if (viewBox) viewBox.hidden = false;
    ws.setAttribute('data-ready', '');
    /* start with the view that is readable at this size; the other is one press away */
    var start = function () { setView(frame.clientWidth >= 700 ? 'desktop' : 'phone'); };
    if ('ResizeObserver' in window) {
      var seen = false;
      new ResizeObserver(function () { if (!frame.clientWidth) return; if (!seen) { seen = true; start(); } else layout(); }).observe(frame);
      new ResizeObserver(function () { layout(); }).observe(site);
    } else { start(); window.addEventListener('resize', layout); }
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(layout);
  }
})();
