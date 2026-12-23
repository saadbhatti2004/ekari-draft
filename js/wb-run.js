/* What we build: the customers panel and the workflows and integrations panel. Each demonstration reads complete with scripts off;
   this file makes the illustrations usable. Nothing here measures layout at load, so the panels
   work when they start hidden and are shown later. */
(function () {
  'use strict';
  var snd = function (n) { var S = window.EK && window.EK.sound; if (S && S[n]) S[n](); };
  var RM = window.matchMedia('(prefers-reduced-motion: reduce)');
  var each = function (list, fn) { [].forEach.call(list, fn); };
  /* run fn the first time el is actually on screen */
  function firstSeen(el, fn) {
    if (!('IntersectionObserver' in window)) { fn(); return; }
    var io = new IntersectionObserver(function (es) { if (es[0].isIntersecting) { io.disconnect(); fn(); } }, { threshold: 0.35 });
    io.observe(el);
  }

  /* 1. Customers: pick a customer, edit and send the follow-up. Nothing leaves the page. */
  each(document.querySelectorAll('[data-wr-crm]'), function (crm) {
    var picks = crm.querySelectorAll('[data-wr-pick]'), recs = crm.querySelectorAll('[data-wr-rec]'), list = crm.querySelector('[data-wr-list]');
    var reset = crm.parentNode.querySelector('[data-wr-reset]'), start = crm.innerHTML;
    var RANK = { reply: 0, quiet: 1, ok: 2 }, LABEL = { reply: 'Needs a reply', quiet: 'Gone quiet', ok: 'Up to date' };
    function counts() {
      var n = { reply: 0, quiet: 0, ok: 0 };
      each(crm.querySelectorAll('[data-wr-item]'), function (li) { n[li.getAttribute('data-status')]++; });
      each(crm.querySelectorAll('[data-wr-count]'), function (dd) { dd.textContent = n[dd.getAttribute('data-wr-count')]; });
    }
    function show(key, focus) {
      each(crm.querySelectorAll('[data-wr-rec]'), function (r) { r.classList.toggle('is-on', r.getAttribute('data-wr-rec') === key); });
      each(crm.querySelectorAll('[data-wr-pick]'), function (a) { if (a.getAttribute('data-wr-pick') === key) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
      if (focus) { var r = crm.querySelector('[data-wr-rec="' + key + '"]'); if (r) r.focus({ preventScroll: window.matchMedia('(min-width: 900px)').matches }); }
    }
    function setStatus(key, s) {
      var li = crm.querySelector('[data-wr-item="' + key + '"]'), rec = crm.querySelector('[data-wr-rec="' + key + '"]');
      li.setAttribute('data-status', s); li.querySelector('[data-wr-tag]').textContent = LABEL[s];
      var t = rec.querySelector('[data-wr-rectag]'); t.textContent = LABEL[s]; t.setAttribute('data-s', s);
      /* keep the list in order of what needs attention first */
      var items = [].slice.call(crm.querySelectorAll('[data-wr-item]'));
      items.map(function (el, i) { return { el: el, i: i, r: RANK[el.getAttribute('data-status')] }; })
        .sort(function (a, b) { return a.r - b.r || a.i - b.i; })
        .forEach(function (o) { o.el.parentNode.appendChild(o.el); });
      counts();
    }
    function wire() {
      crm.classList.add('is-live');
      each(crm.querySelectorAll('[data-wr-rectag]'), function (t) { t.setAttribute('data-s', crm.querySelector('[data-wr-item="' + t.closest('[data-wr-rec]').getAttribute('data-wr-rec') + '"]').getAttribute('data-status')); });
      each(crm.querySelectorAll('[data-wr-pick]'), function (a) {
        a.setAttribute('role', 'button');
        a.addEventListener('click', function (e) { e.preventDefault(); show(a.getAttribute('data-wr-pick'), e.detail === 0); });
        a.addEventListener('keydown', function (e) { if (e.key === ' ') { e.preventDefault(); show(a.getAttribute('data-wr-pick'), true); } });
      });
      each(crm.querySelectorAll('[data-wr-draft]'), function (d) {
        var key = d.closest('[data-wr-rec]').getAttribute('data-wr-rec');
        var text = d.querySelector('[data-wr-text]'), area = d.querySelector('[data-wr-area]'), edit = d.querySelector('[data-wr-edit]'), send = d.querySelector('[data-wr-send]');
        var by = d.querySelector('[data-wr-by]'), who = d.querySelector('[data-wr-who]');
        var orig = text.textContent, origBy = by.textContent, WAIT = 'Waiting for Rosa to check and send';
        var changed = function () { return text.textContent !== orig; };
        /* what the labels say always follows from the text that is actually there */
        var label = function (note) {
          by.textContent = changed() ? 'Drafted by AI, changed by Rosa' : origBy;
          who.textContent = note || (changed() ? 'Changed by Rosa. Ready to send' : WAIT);
        };
        var close = function () {
          var v = area.value.replace(/\s+/g, ' ').trim(), empty = !v;
          if (v) text.textContent = v;
          area.hidden = true; text.hidden = false; edit.textContent = 'Edit'; edit.setAttribute('aria-expanded', 'false');
          label(empty ? 'A follow-up cannot be empty, so the last wording was kept' : '');
          return !empty;
        };
        edit.setAttribute('aria-expanded', 'false');
        edit.addEventListener('click', function () {
          if (area.hidden) { area.value = text.textContent; area.hidden = false; text.hidden = true; edit.textContent = 'Done editing'; edit.setAttribute('aria-expanded', 'true'); who.textContent = 'Rosa is changing the draft'; area.focus(); }
          else { close(); edit.focus(); }
          if (reset) reset.hidden = false;
        });
        send.addEventListener('click', function () {
          if (!area.hidden && !close()) return; /* nothing is sent from an empty box */
          var was = changed();
          d.classList.add('is-sent'); snd('good');
          by.textContent = 'Sent by Rosa'; who.textContent = 'Sent just now and saved to this record';
          var log = d.closest('[data-wr-rec]').querySelector('[data-wr-log]'), li = document.createElement('li');
          li.className = 'is-new'; li.innerHTML = '<span>Today</span><p>Follow-up sent by Rosa' + (was ? ', who changed the AI draft first.' : ', as AI drafted it.') + '</p>'; log.appendChild(li);
          var last = crm.querySelector('[data-wr-item="' + key + '"] .wr-crm__last'); if (last) last.textContent = 'Follow-up sent today';
          setStatus(key, 'ok');
          if (reset) reset.hidden = false;
          who.setAttribute('tabindex', '-1'); who.focus();
        });
      });
      show(crm.querySelector('[data-wr-pick]').getAttribute('data-wr-pick'));
      counts();
    }
    if (reset) reset.addEventListener('click', function () { crm.innerHTML = start; reset.hidden = true; wire(); var p = crm.querySelector('[data-wr-pick]'); if (p) p.focus(); });
    wire();
  });

  /* 2. Workflows: the switch is plain radio buttons and needs no script.
        The first time it is seen it plays the change once, from today to the system, then rests. */
  each(document.querySelectorAll('[data-wr-flow]'), function (flow) {
    var today = flow.querySelector('#wr-flow-today'), sys = flow.querySelector('#wr-flow-system'), touched = false;
    if (!today || !sys) return;
    var touch = function () { touched = true; };
    flow.addEventListener('change', function () { snd('move'); });
    flow.addEventListener('change', touch); flow.addEventListener('pointerdown', touch); flow.addEventListener('keydown', touch);
    if (RM.matches || !document.documentElement.classList.contains('motion')) return;
    firstSeen(flow, function () {
      if (touched) return;
      today.checked = true;
      setTimeout(function () { if (!touched) sys.checked = true; }, 1300);
    });
  });

  /* 3. Connected tools: one order goes from the website to the shared record and on to each tool.
        The finished state is in the markup. Pressing the button clears it and plays it through. */
  each(document.querySelectorAll('[data-wr-hub]'), function (hub) {
    var play = hub.querySelector('[data-wr-play]'), say = hub.querySelector('[data-wr-say]'), mark = hub.querySelector('[data-wr-mark]');
    var core = hub.querySelector('[data-wr-core]'), tools = [].slice.call(hub.querySelectorAll('[data-wr-tool]')), timers = [], busy = false;
    if (!play || !mark) return;
    play.hidden = false;
    var cue = hub.querySelector('[data-wr-cue]'); if (cue) cue.hidden = false;
    var REST = 'Entered once on the website. Five tools already know.';
    var at = function (el) { var h = hub.getBoundingClientRect(), r = el.getBoundingClientRect(); return [r.left - h.left + r.width / 2 - 6, r.top - h.top + r.height / 2 - 6]; };
    var go = function (el, ms) { var p = at(el); mark.style.setProperty('--hop', ms + 'ms'); mark.style.setProperty('--x', p[0] + 'px'); mark.style.setProperty('--y', p[1] + 'px'); };
    /* if the panel is put away while the order is travelling, settle at once: positions cannot be measured while hidden */
    var later = function (fn, ms) { timers.push(setTimeout(function () { if (!hub.offsetWidth && fn !== finish) { finish(); return; } fn(); }, ms)); };
    function finish() {
      timers.forEach(clearTimeout); timers = []; busy = false;
      hub.classList.remove('is-live', 'is-home'); hub.classList.add('is-done');
      tools.forEach(function (t) { t.classList.remove('is-on'); });
      play.disabled = false; say.textContent = REST;
    }
    function run() {
      if (busy || !hub.offsetWidth) return;
      if (RM.matches) { /* no travelling: show before, then after, at once */
        hub.classList.remove('is-done'); say.textContent = 'Before: five tools, each with its own copy.';
        busy = true; play.disabled = true; later(finish, 900); return;
      }
      busy = true; play.disabled = true;
      hub.classList.remove('is-done', 'is-home'); hub.classList.add('is-live');
      tools.forEach(function (t) { t.classList.remove('is-on'); });
      say.textContent = 'A new order arrives through the website.';
      var rest = hub.querySelector('[data-wr-rest]'), n = function (i) { return tools[i].querySelector('.wr-tool__n'); };
      go(n(0), 0);
      var t = 350, HOP = 420, BACK = 260, HOLD = 330;
      later(function () { tools[0].classList.add('is-on'); }, t); t += HOLD;
      later(function () { go(rest, HOP); snd('move'); say.textContent = 'It is saved once, in the shared record.'; }, t); t += HOP + HOLD;
      var words = ['', 'The customer system adds it to her history.', 'Stock goes down by one.', 'The delivery goes in the calendar.', 'Accounts drafts the invoice for a person to check.'];
      for (var i = 1; i < tools.length; i++) (function (i) {
        later(function () { go(n(i), HOP); }, t); t += HOP;
        later(function () { tools[i].classList.add('is-on'); snd('click'); say.textContent = words[i]; }, t); t += HOLD;
        later(function () { go(rest, BACK); }, t); t += BACK + 120;
      })(i);
      later(function () { hub.classList.add('is-home'); snd('good'); }, t); t += 200;
      later(finish, t);
    }
    play.setAttribute('data-quiet', '');
    play.addEventListener('click', run);
    window.addEventListener('resize', function () { if (busy) finish(); });
    /* play it through once, the first time the diagram is on screen */
    if (!RM.matches && document.documentElement.classList.contains('motion')) firstSeen(hub, function () { if (!busy) run(); });
  });
})();
