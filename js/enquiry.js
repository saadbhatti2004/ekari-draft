/* EKARI.AI request form (WEB-03).
   Destination: site.config.json > enquiry.endpoint (written to js/config.js by the build).
   - endpoint empty  = PREVIEW MODE. Nothing is transmitted. Results are simulated and labelled as a preview.
   - endpoint set    = the request is sent as JSON with POST. Only a 2xx answer counts as received.
   A request is never reported as received unless the destination said so.
   Payload: { id, name, email, business, message, stage, topic, page, sentAt }. Deduplicate on id. */
(function () {
  var root = document.querySelector('[data-enquiry]'); if (!root) return;
  var cfg = (window.EKARI_CONFIG && window.EKARI_CONFIG.enquiry) || {};
  var endpoint = String(cfg.endpoint || '').trim(), fallbackEmail = String(cfg.fallbackEmail || '').trim();
  var PREVIEW = !endpoint;
  var KEY = 'ekari.enquiry.draft.v2', TIMEOUT = 20000, SLOW_NOTE = 6000;
  var q = function (s) { return root.querySelector(s); };

  var form = q('[data-form]'), btn = q('[data-submit]'), btnText = q('[data-submit-text]'), status = q('[data-status]');
  var live = q('[data-live]'), summary = q('[data-summary]'), summaryH = q('[data-summary-h]'), summaryList = q('[data-summary-list]');
  var fail = q('[data-fail]'), failTag = q('[data-fail-tag]'), failH = q('[data-fail-h]'), failP = q('[data-fail-p]'), failFallback = q('[data-fail-fallback]');
  var viewForm = q('[data-view="form"]'), viewDone = q('[data-view="done"]');
  var restored = q('[data-restored]'), wait = q('[data-wait]'), notice = q('[data-preview]');
  if (!form || !btn) return;

  var params; try { params = new URLSearchParams(location.search); } catch (e) { params = { get: function () { return null; } }; }
  var state = { sending: false, sent: false, attempted: false, id: newId() }, slowTimer = null, mode = 'ok';

  var fields = {
    name: { el: form.elements.name, label: 'Your name', check: function (v) { return v ? '' : 'Enter your name.'; } },
    email: { el: form.elements.email, label: 'Work email', check: function (v) {
      if (!v) return 'Enter your email address.';
      return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) ? '' : 'Enter a complete email address, like name@business.com.';
    } },
    message: { el: form.elements.message, label: 'What do you have in mind?', check: function (v) { return v ? '' : 'Tell us a little about what you have in mind. One sentence is enough.'; } }
  };
  Object.keys(fields).forEach(function (k) { fields[k].err = document.getElementById(fields[k].el.id + '-err'); });

  function newId() { try { return crypto.randomUUID(); } catch (e) { return 'r' + Date.now() + Math.random().toString(16).slice(2); } }
  function announce(t) { live.textContent = ''; setTimeout(function () { live.textContent = t; }, 60); }
  function values() {
    return { name: form.elements.name.value.trim(), email: form.elements.email.value.trim(), business: form.elements.business.value.trim(), message: form.elements.message.value.trim(), stage: form.elements.stage.value, topic: form.elements.topic.value };
  }

  /* starters: an optional way in. They change the hint under the message, never the message itself. */
  var HINTS = {
    '': 'A few lines are enough. Use your own words.',
    'I have a project in mind': 'Say what you want built, who it is for and anything that already exists. For example: \u201CWe need a new website with online booking before the summer.\u201D',
    'I have a goal, not a plan yet': 'Tell us about the business and what you would like to be different. For example: \u201CWe want more enquiries, and we are not sure what is holding us back.\u201D',
    'I am not sure yet': 'Tell us a little about the business and what made you curious. For example: \u201CWe keep hearing about AI. What could it do for a business like ours?\u201D'
  };
  var starterBox = q('[data-starters]'), starters = [].slice.call(root.querySelectorAll('[data-starter]')), hint = q('[data-message-hint]');
  function setStage(v, quiet) {
    if (!(v in HINTS)) v = '';
    form.elements.stage.value = v;
    starters.forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-starter') === v ? 'true' : 'false'); });
    if (hint) hint.textContent = HINTS[v];
    if (!quiet) { announce(v ? 'Starting point chosen: ' + v + '. ' + HINTS[v] : 'Starting point cleared.'); saveDraft(); }
  }
  starters.forEach(function (b) {
    b.addEventListener('click', function () {
      if (state.sending) return;
      dropParam('start');
      setStage(b.getAttribute('aria-pressed') === 'true' ? '' : b.getAttribute('data-starter'));
      snd('click');
    });
  });
  if (starterBox) starterBox.hidden = false;

  /* subject carried over from a What we build panel: ?topic=<key> */
  /* the seven capabilities, by the key a What we build panel links with. Old links that said "connected" mean workflows. Any other key is ignored. */
  var TOPICS = { marketing: 'Marketing and advertising', websites: 'Websites and online stores', customers: 'Customer management (CRM)', workflows: 'Workflows and integrations', company: 'Company-wide systems (ERP)', software: 'Custom software', ai: 'AI applications and features' };
  var TOPIC_ALIAS = { connected: 'workflows' };
  function topicKey(k) { k = String(k || '').toLowerCase(); if (TOPIC_ALIAS.hasOwnProperty(k)) k = TOPIC_ALIAS[k]; return TOPICS.hasOwnProperty(k) ? k : ''; }
  /* once the visitor changes what a link set, the link must not set it again on refresh */
  function dropParam(name) {
    try { var u = new URL(location.href); if (!u.searchParams.has(name)) return; u.searchParams.delete(name); history.replaceState(history.state, '', u.pathname + u.search + u.hash); } catch (e) {}
  }
  var topicLine = q('[data-topic]'), topicLabel = q('[data-topic-label]'), topicRemove = q('[data-topic-remove]');
  function setTopic(k, quiet) {
    k = topicKey(k);
    form.elements.topic.value = k;
    if (topicLine) { topicLine.hidden = !k; if (topicLabel) topicLabel.textContent = k ? TOPICS[k] : ''; }
    if (!quiet) saveDraft();
  }
  if (topicRemove) topicRemove.addEventListener('click', function () { dropParam('topic'); setTopic(''); form.elements.message.focus(); announce('Subject removed.'); });

  /* draft: kept on this device only, so a refresh or a failed send never loses the visitor's work */
  /* once a request has really been received the draft is gone for good: a late timer or leaving the page must not bring it back */
  function saveDraft() { if (state.sent && !PREVIEW) return; try { var v = values(); if (v.name || v.email || v.business || v.message || v.stage || v.topic) sessionStorage.setItem(KEY, JSON.stringify(v)); else sessionStorage.removeItem(KEY); } catch (e) {} }
  function clearDraft() { try { sessionStorage.removeItem(KEY); } catch (e) {} }
  function loadDraft() {
    var d; try { d = JSON.parse(sessionStorage.getItem(KEY) || 'null'); } catch (e) { d = null; }
    if (!d) return;
    ['name', 'email', 'business', 'message'].forEach(function (k) { if (d[k] && !form.elements[k].value) form.elements[k].value = d[k]; });
    if (d.stage) setStage(d.stage, true);
    if (d.topic) setTopic(d.topic, true);
    if (restored && (d.name || d.email || d.business || d.message)) restored.hidden = false;
  }
  var saveT; form.addEventListener('input', function () { clearTimeout(saveT); saveT = setTimeout(saveDraft, 250); progress(); });
  form.addEventListener('change', saveDraft);
  window.addEventListener('pagehide', saveDraft);

  /* validation */
  function setError(f, msg) {
    if (msg) { f.el.setAttribute('aria-invalid', 'true'); f.err.textContent = msg; f.err.hidden = false; }
    else { f.el.removeAttribute('aria-invalid'); f.err.textContent = ''; f.err.hidden = true; }
    return msg;
  }
  function validateOne(k) { return setError(fields[k], fields[k].check(fields[k].el.value.trim())); }
  function validateAll() { var out = []; Object.keys(fields).forEach(function (k) { var m = validateOne(k); if (m) out.push({ key: k, msg: m }); }); return out; }
  function showSummary(errs) {
    summaryH.textContent = errs.length === 1 ? 'One detail needs attention before this can be sent.' : errs.length + ' details need attention before this can be sent.';
    summaryList.textContent = '';
    errs.forEach(function (e) {
      var li = document.createElement('li'), a = document.createElement('a');
      a.href = '#' + fields[e.key].el.id; a.setAttribute('data-key', e.key); a.textContent = fields[e.key].label.replace(/\?$/, '') + ': ' + e.msg;
      a.addEventListener('click', function (ev) { ev.preventDefault(); fields[e.key].el.focus(); });
      li.appendChild(a); summaryList.appendChild(li);
    });
    summary.hidden = false; summary.focus();
    announce(summaryH.textContent);
  }
  function hideSummary() { summary.hidden = true; }
  /* as details are put right, the list above keeps up quietly: it never claims more is wrong than is */
  function trimSummary() {
    if (summary.hidden) return;
    var left = Object.keys(fields).filter(function (k) { return fields[k].el.getAttribute('aria-invalid') === 'true'; });
    if (!left.length) { hideSummary(); return; }
    summaryH.textContent = left.length === 1 ? 'One detail needs attention before this can be sent.' : left.length + ' details need attention before this can be sent.';
    [].slice.call(summaryList.children).forEach(function (li) { var a = li.querySelector('a'); if (a && left.indexOf(a.getAttribute('data-key')) < 0) li.remove(); });
  }
  Object.keys(fields).forEach(function (k) {
    fields[k].el.addEventListener('blur', function () { if (state.attempted) validateOne(k); });
    fields[k].el.addEventListener('input', function () {
      if (fields[k].el.getAttribute('aria-invalid') === 'true' && !fields[k].check(fields[k].el.value.trim())) { setError(fields[k], ''); trimSummary(); }
    });
  });

  /* WEB-03: the page is a window onto the world, and the note answers through it. As the note is written the sky
     around the sphere fills in; when the request is ready a ring leaves the sphere. Along the head of the sheet a row
     of cells shows the journey of the request. All of it is decoration: every state is also said in words. */
  var EKG = window.EK || {};
  var snd = function (n) { try { if (EKG.sound && EKG.sound[n]) EKG.sound[n](); } catch (e) {} };
  var world = function (n, a) { try { if (EKG.world && EKG.world[n]) EKG.world[n](a); } catch (e) {} };
  var moving = function () { return document.documentElement.classList.contains('motion') && !(EKG.reduced && EKG.reduced()); };
  var sheet = q('[data-sheet]'), cells = q('[data-cells]'), cellEls = [], cellT = 0, wasReady = false, lastRing = 0;
  if (cells) { for (var ci = 0; ci < 24; ci++) { var cel = document.createElement('i'); cells.appendChild(cel); cellEls.push(cel); } }
  function cellState(name, n) {
    if (!cells) return;
    clearInterval(cellT);
    cells.className = 'br-cells' + (name ? ' is-' + name : '');
    cellEls.forEach(function (c, k) { c.classList.toggle('is-on', k < (n || 0)); });
    if (name === 'sending') {
      /* the request sets off: cells fill one by one to three quarters, then hold until the answer comes. Nothing loops. */
      if (!moving()) { cellEls.forEach(function (c, k) { c.classList.toggle('is-on', k < 12); }); return; }
      var k = 0; cellT = setInterval(function () { if (k >= 18) { clearInterval(cellT); return; } cellEls[k++].classList.add('is-on'); }, 70);
    }
  }
  function progress() {
    if (state.sent) return;
    var v = values(), okName = !fields.name.check(v.name), okEmail = !fields.email.check(v.email), okMsg = !fields.message.check(v.message);
    var p = (okName ? 0.2 : 0) + (okEmail ? 0.25 : 0) + (okMsg ? 0.2 + 0.35 * Math.min(1, v.message.length / 140) : 0), ready = okName && okEmail && okMsg;
    world('dim', 0.3 + 0.62 * (1 - p)); /* the sky never fills completely, so the sphere always reads */
    form.classList.toggle('is-ready', ready);
    if (!state.sending && fail.hidden) cellState(ready ? 'ready' : '');
    if (ready && !wasReady && Date.now() - lastRing > 5000) { lastRing = Date.now(); world('pulse'); }
    wasReady = ready;
  }
  /* received: the sheet fills cell by cell in the ordered pattern of the artwork, the note is swapped for the
     confirmation underneath, and the cells clear again. With reduced motion the swap is immediate. */
  var B8 = [0,32,8,40,2,34,10,42,48,16,56,24,50,18,58,26,12,44,4,36,14,46,6,38,60,28,52,20,62,30,54,22,3,35,11,43,1,33,9,41,51,19,59,27,49,17,57,25,15,47,7,39,13,45,5,37,63,31,55,23,61,29,53,21];
  function sheetWipe(mid) {
    if (!sheet || !moving() || document.hidden) { mid(); return; }
    var cv = sheet.querySelector('.br-wipe'), swapped = false;
    if (!cv) { cv = document.createElement('canvas'); cv.className = 'br-wipe'; cv.setAttribute('aria-hidden', 'true'); sheet.appendChild(cv); }
    var ctx = cv.getContext('2d'), W = 1, H = 1, img;
    function fit() { var r = sheet.getBoundingClientRect(); W = Math.max(1, Math.ceil(r.width / 12)); H = Math.max(1, Math.ceil(r.height / 12)); cv.width = W; cv.height = H; img = ctx.createImageData(W, H); }
    function draw(p) { var d = img.data; for (var y = 0, i = 0; y < H; y++) { var front = p * 1.7 - (y / H) * 0.7; for (var x = 0; x < W; x++, i += 4) { var on = front > (B8[(y & 7) * 8 + (x & 7)] + 0.5) / 64; d[i] = 34; d[i + 1] = 48; d[i + 2] = 232; d[i + 3] = on ? 255 : 0; } } ctx.putImageData(img, 0, 0); }
    function run(from, to, ms, then) { var t0 = 0; requestAnimationFrame(function step(now) { if (!t0) t0 = now; var k = Math.min(1, (now - t0) / ms), e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2; draw(from + (to - from) * e); if (k < 1) requestAnimationFrame(step); else then(); }); }
    function swap() { if (swapped) return; swapped = true; mid(); }
    fit(); cv.style.display = 'block'; draw(0);
    /* if the tab is put away mid-wipe the frames stop: the confirmation must still appear */
    setTimeout(function () { if (!swapped) { swap(); cv.style.display = 'none'; } }, 1400);
    run(0, 1, 360, function () { if (swapped) return; swap(); fit(); draw(1); run(1, 0, 520, function () { cv.style.display = 'none'; }); });
  }

  /* sending */
  function setBusy(on) {
    state.sending = on;
    form.setAttribute('aria-busy', on ? 'true' : 'false');
    on ? btn.setAttribute('aria-disabled', 'true') : btn.removeAttribute('aria-disabled');
    btnText.textContent = on ? 'Sending\u2026' : 'Send request';
    ['name', 'email', 'business', 'message'].forEach(function (k) { form.elements[k].readOnly = on; });
    clearTimeout(slowTimer); status.textContent = '';
    if (on) cellState('sending');
    if (on) slowTimer = setTimeout(function () { status.textContent = 'This is taking longer than usual. Still sending\u2026'; announce(status.textContent); }, SLOW_NOTE);
  }
  function later(ms, ok, why) { return new Promise(function (res, rej) { setTimeout(function () { ok ? res() : rej(why); }, ms); }); }
  function simulate() {
    if (mode === 'fail') return later(1400, false, 'failed');
    if (mode === 'offline') return later(500, false, 'offline');
    if (mode === 'slow') return later(9000, true);
    return later(1400, true);
  }
  function deliver(v) {
    if (navigator.onLine === false) return Promise.reject('offline');
    /* the hidden field is only ever filled by automated senders: do not transmit, and do not claim success */
    if (form.elements.website && form.elements.website.value) return Promise.reject('failed');
    var ctl = ('AbortController' in window) ? new AbortController() : null;
    var t = setTimeout(function () { if (ctl) ctl.abort(); }, TIMEOUT);
    return fetch(endpoint, {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify({ id: state.id, name: v.name, email: v.email, business: v.business, message: v.message, stage: v.stage, topic: v.topic, page: location.pathname, sentAt: new Date().toISOString() }),
      signal: ctl ? ctl.signal : undefined
    }).then(function (r) { clearTimeout(t); if (!r.ok) throw 'failed'; }, function () { clearTimeout(t); throw (navigator.onLine === false ? 'offline' : 'failed'); });
  }
  function send() {
    if (state.sending || state.sent) return;
    var v = values();
    hideSummary(); fail.hidden = true;
    setBusy(true); announce('Sending your request.');
    (PREVIEW ? simulate() : deliver(v)).then(function () { received(v); }, function (why) { notSent(why); });
  }
  function attempt() {
    if (state.sending || state.sent) return;
    state.attempted = true;
    var errs = validateAll();
    if (errs.length) { fail.hidden = true; showSummary(errs); snd('bad'); progress(); return; }
    snd('click'); send();
  }
  form.addEventListener('submit', function (e) { e.preventDefault(); attempt(); });
  q('[data-retry]').addEventListener('click', attempt);

  function notSent(why) {
    setBusy(false);
    var offline = why === 'offline';
    failTag.hidden = !PREVIEW;
    failTag.textContent = offline ? 'Preview of sending while offline' : 'Preview of a failed send';
    failH.textContent = offline ? 'You appear to be offline. Your request was not sent.' : 'Your request was not sent.';
    failP.textContent = offline ? 'Everything you typed is still here. Reconnect, then try again.' : 'Something went wrong on the way. Everything you typed is still here.';
    failFallback.hidden = true; failFallback.textContent = '';
    if (!PREVIEW && fallbackEmail) {
      var a = document.createElement('a'); a.className = 'link'; a.href = 'mailto:' + fallbackEmail; a.textContent = fallbackEmail;
      failFallback.appendChild(document.createTextNode('If it keeps failing, email us at ')); failFallback.appendChild(a); failFallback.appendChild(document.createTextNode('.'));
      failFallback.hidden = false;
    }
    fail.hidden = false; fail.focus();
    cellState(offline ? 'offline' : 'fail', 9); snd('bad');
    announce(failH.textContent);
    saveDraft();
  }
  function row(dl, k, v) {
    if (!v) return;
    var d = document.createElement('div'), dt = document.createElement('dt'), dd = document.createElement('dd');
    dt.textContent = k; dd.textContent = v; d.appendChild(dt); d.appendChild(dd); dl.appendChild(d);
  }
  function received(v) {
    clearTimeout(slowTimer);
    state.sending = false; state.sent = true;
    clearTimeout(saveT);
    if (!PREVIEW) clearDraft();
    var first = v.name.split(/\s+/)[0];
    q('[data-done-h]').textContent = 'Thank you, ' + first + '. Your request is with us.';
    q('[data-done-lead]').textContent = 'One of us will reply by email to ' + v.email + ' to arrange a time.';
    var dl = q('[data-done-list]'); dl.textContent = '';
    row(dl, 'Name', v.name); row(dl, 'Email', v.email); row(dl, 'Business', v.business); row(dl, 'About', TOPICS[v.topic] || ''); row(dl, 'In mind', v.message); row(dl, 'Starting point', v.stage);
    q('[data-done-preview]').hidden = !PREVIEW;
    q('[data-done-tag]').hidden = !PREVIEW;
    q('[data-done-card]').classList.toggle('is-preview', PREVIEW);
    q('[data-back]').hidden = !PREVIEW;
    cellState('sent'); world('dim', 0.3);
    sheetWipe(function () {
      if (notice) notice.hidden = true;
      viewForm.hidden = true; viewDone.hidden = false;
      /* only a request that was really received moves the first step on */
      var first1 = !PREVIEW && document.querySelector('[data-next] li'); if (first1) first1.classList.add('is-done');
      snd('good'); setTimeout(function () { world('pulse'); }, 320);
      var target = PREVIEW ? q('[data-done-preview-h]') : q('[data-done-h]');
      target.focus({ preventScroll: true });
      announce(PREVIEW ? 'Preview only. Nothing was sent. No one at EKARI.AI has received this.' : 'Request received. One of us will reply by email to arrange a time.');
      try { var top = sheet.getBoundingClientRect().top; if (top < 80 || top > window.innerHeight * 0.6) window.scrollTo(0, Math.max(0, top + window.scrollY - 110)); } catch (e) {}
    });
  }

  /* preview only: back to the form with the draft intact, because nothing was sent */
  q('[data-back]').addEventListener('click', function () {
    state.sent = false; state.id = newId();
    setBusy(false);
    viewDone.hidden = true; viewForm.hidden = false;
    if (notice) notice.hidden = false;
    wasReady = false; lastRing = Date.now(); cellState('');
    progress();
    form.elements.name.focus();
  });
  var clearBtn = q('[data-clear]');
  if (clearBtn) clearBtn.addEventListener('click', function () {
    form.reset(); dropParam('start'); dropParam('topic'); setStage('', true); setTopic('', true); clearDraft(); state.attempted = false;
    Object.keys(fields).forEach(function (k) { setError(fields[k], ''); });
    hideSummary(); fail.hidden = true; restored.hidden = true;
    progress();
    form.elements.name.focus(); announce('The form is empty.');
  });
  window.addEventListener('online', function () { if (!fail.hidden && !state.sending) announce('You are back online. You can try again.'); });

  /* reviewer tools: built only when there is no live destination, collapsed, at the very end of the page */
  if (PREVIEW) {
    var want = String(params.get('result') || '').toLowerCase();
    mode = { fail: 'fail', slow: 'slow', offline: 'offline' }[want] || 'ok';
    var host = document.querySelector('[data-controls]');
    if (host) {
      var det = document.createElement('details'); det.className = 'br-tools';
      var sm = document.createElement('summary'); sm.textContent = 'Reviewer tools'; det.appendChild(sm);
      var box = document.createElement('fieldset'); box.className = 'br-tools__box';
      var lg = document.createElement('legend'); lg.textContent = 'What should the next send do?'; box.appendChild(lg);
      var opts = document.createElement('div'); opts.className = 'br-tools__opts';
      [['ok', 'Received'], ['fail', 'Could not send'], ['slow', 'Slow connection'], ['offline', 'Offline']].forEach(function (o) {
        var l = document.createElement('label'), i = document.createElement('input');
        i.type = 'radio'; i.name = 'preview-result'; i.value = o[0]; i.checked = o[0] === mode;
        i.addEventListener('change', function () { if (i.checked) mode = o[0]; });
        l.appendChild(i); l.appendChild(document.createTextNode(o[1])); opts.appendChild(l);
      });
      box.appendChild(opts);
      var p = document.createElement('p'); p.textContent = 'For reviewers only. Nothing is transmitted whichever you choose, and these tools do not exist once the form is connected.'; box.appendChild(p);
      det.appendChild(box); host.appendChild(det);
    }
  } else if (notice) { notice.hidden = true; }

  loadDraft();
  /* a link from the homepage doors or from a What we build panel sets the starting point or the subject */
  var start = String(params.get('start') || '').toLowerCase();
  starters.forEach(function (b) { if (start && b.getAttribute('data-start-key') === start) setStage(b.getAttribute('data-starter'), true); });
  var topic = topicKey(params.get('topic'));
  if (topic) setTopic(topic, true);
  if (start || topic) saveDraft();
  progress();
  btn.disabled = false;
  if (wait) wait.remove();
})();
