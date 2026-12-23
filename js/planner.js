/* The bakery planner: one invented bakery's own rules, as real arithmetic.
   Shared by the homepage and by What we build, so the two can never disagree.
   EK.planner.plan(orders) works a morning out. EK.planner.mount(root, kind) runs a planner on the page.
   Also loads in node (module.exports) so the plan written into the pages for scripts-off can be regenerated. */
(function () {
  'use strict';

  var CAP = 6, USUAL = 5 * 60, OUT = 7 * 60, EARLIEST = 4 * 60, GAP = 5, REST = 18 * 60;
  var STORE = { flour: 25, blend: 3, seeds: 1.5 };
  var MAX = { sour: 144, rolls: 360, gf: 56 };
  var NAME = { sour: 'sourdough loaves', rolls: 'seeded rolls', gf: 'gluten-free loaves' };
  var RULES = {
    r1: 'Sourdough rests for 18 hours, so tomorrow\'s loaves are mixed today.',
    r2: 'Gluten-free bakes first and alone, before any wheat flour is in the oven.',
    r3: 'The oven takes six trays at a time.',
    r4: 'Everything is out by 07:00, ready for opening at 07:30.',
    r5: 'Flour is ordered only when tomorrow needs more than is in the store.'
  };

  function hm(m) { m = ((Math.round(m) % 1440) + 1440) % 1440; var h = Math.floor(m / 60), mm = m % 60; return (h < 10 ? '0' : '') + h + ':' + (mm < 10 ? '0' : '') + mm; }
  function kg(n) { return (Math.round(n * 10) / 10).toFixed(1).replace(/\.0$/, '') + ' kg'; }
  function plural(n, one, many) { return n + ' ' + (n === 1 ? one : many); }
  function dur(m) { var h = Math.floor(m / 60), r = m % 60; return (h ? h + ' h' : '') + (h && r ? ' ' : '') + (r || !h ? r + ' min' : ''); }

  /* Whatever is typed becomes a whole number the bakery could be asked for. why says when it had to be changed. */
  function clean(raw, max) {
    var s = String(raw === undefined || raw === null ? '' : raw).trim();
    if (s === '') return { v: 0 };
    var n = Number(s);
    if (!isFinite(n)) return { v: 0 };
    if (n < 0) return { v: 0, why: 'neg' };
    n = Math.floor(n);
    if (n > max) return { v: max, why: 'max' };
    return { v: n };
  }

  function plan(o) {
    o = { sour: o.sour | 0, rolls: o.rolls | 0, gf: o.gf | 0 };
    var t = { sour: Math.ceil(o.sour / 12), rolls: Math.ceil(o.rolls / 24), gf: Math.ceil(o.gf / 8) }, bakes = [], g = t.gf, s = t.sour, r = t.rolls;
    /* rule 2: gluten-free goes first and alone. rule 3: six trays at a time. */
    while (g > 0) { var n = Math.min(CAP, g); g -= n; bakes.push({ gf: n, sour: 0, rolls: 0, mins: 40 }); }
    while (s > 0 || r > 0) { var a = Math.min(CAP, s); s -= a; var b = Math.min(CAP - a, r); r -= b; bakes.push({ gf: 0, sour: a, rolls: b, mins: a > 0 ? 45 : 20 }); }
    var total = 0; bakes.forEach(function (k, i) { total += k.mins + (i ? GAP : 0); });
    /* rule 4: everything out by 07:00. The usual start is 05:00; a bigger morning starts earlier, but never before 04:00. */
    var start = Math.min(USUAL, OUT - total), over = start < EARLIEST;
    if (over) start = EARLIEST;
    var at = start, firstSour = null, fit = 0, left = 0, end = start;
    bakes.forEach(function (k) {
      k.from = at; k.to = at + k.mins; k.fits = k.to <= OUT; at = k.to + GAP;
      if (k.fits) { fit++; end = k.to; if (k.sour && firstSour === null) firstSour = k.from; } else left += k.gf + k.sour + k.rolls;
    });
    var need = { flour: o.sour * 0.5 + o.rolls * 0.06, blend: o.gf * 0.4, seeds: o.rolls * 0.01 };
    var order = [['Bread flour', 'flour'], ['Gluten-free blend', 'blend'], ['Seeds', 'seeds']].map(function (x) {
      var short = need[x[1]] - STORE[x[1]];
      return { key: x[1], name: x[0], need: need[x[1]], store: STORE[x[1]], buy: short > 0.0001 ? Math.ceil(short - 0.0001) : 0 };
    });
    return {
      o: o, trays: t, all: t.gf + t.sour + t.rolls, wheat: t.sour + t.rolls, bakes: bakes, total: total, start: start, end: end,
      over: over, fit: fit, left: left, early: !over && start < USUAL, firstSour: over ? null : firstSour,
      mixBy: over || firstSour === null ? null : firstSour - REST, order: order,
      why: { r1: o.sour > 0, r2: t.gf > 0, r3: t.gf > CAP || t.sour + t.rolls > CAP, r4: start < USUAL || over, r5: order.some(function (x) { return x.buy > 0; }) }
    };
  }

  /* The one rule behind the answer. After a change it is the rule behind what just changed. */
  function reason(p, was) {
    var gfB = function (q) { return q.bakes.filter(function (k) { return k.gf; }).length; }, r = null, i;
    if (p.over) r = 'over';
    else if (!p.bakes.length) r = 'none';
    else if (was && !was.over && was.bakes.length) {
      if (p.start !== was.start && p.early) r = 'r4';
      else if (p.trays.gf !== was.trays.gf && p.trays.gf) r = 'r2';
      else if (p.mixBy !== null && p.mixBy !== was.mixBy) r = 'r1';
      else if (p.bakes.length - gfB(p) !== was.bakes.length - gfB(was) && p.wheat) r = 'r3';
      else { for (i = 0; i < p.order.length; i++) if (p.order[i].buy !== was.order[i].buy) { r = 'r5'; break; } }
    }
    if (!r) r = p.early ? 'r4' : p.mixBy !== null ? 'r1' : p.trays.gf ? 'r2' : 'r3';
    var text;
    if (r === 'over') return { rule: 'r4', head: RULES.r4, text: 'Even starting at ' + hm(EARLIEST) + ', the earliest the bakery starts, only ' + p.fit + ' of the ' + plural(p.bakes.length, 'bake', 'bakes') + ' finish in time.' };
    if (r === 'none') return { rule: '', head: 'Nothing is ordered for tomorrow.', text: 'Add an order and the morning is planned from the bakery\'s rules.' };
    if (r === 'r1') text = (was && !was.over && was.trays.gf && !p.trays.gf ? 'With no gluten-free bake before them, tomorrow\'s loaves' : 'Tomorrow\'s loaves') + ' go into the oven at ' + hm(p.firstSour) + ', so they are mixed by ' + hm(p.mixBy) + ' today.';
    if (r === 'r2') text = 'It has the oven to itself from ' + hm(p.bakes[0].from) + ' to ' + hm(p.bakes[gfB(p) - 1].to) + ', before any wheat flour goes in.';
    if (r === 'r3') text = plural(p.wheat, 'tray', 'trays') + ' of ' + (p.trays.sour && p.trays.rolls ? 'sourdough and rolls' : p.trays.sour ? 'sourdough' : 'rolls') + ', six at a time, ' + (p.bakes.length - gfB(p) === 1 ? 'is 1 bake.' : 'makes ' + (p.bakes.length - gfB(p)) + ' bakes.');
    if (r === 'r4') text = plural(p.bakes.length, 'bake', 'bakes') + ' take ' + dur(p.total) + ', so the first goes in at ' + hm(p.start) + ' instead of the usual ' + hm(USUAL) + '.';
    if (r === 'r5') {
      var x = p.order[0];
      if (was) for (i = 0; i < p.order.length; i++) if (p.order[i].buy !== was.order[i].buy) { x = p.order[i]; break; }
      text = 'Tomorrow needs ' + kg(x.need) + ' of ' + x.name.toLowerCase() + ' and ' + kg(x.store) + ' is in store, so ' + (x.buy ? x.buy + ' kg goes on the order.' : 'nothing is ordered.');
    }
    return { rule: r, head: RULES[r], text: text };
  }

  function trays(k) {
    var h = '', i;
    for (i = 0; i < k.gf; i++) h += '<i class="g"></i>';
    for (i = 0; i < k.sour; i++) h += '<i class="s"></i>';
    for (i = 0; i < k.rolls; i++) h += '<i class="r"></i>';
    for (i = k.gf + k.sour + k.rolls; i < CAP; i++) h += '<i></i>';
    return h;
  }
  function bakeLabel(k) {
    var p = [];
    if (k.gf) p.push(plural(k.gf, 'tray', 'trays') + ' of gluten-free, alone');
    if (k.sour) p.push(plural(k.sour, 'tray', 'trays') + ' of sourdough');
    if (k.rolls) p.push(plural(k.rolls, 'tray', 'trays') + ' of rolls');
    return p.join(', ');
  }
  function bar(p) {
    var span = Math.max(p.end, OUT) - p.start || 1;
    return p.bakes.filter(function (k) { return k.fits; }).map(function (k) {
      return '<i class="' + (k.gf ? 'g' : k.sour ? 's' : 'r') + '" style="left:' + ((k.from - p.start) / span * 100).toFixed(2) + '%;width:' + (k.mins / span * 100).toFixed(2) + '%"></i>';
    }).join('');
  }
  function say(p) {
    if (!p.bakes.length) return 'Nothing to bake tomorrow.';
    if (p.over) return 'Too many trays for one morning. ' + plural(p.left, 'tray is', 'trays are') + ' left over. Reduce tomorrow\'s orders.';
    return 'First bake at ' + hm(p.start) + ', last out at ' + hm(p.end) + '.' + (p.mixBy !== null ? ' Mix sourdough by ' + hm(p.mixBy) + ' today.' : '') +
      p.order.filter(function (x) { return x.buy; }).map(function (x) { return ' Order ' + plural(x.buy, 'kilogram', 'kilograms') + ' of ' + x.name.toLowerCase() + '.'; }).join('');
  }
  var V = function (k, t) { return '<b data-v="' + k + '">' + t + '</b>'; };
  var overSub = function (p) { return 'Even starting at ' + hm(EARLIEST) + ', the earliest the bakery starts, the oven finishes ' + p.fit + ' of the ' + plural(p.bakes.length, 'bake', 'bakes') + ' by ' + hm(OUT) + '. ' + V('left', plural(p.left, 'tray', 'trays')) + ' ' + (p.left === 1 ? 'is' : 'are') + ' left over: reduce tomorrow\'s orders.'; };

  /* the full planner on What we build */
  function viewFull(p) {
    var v = {}, buys = p.order.filter(function (x) { return x.buy; });
    v.today = p.over
      ? '<p class="wbu-big wbu-warn">Settle tomorrow\'s orders before mixing.</p><p class="wbu-sub">' + plural(p.left, 'tray', 'trays') + ' will not fit in the morning, so the amount of dough may change.</p>'
      : p.mixBy === null
        ? '<p class="wbu-big">Nothing to start today.</p><p class="wbu-sub">There is no sourdough on tomorrow\'s list.</p>'
        : '<p class="wbu-big">Mix sourdough for ' + V('sour', plural(p.o.sour, 'loaf', 'loaves')) + ' by ' + V('mixBy', hm(p.mixBy)) + '.</p><p class="wbu-sub">It rests for 18 hours and goes into the oven at <span data-v="firstSour">' + hm(p.firstSour) + '</span> tomorrow.</p>';
    if (!p.bakes.length) {
      v.oven = '<p class="wbu-big">Nothing to bake.</p><p class="wbu-sub">Add an order and the morning is planned.</p>'; v.bar = ''; v.bakes = '';
    } else {
      v.oven = p.over
        ? '<p class="wbu-big wbu-warn">Too many trays for one morning.</p><p class="wbu-sub">' + overSub(p) + '</p>'
        : '<p class="wbu-big">First bake in at ' + V('start', hm(p.start)) + ', last out at ' + V('end', hm(p.end)) + '.</p><p class="wbu-sub">' + (p.early ? 'Earlier than the usual ' + hm(USUAL) + ', so that everything is out by ' + hm(OUT) + '. ' : '') + '<span data-v="bakes">' + plural(p.bakes.length, 'bake', 'bakes') + ', ' + plural(p.all, 'tray', 'trays') + ' in all</span>. The shop opens at 07:30.</p>';
      v.bar = bar(p);
      v.bakes = p.bakes.map(function (k, i) {
        var why = (k.gf ? 'r2' : '') + (p.why.r3 ? ' r3' : '') + ((i === 0 || !k.fits) && p.why.r4 ? ' r4' : '');
        return '<li data-why="' + why.trim() + '"' + (k.fits ? '' : ' class="is-late"') + '><span class="wbu-bake__t">' + (k.fits ? hm(k.from) + ' to ' + hm(k.to) : 'Does not fit') + '</span><span class="wbu-trays" aria-hidden="true">' + trays(k) + '</span><span class="wbu-bake__l">' + bakeLabel(k) + '</span></li>';
      }).join('');
    }
    v.order = p.over
      ? '<li class="is-wait"><span>Worked out once the orders fit in the morning.</span></li>'
      : p.order.map(function (x) {
        return '<li' + (x.buy ? ' class="is-buy" data-why="r5"' : '') + '><span>' + x.name + '</span><span class="wbu-order__n">needs ' + kg(x.need) + ', ' + kg(x.store) + ' in store</span><b data-v="buy-' + x.key + '">' + (x.buy ? 'Order ' + x.buy + ' kg' : 'Enough') + '</b></li>';
      }).join('');
    /* the short line that sits directly under the orders on a narrow screen */
    v.now = !p.bakes.length ? 'Nothing to bake tomorrow.'
      : p.over ? '<span class="wbu-warn">Too many trays for one morning:</span> ' + V('left', plural(p.left, 'tray', 'trays')) + ' left over.'
        : (p.mixBy !== null ? 'Mix by ' + V('mixBy', hm(p.mixBy)) + ' today. ' : 'Nothing to mix today. ') + 'Oven ' + V('start', hm(p.start)) + ' to ' + V('end', hm(p.end)) + '. ' +
          (buys.length ? 'Order ' + buys.map(function (x) { return '<span data-v="now-buy-' + x.key + '">' + x.buy + ' kg</span> ' + x.name.toLowerCase(); }).join(', ') + '.' : 'Nothing to order.');
    v.from = hm(p.start); v.to = hm(Math.max(p.end, OUT));
    return v;
  }

  /* the focused planner on the homepage */
  function viewHome(p, was) {
    var v = {}, why = reason(p, was), key = function (c, n, label) { return n ? '<span><i class="' + c + '"></i>' + label + ', ' + plural(n, 'tray', 'trays') + '</span>' : ''; };
    v.today = p.over ? '<p class="hp-big hp-warn">Too many trays for one morning.</p>'
      : p.mixBy === null ? '<p class="hp-big">Nothing to start today.</p>'
        : '<p class="hp-big">Mix sourdough for ' + V('sour', plural(p.o.sour, 'loaf', 'loaves')) + ' by ' + V('mixBy', hm(p.mixBy)) + ' today.</p>';
    v.oven = !p.bakes.length ? '<p class="hp-mid">Nothing to bake tomorrow.</p>'
      : p.over ? '<p class="hp-mid">' + overSub(p) + '</p>'
        : '<p class="hp-mid">Tomorrow the oven runs ' + V('start', hm(p.start)) + ' to ' + V('end', hm(p.end)) + ': <span data-v="bakes">' + plural(p.bakes.length, 'bake', 'bakes') + ', ' + plural(p.all, 'tray', 'trays') + '</span>.</p>';
    v.bar = bar(p);
    v.keys = key('g', p.trays.gf, 'Gluten-free') + key('s', p.trays.sour, 'Sourdough') + key('r', p.trays.rolls, 'Rolls');
    v.why = '<p class="hp-why__r">' + why.head + '</p><p class="hp-why__t" data-v="why">' + why.text + '</p>';
    v.from = hm(p.start); v.to = hm(Math.max(p.end, OUT));
    v.rule = why.rule;
    return v;
  }

  var api = { plan: plan, clean: clean, reason: reason, viewFull: viewFull, viewHome: viewHome, say: say, hm: hm, RULES: RULES, MAX: MAX };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  (window.EK = window.EK || {}).planner = api;

  /* Run one planner. Markup: [data-pl-qty="sour|rolls|gf"] inputs, [data-pl-step][data-pl-for] buttons, [data-pl-reset],
     [data-pl-slot="name"] outputs, [data-pl-note], [data-pl-live], [data-rule] rule rows.
     Anything marked data-v that differs from before the visitor's change is flashed and shows what it was. */
  api.mount = function (root, kind, after) {
    var inputs = [].slice.call(root.querySelectorAll('[data-pl-qty]')), live = root.querySelector('[data-pl-live]'), note = root.querySelector('[data-pl-note]'), resetB = root.querySelector('[data-pl-reset]');
    var view = kind === 'home' ? viewHome : viewFull, was = null, wasVals = null, cur = null, quiet = 0, sayT = 0;
    var keyOf = function (i) { return i.getAttribute('data-pl-qty'); };
    var read = function () { var o = {}, why = null; inputs.forEach(function (i) { var k = keyOf(i), c = clean(i.value, MAX[k]); o[k] = c.v; if (c.why) why = { k: k, why: c.why, v: c.v }; }); return { o: o, why: why }; };
    var vals = function () { var m = {}; [].forEach.call(root.querySelectorAll('[data-v]'), function (el) { var k = el.getAttribute('data-v'); if (!(k in m)) m[k] = el.textContent; }); return m; };
    var settle = function () { was = null; wasVals = null; [].forEach.call(root.querySelectorAll('.pl-was'), function (el) { el.parentNode.removeChild(el); }); [].forEach.call(root.querySelectorAll('.is-changed'), function (el) { el.classList.remove('is-changed'); }); };
    var render = function (src, msg) {
      var r = read(), p = plan(r.o);
      if (src === 'user') { if (!was && cur) { was = cur; wasVals = vals(); } } else { was = null; wasVals = null; }
      var v = view(p, was);
      Object.keys(v).forEach(function (k) { var el = root.querySelector('[data-pl-slot="' + k + '"]'); if (!el) return; if (k === 'from' || k === 'to') el.textContent = v[k]; else el.innerHTML = v[k]; });
      root.classList.toggle('is-over', p.over);
      [].forEach.call(root.querySelectorAll('[data-rule]'), function (li) { var k = li.getAttribute('data-rule'); li.classList.toggle('is-on', !!p.why[k]); li.classList.toggle('is-lit', v.rule === k); });
      if (wasVals) [].forEach.call(root.querySelectorAll('[data-v]'), function (el) {
        var k = el.getAttribute('data-v'), old = wasVals[k];
        if (old === el.textContent) return;
        el.classList.add('is-changed');
        /* the earlier value is written beside the figures the plan worked out, not beside the number the visitor typed */
        if (old !== undefined && /^(mixBy|start|end|left|buy-|now-buy-)/.test(k)) { var s = document.createElement('small'); s.className = 'pl-was'; s.setAttribute('aria-hidden', 'true'); s.textContent = '(was ' + old.replace(/^Order /, '') + ')'; el.parentNode.insertBefore(s, el.nextSibling); }
      });
      cur = p;
      if (note) {
        var t = msg || '';
        if (!t && r.why) t = r.why.why === 'max' ? 'Counted as ' + r.why.v + ' ' + NAME[r.why.k] + ', the most this example takes.' : 'An order cannot be below zero, so it is counted as 0.';
        note.textContent = t; note.hidden = !t;
      }
      if (resetB) resetB.disabled = inputs.every(function (i) { return i.value === i.defaultValue; });
      if (after) after(p, v);
      clearTimeout(quiet); if (was) quiet = setTimeout(settle, 6000);
      if ((src === 'user' || src === 'reset') && live) { clearTimeout(sayT); sayT = setTimeout(function () { live.textContent = say(p); }, 600); }
    };
    inputs.forEach(function (i) {
      i.setAttribute('autocomplete', 'off');
      i.addEventListener('input', function () { render('user'); });
      i.addEventListener('blur', function () { var c = clean(i.value, MAX[keyOf(i)]); if (String(c.v) !== i.value) { i.value = c.v; render('user'); } });
    });
    [].forEach.call(root.querySelectorAll('[data-pl-step]'), function (b) {
      b.addEventListener('click', function () {
        var k = b.getAttribute('data-pl-for'), i = root.querySelector('[data-pl-qty="' + k + '"]'), step = +i.step || 1, d = +b.getAttribute('data-pl-step');
        var now = clean(i.value, MAX[k]).v, to = Math.round((now + d * step) / step) * step, msg = '';
        if (to > MAX[k]) { to = MAX[k]; msg = MAX[k] + ' ' + NAME[k] + ' is the most this example takes.'; }
        if (to < 0) { to = 0; msg = 'An order cannot go below zero.'; }
        i.value = to; render('user', to === now ? msg : '');
      });
    });
    if (resetB) resetB.addEventListener('click', function () { inputs.forEach(function (i) { i.value = i.defaultValue; }); clearTimeout(quiet); render('reset'); });
    /* coming back with the back button can restore typed numbers without telling the page */
    window.addEventListener('pageshow', function (e) { if (e.persisted || JSON.stringify(read().o) !== JSON.stringify(cur.o)) render('restore'); });
    render('init');
    return { render: render };
  };
})();
