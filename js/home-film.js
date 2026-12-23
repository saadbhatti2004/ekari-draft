/* Home: the explainer film (WEB-02 v2).
   The page as written is the closing frame. This script plays the story that leads to it: four beats, one thing moving at a time.
   Everything on screen is derived from one clock (t, in milliseconds), so pausing, replaying, jumping to a beat, resizing
   and coming back to the tab can never leave a half state. It plays once when the stage has been in view for a moment, never loops,
   pauses off screen and in a hidden tab, and never touches scrolling. With reduced motion it does not play: the beat markers
   switch still frames instead. */
(function () {
  'use strict';
  var root = document.querySelector('[data-film]'); if (!root) return;
  var $ = function (s) { return root.querySelector(s); };
  var $$ = function (s) { return [].slice.call(root.querySelectorAll(s)); };
  var stage = $('[data-film-stage]'), lane = $('[data-film-lane]'), card = $('[data-film-card]'), cap = $('[data-film-cap]'), ctl = $('[data-film-ctl]');
  if (!stage || !lane || !card || !cap || !ctl) return;

  var RM = window.matchMedia('(prefers-reduced-motion: reduce)'), NQ = window.matchMedia('(max-width: 819px)');
  var B = [0, 4200, 7800, 11400, 15400], T = 16600;            /* beat starts, and the end */
  var CAPS = $$('[data-film-list] li').map(function (li) { return li.innerHTML; }); CAPS.push(cap.innerHTML);
  if (CAPS.length !== 5) return;

  var TYPE = [{ el: $('[data-film-type="name"]'), box: $('[data-film-field="name"]'), a: 500, b: 1900 },
              { el: $('[data-film-type="need"]'), box: $('[data-film-field="need"]'), a: 2150, b: 3300 }];
  TYPE.forEach(function (x) { x.text = x.el.textContent; x.n = -1; });
  var send = $('[data-film-send]'), tap = $('[data-film-tap]'), phone = $('[data-film-phone]');
  var steps = $$('[data-at]').map(function (el) { return { el: el, at: +el.getAttribute('data-at') }; });
  var WIRE = { trunk: [4200, 5000], s1: [5650, 5900], a: [8300, 8900], s2: [9300, 9500], b: [11500, 12100], s3: [12500, 12700] };
  var wires = Object.keys(WIRE).map(function (k) { return { el: $('[data-film-wire="' + k + '"]'), a: WIRE[k][0], b: WIRE[k][1], v: '' }; });
  var MOVE = [[4500, 5800], [8700, 9500], [11900, 12700]];     /* the card travels P0>P1, P1>P2, P2>P3 */
  var tiles = $$('[data-film-tile]').map(function (el) {
    var first = Math.min.apply(null, [].map.call(el.querySelectorAll('[data-at]'), function (e) { return +e.getAttribute('data-at'); }));
    return { el: el, first: first };
  });
  var playBtn = $('[data-film-play]'), playText = $('[data-film-play-text]'), replayBtn = $('[data-film-replay]'), replayText = $('[data-film-replay-text]');
  var beats = $$('[data-film-beat]').map(function (el) { return { el: el, bar: el.querySelector('i'), v: '' }; });

  var t = T, playing = false, raf = 0, last = 0, curB = 4, P = null, narrow = false, lastTf = '';
  var autoDone = false, armed = 0, heldByView = false, heldByTab = false;

  function cl(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function pr(a, b) { return cl((t - a) / (b - a)); }
  function eo(k) { return 1 - Math.pow(1 - k, 3); }
  function io(k) { return k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; }

  /* where the wires are: read once per layout change, never per frame */
  function measure() {
    var s = [$('[data-film-wire="s1"]'), $('[data-film-wire="s2"]'), $('[data-film-wire="s3"]')];
    if (!lane.clientHeight) return;
    narrow = NQ.matches;
    var bx = s[0].offsetLeft, c = s.map(function (e) { return e.offsetTop + e.offsetHeight / 2; });
    P = narrow ? [[bx, 18], [bx, c[0]], [bx, c[1]], [bx, c[2]]] : [[0, c[0]], [bx, c[0]], [bx, c[1]], [bx, c[2]]];
    lastTf = '';
  }
  function cardPos() {
    var i, k;
    for (i = 2; i >= 0; i--) {
      if (t >= MOVE[i][1]) return P[i + 1];
      if (t >= MOVE[i][0]) { k = io(pr(MOVE[i][0], MOVE[i][1])); return [P[i][0] + (P[i + 1][0] - P[i][0]) * k, P[i][1] + (P[i + 1][1] - P[i][1]) * k]; }
    }
    return P[0];
  }

  function render(force) {
    var b = t >= B[4] ? 4 : t >= B[3] ? 3 : t >= B[2] ? 2 : t >= B[1] ? 1 : 0, i, v, n;
    /* 1. the only typing in the whole film */
    for (i = 0; i < TYPE.length; i++) {
      var x = TYPE[i]; n = Math.round(pr(x.a, x.b) * x.text.length);
      if (n !== x.n) { x.n = n; x.el.textContent = x.text.slice(0, n); }
      x.box.classList.toggle('is-typing', t >= x.a - 250 && t < x.b + 150);
    }
    send.classList.toggle('is-press', t >= 3450 && t < 3900);
    if (tap) { tap.classList.toggle('is-press', t >= 8000 && t < 8550); tap.classList.toggle('is-done', t >= 8550); }
    /* 2. things that appear at a moment and then stay */
    for (i = 0; i < steps.length; i++) steps[i].el.classList.toggle('is-on', t >= steps[i].at);
    /* 3. the wires we built, drawn in as each link is made */
    for (i = 0; i < wires.length; i++) {
      v = eo(pr(wires[i].a, wires[i].b)).toFixed(3);
      if (v !== wires[i].v) { wires[i].v = v; wires[i].el.style.setProperty('--p', v); }
    }
    /* 4. the one thing to follow */
    card.classList.toggle('is-on', t >= 3700);
    card.classList.toggle('is-lab', !narrow || (t >= 3700 && t < 5250));
    if (P) {
      var p = cardPos(), tf = 'translate(' + p[0].toFixed(1) + 'px,' + p[1].toFixed(1) + 'px)';
      if (tf !== lastTf) { lastTf = tf; card.style.transform = tf; }
    }
    /* 5. where to look, and the caption that says the same thing */
    for (i = 0; i < tiles.length; i++) {
      tiles[i].el.classList.toggle('is-wait', t < tiles[i].first);
      tiles[i].el.classList.toggle('is-now', b === i + 1);
    }
    phone.classList.toggle('is-now', b === 0);
    for (i = 0; i < beats.length; i++) {
      v = cl((t - B[i]) / (B[i + 1] - B[i])).toFixed(3);
      if (v !== beats[i].v) { beats[i].v = v; beats[i].bar.style.setProperty('--p', v); }
    }
    if (b !== curB || force) {
      if (b !== curB) cap.innerHTML = CAPS[b];
      curB = b;
      for (i = 0; i < beats.length; i++) { if (i === b) beats[i].el.setAttribute('aria-current', 'true'); else beats[i].el.removeAttribute('aria-current'); }
      /* the four lines beside the stage (wide screens) follow the film: the current one is lit, earlier ones stay readable */
      var lis = root.querySelectorAll('[data-film-list] li'); for (i = 0; i < lis.length; i++) { lis[i].classList.toggle('is-cur', i === b); lis[i].classList.toggle('is-next', b < 4 && i > b); }
    }
  }

  function ui() {
    root.classList.toggle('is-playing', playing);
    playText.textContent = playing ? 'Pause' : 'Play';
  }
  function frame(now) {
    raf = 0;
    if (!playing) return;
    t = Math.min(T, t + Math.min(now - last, 100)); last = now;
    render();
    if (t >= T) { playing = false; ui(); return; }
    raf = requestAnimationFrame(frame);
  }
  function play() {
    if (playing) return;
    if (t >= T) t = 0;
    playing = true; last = performance.now(); render(); ui();
    if (!raf) raf = requestAnimationFrame(frame);
  }
  function pause() {
    playing = false;
    if (raf) { cancelAnimationFrame(raf); raf = 0; }
    ui();
  }
  function seek(ms) { t = ms < 0 ? 0 : ms > T ? T : ms; render(); }
  function user() { autoDone = true; heldByView = heldByTab = false; if (armed) { clearTimeout(armed); armed = 0; } }

  playBtn.addEventListener('click', function () { user(); if (playing) pause(); else play(); });
  replayBtn.addEventListener('click', function () {
    user();
    if (RM.matches) { pause(); seek(T); } else { pause(); seek(0); play(); }
  });
  beats.forEach(function (bt, k) {
    bt.el.addEventListener('click', function () {
      user(); pause();
      if (RM.matches) seek(B[k + 1] - 1);       /* a still frame: this beat, finished */
      else { seek(B[k]); play(); }
    });
  });

  function mode() {
    root.classList.toggle('is-rm', RM.matches);
    replayText.textContent = RM.matches ? 'Finished picture' : 'Replay';
    if (RM.matches) { user(); pause(); seek(T); }
  }
  if (RM.addEventListener) RM.addEventListener('change', mode); else if (RM.addListener) RM.addListener(mode);

  /* plays once, after the stage has stayed half in view for a moment: someone scrolling past only ever sees the closing frame */
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (es) {
      var e = es[es.length - 1], half = e.intersectionRatio >= 0.5;
      if (half) {
        if (heldByView) { heldByView = false; if (!document.hidden) play(); }
        else if (!autoDone && !RM.matches && !armed) armed = setTimeout(function () { armed = 0; if (autoDone || document.hidden) return; autoDone = true; seek(0); play(); }, 700);
      } else if (armed) { clearTimeout(armed); armed = 0; }
      if (!e.isIntersecting && playing) { pause(); heldByView = true; }
    }, { threshold: [0, 0.5] }).observe(stage);
  }
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) { if (playing) { pause(); heldByTab = true; } }
    else if (heldByTab) { heldByTab = false; if (!heldByView) play(); }
  });
  window.addEventListener('pagehide', function () { if (armed) { clearTimeout(armed); armed = 0; } pause(); });

  var relayout = function () { measure(); render(true); };
  if ('ResizeObserver' in window) new ResizeObserver(relayout).observe(lane);
  window.addEventListener('resize', relayout);
  if (NQ.addEventListener) NQ.addEventListener('change', relayout); else if (NQ.addListener) NQ.addListener(relayout);

  /* for checking and for recording: put the film on an exact frame */
  (window.EK = window.EK || {}).film = { seek: function (ms) { user(); pause(); seek(ms); }, play: function () { user(); play(); }, time: function () { return t; }, playing: function () { return playing; }, length: T, beats: B.slice() };

  root.classList.add('is-live');
  ctl.hidden = false;
  measure(); mode(); render(true); ui();
})();
