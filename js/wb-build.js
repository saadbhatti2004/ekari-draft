/* What we build, "Build the system": the bakery planner (custom software) and the order seen from every desk (company-wide system).
   Both are invented examples. Neither needs to be visible when this script runs. */
(function () {
  'use strict';
  var snd = function (n) { var S = window.EK && window.EK.sound; if (S && S[n]) S[n](); };
  /* the planner's steppers are pressed many times in a row: one soft click each, never a ringing bell */
  [].forEach.call(document.querySelectorAll('[data-pl-plan]'), function (pl) {
    [].forEach.call(pl.querySelectorAll('[data-pl-step]'), function (s) { s.setAttribute('data-quiet', ''); });
    pl.addEventListener('click', function (e) { var t = e.target.closest && e.target.closest('[data-pl-step],[data-pl-reset]'); if (t) snd(t.hasAttribute('data-pl-reset') ? 'close' : 'click'); });
  });

  /* ---------- 1. The planner: rules only this bakery has (the arithmetic is in planner.js, shared with the homepage) ---------- */
  function hot(root, rule, on) {
    [].forEach.call(root.querySelectorAll('[data-why]'), function (el) { if ((' ' + el.getAttribute('data-why') + ' ').indexOf(' ' + rule + ' ') > -1) el.classList.toggle('is-hot', on); });
    var li = root.querySelector('[data-rule="' + rule + '"]'); if (li) li.classList.toggle('is-hot', on);
  }
  var PL = window.EK && window.EK.planner;
  if (PL) [].forEach.call(document.querySelectorAll('[data-pl-plan="full"]'), function (root) {
    var today = root.querySelector('[data-pl-today]'), oven = root.querySelector('[data-pl-oven]'), out = root.querySelector('[data-pl-out]');
    PL.mount(root, 'full', function (p) {
      /* a new plan: nothing is being pointed at any more */
      [].forEach.call(root.querySelectorAll('.is-hot'), function (el) { el.classList.remove('is-hot'); });
      if (today) today.setAttribute('data-why', p.why.r1 && !p.over ? 'r1' : '');
      if (oven) oven.setAttribute('data-why', p.why.r4 ? 'r4' : '');
    });
    /* a rule and the things it caused point at each other */
    [].forEach.call(root.querySelectorAll('[data-rule]'), function (li) {
      var r = li.getAttribute('data-rule');
      li.addEventListener('pointerenter', function () { hot(root, r, true); }); li.addEventListener('pointerleave', function () { hot(root, r, false); });
      li.addEventListener('focus', function () { hot(root, r, true); }); li.addEventListener('blur', function () { hot(root, r, false); });
    });
    var over = function (e, on) { var el = e.target.closest ? e.target.closest('[data-why]') : null; if (!el || !out.contains(el)) return; (el.getAttribute('data-why') || '').split(' ').forEach(function (r) { if (r) hot(root, r, on); }); };
    out.addEventListener('pointerover', function (e) { over(e, true); }); out.addEventListener('pointerout', function (e) { over(e, false); });
  });

  /* ---------- 2. One order, seen from every desk ---------- */
  [].forEach.call(document.querySelectorAll('[data-wbu-erp]'), function (root) {
    var picks = [].slice.call(root.querySelectorAll('[data-wbu-pick]')), orders = [].slice.call(root.querySelectorAll('[data-wbu-order]'));
    var qs = [].slice.call(root.querySelectorAll('[data-wbu-q]')), ans = [].slice.call(root.querySelectorAll('[data-wbu-a]')), live = root.querySelector('[data-wbu-live]');
    root.classList.add('is-live');
    var pick = function (id, focus) {
      picks.forEach(function (b) { var on = b.getAttribute('data-wbu-pick') === id; b.setAttribute('aria-pressed', on ? 'true' : 'false'); if (on && focus) b.focus(); });
      orders.forEach(function (o) { o.hidden = o.getAttribute('data-wbu-order') !== id; });
      /* nothing stays lit from the order that was showing */
      [].forEach.call(root.querySelectorAll('.wbu-same.is-hot'), function (x) { x.classList.remove('is-hot'); });
    };
    picks.forEach(function (b) { b.addEventListener('click', function () { pick(b.getAttribute('data-wbu-pick')); }); });
    if (picks[0]) pick(picks[0].getAttribute('data-wbu-pick'));
    /* the same fact lights up in every view that shows it */
    var same = function (e, on) {
      var m = e.target.closest ? e.target.closest('[data-fact]') : null; if (!m) return;
      var o = m.closest('[data-wbu-order]'); if (!o) return;
      [].forEach.call(o.querySelectorAll('[data-fact="' + m.getAttribute('data-fact') + '"]'), function (x) { x.classList.toggle('is-hot', on); });
    };
    root.addEventListener('pointerover', function (e) { same(e, true); }); root.addEventListener('pointerout', function (e) { same(e, false); });
    /* questions in plain words; the answers are written in advance for this example */
    var ask = function (k) {
      qs.forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-wbu-q') === k ? 'true' : 'false'); });
      var shown = null; ans.forEach(function (a) { var on = a.getAttribute('data-wbu-a') === k; a.hidden = !on; if (on) shown = a; });
      var marks = shown ? (shown.getAttribute('data-wbu-marks') || '').split(' ') : [];
      picks.forEach(function (b) { b.classList.toggle('is-named', marks.indexOf(b.getAttribute('data-wbu-pick')) > -1); });
      return shown;
    };
    qs.forEach(function (b) { b.addEventListener('click', function () { var a = ask(b.getAttribute('data-wbu-q')); if (a && live) live.textContent = a.textContent; snd('move'); }); });
    if (qs[0]) ask(qs[0].getAttribute('data-wbu-q'));
  });

  /* ---------- 3. A system that starts with one part and grows ---------- */
  [].forEach.call(document.querySelectorAll('[data-wbu-grow]'), function (root) {
    var btns = [].slice.call(root.querySelectorAll('[data-wbu-stage]')), mods = [].slice.call(root.querySelectorAll('[data-wbu-mod]'));
    var set = function (n) {
      btns.forEach(function (b) { b.setAttribute('aria-pressed', +b.getAttribute('data-wbu-stage') === n ? 'true' : 'false'); });
      mods.forEach(function (m) { m.classList.toggle('is-in', +m.getAttribute('data-wbu-mod') <= n); });
      root.setAttribute('data-stage', n);
    };
    btns.forEach(function (b) { b.addEventListener('click', function () { set(+b.getAttribute('data-wbu-stage')); }); });
    set(1);
  });
})();
