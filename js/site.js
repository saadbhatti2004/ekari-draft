/* EKARI.AI website WEB-03: shared behaviour. Everything here is an enhancement: pages read and navigate without it.
   Parts: phone menu · the gate (sound choice) · dither wipe between pages · reveals (words, blocks, decoding labels,
   rolling numbers) · the square pointer · sound hooks · scroll progress · a small timeline for self-running demonstrations. */
(function () {
  'use strict';
  var EK = window.EK = window.EK || {};
  var doc = document.documentElement;
  var RM = window.matchMedia('(prefers-reduced-motion: reduce)');
  var motion = doc.classList.contains('motion');
  EK.reduced = function () { return RM.matches; };
  EK.fine = function () { return window.matchMedia('(hover: hover) and (pointer: fine)').matches; };
  var snd = function (name, a) { if (EK.sound && EK.sound[name]) EK.sound[name](a); };
  function ss(k, v) { try { if (v === undefined) return sessionStorage.getItem(k); sessionStorage.setItem(k, v); } catch (e) { return null; } }
  function ready(fn) { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fn); else fn(); }

  /* ---------- phone menu ---------- */
  var toggle = document.querySelector('[data-menu-toggle]'), menu = document.querySelector('[data-menu]');
  if (toggle && menu) {
    var label = toggle.querySelector('[data-menu-text]');
    var setOpen = function (open, refocus, quiet) {
      var was = toggle.getAttribute('aria-expanded') === 'true';
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      menu.classList.toggle('is-open', open);
      /* the gate keeps the page inert until the visitor has entered: closing the menu must not undo that */
      [].forEach.call(document.querySelectorAll('main, .foot'), function (el) { if (open) el.setAttribute('inert', ''); else if (!doc.classList.contains('is-gated')) el.removeAttribute('inert'); });
      if (label) label.textContent = open ? 'Close menu' : 'Menu';
      if (!open && refocus) toggle.focus();
      if (was !== open && !quiet) snd(open ? 'open' : 'close');
    };
    toggle.addEventListener('click', function () { setOpen(toggle.getAttribute('aria-expanded') !== 'true'); });
    menu.addEventListener('click', function (e) { if (e.target.closest('a')) setOpen(false, false, true); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') setOpen(false, true); });
    var wide = window.matchMedia('(min-width: 941px)');
    var onWide = function () { if (wide.matches) setOpen(false, false, true); };
    wide.addEventListener ? wide.addEventListener('change', onWide) : wide.addListener(onWide);
    window.addEventListener('pageshow', function () { setOpen(false, false, true); });
  }

  /* ---------- the dither wipe: the screen fills, or clears, cell by cell in the same ordered pattern as the artwork ---------- */
  var B8 = [0,32,8,40,2,34,10,42,48,16,56,24,50,18,58,26,12,44,4,36,14,46,6,38,60,28,52,20,62,30,54,22,3,35,11,43,1,33,9,41,51,19,59,27,49,17,57,25,15,47,7,39,13,45,5,37,63,31,55,23,61,29,53,21];
  var wipeCv = null;
  function wipe(from, to, ms, colour, done) {
    if (!wipeCv) { wipeCv = document.createElement('canvas'); wipeCv.className = 'wipe'; wipeCv.setAttribute('aria-hidden', 'true'); document.body.appendChild(wipeCv); }
    var cell = window.innerWidth < 700 ? 14 : 20, W = Math.ceil(window.innerWidth / cell), H = Math.ceil(window.innerHeight / cell);
    wipeCv.width = W; wipeCv.height = H; wipeCv.style.display = 'block';
    var c = wipeCv.getContext('2d'), img = c.createImageData(W, H), d = img.data, n = parseInt(colour.slice(1), 16), R = n >> 16 & 255, G = n >> 8 & 255, Bl = n & 255, t0 = 0;
    function draw(p) {
      /* a soft front travels down the screen; inside the front, cells switch in Bayer order */
      for (var y = 0, i = 0; y < H; y++) { var front = p * 1.7 - (y / H) * 0.7; for (var x = 0; x < W; x++, i += 4) { var on = front > (B8[(y & 7) * 8 + (x & 7)] + 0.5) / 64; d[i] = R; d[i + 1] = G; d[i + 2] = Bl; d[i + 3] = on ? 255 : 0; } }
      c.putImageData(img, 0, 0);
    }
    draw(from);
    requestAnimationFrame(function step(now) {
      if (!t0) t0 = now;
      var k = Math.min(1, (now - t0) / ms), e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      draw(from + (to - from) * e);
      if (k < 1) requestAnimationFrame(step); else { if (to === 0) wipeCv.style.display = 'none'; if (done) done(); }
    });
  }
  EK.wipe = wipe;
  /* arriving: the page starts covered (set in the head) and clears */
  function arrive() {
    if (!doc.classList.contains('is-arriving')) return;
    ss('ek-wipe', '');
    if (!motion) { doc.classList.remove('is-arriving'); return; }
    wipe(1, 1, 1, '#2230E8'); doc.classList.remove('is-arriving');
    setTimeout(function () { snd('wipe', -1); wipe(1, 0, 520, '#2230E8'); }, 60);
  }
  /* leaving: internal links fill the screen first, then go */
  function leaving() {
    if (!motion) return;
    document.addEventListener('click', function (e) {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      var a = e.target.closest && e.target.closest('a[href]'); if (!a || a.target === '_blank' || a.hasAttribute('download') || a.hasAttribute('data-no-wipe')) return;
      var url; try { url = new URL(a.href, location.href); } catch (err) { return; }
      if (url.origin !== location.origin) return;
      if (url.pathname === location.pathname && url.search === location.search) return; /* same page: let the anchor work */
      e.preventDefault(); ss('ek-wipe', '1'); snd('wipe', 1);
      wipe(0, 1, 420, '#2230E8', function () { location.href = a.href; });
    });
    window.addEventListener('pageshow', function (e) { if (e.persisted) { doc.classList.remove('is-arriving'); if (wipeCv) wipeCv.style.display = 'none'; } });
  }

  /* ---------- the gate: once per session, the visitor chooses sound or silence ---------- */
  function gate() {
    if (!doc.classList.contains('is-gated')) return;
    var root = document.querySelector('[data-gate]');
    if (!root) { doc.classList.remove('is-gated'); return; }
    var num = root.querySelector('[data-gate-n]'), cells = [].slice.call(root.querySelectorAll('[data-gate-cells] i')), acts = root.querySelector('[data-gate-acts]');
    var main = document.querySelectorAll('main, .foot, .nav');
    [].forEach.call(main, function (el) { el.setAttribute('inert', ''); });
    root.hidden = false;
    var t0 = 0, dur = 1250, lastC = -1;
    function open() { acts.classList.add('is-in'); var b = acts.querySelector('button'); if (b) b.focus({ preventScroll: true }); }
    requestAnimationFrame(function step(now) {
      if (!t0) t0 = now;
      var k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 2.2), v = Math.round(e * 100);
      if (num) num.textContent = ('00' + v).slice(-3);
      var c = Math.floor(e * cells.length); if (c !== lastC) { for (var i = 0; i < cells.length; i++) cells[i].classList.toggle('is-on', i < c); lastC = c; }
      if (k < 1) requestAnimationFrame(step); else open();
    });
    function enter(withSound) {
      ss('ek-gate', '1');
      if (withSound && EK.sound) EK.sound.enable(); else if (EK.sound) EK.sound.disable();
      [].forEach.call(main, function (el) { el.removeAttribute('inert'); });
      root.classList.add('is-leaving');
      wipe(0, 1, 380, '#2230E8', function () {
        root.hidden = true; doc.classList.remove('is-gated'); window.scrollTo(0, 0);
        wipe(1, 0, 560, '#2230E8'); if (EK.onenter) EK.onenter();
        var h = document.querySelector('main'); if (h) h.focus({ preventScroll: true });
      });
    }
    root.addEventListener('click', function (e) { var b = e.target.closest('[data-gate-enter]'); if (b) enter(b.getAttribute('data-gate-enter') === 'sound'); });
    document.addEventListener('keydown', function esc(e) { if (e.key === 'Escape' && !root.hidden) { document.removeEventListener('keydown', esc); enter(false); } });
  }

  /* ---------- reveals ---------- */
  function split(root) {
    if (!motion) return;
    (root || document).querySelectorAll('[data-split]:not([data-split-on])').forEach(function (el) {
      el.setAttribute('data-split-on', '');
      var i = 0;
      (function walk(node) {
        [].slice.call(node.childNodes).forEach(function (n) {
          if (n.nodeType === 3) {
            var frag = document.createDocumentFragment();
            n.textContent.split(/(\s+)/).forEach(function (part) {
              if (!part) return;
              if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(' ')); return; }
              var s = document.createElement('span'); s.className = 'wd'; s.style.setProperty('--i', i++); s.textContent = part; frag.appendChild(s);
            });
            node.replaceChild(frag, n);
          } else if (n.nodeType === 1 && !n.classList.contains('wd') && !n.classList.contains('vh') && !n.hasAttribute('data-nosplit')) walk(n);
        });
      })(el);
    });
  }
  /* mono labels decode: the letters run through cell glyphs before they settle. The real text stays in aria-label. */
  var GLYPH = '░▒▓█▚▞▙▟';
  function scramble(el) {
    if (el._scr) return; el._scr = 1;
    var txt = el.textContent, n = txt.length, t0 = 0, dur = Math.min(900, 260 + n * 16);
    if (!el.getAttribute('aria-label')) el.setAttribute('aria-label', txt);
    requestAnimationFrame(function step(now) {
      if (!t0) t0 = now;
      var k = Math.min(1, (now - t0) / dur), out = '';
      for (var i = 0; i < n; i++) out += (txt[i] === ' ' || i < k * n) ? txt[i] : GLYPH[(i * 7 + Math.floor(now / 45)) % GLYPH.length];
      el.textContent = out;
      if (k < 1) requestAnimationFrame(step); else el.textContent = txt;
    });
  }
  /* numbers roll up to their value */
  function count(el) {
    if (el._cnt) return; el._cnt = 1;
    var to = parseFloat(el.getAttribute('data-count')), t0 = 0, dur = 900, pad = el.textContent.trim().length;
    requestAnimationFrame(function step(now) {
      if (!t0) t0 = now;
      var k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3), v = String(Math.round(to * e));
      while (v.length < pad) v = '0' + v; el.textContent = v;
      if (k < 1) requestAnimationFrame(step);
    });
  }
  var io = null;
  function watch(root) {
    var els = [].slice.call((root || document).querySelectorAll('[data-split],[data-reveal],[data-block],[data-scramble],[data-count]'));
    if (!els.length) return;
    if (!motion || !('IntersectionObserver' in window)) { els.forEach(function (e) { e.classList.add('is-in'); }); return; }
    io = io || new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!(e.isIntersecting || e.boundingClientRect.top < 0)) return;
        var el = e.target; el.classList.add('is-in'); io.unobserve(el);
        if (el.hasAttribute('data-scramble') && e.isIntersecting) scramble(el);
        if (el.hasAttribute('data-count') && e.isIntersecting) count(el);
      });
    }, { threshold: 0.01, rootMargin: '0px 0px -6% 0px' });
    els.forEach(function (e) { if (!e.classList.contains('is-in')) io.observe(e); });
  }
  EK.refresh = function (root) { split(root); watch(root); if (EK.artInit) EK.artInit(root); };

  /* ---------- the square pointer ---------- */
  function cursor() {
    if (RM.matches || !EK.fine()) return;
    var c = document.createElement('div'); c.className = 'cur'; c.setAttribute('aria-hidden', 'true'); document.body.appendChild(c);
    var x = 0, y = 0, tx = 0, ty = 0, raf = 0;
    function run() {
      x += (tx - x) * 0.28; y += (ty - y) * 0.28;
      c.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px)';
      raf = (Math.abs(tx - x) + Math.abs(ty - y) > 0.3) ? requestAnimationFrame(run) : 0;
    }
    document.addEventListener('pointermove', function (e) {
      if (e.pointerType && e.pointerType !== 'mouse') return;
      tx = e.clientX; ty = e.clientY; c.classList.add('is-on');
      var t = e.target.closest && e.target.closest('a,button,summary,label,[data-cur]');
      c.classList.toggle('is-big', !!t);
      if (!raf) raf = requestAnimationFrame(run);
    }, { passive: true });
    doc.addEventListener('pointerleave', function () { c.classList.remove('is-on'); });
  }

  /* ---------- sound hooks: every control answers, in key ---------- */
  function sounds() {
    var hovered = null;
    function idx(el) { var p = el.parentNode, k = p ? [].indexOf.call(p.children, el.closest('li') && el.closest('li').parentNode === p.parentNode ? el.closest('li') : el) : 0; var li = el.closest('li'); if (li && li.parentNode) k = [].indexOf.call(li.parentNode.children, li); return Math.max(0, k); }
    document.addEventListener('pointerover', function (e) {
      if (e.pointerType && e.pointerType !== 'mouse') return;
      var t = e.target.closest && e.target.closest('a,button,summary,[data-snd]');
      if (t === hovered) return; hovered = t;
      if (t && !t.closest('[data-quiet]')) snd('tick', idx(t));
    }, { passive: true });
    document.addEventListener('click', function (e) {
      var t = e.target.closest && e.target.closest('a,button,summary,[data-snd],label');
      if (!t || t.closest('[data-quiet]') || t.hasAttribute('data-menu-toggle') || t.hasAttribute('data-gate-enter')) return;
      if (t.hasAttribute('data-sound-toggle')) return;
      if (t.tagName === 'SUMMARY') { snd(t.parentNode.open ? 'close' : 'open'); return; }
      snd('select', idx(t));
    });
    [].forEach.call(document.querySelectorAll('[data-sound-toggle]'), function (b) {
      if (!EK.sound || !EK.sound.supported) { b.hidden = true; return; }
      b.addEventListener('click', function () { EK.sound.toggle(); });
    });
    /* chapters: one low step as each section of the page takes the middle of the screen */
    var secs = [].slice.call(document.querySelectorAll('main > section')), curSec = -1, lastY = window.scrollY, lastT = performance.now(), tick = false;
    window.addEventListener('scroll', function () {
      if (tick) return; tick = true;
      requestAnimationFrame(function () {
        tick = false;
        var now = performance.now(), y = window.scrollY, v = Math.abs(y - lastY) / Math.max(16, now - lastT) / 3; lastY = y; lastT = now;
        snd('motion', v);
        var mid = window.innerHeight * 0.5, k = -1;
        for (var i = 0; i < secs.length; i++) { var r = secs[i].getBoundingClientRect(); if (r.top <= mid && r.bottom > mid) { k = i; break; } }
        if (k !== curSec && k > -1) { if (curSec > -1) snd('step', k); curSec = k; }
      });
    }, { passive: true });
    setInterval(function () { snd('motion', 0); }, 900);
    /* the world: moving the light plays soft steps; a ring leaving the sphere rings */
    var lastCell = -99;
    EK.onlight = function (x) { var c = Math.round(x * 9); if (c !== lastCell) { lastCell = c; if (window.scrollY < window.innerHeight * 0.6) snd('light', x); } };
    EK.onpulse = function () { snd('pulse'); };
  }

  /* ---------- scroll progress through an element: cb(0..1). Derived from position, never from events. ---------- */
  EK.progress = function (el, cb) {
    var tick = false;
    function calc() {
      tick = false;
      var r = el.getBoundingClientRect(), span = r.height - window.innerHeight;
      cb(span > 0 ? Math.min(1, Math.max(0, -r.top / span)) : (r.top < window.innerHeight * 0.5 ? 1 : 0), r);
    }
    window.addEventListener('scroll', function () { if (!tick) { tick = true; requestAnimationFrame(calc); } }, { passive: true });
    window.addEventListener('resize', calc);
    calc();
    return calc;
  };

  /* ---------- a small timeline for demonstrations that run by themselves ----------
     EK.timeline(el, { length: ms, render: function (t, playing) {}, loop: false, gap: ms })
     The page as written should already be the finished picture. The timeline plays once when the element has been
     half in view for a moment, pauses off screen, and rests on render(length). With reduced motion it never plays.
     Returns { play, pause, replay, seek, time, playing, length }. */
  EK.timeline = function (el, o) {
    var t = o.length, playing = false, raf = 0, last = 0, seen = false, vis = false, wait = 0, api;
    function draw() { o.render(t, playing); }
    function loop(now) {
      raf = 0; if (!playing) return;
      t += Math.min(64, now - last); last = now;
      if (t >= o.length) {
        t = o.length; playing = false; draw(); if (o.onend) o.onend();
        if (o.loop && vis) wait = setTimeout(function () { api.replay(); }, o.gap || 2600);
        return;
      }
      draw(); raf = requestAnimationFrame(loop);
    }
    api = {
      length: o.length,
      play: function () { if (playing || RM.matches) return; if (t >= o.length) t = 0; playing = true; last = performance.now(); if (!raf) raf = requestAnimationFrame(loop); if (o.onplay) o.onplay(); },
      pause: function () { playing = false; clearTimeout(wait); draw(); },
      replay: function () { clearTimeout(wait); t = 0; playing = false; api.play(); },
      seek: function (ms) { clearTimeout(wait); t = Math.max(0, Math.min(o.length, ms)); playing = false; draw(); },
      time: function () { return t; },
      playing: function () { return playing; }
    };
    draw();
    if ('IntersectionObserver' in window && !RM.matches && motion) {
      var hold = 0;
      new IntersectionObserver(function (es) {
        vis = es[0].isIntersecting && es[0].intersectionRatio >= 0.5;
        clearTimeout(hold);
        if (vis) { if (!seen || o.loop) hold = setTimeout(function () { if (vis && !document.hidden) { seen = true; api.replay(); } }, o.delay || 600); else if (t < o.length) api.play(); }
        else if (playing) { playing = false; clearTimeout(wait); }
      }, { threshold: [0, 0.5, 1] }).observe(el);
      document.addEventListener('visibilitychange', function () { if (document.hidden && playing) { playing = false; } else if (!document.hidden && vis && t < o.length) api.play(); });
    }
    return api;
  };

  ready(function () {
    var gated = doc.classList.contains('is-gated');
    split(); cursor(); sounds(); leaving();
    if (gated) { EK.onenter = function () { watch(); setTimeout(function () { doc.classList.add('reveal-all'); }, 3500); if (EK.onentered) EK.onentered(); }; gate(); }
    else { watch(); arrive(); }
  });
})();
