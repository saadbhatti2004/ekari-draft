/* Home (WEB-03): the readout in the opening, the seven bodies and their names, the showcase index, the people, the doors. */
(function () {
  'use strict';
  var EK = window.EK; if (!EK) return;
  var cl = function (v, a, b) { return v < a ? a : v > b ? b : v; };

  /* 1. the readout follows the light */
  var xy = document.querySelector('[data-hero-xy]');
  if (xy) {
    var f = function (n) { return (n < 0 ? '-' : '+') + Math.abs(n).toFixed(3); }, prev = EK.onlight;
    EK.onlight = function (x, y, e) { if (prev) prev(x, y, e); if (window.scrollY < window.innerHeight) xy.textContent = 'X ' + f(x) + ' · Y ' + f(y); };
  }

  /* 2. seven: on wide screens scrolling through the pinned stage lights each body and its name in turn; pointing at a name lights it at once.
        On narrow screens the name nearest the middle of the screen lights its body in the ring. */
  var seven = document.querySelector('[data-seven]');
  if (seven) {
    var items = [].slice.call(seven.querySelectorAll('[data-seven-list] li')), wideQ = window.matchMedia('(min-width: 900px)'), cur = -2, held = -1;
    var light = function (i, quiet) {
      if (i === cur) return; cur = i;
      items.forEach(function (li, k) { li.classList.toggle('is-on', k === i); });
      if (EK.world && EK.world.scene() === 'seven') EK.world.active(i);
      if (!quiet && i > -1 && EK.sound) EK.sound.tick(i);
    };
    var fromScroll = function () {
      if (held > -1) return;
      var r = seven.getBoundingClientRect(), H = window.innerHeight;
      if (r.bottom < 0 || r.top > H) return;
      if (wideQ.matches) {
        var span = r.height - H, p = span > 0 ? cl(-r.top / span, 0, 1) : 0;
        light(r.top > H * 0.35 ? -1 : Math.min(6, Math.floor(p * 7 * 0.999)));
      } else {
        var mid = H * 0.62, best = -1, bd = 1e9;
        items.forEach(function (li, k) { var q = li.getBoundingClientRect(), d = Math.abs((q.top + q.bottom) / 2 - mid); if (d < bd) { bd = d; best = k; } });
        light(r.top > H * 0.2 ? -1 : best, true);
      }
    };
    var tick = false;
    window.addEventListener('scroll', function () { if (!tick) { tick = true; requestAnimationFrame(function () { tick = false; fromScroll(); }); } }, { passive: true });
    items.forEach(function (li, k) {
      var a = li.querySelector('a');
      a.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') { held = k; light(k, true); } });
      a.addEventListener('pointerleave', function () { held = -1; fromScroll(); });
      a.addEventListener('focus', function () { held = k; light(k, true); });
      a.addEventListener('blur', function () { held = -1; fromScroll(); });
    });
    var prevW = EK.onworld; EK.onworld = function (name, el) { if (prevW) prevW(name, el); if (name === 'seven') { cur = -2; fromScroll(); } };
    fromScroll();
  }

  /* 3. the showcase index marks the demonstration you are looking at */
  var show = document.querySelector('[data-show]');
  if (show && 'IntersectionObserver' in window) {
    var links = [].slice.call(show.querySelectorAll('[data-show-index] li')), panels = [].slice.call(show.querySelectorAll('.show__panel'));
    var so = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { var i = panels.indexOf(e.target); links.forEach(function (li, k) { li.classList.toggle('is-on', k === i); }); } });
    }, { rootMargin: '-45% 0px -45% 0px' });
    panels.forEach(function (p) { so.observe(p); });
  }

  /* 4. people: on touch screens (no hover) the photographs come into full colour as they reach the middle of the screen */
  if (!EK.fine() && 'IntersectionObserver' in window) {
    var po = new IntersectionObserver(function (es) { es.forEach(function (e) { e.target.classList.toggle('is-seen', e.isIntersecting); }); }, { rootMargin: '-30% 0px -30% 0px' });
    [].forEach.call(document.querySelectorAll('.person'), function (p) { po.observe(p); });
  }

  /* 5. the two doors: the signal leans toward the one you are considering */
  var doors = document.querySelector('[data-doors]'), dcv = doors && doors.querySelector('[data-doors-art]');
  if (dcv && EK.art) {
    var rings = EK.art(dcv, 'rings', { px: 5, fg: '#FFFFFF', bg: '#2230E8', tx: 0, ty: 0, k: 30, fall: 1.9, ps: 0.05, lean: 0.55, pointer: true, fps: 20 });
    [].forEach.call(doors.querySelectorAll('[data-door]'), function (a) {
      var side = +a.getAttribute('data-door');
      var on = function () { rings.point(side * 0.34, 0, true); }, off = function () { rings.point(0, 0, false); };
      a.addEventListener('pointerenter', on); a.addEventListener('focus', on);
      a.addEventListener('pointerleave', off); a.addEventListener('blur', off);
    });
  }
})();
