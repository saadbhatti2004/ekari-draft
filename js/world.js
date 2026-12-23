/* EKARI.AI · the SIGNAL world (WEB-03).
   One fixed canvas behind the page: a small 3D scene (bodies resting on a horizon) ray-marched in a fragment shader
   at cell resolution and thresholded against an 8x8 Bayer matrix into two colours, so it is the SIGNAL dither, alive.
   Sections that carry data-world="scene" are windows onto it; every other section covers it.
   The bodies are seven spheres. A scene is only where the seven are and how strongly they melt together, so moving
   between scenes (one sphere, seven bodies, one joined system, two people, a sun on the water) is a continuous change.
   The light follows the pointer or a finger. With reduced motion nothing moves by itself; frames are drawn on demand.
   No WebGL: the canvas is removed and sections fall back to their own flat ground. */
(function () {
  'use strict';
  var EK = window.EK = window.EK || {};
  var RM = window.matchMedia('(prefers-reduced-motion: reduce)');
  var N = 7;

  var VERT = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
  var FRAG = [
    'precision highp float;',
    'uniform vec2 uRes;uniform float uT;uniform vec4 uB[7];uniform float uK;uniform vec3 uL;uniform vec2 uShift;uniform float uZoom;',
    'uniform vec3 uFg;uniform vec3 uBg;uniform vec4 uCalm;uniform float uRings;uniform vec4 uPulse;uniform float uSky;uniform float uAct;',
    'float bayer2(vec2 a){a=floor(a);return fract(a.x/2.+a.y*a.y*.75);}',
    'float bayer4(vec2 a){return bayer2(.5*a)*.25+bayer2(a);}',
    'float bayer8(vec2 a){return bayer4(.5*a)*.25+bayer2(a);}',
    'float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}',
    'float vn(vec2 p){vec2 i=floor(p),f=fract(p);vec2 u=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),u.x),u.y);}',
    'float smin(float a,float b,float k){float h=clamp(.5+.5*(b-a)/k,0.,1.);return mix(b,a,h)-k*h*(1.-h);}',
    'float map(vec3 p){float d=1e9;for(int i=0;i<7;i++){vec4 b=uB[i];if(b.w>.001)d=smin(d,length(p-b.xyz)-b.w,uK);}return d;}',
    'vec3 nrm(vec3 p){vec2 e=vec2(.004,-.004);return normalize(e.xyy*map(p+e.xyy)+e.yyx*map(p+e.yyx)+e.yxy*map(p+e.yxy)+e.xxx*map(p+e.xxx));}',
    'float shadow(vec3 ro,vec3 rd){float r=1.,t=.06;for(int i=0;i<22;i++){float h=map(ro+rd*t);r=min(r,7.*h/t);t+=clamp(h,.05,.5);if(r<.02||t>9.)break;}return clamp(r,0.,1.);}',
    'void main(){',
    '  vec2 uv=(gl_FragCoord.xy-.5*uRes)/uRes.y;uv-=uShift;',
    '  vec3 ro=vec3(0.,.62,7.2);vec3 ta=vec3(0.,.98,0.);vec3 f=normalize(ta-ro);vec3 r=normalize(cross(f,vec3(0.,1.,0.)));vec3 u=cross(r,f);',
    '  vec3 rd=normalize(f*uZoom+uv.x*r+uv.y*u);',
    '  float t=0.;float hit=0.;for(int i=0;i<56;i++){vec3 p=ro+rd*t;float d=map(p);if(d<.004){hit=1.;break;}t+=d;if(t>16.)break;}',
    '  float tg=rd.y<0.?-ro.y/rd.y:1e9;float v;',
    '  if(hit>.5&&t<tg){vec3 p=ro+rd*t;vec3 n=nrm(p);float lam=dot(n,uL);float rim=1.-max(dot(n,-rd),0.);',
    '    v=lam>0.?.05+.95*pow(lam,1.15):.05+.07*rim;',
    '  }else if(tg<60.){vec3 p=ro+rd*tg;float g=clamp(-rd.y*3.4,0.,1.);float sh=shadow(p+vec3(0.,.01,0.),uL);',
    '    v=(.34+.3*g)*(.14+.86*sh);',
    '    float dd=length(p.xz-uB[0].xz);',
    '    if(uRings>.001)v=max(v,uRings*(.5+.5*cos(dd*5.2-uT*1.3))*exp(-dd*.42)*.95);',
    '    if(uPulse.w>.001){float pr=(uT-uPulse.z)*3.2;float dp=length(p.xz-uPulse.xy);v=max(v,uPulse.w*exp(-pow((dp-pr)*2.6,2.))*exp(-pr*.32));}',
    '  }else{float k=1.-clamp(rd.y*2.3,0.,1.);v=(.09+.5*k*k+.08*(vn(vec2(uv.x*3.+uT*.03,uv.y*6.))-.5))*uSky;}',
    '  vec2 q=gl_FragCoord.xy/uRes;float m=uCalm.w>.5?q.y:q.x;',
    '  v*=uCalm.z+(1.-uCalm.z)*smoothstep(uCalm.x,uCalm.y,m);',
    '  float th=bayer8(gl_FragCoord.xy)+.0078;',
    '  gl_FragColor=vec4(v>th?uFg:uBg,1.);',
    '}'
  ].join('\n');

  function hex(h) { h = String(h).replace('#', ''); var n = parseInt(h, 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; }
  function lerp(a, b, k) { return a + (b - a) * k; }

  /* Scenes. bodies(i, a, narrow) returns [x, y, z, radius] for body i; a is the canvas aspect.
     shift moves the whole view (in screen heights: +x right, +y up). calm quiets one side so type can sit on it:
     [from, to, floor, dir] with dir 0 = left to right across the width, 1 = bottom to top. */
  var SCENES = {
    sphere: function (a, nw) {
      return { k: 0.03, zoom: nw ? 1.02 : 2.05, shift: nw ? [0.03, 0.2] : [0.3 * a, -0.02], calm: nw ? [0.5, 0.58, 0, 1] : [0.5, 0.64, 0, 0], rings: 0, sky: 1, half: 1,
        body: function () { return [0, 1, 0, 1]; } };
    },
    /* seven bodies. Wide: a row, pitched so that each body sits over one of seven equal columns (12.5 percent of the width each).
       Narrow: a ring that turns to bring the lit body to the front. */
    seven: function (a, nw) {
      if (nw) {
        return { k: 0.03, zoom: 1.0, shift: [0, 0.21], calm: [0.52, 0.6, 0, 1], rings: 0, sky: 0.45,
          body: function (i, act) { var turn = (act < 0 ? 3 : act), an = (i - turn) / 7 * Math.PI * 2 + Math.PI / 2, on = i === act, r = on ? 0.46 : 0.33; return [Math.cos(an) * 1.18, r + (on ? 0.12 : 0), Math.sin(an) * 1.18, r]; } };
      }
      var sp = 0.8, r = 0.3, zoom = 0.125 * a * 7.2 / sp;
      return { k: 0.03, zoom: zoom, shift: [0, 0.33 - 0.5 + 0.1366 * zoom], calm: [0.275, 0.315, 0, 1], rings: 0, sky: 0.3,
        body: function (i, act) { var on = i === act, rr = on ? r * 1.42 : r; return [(i - 3) * sp, rr + (on ? 0.16 : 0), 0, rr]; } };
    },
    joined: function (a, nw) {
      var P = [[0, 0.95, 0, 0.62], [-0.78, 0.55, 0.1, 0.5], [0.78, 0.55, 0.1, 0.5], [-0.42, 1.5, -0.1, 0.42], [0.42, 1.5, -0.1, 0.42], [-1.3, 0.34, 0.3, 0.32], [1.3, 0.34, 0.3, 0.32]];
      return { k: 0.42, zoom: nw ? 0.98 : 2.15, shift: nw ? [0, 0.2] : [0.3 * a, -0.04], calm: nw ? [0.5, 0.58, 0, 1] : [0.5, 0.64, 0, 0], rings: 0.5, sky: 0.9, half: 1.7,
        body: function (i) { return P[i]; } };
    },
    pair: function (a, nw) {
      return { k: 0.05, zoom: nw ? 0.96 : 2.2, shift: nw ? [0, 0.2] : [0.28 * a, -0.02], calm: nw ? [0.5, 0.58, 0, 1] : [0.5, 0.64, 0, 0], rings: 0, sky: 1, half: 1.55,
        body: function (i) { return i < 4 ? [-0.72, 0.78, 0.15, 0.78] : [0.9, 0.6, -0.1, 0.6]; } };
    },
    /* the sphere has set: half below the horizon, rings leaving it across the water */
    sun: function (a, nw) {
      return { k: 0.03, zoom: nw ? 0.9 : 1.7, shift: [0, nw ? 0.1 : -0.06], calm: [0, 0, 1, 0], rings: 0.9, sky: 1,
        body: function () { return [0, 0.16, 0, 1.25]; } };
    },
    centre: function (a, nw) {
      return { k: 0.03, zoom: nw ? 1.0 : 2.0, shift: [0, nw ? 0.16 : 0.02], calm: [0, 0, 1, 0], rings: 0.35, sky: 1,
        body: function () { return [0, 1, 0, 1]; } };
    }
  };

  var cv, gl, U = {}, ok = false, raf = 0, last = 0, t0 = performance.now();
  var cur = null, target = 'sphere', opts = {}, act = -1, sink = 0, dim = 0;
  var st = { b: [], k: 0.03, zoom: 2, sx: 0, sy: 0, calm: [0, 0, 1, 0], rings: 0, sky: 1, fg: hex('#FFFFFF'), bg: hex('#2230E8'), lx: 0.4, ly: 0.55 };
  var ptr = { x: 0, y: 0, tx: 0, ty: 0, on: 0, want: 0 }, pulse = [0, 0, -99, 0], visible = false, snap = true, idle = 0;
  for (var i = 0; i < N; i++) st.b.push([0, 1, 0, 1]);

  function narrow() { return window.innerWidth < 900; }
  function size() {
    var w = window.innerWidth, h = window.innerHeight, cell = w < 700 ? 4 : 5;
    var cw = Math.ceil(w / cell), ch = Math.ceil(h / cell);
    if (cw > 520) { ch = Math.ceil(ch * 520 / cw); cw = 520; }
    if (cv.width !== cw || cv.height !== ch) { cv.width = cw; cv.height = ch; gl.viewport(0, 0, cw, ch); }
  }
  var fitTop = -1, fitRight = -1, fitOn = false;
  function sceneNow() {
    var a = cv.width / cv.height, s = (SCENES[target] || SCENES.sphere)(a, narrow());
    if (fitOn && narrow()) {
      /* place the horizon just above that element and size the bodies to the room that is left under the navigation */
      var H = window.innerHeight, ca = 1 - (Math.max(0, fitTop) - 36) / H, g = ca + 0.07, z = Math.min(s.zoom, Math.max(0.45, (1 - 84 / H - g) * 7.2 / 2.25));
      s.zoom = z; s.calm = [ca, ca + 0.05, 0, 1]; s.shift = [s.shift[0], g - 0.5 + 0.1366 * z];
    } else if (fitRight > 0 && s.half && !narrow()) {
      /* wide: stand the bodies just to the right of that element, whatever the width, and quiet everything under it */
      var W = window.innerWidth, Hh = window.innerHeight, room = W - fitRight - 28, hp = s.zoom * Hh / 7.2 * s.half;
      if (hp * 1.8 > room) { s.zoom = Math.max(0.8, room / 1.8 * 7.2 / Hh / s.half); hp = s.zoom * Hh / 7.2 * s.half; }
      var cx = Math.min(fitRight + 28 + hp, W - hp * 0.8);
      s.shift = [(cx - W / 2) / Hh, s.shift[1]]; s.calm = [(fitRight + 6) / W, (fitRight + 64) / W, 0, 0];
    }
    return s;
  }

  function frame(now) {
    raf = 0;
    if (!ok) return;
    var dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now;
    var s = sceneNow(), e = snap ? 1 : 1 - Math.exp(-dt * 4.2), i, k;
    for (i = 0; i < N; i++) {
      var tb = s.body(i, act).slice(); tb[1] -= sink * tb[3] * 1.55;
      var ei = snap ? 1 : 1 - Math.exp(-dt * (5.4 - i * 0.42));
      for (k = 0; k < 4; k++) st.b[i][k] = lerp(st.b[i][k], tb[k], ei);
    }
    st.k = lerp(st.k, s.k, e); st.zoom = lerp(st.zoom, s.zoom, e); st.sx = lerp(st.sx, s.shift[0], e); st.sy = lerp(st.sy, s.shift[1], e);
    for (k = 0; k < 4; k++) st.calm[k] = k === 3 ? s.calm[3] : lerp(st.calm[k], s.calm[k], e);
    st.rings = lerp(st.rings, s.rings, e); st.sky = lerp(st.sky, s.sky * (1 - dim), e);
    var fg = hex(opts.fg || '#FFFFFF'), bg = hex(opts.bg || '#2230E8');
    for (k = 0; k < 3; k++) { st.fg[k] = lerp(st.fg[k], fg[k], e); st.bg[k] = lerp(st.bg[k], bg[k], e); }
    ptr.x += (ptr.tx - ptr.x) * (snap ? 1 : 0.16); ptr.y += (ptr.ty - ptr.y) * (snap ? 1 : 0.16); ptr.on += (ptr.want - ptr.on) * (snap ? 1 : 0.1);
    var t = (now - t0) / 1000, still = RM.matches;
    /* light: drifts by itself, or leans toward the pointer (measured from where the bodies sit on screen) */
    var lx = still ? 0.42 : Math.cos(t * 0.12) * 0.6, ly = 0.55;
    if (ptr.on > 0.01) {
      var px = Math.max(-1, Math.min(1, (ptr.x - st.sx) * 2.4)), py = Math.max(-0.5, Math.min(1, (ptr.y - st.sy - 0.06) * 2.4));
      lx += (px - lx) * ptr.on; ly += (py - ly) * ptr.on;
    }
    st.lx = lx; st.ly = ly;
    var lz = 0.62, ln = Math.sqrt(lx * lx + ly * ly + lz * lz);
    var flat = []; for (i = 0; i < N; i++) flat.push(st.b[i][0], st.b[i][1], st.b[i][2], st.b[i][3]);
    gl.uniform2f(U.uRes, cv.width, cv.height); gl.uniform1f(U.uT, still ? 4 : t); gl.uniform4fv(U.uB, new Float32Array(flat));
    gl.uniform1f(U.uK, st.k); gl.uniform3f(U.uL, lx / ln, ly / ln, lz / ln); gl.uniform2f(U.uShift, st.sx, st.sy); gl.uniform1f(U.uZoom, st.zoom);
    gl.uniform3f(U.uFg, st.fg[0], st.fg[1], st.fg[2]); gl.uniform3f(U.uBg, st.bg[0], st.bg[1], st.bg[2]);
    gl.uniform4f(U.uCalm, st.calm[0], st.calm[1], st.calm[2], st.calm[3]); gl.uniform1f(U.uRings, st.rings); gl.uniform1f(U.uSky, st.sky); gl.uniform1f(U.uAct, 0);
    gl.uniform4f(U.uPulse, pulse[0], pulse[1], pulse[2], pulse[3]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    snap = false;
    if (running()) raf = requestAnimationFrame(frame);
  }
  function running() { return ok && visible && !document.hidden && !RM.matches; }
  function kick() { if (ok && !raf && (running() || RM.matches) && visible) raf = requestAnimationFrame(frame); }
  function once() { if (ok && !raf) { if (RM.matches) snap = true; raf = requestAnimationFrame(frame); } }

  /* which window is the visitor looking through */
  var wins = [], tick = false, fitSel = null;
  function pick() {
    tick = false;
    var mid = window.innerHeight * 0.5, best = null, bd = 1e9, any = false;
    for (var i = 0; i < wins.length; i++) {
      var r = wins[i].getBoundingClientRect();
      if (r.bottom <= 0 || r.top >= window.innerHeight) continue;
      any = true;
      var d = r.top <= mid && r.bottom >= mid ? 0 : Math.min(Math.abs(r.top - mid), Math.abs(r.bottom - mid));
      if (d < bd) { bd = d; best = wins[i]; }
    }
    var was = visible; visible = any;
    cv.style.visibility = any ? 'visible' : 'hidden';
    if (best && best !== cur) {
      cur = best; target = best.getAttribute('data-world') || 'sphere';
      opts = { fg: best.getAttribute('data-world-fg') || '#FFFFFF', bg: best.getAttribute('data-world-bg') || '#2230E8' };
      act = -1; fitSel = best.getAttribute('data-world-fit');
      if (EK.onworld) EK.onworld(target, best);
    }
    if (cur) {
      var fe = fitSel ? cur.querySelector(fitSel) : null; fitOn = !!fe; fitTop = fe ? fe.getBoundingClientRect().top : -1; fitRight = fe ? fe.getBoundingClientRect().right : -1; /* measured against the screen, so the artwork retreats above the words as they scroll up */
      /* a window can ask for the bodies to sink as it scrolls away (the opening does) */
      var rr = cur.getBoundingClientRect(), sk = cur.getAttribute('data-world-sink');
      sink = sk ? Math.max(0, Math.min(1, -rr.top / (rr.height * 0.9))) * parseFloat(sk) : 0;
    }
    if (any && (!was || RM.matches)) { if (!was) snap = !was && !cur ? true : snap; kick(); once(); }
    if (any) kick();
  }
  function onScroll() { if (!tick) { tick = true; requestAnimationFrame(pick); } }

  function init() {
    wins = [].slice.call(document.querySelectorAll('[data-world]'));
    if (!wins.length) return;
    cv = document.createElement('canvas'); cv.className = 'world'; cv.setAttribute('aria-hidden', 'true');
    try { gl = cv.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power' }) || cv.getContext('experimental-webgl'); } catch (e) { gl = null; }
    if (!gl) { document.documentElement.classList.add('no-world'); return; }
    function sh(type, src) { var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; }
    try {
      var pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(pr);
      if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
      gl.useProgram(pr);
      var buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      var loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
      ['uRes', 'uT', 'uB', 'uK', 'uL', 'uShift', 'uZoom', 'uFg', 'uBg', 'uCalm', 'uRings', 'uPulse', 'uSky', 'uAct'].forEach(function (n) { U[n] = gl.getUniformLocation(pr, n); });
    } catch (e) { document.documentElement.classList.add('no-world'); if (window.console) console.warn('SIGNAL world unavailable', e.message); return; }
    document.body.insertBefore(cv, document.body.firstChild);
    document.documentElement.classList.add('has-world');
    ok = true; size(); pick();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', function () { size(); snap = RM.matches; pick(); once(); });
    document.addEventListener('visibilitychange', kick);
    if (RM.addEventListener) RM.addEventListener('change', function () { snap = true; once(); kick(); });
    cv.addEventListener('webglcontextlost', function (e) { e.preventDefault(); ok = false; });
    var point = function (e) {
      var h = window.innerHeight;
      ptr.tx = (e.clientX - window.innerWidth / 2) / h; ptr.ty = -(e.clientY - h / 2) / h; ptr.want = 1;
      if (RM.matches) { ptr.x = ptr.tx; ptr.y = ptr.ty; ptr.on = 1; once(); }
      if (EK.onlight && visible) EK.onlight(ptr.tx, ptr.ty, e);
    };
    var away = function () { ptr.want = 0; if (RM.matches) { ptr.on = 0; once(); } };
    window.addEventListener('pointermove', point, { passive: true });
    window.addEventListener('pointerdown', function (e) {
      clearTimeout(idle); point(e);
      if (visible && cur && !e.target.closest('a,button,input,textarea,select,summary,label')) { var r = cur.getBoundingClientRect(); if (e.clientY >= r.top && e.clientY <= r.bottom) api.pulse(); }
    }, { passive: true });
    window.addEventListener('pointerup', function (e) { if (e.pointerType !== 'mouse') { clearTimeout(idle); idle = setTimeout(away, 2600); } }, { passive: true });
    document.documentElement.addEventListener('pointerleave', away);
    kick();
  }

  var api = EK.world = {
    /* light one of the seven bodies (-1 for none) */
    active: function (i) { act = i; if (RM.matches) { snap = true; once(); } },
    /* a ring leaves the bodies across the ground */
    pulse: function () { if (!ok) return; pulse = [st.b[0][0], st.b[0][2], (performance.now() - t0) / 1000, 1]; if (RM.matches) return; if (EK.onpulse) EK.onpulse(); },
    dim: function (v) { dim = v; },
    scene: function () { return target; },
    ok: function () { return ok; },
    light: function () { return [st.lx, st.ly]; },
    refresh: function () { wins = [].slice.call(document.querySelectorAll('[data-world]')); pick(); }
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
