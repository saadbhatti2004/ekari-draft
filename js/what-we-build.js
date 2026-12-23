/* What we build (WEB-03): the opening window, the index and the explorer. One capability at a time, addressable by its hash.
   Without this script every panel is visible in order and the selector is a list of anchor links. */
(function () {
  'use strict';
  var EK = window.EK || {};
  var x = document.querySelector('[data-wb]'); if (!x) return;
  var sel = x.querySelector('[data-wb-sel]'), scroller = x.querySelector('[data-wb-scroll]'), box = x.querySelector('[data-wb-panels]');
  var tabs = [].slice.call(x.querySelectorAll('[data-wb-tab]'));
  /* a panel is found by its id; older or shorter names are accepted so a panel is never lost */
  var ALIAS = { 'custom-software': ['custom-software', 'software'], 'company-systems': ['company-systems', 'company', 'erp'] };
  /* older addresses and the form's topic keys all land on a capability */
  var GROUP = { win: 'marketing', run: 'customers', build: 'custom-software', connected: 'workflows', software: 'custom-software', company: 'company-systems', erp: 'company-systems', crm: 'customers' };
  var railQ = window.matchMedia('(min-width: 1100px)');
  var panels = {}, order = [], names = {}, nums = {}, cur = '', numeral = null;

  tabs.forEach(function (a) {
    var id = a.getAttribute('data-wb-tab'), p = document.getElementById(id);
    if (!p || !p.classList.contains('wbp')) {
      p = null;
      (ALIAS[id] || [id]).forEach(function (k) { p = p || box.querySelector('.wbp[data-wb-panel="' + k + '"]'); });
      if (p && !document.getElementById(id)) p.id = id;
    }
    if (p) { panels[id] = p; order.push(id); var full = a.querySelector('.wb-l'); names[id] = (full || a).textContent.trim(); nums[id] = a.getAttribute('data-wb-n') || ''; }
    else a.parentNode.hidden = true;
  });
  if (!order.length) return;

  /* a dithered ledge above each demonstration, and a block that slides off the heading when the panel arrives */
  var motion = document.documentElement.classList.contains('motion');
  order.forEach(function (id) {
    var p = panels[id], stage = p.querySelector('.wbp__stage'), h = p.querySelector('.wbp__head h2');
    if (stage && !p.querySelector('.wbp__ledge')) {
      var ledge = document.createElement('div'); ledge.className = 'wbp__ledge'; ledge.setAttribute('aria-hidden', 'true');
      ledge.innerHTML = '<canvas class="art" data-art="band" data-static data-px="4" data-fg="#2230E8" data-bg="#FFFFFF" data-o=\'{"dir":"h","from":0,"to":0.92,"wob":0,"pow":2.2}\'></canvas><span><b>' + nums[id] + '</b>Working example</span>';
      stage.parentNode.insertBefore(ledge, stage);
    }
    if (h && motion && !h.querySelector('[data-block]')) { var sp = document.createElement('span'); sp.setAttribute('data-block', ''); while (h.firstChild) sp.appendChild(h.firstChild); h.appendChild(sp); }
  });
  /* the panel that arrives clears cell by cell, in the same ordered pattern as the artwork. It is a picture laid over the panel: nothing waits for it. */
  var B8 = [0,32,8,40,2,34,10,42,48,16,56,24,50,18,58,26,12,44,4,36,14,46,6,38,60,28,52,20,62,30,54,22,3,35,11,43,1,33,9,41,51,19,59,27,49,17,57,25,15,47,7,39,13,45,5,37,63,31,55,23,61,29,53,21];
  function veil(p) {
    if (!motion || (EK.reduced && EK.reduced())) return;
    var old = p.querySelector('.wbp__veil'); if (old) old.parentNode.removeChild(old);
    var r = p.getBoundingClientRect(); if (r.width < 10) return;
    var cv = document.createElement('canvas'); cv.className = 'wbp__veil'; cv.setAttribute('aria-hidden', 'true');
    var cell = 16, W = Math.ceil(r.width / cell), H = Math.ceil(Math.min(r.height, window.innerHeight * 1.4) / cell);
    cv.width = W; cv.height = H; cv.style.height = Math.min(r.height, window.innerHeight * 1.4) + 'px'; p.appendChild(cv);
    var c = cv.getContext('2d'), img = c.createImageData(W, H), d = img.data, t0 = 0, ms = 460;
    requestAnimationFrame(function step(now) {
      if (!t0) t0 = now;
      var k = Math.min(1, (now - t0) / ms), q = 1 - k;
      for (var y = 0, i = 0; y < H; y++) { var front = q * 1.6 - (y / H) * 0.6; for (var xx = 0; xx < W; xx++, i += 4) { d[i] = d[i + 1] = d[i + 2] = 255; d[i + 3] = front > (B8[(y & 7) * 8 + (xx & 7)] + 0.5) / 64 ? 255 : 0; } }
      c.putImageData(img, 0, 0);
      if (k < 1 && cv.parentNode) requestAnimationFrame(step); else if (cv.parentNode) cv.parentNode.removeChild(cv);
    });
  }
  function arriveHead(p) {
    var bl = p.querySelector('.wbp__head [data-block]'); if (!bl) return;
    bl.classList.remove('is-in'); void bl.offsetWidth; setTimeout(function () { bl.classList.add('is-in'); }, 40);
  }

  /* previous and next, added to the foot of each panel */
  order.forEach(function (id, i) {
    var p = panels[id], foot = p.querySelector('.wbp__foot') || p, nav = document.createElement('nav');
    nav.className = 'wbp__next'; nav.setAttribute('aria-label', 'Other capabilities');
    var link = function (to, word) { return '<a class="tl" href="#' + to + '"><span>' + word + '</span>' + names[to] + '</a>'; };
    nav.innerHTML = (i > 0 ? link(order[i - 1], 'Previous') : '') + (i < order.length - 1 ? link(order[i + 1], 'Next') : '');
    foot.appendChild(nav);
  });

  function offset() {
    var r = sel.getBoundingClientRect();
    return railQ.matches ? 96 : Math.round(parseFloat(getComputedStyle(sel).top) + r.height + 8);
  }
  function toTop(always) {
    var top = box.getBoundingClientRect().top, off = offset();
    if (always || top < off - 4) window.scrollTo({ top: window.scrollY + top - off, behavior: EK.reduced && EK.reduced() ? 'auto' : 'smooth' });
  }
  function show(id, o) {
    o = o || {};
    if (!panels[id]) return false;
    order.forEach(function (k) { panels[k].hidden = k !== id; });
    tabs.forEach(function (a) {
      if (a.getAttribute('data-wb-tab') === id) {
        a.setAttribute('aria-current', 'true');
        if (!railQ.matches && scroller) {
          var pad = parseFloat(getComputedStyle(scroller).paddingLeft) || 20, l = Math.max(0, a.offsetLeft - scroller.offsetLeft - pad);
          if (scroller.scrollTo) scroller.scrollTo({ left: l, behavior: 'auto' }); else scroller.scrollLeft = l;
        }
      } else a.removeAttribute('aria-current');
    });
    var changed = id !== cur; cur = id;
    if (o.push && changed && history.pushState) history.pushState(null, '', '#' + id);
    if (o.scroll) toTop(o.scroll === 'always');
    if (o.focus) { var h = panels[id].querySelector('h2'); if (h) { h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }); } }
    if (changed) {
      if (EK.refresh) EK.refresh(panels[id]);
      if (o.push || o.anim) { veil(panels[id]); arriveHead(panels[id]); }
      panels[id].dispatchEvent(new CustomEvent('wb:show', { bubbles: true }));
      if (numeral) numeral(nums[id]);
      window.dispatchEvent(new Event('resize'));
    }
    return true;
  }
  function fromHash(first) {
    var h = decodeURIComponent((location.hash || '').slice(1));
    if (GROUP[h] && panels[GROUP[h]]) { h = GROUP[h]; if (history.replaceState) history.replaceState(null, '', '#' + h); }
    if (panels[h]) { show(h, { scroll: first ? false : true, anim: !first }); return; }
    /* no capability in the address: the first one, which is also where Back returns to */
    if (first || !h) show(order[0]);
  }

  x.classList.add('is-on');
  fromHash(true);
  /* arriving with a hash: the browser placed the page before the other panels were put away, so place it again */
  if (location.hash) {
    var moved = false, place = function () {
      if (moved) return;
      var h = location.hash.slice(1);
      if (panels[GROUP[h] || h]) window.scrollTo(0, window.scrollY + box.getBoundingClientRect().top - offset());
    };
    requestAnimationFrame(function () { requestAnimationFrame(place); });
    /* other panels and fonts can still change heights for a moment: place once more when the page has loaded, unless the visitor has already moved */
    window.addEventListener('load', function () { setTimeout(place, 60); });
    ['wheel', 'touchstart', 'keydown', 'pointerdown'].forEach(function (ev) { window.addEventListener(ev, function () { moved = true; }, { passive: true, once: true }); });
  }

  /* any link on the page that points at a capability or a group opens it in the explorer */
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href^="#"]'); if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var h = a.getAttribute('href').slice(1), id = GROUP[h] || h;
    if (!panels[id]) return;
    e.preventDefault();
    var inSel = !!a.closest('[data-wb-sel]'), byKey = e.detail === 0;
    show(id, { push: true, scroll: inSel ? true : 'always', focus: byKey || !inSel });
  });
  window.addEventListener('popstate', function () { fromHash(false); });
  window.addEventListener('hashchange', function () { fromHash(false); });

  /* arrow keys move along the selector; Enter opens */
  sel.addEventListener('keydown', function (e) {
    var live = tabs.filter(function (a) { return !a.parentNode.hidden; }), i = live.indexOf(document.activeElement); if (i < 0) return;
    var n = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? i + 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? i - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? live.length - 1 : -2;
    if (n === -2) return;
    e.preventDefault(); live[(n + live.length) % live.length].focus();
  });

  /* the white band behind the floating navigation appears only while the selector is stuck */
  var tick = false;
  function stuck() { tick = false; sel.classList.toggle('is-stuck', !railQ.matches && sel.getBoundingClientRect().top <= parseFloat(getComputedStyle(sel).top) + 1 && x.getBoundingClientRect().bottom > 160); }
  window.addEventListener('scroll', function () { if (!tick) { tick = true; requestAnimationFrame(stuck); } }, { passive: true });
  window.addEventListener('resize', stuck); stuck();

  /* the rail: a living numeral, the number of the capability that is open */
  var ncv = x.querySelector('[data-wb-num]');
  if (ncv && EK.art) {
    var g = EK.art(ncv, 'glyph', { px: 5, fg: '#FFFFFF', bg: '#2230E8', text: nums[cur] || '01', size: 0.62, fps: 18, pointer: '[data-wb-sel]' });
    numeral = function (t) { if (t && g) g.set({ text: t }); };
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { g.set({ _v: 1 }); });
  }

  /* the opening window: pointing at a name lights its body. On narrow screens the name nearest the middle lights its body in the ring. */
  var open = document.querySelector('[data-wb-open]');
  if (open) {
    var rows = [].slice.call(open.querySelectorAll('[data-wb-idx] li')), wideO = window.matchMedia('(min-width: 900px)'), lit = -2, held = -1;
    var light = function (i) {
      if (i === lit) return; lit = i;
      rows.forEach(function (li, k) { li.classList.toggle('is-on', k === i); });
      if (EK.world && EK.world.scene && EK.world.scene() === 'seven') EK.world.active(i);
    };
    var near = function () {
      if (held > -1 || wideO.matches) { if (held < 0) light(-1); return; }
      var r = open.getBoundingClientRect(), H = window.innerHeight; if (r.bottom < 0 || r.top > H) return;
      var mid = H * 0.62, best = -1, bd = 1e9;
      rows.forEach(function (li, k) { var q = li.getBoundingClientRect(), d = Math.abs((q.top + q.bottom) / 2 - mid); if (d < bd) { bd = d; best = k; } });
      light(r.top > H * 0.2 || r.bottom < H * 0.5 ? -1 : best);
    };
    rows.forEach(function (li, k) {
      var a = li.querySelector('a');
      a.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') { held = k; light(k); } });
      a.addEventListener('pointerleave', function () { held = -1; near(); });
      a.addEventListener('focus', function () { held = k; light(k); });
      a.addEventListener('blur', function () { held = -1; near(); });
    });
    var ot = false; window.addEventListener('scroll', function () { if (!ot) { ot = true; requestAnimationFrame(function () { ot = false; near(); }); } }, { passive: true });
    var pw = EK.onworld; EK.onworld = function (name, el) { if (pw) pw(name, el); if (name === 'seven') { lit = -2; near(); } };
  }

  /* the ending: a field of noise that clears where you point. On wide screens the words sit on the calm left half. */
  var end = document.querySelector('[data-wb-end]'), ecv = end && end.querySelector('[data-wb-end-art]');
  if (ecv && EK.art) {
    var wideQ = window.matchMedia('(min-width: 1000px)');
    var comp = function () {
      return wideQ.matches
        ? { tx: 0.46, ty: -0.06, resolve: 0.1, pr: 0.26, calm: { dir: 'h', a: 0.56, b: 0.74, min: 0 } }
        : { tx: 0.2, ty: 0, resolve: 0.16, pr: 0.5, calm: null };
    };
    var o = comp(); o.px = 5; o.fg = '#FFFFFF'; o.bg = '#2230E8'; o.ps = 0.04; o.fps = 18; o.pointer = '[data-wb-end]';
    var endArt = EK.art(ecv, 'noise', o);
    var onMode = function () { endArt.set(comp()); };
    wideQ.addEventListener ? wideQ.addEventListener('change', onMode) : wideQ.addListener(onMode);
  }
})();
