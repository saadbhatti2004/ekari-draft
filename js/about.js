/* About (WEB-03). All of it is an enhancement: every name, fact and photograph is in the page without it. */
(function () {
  'use strict';
  var EK = window.EK || {};
  var motion = document.documentElement.classList.contains('motion');
  var fine = EK.fine ? EK.fine() : window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  if (!('IntersectionObserver' in window)) { [].forEach.call(document.querySelectorAll('.ab-ph'), function (p) { p.classList.add('is-seen'); }); return; }

  /* 1. The large portraits resolve into full colour once, as each comes into view (pointer or touch alike). */
  var big = new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('is-seen'); big.unobserve(e.target); } });
  }, { threshold: 0.45 });
  [].forEach.call(document.querySelectorAll('[data-ab-ph]'), function (p) { big.observe(p); });

  /* 2. The two cards in the opening: colour on hover or focus where there is a pointer.
        On touch screens there is no hover, so they come into colour while they are near the middle of the screen. */
  if (!fine) {
    var cards = new IntersectionObserver(function (es) {
      es.forEach(function (e) { e.target.classList.toggle('is-seen', e.isIntersecting); });
    }, { rootMargin: '-22% 0px -22% 0px' });
    [].forEach.call(document.querySelectorAll('.ab-ph--card'), function (p) { cards.observe(p); });
  }

  /* 3. How we work: the statement nearest the middle of the screen is the bright one.
        Without scripts, or with reduced motion, all three are bright. */
  var how = document.querySelector('[data-ab-how]');
  if (how && motion) {
    var items = [].slice.call(how.querySelectorAll('.ab-how__item'));
    how.classList.add('ab-how--led'); items[0].classList.add('is-on');
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) items.forEach(function (it) { it.classList.toggle('is-on', it === e.target); }); });
    }, { rootMargin: '-38% 0px -46% 0px', threshold: 0 });
    items.forEach(function (it) { io.observe(it); });
  }
})();
