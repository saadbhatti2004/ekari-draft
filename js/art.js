/* EKARI.AI · SIGNAL art engine (carried over from the original SIGNAL direction, DIR-02 b-signal).
   Every scene renders a grey field at a chunky cell size, then thresholds it against an 8x8 Bayer
   matrix into two colours. Abstract scenes only: sphere, noise, rings, band, horizon.
   Usage: EK.art(canvas, 'sphere', {px:5, fg:'#fff', bg:'#2230E8', pointer:'.hero'})
   or     <canvas class="art" data-art="rings" data-px="5" data-fg="#fff" data-bg="#2230E8" data-pointer></canvas>
   Pages can add their own scene with EK.scene('name', function (s) { return function (px, py, x, y) { return 0..1; }; }).
   The artwork is decoration: canvases carry aria-hidden or a role="img" label, and nothing essential depends on them.
   With reduced motion nothing animates by itself, but the art still answers a pointer or a touch at once. */
(function () {
  'use strict';
  var EK = window.EK = window.EK || {};
  var RM = window.matchMedia('(prefers-reduced-motion: reduce)');

  var B8 = [0,32,8,40,2,34,10,42,48,16,56,24,50,18,58,26,12,44,4,36,14,46,6,38,60,28,52,20,62,30,54,22,
            3,35,11,43,1,33,9,41,51,19,59,27,49,17,57,25,15,47,7,39,13,45,5,37,63,31,55,23,61,29,53,21]
            .map(function (v) { return (v + 0.5) / 64; });

  function hex(h) {
    h = String(h || '#000').replace('#', '');
    if (h.length === 3) h = h.replace(/./g, '$&$&');
    var n = parseInt(h, 16);
    return [n >> 16 & 255, n >> 8 & 255, n & 255];
  }
  function hash(x, y) { var n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n); }
  function vn(x, y) {
    var xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    var u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    var a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  function fbm(x, y) { return vn(x, y) * 0.55 + vn(x * 2.1 + 7, y * 2.1 + 3) * 0.3 + vn(x * 4.3 + 1, y * 4.3 + 9) * 0.15; }
  function cl(v, a, b) { return v < a ? a : v > b ? b : v; }
  function ss(a, b, x) { x = cl((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }
  function d(v, f) { return v === undefined || v === null ? f : v; }
  EK.math = { hash: hash, vn: vn, fbm: fbm, cl: cl, ss: ss, d: d };

  /* A scene gets the frame state s and returns f(px, py, x, y) -> 0..1.
     px, py are in units of canvas height, origin at the centre. s.a is width / height.
     s.mx, s.my is the eased pointer in the same units, s.m is 0..1 how present the pointer is.
     s.sig collects solid rectangles (grid cells) for a sharp point. */
  function sigPoint(s, px, py, size) {
    var n = Math.max(2, Math.round(d(size, 0.034) * s.H));
    var gx = Math.round(px * s.H + s.W / 2 - n / 2), gy = Math.round(py * s.H + s.H / 2 - n / 2);
    s.sig.push([gx, gy, n, n]);
  }
  EK.sigPoint = sigPoint;

  var SCENES = {
    /* A sphere resting on a horizon. The light drifts by itself, or follows the pointer.
       sink 0..1 lowers the sphere behind the horizon (driven by scroll). sun -1..1 places the resting light. */
    sphere: function (s) {
      var o = s.o, sink = d(o.sink, 0), r = d(o.r, 0.27), cx = d(o.cx, 0) * s.a, cy0 = d(o.cy, -0.03), hz = d(o.hz, cy0 + r * 0.94); /* hz null = just under the sphere */
      var cy = cy0 + sink * r * 1.7;
      var lx = o.sun !== undefined && o.sun !== null ? o.sun : Math.cos(s.t * 0.12) * 0.6, ly = -0.55 + sink * 0.4;
      if (s.m > 0.01) { lx += (cl((s.mx - cx) * 2.4, -1, 1) - lx) * s.m; ly += (cl((s.my - cy) * 2.4, -1, 0.5) - ly) * s.m; }
      var lz = 0.62, ln = Math.sqrt(lx * lx + ly * ly + lz * lz); lx /= ln; ly /= ln; lz /= ln;
      var sx = cx - lx * r * 1.5, sy = cy0 + r * 1.02, sh = 1 - sink;
      return function (px, py) {
        if (py <= hz || sink === 0) {
          var dx = (px - cx) / r, dy = (py - cy) / r, d2 = dx * dx + dy * dy;
          if (d2 < 1 && (py <= hz || sink === 0)) {
            var nz = Math.sqrt(1 - d2), lam = dx * lx + dy * ly + nz * lz;
            return lam > 0 ? 0.05 + 0.95 * Math.pow(lam, 1.15) : 0.05 + 0.07 * (1 - nz);
          }
        }
        if (py > hz) {
          var g = (py - hz) / (0.5 - hz + 0.001), ex = (px - sx) / (r * 1.7), ey = (py - sy) / (r * 0.3), e = ex * ex + ey * ey;
          return (0.34 + 0.3 * g) * (1 - 0.86 * sh * (e < 1 ? ss(1, 0.25, e) : 0));
        }
        var k = 1 - (hz - py) / (hz + 0.5);
        return (0.09 + 0.5 * k * k + 0.08 * (fbm(px * 3 + s.t * 0.03, py * 6) - 0.5)) * d(o.sky, 1);
      };
    },

    /* A field of noise that clears around one sharp point.
       resolve 0..1 opens the clearing, rings 0..1 sends rings out of the point,
       extra adds the next points. The pointer clears noise locally. */
    noise: function (s) {
      var o = s.o, tx = d(o.tx, 0.16) * s.a, ty = d(o.ty, -0.04), rs = d(o.resolve, 0.3), rg = d(o.rings, 0), pr = d(o.pr, 0.2);
      var R = 0.04 + rs * 1.7, amp = d(o.amp, 0.92), tq = Math.floor(s.t * 9);
      var show = rs > 0.07 && o.point !== false;
      if (o.point !== false && s.m > 0.3 && Math.sqrt((s.mx - tx) * (s.mx - tx) + (s.my - ty) * (s.my - ty)) < pr * 0.75) show = true;
      if (show) sigPoint(s, tx, ty, o.ps);
      var ex = d(o.extra, 0), EP = [[-0.3, 0.2], [0.26, 0.24], [-0.12, -0.27]];
      for (var e = 0; e < EP.length; e++) if (ex > e + 0.5) sigPoint(s, tx + EP[e][0] * s.a * 0.8, ty + EP[e][1], d(o.ps, 0.034) * 0.6);
      return function (px, py, x, y) {
        var nn = fbm(px * 3.1 + s.t * 0.07, py * 3.1 - s.t * 0.05);
        nn = cl((nn - 0.28) * 2.1, 0, 1) * 0.72 + hash(x + tq * 17.1, y + tq * 3.3) * 0.34;
        var dx = px - tx, dy = py - ty, dd = Math.sqrt(dx * dx + dy * dy), c = 1 - ss(R * 0.4, R, dd);
        if (s.m > 0.01) { var mx = px - s.mx, my = py - s.my; c = Math.max(c, (1 - ss(pr * 0.45, pr, Math.sqrt(mx * mx + my * my))) * s.m); }
        var v = nn * (1 - c) * amp;
        if (rg > 0) v = Math.max(v, rg * (0.5 + 0.5 * Math.cos(dd * 44 - s.t * 1.5)) * Math.exp(-dd * 3.2) * 0.95);
        return v;
      };
    },

    /* Concentric rings leaving one point. The point leans toward the pointer. */
    rings: function (s) {
      var o = s.o, tx = d(o.tx, 0) * s.a, ty = d(o.ty, 0), k = d(o.k, 40), fall = d(o.fall, 2.2), lean = d(o.lean, 0.25);
      if (s.m > 0.01) { tx += (s.mx - tx) * s.m * lean; ty += (s.my - ty) * s.m * lean; }
      if (o.point !== false) sigPoint(s, tx, ty, o.ps);
      return function (px, py) {
        var dx = px - tx, dy = py - ty, dd = Math.sqrt(dx * dx + dy * dy);
        return 0.04 + (0.5 + 0.5 * Math.cos(dd * k - s.t * 1.3)) * Math.exp(-dd * fall) * 0.96;
      };
    },

    /* A dithered gradient band, for edges between two grounds. dir 'h' or 'v'. */
    band: function (s) {
      var o = s.o, v = o.dir === 'v', a0 = d(o.from, 0), a1 = d(o.to, 1), wob = d(o.wob, 0.05), pw = d(o.pow, 1);
      return function (px, py) {
        var p = v ? py + 0.5 : px / s.a + 0.5, q = v ? px : py;
        p += wob * Math.sin(q * 7 + s.t * 0.5);
        return a0 + (a1 - a0) * Math.pow(cl(p, 0, 1), pw);
      };
    },

    /* Letters cut out of the field, lit by a moving light. Typographic, never a picture: used where a photograph is not available yet.
       text is one to three characters. */
    glyph: function (s) {
      var o = s.o, W = s.W, H = s.H, key = W + 'x' + H + o.text + (o._v || 0);
      if (o._k !== key) {
        var c = document.createElement('canvas'); c.width = W; c.height = H;
        var x = c.getContext('2d'), fs = Math.round(H * d(o.size, 0.78));
        x.fillStyle = '#000'; x.fillRect(0, 0, W, H); x.fillStyle = '#fff';
        x.font = '600 ' + fs + 'px "Instrument Sans", Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'alphabetic';
        if (x.letterSpacing !== undefined) x.letterSpacing = (-fs * 0.05) + 'px';
        var m = x.measureText(o.text || ''), asc = m.actualBoundingBoxAscent || fs * 0.72, desc = m.actualBoundingBoxDescent || 0;
        x.fillText(o.text || '', W / 2 + d(o.dx, 0) * W, H / 2 + (asc - desc) / 2);
        var dt = x.getImageData(0, 0, W, H).data, mk = new Uint8Array(W * H);
        for (var i = 0; i < mk.length; i++) mk[i] = dt[i * 4] > 127 ? 1 : 0;
        o._mask = mk; o._k = key;
      }
      var mask = o._mask, lx = Math.cos(s.t * 0.21) * 0.45 * s.a, ly = Math.sin(s.t * 0.17) * 0.22 - 0.1;
      if (s.m > 0.01) { lx += (s.mx - lx) * s.m; ly += (s.my - ly) * s.m; }
      return function (px, py, xx, yy) {
        var dx = px - lx, dy = py - ly, light = Math.exp(-(dx * dx + dy * dy) * 3.2);
        if (mask[yy * W + xx]) return 0.5 + 0.5 * light;
        return 0.05 + 0.3 * light * light + 0.07 * (fbm(px * 3 + s.t * 0.04, py * 3) - 0.5);
      };
    },

    /* A half sun on a water horizon: where the sphere comes to rest at the foot of every page. */
    horizon: function (s) {
      var o = s.o, hz = d(o.hz, 0.02), sunx = d(o.sx, 0) * s.a, sr = d(o.sr, 0.2);
      if (s.m > 0.01) sunx += (s.mx - sunx) * s.m * 0.35;
      return function (px, py) {
        var dx = px - sunx;
        if (py < hz) {
          var dy = py - hz, dd = Math.sqrt(dx * dx + dy * dy);
          if (dd < sr) return 1;
          return 0.07 + 0.5 * ss(-0.5, hz, py) * ss(-0.5, hz, py) + 0.32 * Math.exp(-(dd - sr) * 6);
        }
        var dep = py - hz, wdt = sr * (1 - dep * 1.1) + 0.02 * Math.sin(dep * 60 + s.t * 1.2);
        var stripe = Math.sin(dep * (90 + dep * 160) - s.t * 1.1);
        if (Math.abs(dx) < wdt && stripe > -0.15) return 0.95;
        return 0.16 + 0.12 * dep + 0.1 * (stripe > 0.6 ? 1 : 0) * Math.exp(-Math.abs(dx) * 2.5);
      };
    }
  };
  EK.scene = function (name, fn) { SCENES[name] = fn; };

  EK.art = function (cv, scene, opts) {
    if (!cv || !cv.getContext) return null;
    var o = Object.assign({ px: 4, fg: '#FFFFFF', bg: '#2230E8', fps: 24 }, opts || {});
    var ctx = cv.getContext('2d'), fn = SCENES[scene] || SCENES.band;
    var W = 0, H = 0, img = null, vis = false, raf = 0, last = 0, t0 = performance.now() - (o.seed || 0) * 1000;
    var ptr = { x: 0, y: 0, tx: 0, ty: 0, on: 0, want: 0 }, dead = false, idle = 0;
    cv.style.imageRendering = 'pixelated';

    function size() {
      var r = cv.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) return false;
      var px = +o.px || 4, w = Math.ceil(r.width / px), h = Math.ceil(r.height / px);
      if (w > 520) { h = Math.ceil(h * 520 / w); w = 520; }
      if (w !== W || h !== H) { W = cv.width = w; H = cv.height = h; img = ctx.createImageData(W, H); }
      return true;
    }
    function draw(now) {
      if (!img && !size()) return;
      var f = hex(o.fg), b = hex(o.bg), g = hex(o.sig || o.fg);
      ptr.x += (ptr.tx - ptr.x) * 0.18; ptr.y += (ptr.ty - ptr.y) * 0.18; ptr.on += (ptr.want - ptr.on) * 0.12;
      var s = { t: o.static ? (o.seed || 0) : (now - t0) / 1000, W: W, H: H, a: W / H, o: o, mx: ptr.x, my: ptr.y, m: ptr.on, sig: [] };
      /* calm: {dir:'h'|'v', a, b, min} quiets one side of the field so type can sit on it */
      var field = fn(s), dt = img.data, x, y, i = 0, inv = !!o.invert, cm = o.calm || null;
      for (y = 0; y < H; y++) {
        var py = (y + 0.5 - H / 2) / H, row = (y & 7) * 8;
        for (x = 0; x < W; x++, i += 4) {
          var v = field((x + 0.5 - W / 2) / H, py, x, y);
          if (cm) v *= cm.min + (1 - cm.min) * ss(cm.a, cm.b, cm.dir === 'v' ? 1 - y / H : x / W);
          var on = v > B8[row + (x & 7)];
          if (inv) on = !on;
          var c = on ? f : b;
          dt[i] = c[0]; dt[i + 1] = c[1]; dt[i + 2] = c[2]; dt[i + 3] = 255;
        }
      }
      for (var k = 0; k < s.sig.length; k++) {
        var q = s.sig[k];
        for (y = Math.max(0, q[1]); y < Math.min(H, q[1] + q[3]); y++)
          for (x = Math.max(0, q[0]); x < Math.min(W, q[0] + q[2]); x++) {
            i = (y * W + x) * 4; dt[i] = g[0]; dt[i + 1] = g[1]; dt[i + 2] = g[2]; dt[i + 3] = 255;
          }
      }
      ctx.putImageData(img, 0, 0);
    }
    /* still: no animation loop at all (static scenes, reduced motion). The art is then drawn on demand. */
    function still() { return !!o.static || RM.matches; }
    function running() { return vis && !document.hidden && !still() && !dead; }
    function loop(now) {
      raf = 0;
      if (!running()) return;
      if (now - last >= 1000 / o.fps) { last = now; draw(now); }
      raf = requestAnimationFrame(loop);
    }
    function kick() { if (!raf && running()) raf = requestAnimationFrame(loop); }
    function once() { if (size()) draw(performance.now()); }

    if ('ResizeObserver' in window) new ResizeObserver(function () { img = null; W = 0; once(); }).observe(cv);
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (es) { vis = es[0].isIntersecting; if (vis) { once(); kick(); } }, { rootMargin: '80px' }).observe(cv);
    } else { vis = true; }
    document.addEventListener('visibilitychange', kick);
    if (RM.addEventListener) RM.addEventListener('change', function () { once(); kick(); });

    if (o.pointer) {
      var host = typeof o.pointer === 'string' ? (cv.closest(o.pointer) || cv) : cv;
      var point = function (e) {
        var r = cv.getBoundingClientRect();
        ptr.tx = (e.clientX - r.left - r.width / 2) / r.height; ptr.ty = (e.clientY - r.top - r.height / 2) / r.height; ptr.want = 1;
        if (still()) { ptr.x = ptr.tx; ptr.y = ptr.ty; ptr.on = 1; once(); }
        if (o.onpoint) o.onpoint(ptr.tx, ptr.ty, e);
      };
      var away = function () { ptr.want = 0; if (still()) { ptr.on = 0; once(); } if (o.onleave) o.onleave(); };
      host.addEventListener('pointermove', point, { passive: true });
      /* touch: a tap or a drag moves the light and it stays for a moment after the finger lifts; scrolling is never blocked */
      host.addEventListener('pointerdown', function (e) { clearTimeout(idle); point(e); }, { passive: true });
      host.addEventListener('pointerup', function (e) { if (e.pointerType !== 'mouse') { clearTimeout(idle); idle = setTimeout(away, 2600); } }, { passive: true });
      host.addEventListener('pointercancel', function () { clearTimeout(idle); idle = setTimeout(away, 2600); }, { passive: true });
      host.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') away(); });
    }
    once(); kick();
    return {
      set: function (n) { Object.assign(o, n); if (!running()) once(); },
      get: function () { return o; },
      point: function (x, y, on) { ptr.tx = x; ptr.ty = y; ptr.want = on === false ? 0 : 1; if (still()) { ptr.x = x; ptr.y = y; ptr.on = ptr.want; once(); } },
      redraw: once,
      destroy: function () { dead = true; }
    };
  };

  EK.artInit = function (root) {
    (root || document).querySelectorAll('canvas[data-art]:not([data-art-on])').forEach(function (cv) {
      var ds = cv.dataset, o = {};
      if (ds.o) { try { o = JSON.parse(ds.o); } catch (e) { o = {}; } }
      if (ds.px) o.px = +ds.px; if (ds.fg) o.fg = ds.fg; if (ds.bg) o.bg = ds.bg; if (ds.sig) o.sig = ds.sig;
      if (ds.static !== undefined) o.static = true;
      if (ds.pointer !== undefined) o.pointer = ds.pointer || true;
      cv.setAttribute('data-art-on', '');
      cv._ek = EK.art(cv, ds.art, o);
    });
  };
  /* page scripts load after this file and may register scenes, so wait for them before starting declared canvases */
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { EK.artInit(); });
  else setTimeout(function () { EK.artInit(); }, 0);
})();
