/* Missing page (WEB-03): the whole page is a field of noise with one point hidden in it. The pointer, or a finger,
   clears the noise. Finding the point rings, clears the field outward from it and lights the way home.
   The links never depend on it: they are on their own white panel from the start. */
(function () {
  'use strict';
  var EK = window.EK, sec = document.querySelector('[data-nf]'); if (!EK || !EK.art || !sec) return;
  var cv = sec.querySelector('[data-nf-art]'), cap = sec.querySelector('[data-nf-cap]'), home = sec.querySelector('[data-nf-home]');
  if (!cv) return;
  /* where the point hides: in open field, clear of the panel. Wide: to the right. Narrow: in the band under the panel. */
  var wide = window.matchMedia('(min-width: 960px)'), found = false, raf = 0;
  function spot() { return wide.matches ? { tx: 0.2, ty: 0.13 } : { tx: 0.1, ty: 0.36 }; }
  var at = spot();
  if (cap) { cap.hidden = false; if (!EK.fine()) cap.textContent = 'One point is hidden in the noise. Touch the field to look, or take any link.'; }
  var art = EK.art(cv, 'noise', {
    px: 5, fg: '#2230E8', bg: '#FFFFFF', sig: '#FF4A1C', pointer: '[data-nf]', resolve: 0, tx: at.tx, ty: at.ty, pr: 0.2, ps: 0.03, fps: 20,
    onpoint: function (x, y) {
      if (found) return;
      var r = cv.getBoundingClientRect(), a = r.width / r.height, dx = x - at.tx * a, dy = y - at.ty;
      if (Math.sqrt(dx * dx + dy * dy) < 0.085) win();
    }
  });
  function win() {
    found = true;
    if (EK.sound && EK.sound.good) EK.sound.good();
    if (cap) cap.textContent = 'Found. The noise clears, and that link leads home.';
    if (home) home.classList.add('is-lit');
    sec.classList.add('is-found');
    if (EK.reduced()) { art.set({ resolve: 0.75, rings: 0 }); return; }
    /* the clearing spreads from the point across the field, then quiet rings stay where the noise was */
    var t0 = 0;
    raf = requestAnimationFrame(function step(now) {
      if (!t0) t0 = now;
      var k = Math.min(1, (now - t0) / 1100), e = 1 - Math.pow(1 - k, 3);
      art.set({ resolve: 0.02 + e * 0.78, rings: e * 0.42 });
      if (k < 1) raf = requestAnimationFrame(step);
    });
  }
  var move = function () { if (found) return; at = spot(); art.set({ tx: at.tx, ty: at.ty }); };
  wide.addEventListener ? wide.addEventListener('change', move) : wide.addListener(move);
})();
