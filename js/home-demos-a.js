/* Home showcase, demonstrations 1 to 4 (WEB-03). Each is a short film made in the page and driven by ONE clock
   (EK.timeline), so pause, replay, seek, resize and leaving the tab can never leave a half state.
   The markup as written is the closing frame. This file adds .is-live and plays each film from the start.
   Nothing here sends or stores anything. */
(function () {
  'use strict';
  var EK = window.EK; if (!EK || !EK.timeline) return;
  var RM = window.matchMedia('(prefers-reduced-motion: reduce)');
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return [].slice.call((r || document).querySelectorAll(s)); }
  function cl(v, a, b) { return v < a ? a : v > b ? b : v; }
  function pr(t, a, b) { return cl((t - a) / (b - a), 0, 1); }
  function ease(k) { return k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2; }
  function snd(n) { if (EK.sound && EK.sound[n]) EK.sound[n](); }
  function txt(el, s) { if (el && el.textContent !== s) el.textContent = s; }
  EK.demos = EK.demos || {};

  /* spec: { length, caps: [[ms, text]...] (the closing caption is the one written in the page),
             cursor: [{ t, to, ax, ay, move }] (the pointer is AT target `to` at time t; it travels there during `move` ms before),
             show: [from, to] (when the pointer is visible), press: [ms...], sounds: [[ms, name]...], state(t, root, live) } */
  function make(key, spec) {
    var root = $('[data-da="' + key + '"]'); if (!root) return null;
    var box = root.closest('.da-box') || root.parentNode, stage = root.closest('.show__stage'), panel = root.closest('.show__panel');
    var cap = panel && $('[data-da-cap]', panel), closing = cap ? cap.textContent : '', capI = -2;
    var ats = $$('[data-at]', root).map(function (el) { return { el: el, at: +el.getAttribute('data-at') }; });
    var hls = $$('[data-hl]', root).map(function (el) { return { el: el, at: +el.getAttribute('data-hl') }; });
    var types = $$('[data-type-a]', root).map(function (el) { return { el: el, a: +el.getAttribute('data-type-a'), b: +el.getAttribute('data-type-b'), text: el.textContent, n: -1 }; });
    var cur = document.createElement('i'); cur.className = 'fake-cur'; root.appendChild(cur);
    var pts = [], lastT = spec.length, lastKey = 0, paused = false, api;

    function measure() {
      var b = root.getBoundingClientRect();
      pts = (spec.cursor || []).map(function (k) {
        var el = $('[data-da-t="' + k.to + '"]', root); if (!el) return [b.width * 0.5, b.height * 0.5];
        var r = el.getBoundingClientRect();
        return [r.left - b.left + r.width * (k.ax === undefined ? 0.6 : k.ax), r.top - b.top + r.height * (k.ay === undefined ? 0.62 : k.ay)];
      });
      if (spec.measure) spec.measure(root);
    }
    function render(t, playing) {
      var i, c = spec.cursor || [];
      for (i = 0; i < ats.length; i++) ats[i].el.classList.toggle('is-on', t >= ats[i].at);
      for (i = 0; i < hls.length; i++) hls[i].el.classList.toggle('is-hl', t >= hls[i].at);
      for (i = 0; i < types.length; i++) {
        var x = types[i], n = Math.round(pr(t, x.a, x.b) * x.text.length);
        if (n !== x.n) { x.n = n; x.el.textContent = x.text.slice(0, n); if (playing && n > 0 && n < x.text.length) { var now = performance.now(); if (now - lastKey > 135) { lastKey = now; snd('key'); } } }
        x.el.parentNode.classList.toggle('is-typing', t >= x.a - 200 && t < x.b + 160);
      }
      /* the drawn pointer */
      if (c.length && pts.length === c.length) {
        var px = pts[0][0], py = pts[0][1];
        for (i = 0; i < c.length; i++) {
          if (t >= c[i].t) { px = pts[i][0]; py = pts[i][1]; continue; }
          var from = i ? pts[i - 1] : [pts[0][0] - 60, pts[0][1] + 70], t1 = c[i].t, t0 = Math.max(i ? c[i - 1].t : 0, t1 - (c[i].move || 900)), k = ease(pr(t, t0, t1));
          px = from[0] + (pts[i][0] - from[0]) * k; py = from[1] + (pts[i][1] - from[1]) * k; break;
        }
        var press = false; (spec.press || []).forEach(function (p) { if (t >= p && t < p + 240) press = true; });
        cur.style.transform = 'translate(' + px.toFixed(1) + 'px,' + py.toFixed(1) + 'px)' + (press ? ' scale(.84)' : '');
        cur.classList.toggle('is-press', press);
        root.classList.toggle('is-cur', !!spec.show && t >= spec.show[0] && t < spec.show[1]);
      }
      if (spec.state) spec.state(t, root);
      /* one caption at a time; the closing one is the one written in the page */
      if (cap) {
        var ci = -1; if (t < spec.length) for (i = 0; i < spec.caps.length; i++) if (t >= spec.caps[i][0]) ci = i;
        if (t >= spec.close) ci = -1;
        if (ci !== capI) { capI = ci; cap.textContent = ci < 0 ? closing : spec.caps[ci][1]; }
      }
      if (playing && t > lastT) (spec.sounds || []).forEach(function (s) { if (s[0] > lastT && s[0] <= t) snd(s[1]); });
      lastT = t;
      if (ctl) { txt(bPause, api && api.playing() ? 'Pause' : 'Play'); }
    }

    /* two quiet controls: the film loops, so it must be pausable */
    var ctl = null, bPause = null, bRe = null, label = spec.label || key;
    if (!RM.matches && document.documentElement.classList.contains('motion')) {
      ctl = document.createElement('div'); ctl.className = 'da-ctl';
      bPause = document.createElement('button'); bPause.type = 'button'; bPause.textContent = 'Pause'; bPause.setAttribute('aria-label', 'Pause or play the ' + label + ' demonstration');
      bRe = document.createElement('button'); bRe.type = 'button'; bRe.textContent = 'Replay'; bRe.setAttribute('aria-label', 'Replay the ' + label + ' demonstration');
      ctl.appendChild(bPause); ctl.appendChild(bRe); stage.appendChild(ctl);
    }
    root.classList.add('is-live');
    measure();
    api = EK.timeline(stage, { length: spec.length, render: render, loop: true, gap: 3200, delay: 500 });
    /* a visitor who pressed Pause stays paused: the timeline's own replays respect it */
    var play0 = api.play, replay0 = api.replay;
    api.play = function (force) { if (paused && !force) return; measure(); play0(); };
    api.replay = function (force) { if (paused && !force) return; measure(); lastT = 0; replay0(); };
    /* hold(): stay paused whatever comes into view (used by the Pause control and by recording scripts) */
    api.hold = function (v) { paused = v !== false; if (paused) api.pause(); };
    if (ctl) {
      bPause.addEventListener('click', function () { if (api.playing()) { paused = true; api.pause(); } else { paused = false; api.play(true); } render(api.time(), api.playing()); });
      bRe.addEventListener('click', function () { paused = false; api.replay(true); });
    }
    var rt = 0;
    window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(function () { measure(); render(api.time(), api.playing()); }, 120); });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { measure(); render(api.time(), api.playing()); });
    EK.demos[key] = api;
    return api;
  }

  /* ---------- 1. marketing ---------- */
  make('marketing', {
    label: 'marketing', length: 10600, close: 9200, show: [900, 6600], press: [2400, 5600],
    cursor: [{ t: 2300, to: 'adbtn', move: 1100 }, { t: 5500, to: 'pagebtn', move: 1300 }],
    caps: [[0, 'It starts with one idea, said in an ad.'], [2700, 'The page it opens says the same thing.'], [6000, 'Her enquiry is counted against the ad that brought her.']],
    sounds: [[2400, 'click'], [2750, 'move'], [5600, 'click'], [6900, 'good']],
    state: function (t, root) {
      var n = $('[data-da-n]', root), row = $('[data-da-new]', root);
      txt(n, t >= 7400 ? '3' : '2'); n.classList.toggle('is-bump', t >= 7400 && t < 8600);
      row.classList.toggle('is-new', t >= 6900 && t < 8800);
      $('[data-da-t="adbtn"]', root).classList.toggle('is-press', t >= 2400 && t < 2700);
      $('[data-da-t="pagebtn"]', root).classList.toggle('is-press', t >= 5600 && t < 5900);
    }
  });

  /* ---------- 2. websites: quiet, bold, graphic, then back to quiet for the sale ---------- */
  var IDS = [[0, 'quiet', '#B4552D'], [2800, 'bold', '#F0B429'], [5600, 'graphic', '#F4A6B7'], [8200, 'quiet', '#B4552D']];
  make('websites', {
    label: 'websites', length: 12000, close: 10600, show: [8500, 10500], press: [9700],
    cursor: [{ t: 9600, to: 'add', move: 1000 }],
    caps: [[0, 'One shop, designed to feel calm and careful.'], [2800, 'The same shop, loud and sure of itself.'], [5600, 'The same shop again, playful.'], [8200, 'Whichever is yours, it is built to sell.']],
    sounds: [[2800, 'move'], [5600, 'move'], [8200, 'move'], [9700, 'click'], [9800, 'good']],
    state: function (t, root) {
      var shop = $('[data-da-shop]', root), wipe = $('[data-da-wipe]', root), id = IDS[0], i, w = 0, org = '0 50%', col = id[2];
      for (i = 0; i < IDS.length; i++) if (t >= IDS[i][0]) id = IDS[i];
      /* a block crosses the shop as it changes its clothes: it fills before the change and leaves after */
      for (i = 1; i < IDS.length; i++) {
        var T = IDS[i][0];
        if (t >= T - 260 && t < T) { w = ease(pr(t, T - 260, T)); org = '0 50%'; col = IDS[i][2]; }
        else if (t >= T && t < T + 340) { w = 1 - ease(pr(t, T, T + 340)); org = '100% 50%'; col = IDS[i][2]; }
      }
      var cls = 'da-shop da-shop--' + id[1]; if (shop.className !== cls) shop.className = cls;
      wipe.style.transform = 'scaleX(' + w.toFixed(3) + ')'; wipe.style.transformOrigin = org; wipe.style.background = col;
      $$('[data-da-id]', root).forEach(function (li) { li.classList.toggle('is-on', li.getAttribute('data-da-id') === id[1]); });
      var added = t >= 9800, add = $('[data-da-add]', root), basket = $('[data-da-basket]', root);
      txt(add, added ? 'Added' : 'Add'); add.classList.toggle('is-added', added); add.classList.toggle('is-press', t >= 9700 && t < 9800);
      txt($('[data-da-count]', root), added ? '1' : '0'); txt($('[data-da-total]', root), added ? '$640.00' : '$0.00');
      basket.classList.toggle('is-bump', t >= 9800 && t < 10700);
    }
  });

  /* ---------- 3. customers ---------- */
  make('customers', {
    label: 'customer management', length: 11000, close: 9600, show: [1100, 8600], press: [2300, 7900],
    cursor: [{ t: 2200, to: 'row', ax: 0.3, move: 900 }, { t: 7800, to: 'approve', move: 1100 }],
    caps: [[0, 'A new enquiry arrives. It is on today\'s list at once.'], [2500, 'His whole history is in one place.'], [5000, 'AI drafts the follow-up from that history.'], [8000, 'Rosa reads it and sends it. Nothing goes out without her.']],
    sounds: [[700, 'move'], [2300, 'click'], [7900, 'click'], [8000, 'good']],
    state: function (t, root) {
      var sent = t >= 8000, n = $('[data-da-n]', root), st = $('[data-da-st]', root), ap = $('[data-da-ap]', root), row = $('[data-da-row]', root);
      txt(n, t < 700 ? '1' : sent ? '1' : '2'); n.classList.toggle('is-bump', (t >= 700 && t < 1700) || (t >= 8000 && t < 9200));
      txt(st, sent ? 'Sent by Rosa' : 'Needs a reply'); st.className = 'da-st ' + (sent ? 'da-st--ok' : 'da-st--due');
      row.classList.toggle('is-sel', t >= 2300);
      txt(ap, sent ? 'Sent by Rosa, Thu 09:12' : 'Approve and send as Rosa'); ap.classList.toggle('is-done', sent); ap.classList.toggle('is-press', t >= 7900 && t < 8000);
      txt($('[data-da-by]', root), sent ? 'Drafted by AI, sent by Rosa' : 'Follow-up drafted by AI');
    }
  });

  /* ---------- 4. workflows: one detail travels along wires that are drawn as it goes ---------- */
  var geo = null, WIN = [[3600, 5000], [7000, 8200], [9600, 10800]];
  function lens(p) { var L = [], s = 0; for (var i = 1; i < p.length; i++) { var d = Math.abs(p[i][0] - p[i - 1][0]) + Math.abs(p[i][1] - p[i - 1][1]); L.push(d); s += d; } return { L: L, s: s || 1 }; }
  function along(p, k) { /* point at fraction k of a path of straight legs; also which leg and how far along it */
    var m = lens(p), d = k * m.s;
    for (var i = 0; i < m.L.length; i++) { if (d <= m.L[i] || i === m.L.length - 1) { var f = m.L[i] ? cl(d / m.L[i], 0, 1) : 1; return { x: p[i][0] + (p[i + 1][0] - p[i][0]) * f, y: p[i][1] + (p[i + 1][1] - p[i][1]) * f, leg: i, f: f }; } d -= m.L[i]; }
    return { x: p[0][0], y: p[0][1], leg: 0, f: 0 };
  }
  make('workflows', {
    label: 'workflows', length: 13600, close: 12300, show: [2300, 7600], press: [3300, 6900],
    cursor: [{ t: 3200, to: 'send', move: 800 }, { t: 6800, to: 'book', move: 1200 }],
    caps: [[0, 'Maya fills in your website form. Once.'], [3500, 'We connected the form to your customer list. She is already there.'], [6500, 'Booking her visit takes one press. Her details come with it.'], [9500, 'The invoice is already filled in. Sam checks it and sends it.']],
    sounds: [[3300, 'click'], [3600, 'move'], [5100, 'good'], [6900, 'click'], [7000, 'move'], [8300, 'good'], [9600, 'move'], [10900, 'good'], [11600, 'click']],
    measure: function (root) {
      var lane = $('[data-da-lane]', root), r = lane.getBoundingClientRect(), cs = getComputedStyle(lane), wf = getComputedStyle(root);
      var g = parseFloat(cs.getPropertyValue('--g')) || 8, xv = cs.getPropertyValue('--x').trim(), x = /%$/.test(xv) ? r.width * parseFloat(xv) / 100 : (parseFloat(xv) || 9);
      var gt = parseFloat(wf.getPropertyValue('--gt')) || 20, vert = cs.getPropertyValue('--v').trim() === '1';
      var W = r.width, H = r.height, c1 = (H - 2 * g) / 6, c2 = H / 2, c3 = H - c1, J = [[x, c1], [x, c2], [x, c3]], T = [[W, c1], [W, c2], [W, c3]], A = vert ? [x, -gt] : [0, c2];
      geo = { vert: vert,
        S: vert ? [[A, J[0], T[0]], [T[0], J[0], J[1], T[1]], [T[1], J[1], J[2], T[2]]] : [[A, J[1], J[0], T[0]], [T[0], J[0], J[1], T[1]], [T[1], J[1], J[2], T[2]]],
        /* each wire is drawn the first time the square crosses it: [path, leg] */
        wire: vert ? { 'in': [0, 0], b1: [0, 1], t12: [1, 1], b2: [1, 2], t23: [2, 1], b3: [2, 2] } : { 'in': [0, 0], t12: [0, 1], b1: [0, 2], b2: [1, 2], t23: [2, 1], b3: [2, 2] } };
    },
    state: function (t, root) {
      if (!geo) return;
      var sq = $('[data-da-sq]', root), s = 0, i, pos;
      for (i = 0; i < 3; i++) if (t >= WIN[i][0]) s = i;
      var at = along(geo.S[s], ease(pr(t, WIN[s][0], WIN[s][1])));
      sq.style.transform = 'translate(' + at.x.toFixed(1) + 'px,' + at.y.toFixed(1) + 'px)';
      sq.classList.toggle('is-on', t >= 3500);
      $$('[data-da-w]', root).forEach(function (w) {
        var m = geo.wire[w.getAttribute('data-da-w')], p = 0;
        if (t >= WIN[m[0]][1]) p = 1;
        else if (t >= WIN[m[0]][0]) { var a = along(geo.S[m[0]], ease(pr(t, WIN[m[0]][0], WIN[m[0]][1]))); p = a.leg > m[1] ? 1 : a.leg === m[1] ? a.f : 0; }
        w.style.setProperty('--p', p.toFixed(3));
      });
      var first = [5100, 8300, 10900], now = t < 3500 ? 0 : t < 6500 ? 1 : t < 9500 ? 2 : t < 12300 ? 3 : 0;
      $$('[data-da-tile]', root).forEach(function (tile, k) { tile.classList.toggle('is-wait', t < first[k]); tile.classList.toggle('is-now', now === k + 1); });
      var bk = $('[data-da-bk]', root), booked = t >= 7000;
      txt(bk, booked ? 'Visit booked' : 'Book a visit'); bk.classList.toggle('is-done', booked); bk.classList.toggle('is-press', t >= 6900 && t < 7000);
      $('[data-da-t="send"]', root).classList.toggle('is-press', t >= 3300 && t < 3600);
    }
  });
})();
