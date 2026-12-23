/* What we build, Websites and online stores panel (WEB-02 v2).
   One invented furniture maker in three identities. This script only chooses which one shows and, on a wide screen,
   offers a phone view: the same page as two phone screens, the opening and one scroll later.
   Everything is drawn from two values (dir, view) in one render(), so the picture can never disagree with the switches.
   Without this script all three identities are shown one under another. Nothing here leaves the page. */
(function () {
  'use strict';
  var snd = function (n) { var S = window.EK && window.EK.sound; if (S && S[n]) S[n](); };
  var WHY = {
    quiet: '<b>Quiet.</b> Warm paper, a fine serif and drawings with real measurements. For a maker whose customers come for care and calm.',
    bold: '<b>Bold.</b> Dark green, very large capitals and one yellow chair. For a maker who wants to be remembered after one glance.',
    graphic: '<b>Graphic.</b> Rounded colour tiles and furniture built from simple shapes. For a maker who wants craft to feel playful and current.'
  };
  var NOTE = {
    wide: 'Press Phone above the example. Each identity is set again for a small screen, with the same words and the same route to an order.',
    narrow: 'You are looking at the phone version now. Each identity is set again for a small screen, with the same words and the same route to an order.'
  };

  function setup(fig) {
    var dir = 'quiet', view = 'desktop', wide = false;
    var dirBtns = [].slice.call(fig.querySelectorAll('[data-ws-dir]')), viewBtns = [].slice.call(fig.querySelectorAll('[data-ws-view]'));
    var views = fig.querySelector('[data-ws-views]'), shots = fig.querySelector('[data-ws-shots]'), shot = fig.querySelector('[data-ws-shot]');
    var vp = fig.querySelector('[data-ws-vp]'), lab = fig.querySelector('[data-ws-shot-lab]'), why = fig.querySelector('[data-ws-why]');
    var panel = fig.closest('[data-wb-panel]') || document, noteP = panel.querySelector('[data-ws-note-p]');
    var second = null, lastWhy = '';

    function press(btns, attr, val) { btns.forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute(attr) === val ? 'true' : 'false'); }); }

    function render() {
      var w = fig.getBoundingClientRect().width;
      if (w > 0) wide = w >= 720;
      var phone = wide && view === 'phone';
      fig.setAttribute('data-dir', dir);
      fig.setAttribute('data-view', phone ? 'phone' : 'desktop');
      press(dirBtns, 'data-ws-dir', dir);
      press(viewBtns, 'data-ws-view', phone ? 'phone' : 'desktop');
      if (views) views.hidden = !wide;
      if (why && lastWhy !== dir) { why.innerHTML = WHY[dir]; lastWhy = dir; }
      if (noteP && w > 0) noteP.textContent = wide ? NOTE.wide : NOTE.narrow;

      /* always rebuild the phone pair from scratch */
      if (second) { second.remove(); second = null; }
      vp.style.height = '';
      lab.hidden = !phone;
      if (!phone) return;
      var site = vp.querySelector('[data-ws-site="' + dir + '"]');
      var H = site ? site.offsetHeight : 0;
      if (!H) return; /* panel is hidden: render() runs again when it is shown */
      var half = Math.ceil(H / 2);
      vp.style.height = half + 'px';
      second = document.createElement('div'); second.className = 'ws-shot'; second.setAttribute('aria-hidden', 'true');
      var l2 = document.createElement('p'); l2.className = 'ws-shot__lab'; l2.textContent = 'One scroll later';
      var vp2 = document.createElement('div'); vp2.className = 'ws-vp'; vp2.style.height = half + 'px';
      var copy = site.cloneNode(true); copy.style.marginTop = (half - H) + 'px'; copy.style.animation = 'none';
      vp2.appendChild(copy); second.appendChild(l2); second.appendChild(vp2); shots.appendChild(second);
    }

    dirBtns.forEach(function (b) { b.setAttribute('data-quiet', ''); b.addEventListener('click', function () { dir = b.getAttribute('data-ws-dir'); render(); snd('move'); }); });
    viewBtns.forEach(function (b) { b.setAttribute('data-quiet', ''); b.addEventListener('click', function () { view = b.getAttribute('data-ws-view'); render(); snd('click'); }); });
    /* the links of the invented site go nowhere */
    fig.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('.ws-site a')) e.preventDefault(); });

    var lastW = -1, raf = 0;
    function onSize() { if (raf) return; raf = requestAnimationFrame(function () { raf = 0; var w = Math.round(fig.getBoundingClientRect().width); if (w !== lastW) { lastW = w; render(); } }); }
    if ('ResizeObserver' in window) new ResizeObserver(onSize).observe(fig); else window.addEventListener('resize', onSize);
    panel.addEventListener && panel.addEventListener('wb:show', function () { lastW = -1; render(); });
    if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', function () { if (fig.getAttribute('data-view') === 'phone') render(); });
    fig.setAttribute('data-ready', '');
    render();
  }

  function init() { [].forEach.call(document.querySelectorAll('[data-ws]:not([data-ready])'), setup); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
