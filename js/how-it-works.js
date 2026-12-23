/* How it works (WEB-02): the line. Everything here is an enhancement.
   With scripts off the route is a list with every detail open. */
(function () {
  'use strict';
  var EK = window.EK || {};
  var snd = function (n) { var S = EK.sound; if (S && S[n]) S[n](); };
  var map = document.querySelector('[data-hw-map]'); if (!map) return;
  var stops = [].slice.call(map.querySelectorAll('[data-hw-stop]'));
  var btns = stops.map(function (s) { return s.querySelector('[data-hw-btn]'); });
  var panel = map.querySelector('[data-hw-panel]');
  var wideQ = window.matchMedia('(min-width: 1000px)');
  var cur = -1;

  /* The living edge: a dithered boundary that breathes and leans toward the pointer.
     Abstract only: a gradient band, white into ultramarine. */
  if (EK.scene && EK.math) {
    EK.scene('hwline', function (s) {
      var o = s.o, v = o.dir === 'v', flip = o.flip ? -1 : 1;
      return function (px, py) {
        var p = v ? py + 0.5 : px / s.a + 0.5, q = v ? px : py;
        p += 0.08 * Math.sin(q * (v ? 1.6 : 6) + s.t * 0.6) + 0.04 * Math.sin(q * (v ? 3.7 : 13) - s.t * 0.4);
        if (s.m > 0.01) {
          var along = v ? (px - s.mx) * 0.3 : (py - s.my), across = v ? s.my : s.mx;
          var near = Math.exp(-across * across * (v ? 0.012 : 0.9));
          p += (across < 0 ? 1 : -1) * 0.5 * s.m * near * Math.exp(-along * along * 12);
        }
        p = p < 0 ? 0 : p > 1 ? 1 : p;
        return flip < 0 ? 1 - Math.pow(1 - p, 1.25) : Math.pow(p, 1.25);
      };
    });
  }
  var lineCv = map.querySelector('[data-hw-line]'), lineArt = null;
  function makeLine() {
    if (!lineCv || !EK.art) return;
    var o = { px: wideQ.matches ? 5 : 4, fg: '#2230E8', bg: '#FFFFFF', dir: wideQ.matches ? 'h' : 'v', pointer: '[data-hw-host]', fps: 20 };
    if (lineArt) lineArt.set(o); else lineArt = EK.art(lineCv, 'hwline', o);
  }
  makeLine();
  var endCv = document.querySelector('[data-hw-endline]');
  if (endCv && EK.art) EK.art(endCv, 'hwline', { px: 5, fg: '#2230E8', bg: '#FFFFFF', dir: 'h', pointer: '.hw-end', fps: 20, seed: 4 });

  /* the routes draw once when the map comes into view */
  if ('IntersectionObserver' in window) {
    var seen = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { map.classList.add('is-in'); seen.disconnect(); if (wideQ.matches && document.documentElement.classList.contains('motion')) { snd('move'); setTimeout(function () { snd('move'); }, 1150); } } }); }, { threshold: 0.2 });
    seen.observe(map.querySelector('[data-hw-host]'));
  } else map.classList.add('is-in');

  function nameOf(i) { var n = btns[i].querySelector('.hw-stop__name').cloneNode(true); [].forEach.call(n.querySelectorAll('.hw-opt,.hw-num,.vh'), function (o) { o.parentNode.removeChild(o); }); return n.textContent.trim(); }
  function lineOf(i) { return btns[i].querySelector('.hw-stop__line').textContent; }

  /* wide: one stop is always shown in the panel under the map */
  function showWide(i, focusPanel) {
    cur = i;
    stops.forEach(function (s, k) {
      s.classList.toggle('is-on', k === i); s.classList.remove('is-open');
      btns[k].removeAttribute('aria-expanded');
      if (k === i) btns[k].setAttribute('aria-current', 'step'); else btns[k].removeAttribute('aria-current');
      btns[k].setAttribute('aria-controls', 'hw-panel');
    });
    var tag = stops[i].getAttribute('data-hw-tag') || ('Step ' + (i + 1) + ' of ' + stops.length);
    panel.id = 'hw-panel';
    panel.innerHTML = '<div class="hw-panel__head"><p class="t-label">' + tag + '</p><h3 class="t-h1">' + nameOf(i) + '</h3><p class="t-lead">' + lineOf(i) + '</p>' +
      '<div class="hw-panel__nav"><button type="button" data-hw-go="-1"' + (i === 0 ? ' disabled' : '') + '>Previous</button><button type="button" data-hw-go="1"' + (i === stops.length - 1 ? ' disabled' : '') + '>Next</button></div></div>' +
      '<div class="hw-panel__body">' + stops[i].querySelector('.hw-stop__detail').innerHTML + '</div>';
    panel.hidden = false;
  }
  /* narrow: each stop opens in place */
  function toggleNarrow(i, force) {
    var open = force === undefined ? !stops[i].classList.contains('is-open') : force;
    stops.forEach(function (s, k) {
      var on = k === i && open;
      s.classList.toggle('is-open', on); s.classList.toggle('is-on', on);
      btns[k].setAttribute('aria-expanded', on ? 'true' : 'false');
      btns[k].removeAttribute('aria-current');
      btns[k].setAttribute('aria-controls', s.querySelector('.hw-stop__detail').id);
    });
    cur = open ? i : -1;
  }
  function apply() {
    if (wideQ.matches) showWide(cur < 0 ? 0 : cur);
    else { panel.hidden = true; panel.innerHTML = ''; var keep = cur; toggleNarrow(keep < 0 ? 0 : keep, keep >= 0 && fromHash); }
  }

  btns.forEach(function (b, i) {
    b.addEventListener('click', function () { snd(stops[i].classList.contains('hw-stop--agreed') ? 'good' : 'click'); if (wideQ.matches) showWide(i); else toggleNarrow(i); });
    b.addEventListener('keydown', function (e) {
      if (!wideQ.matches) return;
      var d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (!d) return;
      var n = Math.max(0, Math.min(stops.length - 1, i + d)); e.preventDefault(); btns[n].focus(); showWide(n); snd('click');
    });
  });
  panel.addEventListener('click', function (e) {
    var g = e.target.closest('[data-hw-go]'); if (!g || g.disabled) return;
    var n = Math.max(0, Math.min(stops.length - 1, cur + (+g.getAttribute('data-hw-go'))));
    showWide(n);
    var again = panel.querySelector('[data-hw-go="' + g.getAttribute('data-hw-go') + '"]');
    (again && !again.disabled ? again : panel.querySelector('[data-hw-go]:not([disabled])')).focus();
  });

  /* arriving on a stop's address opens that stop */
  var fromHash = false;
  function hash() {
    var id = (location.hash || '').slice(1); if (!id) return false;
    var i = stops.findIndex(function (s) { return s.id === id; });
    if (i < 0) return false;
    fromHash = true; cur = i;
    if (wideQ.matches) { showWide(i); map.querySelector('[data-hw-host]').scrollIntoView({ block: 'start' }); window.scrollBy(0, -96); }
    else { toggleNarrow(i, true); stops[i].scrollIntoView({ block: 'start' }); }
    return true;
  }
  if (!hash()) apply();
  window.addEventListener('hashchange', hash);
  var onMode = function () { makeLine(); apply(); };
  wideQ.addEventListener ? wideQ.addEventListener('change', onMode) : wideQ.addListener(onMode);

  /* the four questions: on wide screens all four answers are open, laid out as cells. On phones they open one at a time. */
  var ask = document.querySelector('[data-hw-ask]');
  if (ask) {
    var qas = [].slice.call(ask.querySelectorAll('details')), askQ = window.matchMedia('(min-width: 1000px)');
    var setAsk = function () { qas.forEach(function (d) { if (askQ.matches) { d.open = true; d.querySelector('summary').setAttribute('tabindex', '-1'); } else { d.open = false; d.querySelector('summary').removeAttribute('tabindex'); } }); };
    setAsk(); askQ.addEventListener ? askQ.addEventListener('change', setAsk) : askQ.addListener(setAsk);
    ask.addEventListener('click', function (e) { if (askQ.matches && e.target.closest('summary')) e.preventDefault(); });
  }
})();
