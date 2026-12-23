/* Home showcase, demonstrations five to seven (WEB-03).
   Each is a short film made in the page. The page as written is the closing frame; this script plays the story that leads to it.
   Everything on screen is derived from one clock (t, in milliseconds), so pausing, replaying, seeking and resizing can never
   leave a half state. EK.timeline plays each film when it is half in view, pauses it off screen, loops it after a rest and
   never plays it with reduced motion. Every figure shown is computed here from one record, never typed in twice. */
(function () {
  'use strict';
  var EK = window.EK; if (!EK || !EK.timeline) return;
  EK.demos = EK.demos || {};
  var motion = document.documentElement.classList.contains('motion') && !(EK.reduced && EK.reduced());
  function snd(n) { if (EK.sound && EK.sound[n]) EK.sound[n](); }
  function cl(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function io(k) { return k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; }
  function money(n) { return '$' + n.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  function all(root, s) { return [].slice.call(root.querySelectorAll(s)); }
  function text(el, v) { if (el && el.textContent !== v) el.textContent = v; }
  function cls(el, name, on) { if (el && el.classList.contains(name) !== !!on) el.classList.toggle(name, !!on); }

  /* One film. o = { T, caps: [[at, text], ...] (the closing caption is the one in the page), events: [[at, soundName], ...],
     moves: [{ a, b, to: selector }], press: [[a, b]], frame: function (t, film) {} } */
  function film(panel, o) {
    var stage = panel.querySelector('.show__stage'), ui = panel.querySelector('[data-db-ui]'), cap = panel.querySelector('[data-db-cap]');
    var cur = panel.querySelector('[data-db-cur]'), bar = panel.querySelector('[data-db-bar]'), btn = panel.querySelector('[data-db-toggle]'), btnText = panel.querySelector('[data-db-toggle-text]');
    var closing = cap.textContent, marks = all(stage, '[data-at]').map(function (el) { return { el: el, at: +el.getAttribute('data-at') }; });
    var nows = all(stage, '[data-now]').map(function (el) { var p = el.getAttribute('data-now').split(' '); return { el: el, a: +p[0], b: +p[1] }; });
    var pts = null, prevT = o.T, lastTf = '', api, self = { user: false, panel: panel, stage: stage, ui: ui };
    function at(sel) { var el = ui.querySelector(sel); if (!el) return [0, 0]; var r = el.getBoundingClientRect(), u = ui.getBoundingClientRect(); return [r.left - u.left + r.width / 2, r.top - u.top + r.height / 2]; }
    function measure() { pts = (o.moves || []).map(function (m) { return at(m.to); }); pts.home = [ui.clientWidth * 0.74, ui.clientHeight + 26]; lastTf = ''; if (o.measure) o.measure(self); }
    self.at = at;
    function cursor(t) {
      if (!cur || !o.moves || !o.moves.length) return;
      if (!pts) measure();
      var first = o.moves[0].a, end = o.cursorOut || o.T, p = pts.home, i, m, k, pressed = false;
      for (i = 0; i < o.moves.length; i++) {
        m = o.moves[i];
        if (t >= m.b) p = pts[i];
        else if (t >= m.a) { var from = i ? pts[i - 1] : pts.home; k = io(cl((t - m.a) / (m.b - m.a))); p = [from[0] + (pts[i][0] - from[0]) * k, from[1] + (pts[i][1] - from[1]) * k]; break; }
      }
      (o.press || []).forEach(function (w) { if (t >= w[0] && t < w[1]) pressed = true; });
      var tf = 'translate(' + p[0].toFixed(1) + 'px,' + p[1].toFixed(1) + 'px)' + (pressed ? ' scale(.82)' : '');
      if (tf !== lastTf) { cur.style.transform = tf; lastTf = tf; }
      cur.style.opacity = t >= first - 200 && t < end ? '1' : '0';
    }
    function render(t, playing) {
      if (!self.user) {
        var c = closing, i;
        if (t < o.T) for (i = 0; i < o.caps.length; i++) if (t >= o.caps[i][0]) c = o.caps[i][1];
        text(cap, c);
        for (i = 0; i < marks.length; i++) cls(marks[i].el, 'is-on', t >= marks[i].at);
        for (i = 0; i < nows.length; i++) cls(nows[i].el, 'is-now', t >= nows[i].a && t < nows[i].b);
        o.frame(t, self);
        cursor(t);
        if (bar) bar.style.transform = 'scaleX(' + (t / o.T).toFixed(4) + ')';
        /* sounds: only while playing forward, each once as the clock passes it */
        if (playing && t > prevT && t - prevT < 400) (o.events || []).forEach(function (e) { if (e[0] > prevT && e[0] <= t) snd(e[1]); });
        prevT = t;
      }
      if (btn) {
        var label = self.user ? 'Replay the film' : playing ? 'Pause' : t >= o.T ? 'Replay' : 'Play';
        text(btnText, label); cls(btn, 'is-playing', playing && !self.user);
      }
    }
    if (motion) stage.classList.add('is-live');
    api = EK.timeline(stage, { length: o.T, loop: true, gap: 3200, delay: 500, render: render });
    self.api = api;
    if (btn) btn.addEventListener('click', function () {
      if (self.user) { self.user = false; if (o.reset) o.reset(self); api.replay(); return; }
      if (api.playing()) api.pause(); else if (api.time() >= o.T) api.replay(); else api.play();
    });
    /* positions are read when the layout changes, never per frame */
    if ('ResizeObserver' in window) new ResizeObserver(function () { pts = null; if (!api.playing()) render(api.time(), false); }).observe(ui);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { pts = null; });
    return self;
  }

  /* ---------- 05 · one order, four desks. Every figure comes from this one record. ---------- */
  (function () {
    var panel = document.getElementById('d-company'); if (!panel) return;
    var REC = { no: 1042, item: 'Oak dining table', price: 1200, boards: 6, hours: 14, store: 40 };
    function desk(q) { return { qty: String(q), boards: String(q * REC.boards), left: String(REC.store - q * REC.boards), hours: String(q * REC.hours), total: money(q * REC.price), sum: q + ' tables at ' + money(REC.price) }; }
    var A = desk(2), B = desk(3), V = {}, W = {}, D = {};
    all(panel, '[data-v]').forEach(function (el) { V[el.getAttribute('data-v')] = el; });
    all(panel, '[data-was]').forEach(function (el) { W[el.getAttribute('data-was')] = el; });
    all(panel, '[data-desk]').forEach(function (el) { D[el.getAttribute('data-desk')] = el; });
    var plus = panel.querySelector('[data-db-plus]'), pulse = panel.querySelector('[data-db-pulse]'), P = null;
    var CH = { orders: 2100, stock: 4300, projects: 6300, finance: 8300 };  /* when each desk shows the new figure */
    var HOP = [['orders', 'stock', 3600, 4300], ['stock', 'projects', 5600, 6300], ['projects', 'finance', 7600, 8300]];
    var f = film(panel, {
      T: 11000,
      caps: [[0, 'One order, seen from four desks.'], [1900, 'Sales changes it once: 2 tables become 3.'], [3600, 'Stock reserves ' + (B.boards - A.boards) + ' more boards. Nobody told it to.'], [5600, 'The workshop plans ' + B.hours + ' hours instead of ' + A.hours + '.'], [7600, 'The invoice is already right: ' + B.total + '.'], [9800, 'Changed once at one desk. Every desk already knows.']],
      events: [[2000, 'click'], [3620, 'move'], [4300, 'count'], [5620, 'move'], [6300, 'count'], [7620, 'move'], [8300, 'good']],
      moves: [{ a: 700, b: 1750, to: '[data-db-plus]' }], press: [[1950, 2250]], cursorOut: 3300,
      measure: function (s) { P = {}; ['orders', 'stock', 'projects', 'finance'].forEach(function (k) { var el = panel.querySelector('[data-db-dot="' + k + '"]'), g = panel.querySelector('.db-erp__grid'), r = el.getBoundingClientRect(), u = g.getBoundingClientRect(); P[k] = [r.left - u.left + r.width / 2, r.top - u.top + r.height / 2]; }); },
      frame: function (t) {
        var now = function (k) { return t >= CH[k] ? B : A; };
        text(V.qty, now('orders').qty); text(V.boards, now('stock').boards); text(V.left, now('stock').left);
        text(V.hours, now('projects').hours); text(V.total, now('finance').total); text(V.sum, now('finance').sum);
        text(W.qty, 'was ' + A.qty); text(W.boards, 'was ' + A.boards); text(W.hours, 'was ' + A.hours); text(W.total, 'was ' + A.total);
        cls(W.qty, 'is-on', t >= CH.orders && t < CH.orders + 3200); cls(W.boards, 'is-on', t >= CH.stock && t < CH.stock + 3200);
        cls(W.hours, 'is-on', t >= CH.projects && t < CH.projects + 3200); cls(W.total, 'is-on', t >= CH.finance && t < CH.finance + 2600);
        ['stock', 'projects', 'finance'].forEach(function (k) { cls(D[k], 'is-wait', t >= CH.orders && t < CH[k]); });
        Object.keys(CH).forEach(function (k) { cls(D[k], 'is-flash', t >= CH[k] && t < CH[k] + 900); });
        cls(plus, 'is-press', t >= 1950 && t < 2250);
        /* the change travels from desk to desk */
        if (pulse && P) {
          var on = false, p = null, i, h, k;
          for (i = 0; i < HOP.length; i++) { h = HOP[i]; if (t >= h[2] && t < h[3] + 250) { on = true; k = io(cl((t - h[2]) / (h[3] - h[2]))); p = [P[h[0]][0] + (P[h[1]][0] - P[h[0]][0]) * k, P[h[0]][1] + (P[h[1]][1] - P[h[0]][1]) * k]; } }
          pulse.style.opacity = on ? '1' : '0';
          if (p) pulse.style.transform = 'translate(' + p[0].toFixed(1) + 'px,' + p[1].toFixed(1) + 'px)';
        }
      }
    });
    EK.demos.company = f.api;
  })();

  /* ---------- 06 · the planner. Every answer is EK.planner's real answer. ---------- */
  (function () {
    var panel = document.getElementById('d-software'), PL = EK.planner; if (!panel || !PL) return;
    var O0 = { sour: 36, rolls: 96, gf: 8 }, O1 = { sour: 48, rolls: 96, gf: 8 }, STEP = { sour: 12, rolls: 24, gf: 8 }, NAME = { sour: 'sourdough loaves', rolls: 'seeded rolls', gf: 'gluten-free loaves' };
    var out = {}, slot = {}, o = { sour: O1.sour, rolls: O1.rolls, gf: O1.gf }, prevPlan = null, settle = 0;
    all(panel, '[data-pl-n]').forEach(function (el) { out[el.getAttribute('data-pl-n')] = el; });
    all(panel, '[data-pl]').forEach(function (el) { slot[el.getAttribute('data-pl')] = el; });
    var planBox = panel.querySelector('[data-pl-plan]'), note = panel.querySelector('[data-pl-note]'), live = panel.querySelector('[data-pl-live]'), plusSour = panel.querySelector('[data-db-step="1"][data-db-for="sour"]');
    function plural(n, a, b) { return n + ' ' + (n === 1 ? a : b); }
    function bar(p) {
      var span = Math.max(p.end, 7 * 60) - p.start || 1;
      return p.bakes.filter(function (k) { return k.fits; }).map(function (k) { return '<i class="' + (k.gf ? 'g' : k.sour ? 's' : 'r') + '" style="left:' + ((k.from - p.start) / span * 100).toFixed(2) + '%;width:' + (k.mins / span * 100).toFixed(2) + '%"></i>'; }).join('');
    }
    /* what the plan says, in the bakery's words. was: [key, text] pairs to show beside a changed figure */
    function view(p, why, was) {
      var w = function (k) { return was && was[k] ? ' <small class="db-was is-on">(was ' + was[k] + ')</small>' : ''; }, buys = p.order.filter(function (x) { return x.buy; });
      return {
        today: p.over ? 'Settle tomorrow\'s orders before mixing.' : p.mixBy === null ? 'Nothing to mix today.' : 'Mix sourdough for <b>' + plural(p.o.sour, 'loaf', 'loaves') + '</b>' + w('sour') + ' by <b>' + PL.hm(p.mixBy) + '</b>' + w('mixBy') + ' today.',
        oven: !p.bakes.length ? 'Nothing to bake tomorrow.' : p.over ? 'Too many trays for one morning: ' + plural(p.left, 'tray is', 'trays are') + ' left over. Reduce tomorrow\'s orders.' : 'Oven <b>' + PL.hm(p.start) + '</b> to <b>' + PL.hm(p.end) + '</b>: ' + plural(p.bakes.length, 'bake', 'bakes') + ', ' + plural(p.all, 'tray', 'trays') + '.' + w('trays'),
        bar: bar(p),
        order: p.over ? 'The order is worked out once the morning fits.' : buys.length ? 'To order: ' + buys.map(function (x) { return '<b>' + x.buy + ' kg</b> ' + x.name.toLowerCase(); }).join(', ') + '.' + w('order') : 'Nothing to order.' + w('order'),
        ruleHead: why.head, ruleText: why.text
      };
    }
    function paint(v, p) {
      ['today', 'oven', 'bar', 'order'].forEach(function (k) { if (slot[k] && slot[k]._h !== v[k]) { slot[k].innerHTML = v[k]; slot[k]._h = v[k]; } });
      text(slot.ruleHead, v.ruleHead); text(slot.ruleText, v.ruleText);
      cls(planBox, 'is-over', p.over);
    }
    function orders(q) { Object.keys(q).forEach(function (k) { text(out[k], String(q[k])); }); }
    var P0 = PL.plan(O0), P1 = PL.plan(O1), R0 = PL.reason(P0, null), R1a = PL.reason(P1, null), R1b = PL.reason(P1, P0);
    var buyText = function (p) { var b = p.order.filter(function (x) { return x.buy; }); return b.length ? b.map(function (x) { return x.buy + ' kg ' + x.name.toLowerCase(); }).join(', ') : 'nothing'; };
    var flour = P1.order[0].buy;
    var f = film(panel, {
      T: 12200,
      caps: [[0, 'Tomorrow\'s orders as they stand: ' + O0.sour + ' sourdough loaves.'], [2000, 'An order comes in. Now it is ' + O1.sour + ' loaves, and the plan recalculates.'],
        [3800, 'It knows the dough rests 18 hours: mix for ' + O1.sour + ' loaves by ' + PL.hm(P1.mixBy) + ' today.'],
        [6400, 'It knows what is in the store: ' + flour + ' kg of bread flour goes on the order.'],
        [9200, 'It knows this bakery\'s rules. Change an order and the plan changes with it.']],
      events: [[1900, 'click'], [2050, 'count'], [3800, 'move'], [6400, 'move'], [9200, 'good']],
      moves: [{ a: 600, b: 1650, to: '[data-db-step="1"][data-db-for="sour"]' }], press: [[1850, 2150]], cursorOut: 3200,
      reset: function () { o = { sour: O1.sour, rolls: O1.rolls, gf: O1.gf }; prevPlan = null; if (note) note.hidden = true; },
      frame: function (t) {
        var after = t >= 2000, p = after ? P1 : P0, why = !after ? R0 : t < 6400 ? R1a : R1b, was = null;
        if (after && t < 6400) was = { sour: String(O0.sour), trays: plural(P0.all, 'tray', 'trays') };
        else if (t >= 6400 && t < 9200) was = { order: buyText(P0) };
        orders(after ? O1 : O0); paint(view(p, why, was), p);
        cls(plusSour, 'is-press', t >= 1850 && t < 2150);
        cls(planBox, 'is-flash', t >= 2000 && t < 2900);
      }
    });
    EK.demos.software = f.api;

    /* after the film, or at any moment, the steppers are real: press one and the plan answers at once */
    function user(k, d) {
      var max = PL.MAX[k], now = o[k], to = Math.max(0, Math.min(max, now + d * STEP[k])), msg = '';
      if (!f.user) { f.user = true; f.api.pause(); prevPlan = PL.plan(o); panel.querySelector('[data-db-cur]').style.opacity = '0'; all(panel, '.is-now').forEach(function (el) { el.classList.remove('is-now'); }); }
      if (to === now) msg = d > 0 ? max + ' ' + NAME[k] + ' is the most this example takes.' : 'An order cannot go below zero.';
      var before = PL.plan(o); o[k] = to;
      var p = PL.plan(o), why = PL.reason(p, to === now ? null : before), was = {};
      if (to !== now) {
        if (k === 'sour' && !p.over && p.mixBy !== null && before.o.sour) was.sour = String(before.o.sour);
        if (!p.over && !before.over && p.mixBy !== null && before.mixBy !== null && p.mixBy !== before.mixBy) was.mixBy = PL.hm(before.mixBy);
        if (!p.over && !before.over && p.all !== before.all && before.bakes.length) was.trays = plural(before.all, 'tray', 'trays');
        if (!p.over && !before.over && buyText(p) !== buyText(before)) was.order = buyText(before);
      }
      orders(o); paint(view(p, why, was), p);
      if (note) { note.textContent = msg; note.hidden = !msg; }
      text(panel.querySelector('[data-db-cap]'), 'It knows this bakery\'s rules. Change an order and the plan changes with it.');
      f.api.pause();            /* redraws the control as "Replay the film" */
      if (to !== now) { snd(p.over ? 'bad' : 'click'); [slot.today, slot.oven, slot.order].forEach(function (el) { if (el && /db-was/.test(el.innerHTML)) { el.classList.remove('is-changed'); void el.offsetWidth; el.classList.add('is-changed'); } }); }
      clearTimeout(settle); settle = setTimeout(function () { if (f.user) paint(view(p, PL.reason(p, null), null), p); }, 6000);
      if (live) live.textContent = PL.say(p);
    }
    all(panel, '[data-db-step]').forEach(function (b) { b.addEventListener('click', function () { user(b.getAttribute('data-db-for'), +b.getAttribute('data-db-step')); }); });
  })();

  /* ---------- 07 · it uses, it produces, a person. The check is real arithmetic on the numbers shown. ---------- */
  (function () {
    var panel = document.getElementById('d-ai'); if (!panel) return;
    var INV = { supplier: 'Alder Paper Co.', qty: 2, price: 9.2, paper: 184, delivery: 12, total: 196 };
    var PO = { no: 2291, supplier: 'Alder Paper Co.', qty: 20, price: 9.2, delivery: 12 };
    PO.total = Math.round((PO.qty * PO.price + PO.delivery) * 100) / 100;
    var eq = function (a, b) { return Math.abs(a - b) < 0.005; };
    var CHK = {
      supplier: INV.supplier === PO.supplier ? [true, 'Matches the order.'] : [false, 'The order is with ' + PO.supplier + '.'],
      qty: INV.qty === PO.qty ? [true, 'Matches the order.'] : [false, 'Says ' + INV.qty + ' reams. The order says ' + PO.qty + '.'],
      price: eq(INV.price, PO.price) ? [true, 'Matches the order.'] : [false, 'The order says ' + money(PO.price) + ' a ream.'],
      total: eq(INV.paper + INV.delivery, INV.total) && eq(INV.total, PO.total) ? [true, 'Adds up, and matches the order.'] : [false, !eq(INV.paper + INV.delivery, INV.total) ? 'Does not add up: ' + money(INV.paper + INV.delivery) + '.' : 'The order total is ' + money(PO.total) + '.']
    };
    var keys = ['supplier', 'qty', 'price', 'total'], bad = keys.filter(function (k) { return !CHK[k][0]; });
    var F = {}, C = {};
    all(panel, '[data-f]').forEach(function (el) { F[el.getAttribute('data-f')] = el; });
    all(panel, '[data-c]').forEach(function (el) { C[el.getAttribute('data-c')] = el; });
    keys.forEach(function (k) { text(C[k], CHK[k][1]); cls(F[k], 'is-ok', CHK[k][0]); cls(F[k], 'is-bad', !CHK[k][0]); });
    var NAMES = { supplier: 'the supplier', qty: 'the quantity', price: 'the price', total: 'the total' };
    var sum = panel.querySelector('[data-ai-sum]'), state = panel.querySelector('[data-ai-state]'), noteBtn = panel.querySelector('[data-ai-note]'), noteText = panel.querySelector('[data-ai-notetext]'), cols = all(panel, '.db-col');
    text(sum, bad.length ? bad.length + ' of ' + keys.length + ' ' + (bad.length === 1 ? 'does' : 'do') + ' not match order ' + PO.no + ': ' + bad.map(function (k) { return NAMES[k]; }).join(', ') + '.' : 'All ' + keys.length + ' match order ' + PO.no + '.');
    text(noteText, 'Invoice says ' + INV.qty + ' reams. Order ' + PO.no + ' says ' + PO.qty + '.');
    var CK = { supplier: 5800, qty: 6400, price: 7000, total: 7600 };   /* when each check lands */
    var f = film(panel, {
      T: 13000,
      caps: [[0, 'A supplier\'s invoice arrives. Your order is already in the system.'], [2200, 'AI reads the invoice into your system, field by field.'],
        [5600, 'It checks each one against the order. One does not match.'], [8400, 'Sam sees the flag and decides what to do.'], [11400, 'AI reads and checks. Sam decides what happens next.']],
      events: [[2400, 'key'], [3200, 'key'], [4000, 'key'], [4800, 'key'], [5800, 'count'], [6400, 'bad'], [7000, 'count'], [7600, 'count'], [10000, 'click'], [10250, 'good']],
      moves: [{ a: 8800, b: 9850, to: '[data-ai-note]' }], press: [[9950, 10250]], cursorOut: 11200,
      frame: function (t) {
        keys.forEach(function (k) { cls(F[k], 'is-checked', t >= CK[k]); });
        cls(cols[1], 'is-wait', t < 2200); cls(cols[2], 'is-wait', t < 8400);
        cls(sum, 'is-on', t >= 8400);
        cls(noteBtn, 'is-press', t >= 9950 && t < 10250); cls(noteBtn, 'is-done', t >= 10250);
        cls(state, 'is-on', t >= 10250);
      }
    });
    EK.demos.ai = f.api;
  })();
})();
