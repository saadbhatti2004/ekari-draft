/* AI bench (WEB-02 v2). Three prepared examples of AI work: read a document, draft a reply, sum up the week.
   Everything shown is written in advance: no AI runs here and nothing typed leaves the page.
   The rule of this file: what the screen says is always worked out from what is on the screen now.
   Any edit throws away the result that depended on it and the check runs again.
   Without this script the three examples are shown one under another in their prepared state. */
(function () {
  'use strict';
  var bench = document.querySelector('[data-bench]'); if (!bench) return;
  var EK = window.EK || {};
  var motion = document.documentElement.classList.contains('motion') && !(EK.reduced && EK.reduced());
  var all = function (s, r) { return [].slice.call((r || bench).querySelectorAll(s)); };
  var one = function (s, r) { return (r || bench).querySelector(s); };
  var tabs = all('[data-bench-tab]'), tasks = all('[data-bench-task]'), live = one('[data-bench-live]');
  var say = function (t) { if (live) live.textContent = t; };
  /* sound: silent unless the visitor has switched it on */
  var snd = function (n) { var S = window.EK && window.EK.sound; if (S && S[n]) S[n](); };
  var CHECK_MS = 420;

  function money(n) { var s = (Math.round(n * 100) / 100).toFixed(2).split('.'); return '$' + s[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',') + '.' + s[1]; }
  function cents(n) { return Math.round(n * 100); }
  function plural(n, a, b) { return n === 1 ? a : b; }
  function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
  function listed(a) { return a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]; }

  /* ---------- shared task state ---------- */
  var S = {};
  tasks.forEach(function (el) {
    var key = el.getAttribute('data-bench-task');
    var st = S[key] = {
      key: key, el: el, ran: false, phase: 'idle', timers: [], raf: 0,
      lines: all('[data-bench-line]', el), state: one('[data-bench-state]', el), actions: one('[data-bench-actions]', el),
      acts: {}, reset: one('[data-bench-reset]', el), check: one('[data-bench-check]', el),
      reply: one('[data-bench-reply]', el), inputs: all('.bench-f input', el), cv: one('[data-bench-art]', el), art: null
    };
    all('[data-bench-act]', el).forEach(function (b) { st.acts[b.getAttribute('data-bench-act')] = b; });
    if (st.actions) st.actions.hidden = false;
    if (st.cv && EK.art) st.art = EK.art(st.cv, 'noise', { px: 4, fg: '#FFFFFF', bg: '#2230E8', tx: 0, ty: 0, resolve: 0, ps: 0.06, pr: 0.3, amp: 0.95, fps: 18, pointer: true });
  });

  function wide(st) { var r = st.cv ? st.cv.getBoundingClientRect() : null; return !!(r && r.height && r.width / r.height > 1); }
  /* the field at rest: noise cleared around one point, rings leaving it. e runs from 0 (all noise) to 1 (settled). */
  function field(st, e) { if (st.art) st.art.set({ resolve: 0.42 * e * e, rings: (wide(st) ? 0.5 : 0.95) * Math.max(0, (e - 0.55) / 0.45) }); }
  function enable(b, on) { if (!b) return; if (on) b.removeAttribute('aria-disabled'); else b.setAttribute('aria-disabled', 'true'); }
  function usable(b) { return b && !b.hidden && b.getAttribute('aria-disabled') !== 'true'; }
  function lock(st, on) { if (st.reply) st.reply.readOnly = on; st.inputs.forEach(function (i) { i.readOnly = on; }); }
  function stop(st) { st.timers.forEach(clearTimeout); st.timers = []; if (st.raf) cancelAnimationFrame(st.raf); st.raf = 0; }
  function setState(st, text, done) { if (st.state) st.state.textContent = text; st.el.classList.toggle('is-done', !!done); }
  function fit(st) { var r = st && st.reply; if (!r || !r.offsetParent) return; r.style.height = 'auto'; r.style.height = (r.scrollHeight + 2) + 'px'; }

  /* ---------- 1. Read a document ---------- */
  var PO = { supplier: 'Alder and Finch Paper', qty: 20, unit: 9.2, delivery: 12, total: 196, number: '2291' };
  var NAME = { supplier: 'supplier', number: 'invoice number', date: 'invoice date', qty: 'quantity', unit: 'price a ream', line: 'paper amount', delivery: 'delivery', total: 'total' };
  (function () {
    var st = S.read; if (!st) return;
    st.f = {}; st.filed = null; st.cleared = false; st.checking = false; st.timer = 0;
    all('.bench-f', st.el).forEach(function (box) {
      var k = box.getAttribute('data-f'), input = one('input', box);
      st.f[k] = { box: box, input: input, msg: one('.bench-f__msg', box), orig: input.defaultValue }; /* defaultValue: a browser may restore an edited value on Back */
    });
    var val = function (k) { return st.f[k].input.value.trim(); };
    function amount(k) { /* dollars: digits, optional cents, an optional dollar sign and thousands commas */
      var v = val(k).replace(/^\$\s*/, '').replace(/,(?=\d{3})/g, '');
      if (!v) return { err: 'This is empty. It needs an amount in dollars, such as ' + st.f[k].orig + '.' };
      if (/^-/.test(v)) return { err: 'An amount cannot be negative.' };
      if (!/^\d+(\.\d{1,2})?$/.test(v)) return { err: 'This is not an amount in dollars. Use digits, such as ' + st.f[k].orig + '.' };
      return { n: parseFloat(v) };
    }
    function reams() {
      var v = val('qty');
      if (!v) return { err: 'This is empty. It needs a whole number of reams.' };
      if (/^-/.test(v)) return { err: 'A quantity cannot be negative.' };
      if (!/^\d+$/.test(v)) return { err: 'This is not a whole number of reams. Use digits, such as 20.' };
      if (parseInt(v, 10) === 0) return { err: 'A quantity of 0 reams cannot be invoiced.' };
      return { n: parseInt(v, 10) };
    }
    var rm = function (n) { return n + ' ' + plural(n, 'ream', 'reams'); };

    /* every outcome is recomputed from the fields as they stand: nothing is remembered from an earlier check */
    st.compute = function () {
      var r = {}, q = reams(), u = amount('unit'), l = amount('line'), d = amount('delivery'), t = amount('total');
      var sup = val('supplier');
      r.supplier = !sup ? { s: 'invalid', m: 'This is empty. It needs the supplier\'s name.' }
        : sup.toLowerCase().replace(/\s+/g, ' ') === PO.supplier.toLowerCase() ? { s: 'ok', m: 'Matches the order.' }
        : { s: 'bad', m: 'Says ' + sup + '. The order is with ' + PO.supplier + '.' };
      ['number', 'date'].forEach(function (k) {
        var v = val(k), o = st.f[k].orig;
        r[k] = !v ? { s: 'invalid', m: 'This is empty. It needs the ' + NAME[k] + '.' }
          : v !== o ? { s: 'note', m: 'Changed by hand. It was read as ' + o + '.' } : { s: 'note', m: 'Read from the invoice.' };
      });
      r.qty = q.err ? { s: 'invalid', m: q.err } : q.n === PO.qty ? { s: 'ok', m: 'Matches the order: ' + rm(PO.qty) + '.' }
        : { s: 'bad', m: 'Says ' + rm(q.n) + '. The order says ' + rm(PO.qty) + '.' };
      r.unit = u.err ? { s: 'invalid', m: u.err } : cents(u.n) === cents(PO.unit) ? { s: 'ok', m: 'Matches the order: ' + money(PO.unit) + ' a ream.' }
        : { s: 'bad', m: 'Says ' + money(u.n) + ' a ream. The order says ' + money(PO.unit) + '.' };
      if (l.err) r.line = { s: 'invalid', m: l.err };
      else if (q.err || u.err) r.line = { s: 'wait', m: 'Cannot be checked until the quantity and the price are numbers.' };
      else {
        var want = cents(q.n * u.n) / 100;
        r.line = cents(l.n) === cents(want) ? { s: 'ok', m: rm(q.n) + ' at ' + money(u.n) + ' is ' + money(want) + '.' }
          : { s: 'bad', m: rm(q.n) + ' at ' + money(u.n) + ' is ' + money(want) + ', not ' + money(l.n) + '.' };
      }
      r.delivery = d.err ? { s: 'invalid', m: d.err } : cents(d.n) === cents(PO.delivery) ? { s: 'ok', m: 'Matches the order: ' + money(PO.delivery) + '.' }
        : { s: 'bad', m: 'Says ' + money(d.n) + '. The order says ' + money(PO.delivery) + '.' };
      if (t.err) r.total = { s: 'invalid', m: t.err };
      else if (l.err || d.err) r.total = { s: 'wait', m: 'Cannot be checked until the amounts above are numbers.' };
      else {
        var sum = (cents(l.n) + cents(d.n)) / 100;
        r.total = cents(t.n) !== cents(sum) ? { s: 'bad', m: money(l.n) + ' plus ' + money(d.n) + ' is ' + money(sum) + ', not ' + money(t.n) + '.' }
          : cents(t.n) !== cents(PO.total) ? { s: 'bad', m: 'Adds up, but the order total is ' + money(PO.total) + ', not ' + money(t.n) + '.' }
          : { s: 'ok', m: 'Adds up, and matches the order total of ' + money(PO.total) + '.' };
      }
      var out = { f: r, bad: [], invalid: [], changed: [] };
      Object.keys(r).forEach(function (k) {
        if (r[k].s === 'bad') out.bad.push(k); else if (r[k].s === 'invalid' || r[k].s === 'wait') out.invalid.push(k);
        if (st.f[k].input.value.trim() !== st.f[k].orig) out.changed.push(k);
      });
      return out;
    };

    st.render = function () {
      if (st.phase === 'arriving' || st.phase === 'idle') return;
      var c = st.compute(), busy = st.checking, file = st.acts.file, note = st.acts.note;
      Object.keys(st.f).forEach(function (k) {
        var x = st.f[k], o = c.f[k], wait = busy && x.dirty;
        x.msg.textContent = wait ? 'Changed. Checking again.' : o.m;
        x.msg.className = 'bench-f__msg is-' + (wait ? 'wait' : o.s);
        x.box.classList.toggle('is-bad', !wait && (o.s === 'bad' || o.s === 'invalid'));
        x.box.classList.toggle('is-changed', x.input.value.trim() !== x.orig);
        if (!wait && o.s === 'invalid') x.input.setAttribute('aria-invalid', 'true'); else x.input.removeAttribute('aria-invalid');
        if (!wait) x.dirty = false;
      });
      /* the order beside the invoice shows which of its lines are in dispute */
      all('[data-po]', st.el).forEach(function (row) { var k = row.getAttribute('data-po'); row.classList.toggle('is-bad', !busy && c.bad.indexOf(k) > -1); });
      var nb = c.bad.length, ni = c.invalid.length, text, kind;
      if (busy) { text = 'Changed. Checking again.'; kind = 'wait'; }
      else if (ni) { text = ni + ' ' + plural(ni, 'field needs', 'fields need') + ' a usable value before this can be checked in full.'; kind = 'bad'; }
      else if (nb) { text = nb + ' ' + plural(nb, 'thing does', 'things do') + ' not match order ' + PO.number + ': ' + listed(c.bad.map(function (k) { return NAME[k]; })) + '.'; kind = 'bad'; }
      else { text = 'Checked against order ' + PO.number + ': everything matches.'; kind = 'ok'; }
      st.check.textContent = text; st.check.className = 'bench-check is-' + kind + ' is-in';
      field(st, busy ? 0.45 : (nb || ni) ? 0.3 : 1);
      var clean = !busy && !nb && !ni;
      note.hidden = !(nb && !ni) && !(st.filed && st.filed.note);
      if (st.filed) { enable(file, false); enable(note, false); setState(st, st.filed.text, true); }
      else {
        enable(file, clean); enable(note, !busy && nb > 0 && !ni);
        setState(st, busy ? 'Checking the change before anything can be filed.'
          : ni ? 'It cannot be filed until every field has a usable value.'
          : nb ? 'Confirm and file is off while the invoice and the order disagree. Sam can fix the fields, or file it with a note so someone reviews it.'
          : st.cleared ? 'Changed after filing. This version is not filed until Sam confirms it.'
          : 'Nothing is filed until Sam confirms it.');
      }
      return { text: text, clean: clean };
    };

    Object.keys(st.f).forEach(function (k) {
      var x = st.f[k];
      x.input.addEventListener('input', function () {
        if (st.phase !== 'ready') return;
        if (st.filed) { st.filed = null; st.cleared = true; }
        x.dirty = true; st.checking = true; st.render();
        clearTimeout(st.timer);
        snd('key');
        st.timer = setTimeout(function () { st.checking = false; var r = st.render(); if (r) { say(r.text); snd(r.clean ? 'good' : 'bad'); } }, CHECK_MS);
      });
    });
    st.act = function (name) {
      if (st.checking || st.filed) return;
      var c = st.compute(), text;
      if (name === 'file') {
        if (c.bad.length || c.invalid.length) return;
        text = (c.changed.length ? 'Filed by Sam, with his corrections. ' : 'Filed by Sam. ') + 'It matches order ' + PO.number + '.';
        st.filed = { text: text };
      } else {
        if (!c.bad.length || c.invalid.length) return;
        text = 'Filed by Sam with a note for review: ' + listed(c.bad.map(function (k) { return NAME[k]; })) + ' ' + plural(c.bad.length, 'does', 'do') + ' not match order ' + PO.number + '.';
        st.filed = { text: text, note: true };
      }
      st.cleared = false; st.render(); say(text); snd(name === 'file' ? 'good' : 'move');
    };
    st.restore = function () {
      clearTimeout(st.timer); st.checking = false; st.filed = null; st.cleared = false;
      Object.keys(st.f).forEach(function (k) { st.f[k].input.value = st.f[k].orig; st.f[k].dirty = false; });
    };
    /* a field shows where on the invoice it was read from */
    all('[data-from]', st.el).forEach(function (f) {
      var k = f.getAttribute('data-from');
      var hot = function (on) { all('[data-src]', st.el).forEach(function (s) { if (s.getAttribute('data-src').split(' ').indexOf(k) > -1) s.classList.toggle('is-hot', on); }); };
      f.addEventListener('pointerenter', function () { hot(true); }); f.addEventListener('pointerleave', function () { if (!f.contains(document.activeElement)) hot(false); });
      f.addEventListener('focusin', function () { hot(true); }); f.addEventListener('focusout', function () { hot(false); });
    });
  })();

  /* ---------- 2. Draft a reply ---------- */
  (function () {
    var st = S.draft; if (!st || !st.reply) return;
    var PRICES = [285, 18], DATES = [14, 19, 20];
    st.text = st.reply.defaultValue; st.parts = st.text.split(/\n\n/); st.sent = null; st.cleared = false;
    st.compute = function () {
      var v = st.reply.value, out = { empty: !v.trim(), edited: v.trim() !== st.text.trim(), bad: [] }, seen = {};
      var add = function (key, text) { if (!seen[key]) { seen[key] = 1; out.bad.push(text); } };
      (v.match(/\$\s?\d[\d,]*(?:\.\d+)?/g) || []).forEach(function (m) {
        var n = parseFloat(m.replace(/[$,\s]/g, ''));
        if (!isNaN(n) && PRICES.indexOf(n) < 0) add('p' + n, money(n) + ' is not on the price list');
      });
      (v.match(/\b\d{1,2}(?:st|nd|rd|th)\b/g) || []).forEach(function (m) {
        if (DATES.indexOf(parseInt(m, 10)) < 0) add('d' + m, 'the ' + m + ' is not in the message or on the calendar');
      });
      return out;
    };
    function sources(c) {
      if (c.empty) return 'The reply is empty.';
      if (c.bad.length) return 'Edited. ' + c.bad.map(function (b) { return cap(b) + '.'; }).join(' ');
      return c.edited ? 'Edited. Every figure is still on the price list or the calendar.' : 'Every figure in the reply is on the price list or the calendar.';
    }
    st.render = function () {
      if (st.phase === 'arriving' || st.phase === 'idle') return;
      var c = st.compute();
      st.check.textContent = sources(c);
      st.check.className = 'bench-check is-in is-' + (c.empty || c.bad.length ? 'warn' : 'ok');
      field(st, c.empty ? 0.2 : c.bad.length ? 0.5 : 1);
      if (st.sent) { enable(st.acts.send, false); setState(st, st.sent, true); }
      else {
        enable(st.acts.send, !c.empty);
        setState(st, c.empty ? 'There is nothing to send. Write a reply first.'
          : st.cleared ? 'Changed after sending. This version has not been sent.' : 'Nothing goes out until Sam sends it.');
      }
      return c;
    };
    st.reply.addEventListener('input', function () {
      fit(st);
      if (st.phase !== 'ready') return;
      if (st.sent) { st.sent = null; st.cleared = true; }
      st.render();
    });
    st.act = function () {
      if (st.sent) return;
      var c = st.compute(); if (c.empty) { say('There is nothing to send.'); return; }
      st.sent = !c.edited ? 'Sent by Sam.' : c.bad.length ? 'Sent by Sam, edited. Note: ' + c.bad.join(', and ') + '.' : 'Sent by Sam, edited.';
      st.cleared = false; st.render(); say(st.sent); snd('good');
    };
    st.restore = function () { st.sent = null; st.cleared = false; st.reply.value = st.text; fit(st); };
  })();

  /* ---------- 3. Sum up the week ---------- */
  (function () {
    var st = S.sum; if (!st) return;
    st.raised = false; st.chase = '';
    var inv = one('[data-bench-inv]', st.el), chase = all('[data-bench-chase]', st.el), invText = inv ? inv.textContent : '';
    var s2 = one('[data-bench-s="2"]', st.el), s3 = one('[data-bench-s="3"]', st.el), orig2 = s2.innerHTML, orig3 = s3.innerHTML;
    var row = function (k) { return one('[data-row="' + k + '"]', st.el); };
    /* each sentence is written from the rows as they are now */
    st.render = function () {
      if (st.phase === 'arriving' || st.phase === 'idle') return;
      inv.textContent = st.raised ? 'INV 0615, draft' : invText;
      row('job1042').classList.toggle('is-flag', !st.raised);
      s2.innerHTML = st.raised ? '<b>Decided by Sam.</b> All five jobs finished this week now have an invoice. INV 0615 for job 1042 is a draft and has not been sent.' : orig2;
      s2.parentNode.classList.toggle('is-decided', st.raised);
      chase.forEach(function (e) { e.hidden = !st.chase; e.textContent = st.chase === 'remind' ? 'Reminder sent today' : st.chase === 'call' ? 'Sam to call' : ''; });
      s3.innerHTML = st.chase === 'remind' ? '<b>Decided by Sam.</b> Reminders went out today for INV 0571 and INV 0580. Both are still unpaid, $1,240.00 together.'
        : st.chase === 'call' ? '<b>Decided by Sam.</b> He will call Ruth A. and Theo B. before any reminder goes out. INV 0571 and INV 0580 are still unpaid, $1,240.00 together.' : orig3;
      s3.parentNode.classList.toggle('is-decided', !!st.chase);
      enable(st.acts.raise, !st.raised); enable(st.acts.remind, !st.chase); enable(st.acts.call, !st.chase);
      var done = [];
      if (st.raised) done.push('invoice 0615 raised as a draft');
      if (st.chase === 'remind') done.push('reminders sent for both late invoices'); else if (st.chase === 'call') done.push('he will call both customers first');
      var left = (st.raised ? 0 : 1) + (st.chase ? 0 : 1);
      setState(st, !done.length ? 'AI points out two things. What happens next is Sam\'s choice.'
        : 'Decided by Sam: ' + done.join(', and ') + '.' + (left ? ' One thing is still waiting for him.' : ''), done.length > 0);
      field(st, 1);
    };
    st.act = function (name) {
      if (name === 'raise') { if (st.raised) return; st.raised = true; } else { if (st.chase) return; st.chase = name; }
      st.render(); say(st.state.textContent); snd('click');
    };
    st.restore = function () { st.raised = false; st.chase = ''; };
    /* a sentence and the rows it was written from light up together */
    all('[data-rows]', st.el).forEach(function (li) {
      var rows = li.getAttribute('data-rows').split(' ').map(row).filter(Boolean);
      var hot = function (on) { rows.forEach(function (r) { r.classList.toggle('is-hot', on); }); li.classList.toggle('is-hot', on); };
      li.addEventListener('pointerenter', function () { hot(true); }); li.addEventListener('pointerleave', function () { hot(false); });
      rows.forEach(function (r) { r.addEventListener('pointerenter', function () { hot(true); }); r.addEventListener('pointerleave', function () { hot(false); }); });
    });
  })();

  /* ---------- arriving: the prepared result settles in once, piece by piece. With reduced motion it is simply there. ---------- */
  function ready(st) {
    st.phase = 'ready'; st.el.classList.remove('is-wait');
    st.lines.forEach(function (l) { l.classList.add('is-in'); });
    if (st.reply) { st.reply.value = st.text; fit(st); }
    lock(st, false);
    if (st.render) st.render();
  }
  function arrive(st) {
    stop(st); st.ran = true; st.phase = 'arriving';
    if (!motion) { ready(st); return; }
    var n = st.reply ? st.parts.length : st.lines.length, gap = 280, total = 460 + n * gap;
    st.lines.forEach(function (l) { l.classList.remove('is-in'); });
    st.el.classList.add('is-wait'); lock(st, true);
    Object.keys(st.acts).forEach(function (k) { enable(st.acts[k], false); });
    if (st.reply) st.reply.value = '';
    if (st.state) st.state.textContent = 'AI is preparing this from what is shown.';
    field(st, 0);
    for (var i = 0; i < n; i++) (function (k) {
      st.timers.push(setTimeout(function () {
        if (st.reply) { st.reply.value = st.parts.slice(0, k + 1).join('\n\n'); fit(st); }
        if (!st.reply && st.lines[k]) st.lines[k].classList.add('is-in');
      }, 380 + k * gap));
    })(i);
    var t0 = 0;
    st.raf = requestAnimationFrame(function step(now) {
      if (!t0) t0 = now;
      var k = Math.min(1, (now - t0) / total);
      field(st, k * k * (3 - 2 * k));
      st.raf = k < 1 ? requestAnimationFrame(step) : 0;
    });
    st.timers.push(setTimeout(function () { stop(st); ready(st); }, total + 80));
  }

  /* ---------- the person's controls ---------- */
  tasks.forEach(function (el) {
    var st = S[el.getAttribute('data-bench-task')];
    Object.keys(st.acts).forEach(function (name) {
      st.acts[name].addEventListener('click', function () { if (st.phase === 'ready' && usable(st.acts[name]) && st.act) st.act(name); });
    });
    if (st.reset) st.reset.addEventListener('click', function () {
      stop(st); if (st.restore) st.restore(); ready(st);
      say('The example is back to how it started.');
    });
  });

  /* ---------- tabs ---------- */
  var seen = false, current = tasks[0] ? tasks[0].getAttribute('data-bench-task') : '';
  function select(key, focus) {
    current = key;
    tabs.forEach(function (t) {
      var on = t.getAttribute('data-bench-tab') === key;
      t.setAttribute('aria-selected', on ? 'true' : 'false'); t.tabIndex = on ? 0 : -1;
      if (on && focus) t.focus();
    });
    tasks.forEach(function (el) { el.hidden = el.getAttribute('data-bench-task') !== key; });
    var st = S[key];
    if (st.art) st.art.redraw();
    if (seen && !st.ran) arrive(st); else { fit(st); if (st.render) st.render(); }
  }
  tabs.forEach(function (t, i) {
    t.addEventListener('click', function () { select(t.getAttribute('data-bench-tab')); });
    t.addEventListener('keydown', function (e) {
      var d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0, j = -1;
      if (d) j = (i + d + tabs.length) % tabs.length; else if (e.key === 'Home') j = 0; else if (e.key === 'End') j = tabs.length - 1;
      if (j < 0) return; e.preventDefault(); select(tabs[j].getAttribute('data-bench-tab'), true);
    });
  });
  select(current);

  /* the bench may start inside a hidden panel: it starts when it is first really on screen, and re-measures whenever it is shown again */
  var again = function () { var st = S[current]; if (!st) return; fit(st); if (st.art) st.art.redraw(); };
  window.addEventListener('resize', again);
  document.addEventListener('wb:show', function () { setTimeout(again, 0); });
  window.addEventListener('pageshow', again);
  var start = function () { if (seen) return; seen = true; if (!S[current].ran) arrive(S[current]); };
  var obj = one('.bench__obj') || bench;
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { io.disconnect(); start(); } }); }, { threshold: motion ? 0.2 : 0 });
    io.observe(obj);
  } else start();
})();
