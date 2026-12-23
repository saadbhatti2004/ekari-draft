/* EKARI.AI · sound (WEB-03). An original, synthesised sound identity: nothing is recorded and no file is loaded.
   Idea: the picture is made of square cells, so the sound is made of steps. Pitches never slide; they jump between
   notes of one scale (E minor pentatonic with the ninth), so any two sounds agree with each other.
   The name gives the motif: E, then A. Timbre is sine tones and bell partials, with a slow pad underneath.
   Sound is OFF until the visitor chooses it (the gate, or the control in the navigation). The choice is remembered
   for the session. Everything on the site works in silence. */
(function () {
  'use strict';
  var EK = window.EK = window.EK || {};
  var AC = window.AudioContext || window.webkitAudioContext;
  var ctx = null, master = null, verb = null, padBus = null, padLP = null, on = false, padTimer = 0, dustTimer = 0, chordI = 0, lastStep = 0, lastLight = 0, lastTick = 0;
  var KEY = 'ek-sound';
  /* E minor pentatonic + F sharp, two octaves from E3 */
  var E2 = 82.407;
  function note(semi) { return E2 * Math.pow(2, semi / 12); }
  var SCALE = [0, 3, 5, 7, 10, 12, 14, 15, 17, 19, 22, 24]; /* E G A B D E F# G A B D E, in semitones above E2 */
  function deg(i, oct) { var n = SCALE.length; i = ((i % n) + n) % n; return note(SCALE[i] + 12 * (oct || 0)); }
  /* the pad: four chords, each voiced as six notes (semitones above E1) */
  var CHORDS = [
    [0, 12, 15, 19, 22, 26],   /* E minor 9  */
    [-4, 8, 12, 15, 19, 22],   /* C major 9  */
    [-7, 5, 8, 12, 15, 19],    /* A minor 9  */
    [-2, 10, 14, 17, 21, 24]   /* D 6/9      */
  ];

  function stored() { try { return sessionStorage.getItem(KEY); } catch (e) { return null; } }
  function store(v) { try { sessionStorage.setItem(KEY, v); } catch (e) {} }

  function build() {
    if (ctx || !AC) return !!ctx;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = 0;
    var comp = ctx.createDynamicsCompressor(); comp.threshold.value = -18; comp.ratio.value = 3; comp.attack.value = 0.01; comp.release.value = 0.3;
    master.connect(comp); comp.connect(ctx.destination);
    /* a small room: noise with an exponential tail, made once */
    var len = Math.floor(ctx.sampleRate * 2.4), ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (var c = 0; c < 2; c++) { var d = ir.getChannelData(c); for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2); }
    verb = ctx.createConvolver(); verb.buffer = ir;
    var wet = ctx.createGain(); wet.gain.value = 0.32; verb.connect(wet); wet.connect(master);
    padLP = ctx.createBiquadFilter(); padLP.type = 'lowpass'; padLP.frequency.value = 620; padLP.Q.value = 0.4;
    padBus = ctx.createGain(); padBus.gain.value = 0.9; padBus.connect(padLP); padLP.connect(master); padLP.connect(verb);
    return true;
  }
  function out(dry, wetAmt) { var g = ctx.createGain(); g.connect(master); if (wetAmt) { var w = ctx.createGain(); w.gain.value = wetAmt; g.connect(w); w.connect(verb); } if (dry !== undefined) g.gain.value = dry; return g; }

  /* one stepped tone: holds each frequency in turn, then fades. steps = [[freq, seconds], ...] */
  function stepped(steps, vol, type, wetAmt, tail) {
    if (!on || !ctx) return;
    var t = ctx.currentTime + 0.005, o = ctx.createOscillator(), g = ctx.createGain(), dst = out(1, wetAmt || 0.25), total = 0;
    o.type = type || 'sine';
    for (var i = 0; i < steps.length; i++) { o.frequency.setValueAtTime(steps[i][0], t + total); total += steps[i][1]; }
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.006);
    g.gain.setValueAtTime(vol, t + total); g.gain.exponentialRampToValueAtTime(0.0001, t + total + (tail || 0.16));
    o.connect(g); g.connect(dst); o.start(t); o.stop(t + total + (tail || 0.16) + 0.02);
  }
  /* a bell: three sine partials with their own decays */
  function bell(f, vol, when) {
    if (!on || !ctx) return;
    var t = ctx.currentTime + 0.005 + (when || 0), dst = out(1, 0.5);
    [[1, 1, 1.7], [2.76, 0.42, 0.62], [5.4, 0.2, 0.28]].forEach(function (p) {
      var o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.value = f * p[0];
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol * p[1], t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + p[2]);
      o.connect(g); g.connect(dst); o.start(t); o.stop(t + p[2] + 0.05);
    });
  }
  /* filtered noise that moves between two cut-off points: air, wipes */
  function air(f0, f1, dur, vol, type) {
    if (!on || !ctx) return;
    var t = ctx.currentTime + 0.005, n = Math.floor(ctx.sampleRate * dur), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
    /* stepped noise: each value is held for a few samples, so it has grain like the dither */
    var hold = 6, v = 0; for (var i = 0; i < n; i++) { if (i % hold === 0) v = Math.random() * 2 - 1; d[i] = v; }
    var s = ctx.createBufferSource(); s.buffer = b;
    var f = ctx.createBiquadFilter(); f.type = type || 'bandpass'; f.Q.value = 0.9; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    var g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + dur * 0.3); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(out(1, 0.35)); s.start(t);
  }

  /* the pad: six notes enter one after another, each a slightly detuned pair with a slow tremor */
  function chord() {
    if (!on || !ctx) return;
    var c = CHORDS[chordI % CHORDS.length], t = ctx.currentTime + 0.05, hold = 8.4; chordI++;
    c.forEach(function (semi, i) {
      var f = E2 / 2 * Math.pow(2, semi / 12), at = t + i * 0.11, g = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain();
      var vol = i === 0 ? 0.05 : 0.026;
      g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vol, at + 2.6); g.gain.setValueAtTime(vol, at + hold - 3.2); g.gain.linearRampToValueAtTime(0, at + hold);
      lfo.frequency.value = 0.18 + i * 0.05; lg.gain.value = vol * 0.35; lfo.connect(lg); lg.connect(g.gain);
      [-3, 3].forEach(function (cents) { var o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f; o.detune.value = cents; o.connect(g); o.start(at); o.stop(at + hold + 0.1); });
      lfo.start(at); lfo.stop(at + hold + 0.1); g.connect(padBus);
    });
  }
  /* signal dust: now and then one very quiet high note, always on the half-second grid */
  function dust() {
    if (!on || !ctx || document.hidden) return;
    if (Math.random() < 0.55) { var f = deg([0, 2, 3, 5, 7][Math.floor(Math.random() * 5)], 3 + (Math.random() < 0.3 ? 1 : 0)); stepped([[f, 0.03], [f * 1.5, 0.025]], 0.012, 'sine', 0.9, 0.5); }
  }
  function startPad() { stopPad(); chord(); padTimer = setInterval(chord, 5600); dustTimer = setInterval(dust, 1500); }
  function stopPad() { clearInterval(padTimer); clearInterval(dustTimer); }

  function fade(to, secs) { if (!ctx) return; var t = ctx.currentTime; master.gain.cancelScheduledValues(t); master.gain.setValueAtTime(master.gain.value, t); master.gain.linearRampToValueAtTime(to, t + secs); }
  function sync() {
    document.documentElement.classList.toggle('sound-on', on);
    [].forEach.call(document.querySelectorAll('[data-sound-toggle]'), function (b) { b.setAttribute('aria-pressed', on ? 'true' : 'false'); var l = b.querySelector('[data-sound-text]'); if (l) l.textContent = on ? 'Sound on' : 'Sound off'; });
  }

  var S = EK.sound = {
    supported: !!AC,
    isOn: function () { return on; },
    /* must be called from a click or key press the first time */
    enable: function (quiet) {
      if (!AC) return false;
      build(); if (ctx.state === 'suspended') ctx.resume();
      on = true; store('on'); fade(0.9, 0.6); startPad(); sync();
      if (!quiet) S.enter();
      return true;
    },
    disable: function () { on = false; store('off'); if (ctx) { fade(0, 0.25); stopPad(); } sync(); },
    toggle: function () { if (on) S.disable(); else S.enable(); return on; },

    /* hover: two steps, a fourth apart (E to A). i picks the pitch, so a row of links plays a small scale */
    tick: function (i) { var now = performance.now(); if (now - lastTick < 55) return; lastTick = now; var f = deg(i || 0, 3); stepped([[f, 0.028], [f * 4 / 3, 0.04]], 0.035, 'sine', 0.3, 0.12); },
    /* press: a bell on E or B with a breath of air */
    select: function (i) { bell(deg((i || 0) % 2 ? 3 : 0, 3), 0.085); air(1800, 600, 0.22, 0.012, 'highpass'); },
    /* open and close: three steps up, three steps down */
    open: function () { stepped([[deg(0, 2), 0.05], [deg(2, 2), 0.05], [deg(3, 2), 0.07]], 0.05, 'triangle', 0.4, 0.3); },
    close: function () { stepped([[deg(3, 2), 0.05], [deg(2, 2), 0.05], [deg(0, 2), 0.07]], 0.045, 'triangle', 0.4, 0.3); },
    /* a new chapter comes into view: one low step, pitched by where you are */
    step: function (i) { var now = performance.now(); if (now - lastStep < 380) return; lastStep = now; var f = deg(i || 0, 1); stepped([[f, 0.05], [f * 1.5, 0.09]], 0.06, 'sine', 0.6, 0.5); },
    /* the screen fills, or clears, cell by cell */
    wipe: function (dir) { if (dir < 0) air(2600, 420, 0.5, 0.05); else air(380, 2800, 0.48, 0.05); stepped([[deg(0, 0), 0.12], [deg(dir < 0 ? 0 : 3, 0), 0.2]], 0.07, 'sine', 0.3, 0.4); },
    /* the gate opens: the chord arrives one bell at a time */
    enter: function () { [0, 3, 5, 6, 8].forEach(function (d, i) { bell(deg(d, 2 + (i > 2 ? 1 : 0)), 0.06, i * 0.085); }); air(300, 3200, 0.9, 0.03); },
    /* the light on the sphere moved to a new cell: one soft step, pitched by how far across */
    light: function (x) { var now = performance.now(); if (now - lastLight < 130) return; lastLight = now; var i = Math.max(0, Math.min(11, Math.round((x + 0.9) / 1.8 * 11))); stepped([[deg(i, 2), 0.05]], 0.022, 'sine', 0.8, 0.5); },
    /* a ring leaves the sphere */
    pulse: function () { bell(deg(0, 2), 0.07); stepped([[deg(0, 0), 0.3]], 0.08, 'sine', 0.5, 0.8); },
    /* small mechanical sounds for the demonstrations */
    key: function () { stepped([[deg(7, 3) + Math.random() * 40, 0.012]], 0.014, 'square', 0.05, 0.03); },
    click: function () { stepped([[deg(5, 2), 0.018], [deg(0, 2), 0.02]], 0.035, 'triangle', 0.15, 0.06); },
    move: function () { stepped([[deg(3, 3), 0.03], [deg(5, 3), 0.03], [deg(7, 3), 0.05]], 0.026, 'sine', 0.5, 0.25); },
    good: function () { [0, 3, 5].forEach(function (d, i) { bell(deg(d, 3), 0.07, i * 0.09); }); },
    bad: function () { stepped([[deg(2, 1), 0.09], [deg(1, 1) * 0.944, 0.16]], 0.06, 'triangle', 0.3, 0.3); },
    count: function (i) { stepped([[deg(i, 3), 0.014]], 0.012, 'square', 0.05, 0.03); },
    /* scrolling opens the pad's filter a little, so the room brightens while you move */
    motion: function (v) { if (!on || !ctx) return; var f = 620 + Math.min(1, v) * 1500, t = ctx.currentTime; padLP.frequency.cancelScheduledValues(t); padLP.frequency.setTargetAtTime(f, t, 0.25); }
  };

  /* remembered from an earlier page in this session: come back on as soon as the browser allows it */
  function restore() {
    if (stored() !== 'on' || !AC) { sync(); return; }
    build(); on = true; sync();
    var go = function () { if (!on) return; if (ctx.state === 'suspended') ctx.resume(); fade(0.9, 0.8); startPad(); window.removeEventListener('pointerdown', go); window.removeEventListener('keydown', go); };
    if (ctx.state === 'running') go(); else { ctx.resume().then(function () { if (ctx.state === 'running') go(); }, function () {}); window.addEventListener('pointerdown', go); window.addEventListener('keydown', go); }
  }
  document.addEventListener('visibilitychange', function () { if (!ctx || !on) return; if (document.hidden) fade(0, 0.3); else fade(0.9, 0.6); });
  window.addEventListener('pagehide', function () { if (ctx && on) fade(0, 0.1); });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', restore); else restore();
})();
