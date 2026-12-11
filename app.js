(function () {
  'use strict';
  /* ---------- Themen ---------- */
  var CATS = [
    { id: 'general', name: 'General Admin', color: '#ffb600', topics: [
      { id: 'training', name: 'Trainings', icon: '🎓' },
      { id: 'spare_tool', name: 'Spare Parts & Tool Management', icon: '🧰' },
      { id: 'team_call', name: 'Team Call', icon: '📞' } ] },
    { id: 'other', name: 'Other Admin', color: '#7b61ff', topics: [
      { id: 'cx_support', name: 'Support ProCare Customer Experience Team', icon: '🎧', wide: true } ] },
    { id: 'customer', name: 'Customer', color: '#1f8a4c', topics: [
      { id: 'cust_ext', name: 'Customer extern', icon: '🏥' },
      { id: 'sales_internal', name: 'Sales/ Internal Support', icon: '🤝' },
      { id: 'cust_visits', name: 'Organizing Customer Visits', icon: '🗓️' } ] },
    { id: 'project', name: 'Project Work', color: '#0a84ff', topics: [
      { id: 'q12', name: 'Q12/ ProCare Culture', icon: '💬' },
      { id: 'sme', name: 'SME Support', icon: '🔬' },
      { id: 'eu', name: 'EU-Projects', icon: '🇪🇺' } ] }
  ];
  var TOPICS = {};
  CATS.forEach(function (c) { c.topics.forEach(function (t) { t.cat = c; TOPICS[t.id] = t; }); });

  /* ---------- Speicher ---------- */
  var KEY = 'adminzeiten.v2';
  var state = load();
  function load() {
    try { var s = JSON.parse(localStorage.getItem(KEY)); if (s && Array.isArray(s.entries)) return s; } catch (e) {}
    return { entries: [], active: null, name: '' };
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {} }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }

  /* ---------- Helfer ---------- */
  var $ = function (id) { return document.getElementById(id); };
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function dkey(ms) { var d = new Date(ms); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function hm(ms) { var d = new Date(ms); return pad(d.getHours()) + ':' + pad(d.getMinutes()); }
  function dur(ms) { var s = Math.max(0, Math.round(ms / 1000)); return pad(Math.floor(s / 3600)) + ':' + pad(Math.floor(s % 3600 / 60)) + ':' + pad(s % 60); }
  function dur2(ms) { var m = Math.round(ms / 60000); return Math.floor(m / 60) + ':' + pad(m % 60) + ' h'; }
  function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt !== undefined) e.textContent = txt; return e; }
  function topicName(id) { return TOPICS[id] ? TOPICS[id].name : id; }
  function topicIcon(id) { return TOPICS[id] ? TOPICS[id].icon : '❔'; }
  function fmtDay(key) { var p = key.split('-'); var d = new Date(+p[0], +p[1] - 1, +p[2]); return d.toLocaleDateString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric' }); }
  function dayTotals() {
    var t = dkey(Date.now()), sum = 0;
    state.entries.forEach(function (e) { if (dkey(e.start) === t) sum += e.end - e.start; });
    if (state.active && dkey(state.active.start) === t) sum += Date.now() - state.active.start;
    return sum;
  }
  function topicToday(id) {
    var t = dkey(Date.now()), sum = 0;
    state.entries.forEach(function (e) { if (e.topic === id && dkey(e.start) === t) sum += e.end - e.start; });
    if (state.active && state.active.topic === id && dkey(state.active.start) === t) sum += Date.now() - state.active.start;
    return sum;
  }

  /* ---------- Timer-Logik ---------- */
  function stopActive() {
    if (!state.active) return;
    var now = Date.now(), a = state.active;
    if (now - a.start >= 5000) state.entries.push({ id: uid(), topic: a.topic, start: a.start, end: now, note: '' });
    state.active = null;
  }
  function tap(id) {
    var same = state.active && state.active.topic === id;
    stopActive();
    if (!same) state.active = { topic: id, start: Date.now() };
    save(); renderAll();
    if (navigator.vibrate) navigator.vibrate(15);
  }

  /* ---------- Rendern: Tracken ---------- */
  function renderTiles() {
    var root = $('tiles'); root.textContent = '';
    CATS.forEach(function (c) {
      var sec = el('div', 'cat'); sec.style.setProperty('--c', c.color);
      sec.appendChild(el('h3', '', c.name));
      var grid = el('div', 'grid');
      c.topics.forEach(function (t) {
        var b = el('button', 'tile' + (t.wide ? ' wide' : '') + (state.active && state.active.topic === t.id ? ' active' : ''));
        b.type = 'button'; b.dataset.topic = t.id; b.style.setProperty('--c', c.color);
        b.appendChild(el('span', 'ic', t.icon));
        b.appendChild(el('span', 'nm', t.name));
        var tm = el('span', 'tm', 'Heute ' + dur2(topicToday(t.id))); tm.dataset.tm = t.id; b.appendChild(tm);
        b.addEventListener('click', function () { tap(t.id); });
        grid.appendChild(b);
      });
      sec.appendChild(grid); root.appendChild(sec);
    });
  }
  function renderRunning() {
    var r = $('running');
    if (!state.active) { r.classList.add('hidden'); } else {
      r.classList.remove('hidden');
      $('r-icon').textContent = topicIcon(state.active.topic);
      $('r-name').textContent = topicName(state.active.topic);
      $('r-since').textContent = hm(state.active.start);
    }
    $('today').textContent = 'Heute: ' + dur2(dayTotals());
  }
  function tick() {
    if (state.active) $('r-timer').textContent = dur(Date.now() - state.active.start);
    $('today').textContent = 'Heute: ' + dur2(dayTotals());
    document.querySelectorAll('[data-tm]').forEach(function (n) { n.textContent = 'Heute ' + dur2(topicToday(n.dataset.tm)); });
  }

  /* ---------- Rendern: Verlauf ---------- */
  function renderHistory() {
    var root = $('history'); root.textContent = '';
    var list = state.entries.slice().sort(function (a, b) { return b.start - a.start; });
    if (!list.length) { root.appendChild(el('div', 'empty', 'Noch keine Buchungen.')); return; }
    var cur = null, tot = {};
    list.forEach(function (e) { var k = dkey(e.start); tot[k] = (tot[k] || 0) + e.end - e.start; });
    list.forEach(function (e) {
      var k = dkey(e.start);
      if (k !== cur) {
        cur = k; var d = el('div', 'day'); d.appendChild(el('span', '', fmtDay(k))); d.appendChild(el('span', '', dur2(tot[k]))); root.appendChild(d);
      }
      var b = el('button', 'item'); b.type = 'button';
      b.appendChild(el('span', 'ic', topicIcon(e.topic)));
      var mid = el('div', 'mid'); mid.appendChild(el('div', 't1', topicName(e.topic)));
      mid.appendChild(el('div', 't2', hm(e.start) + ' – ' + hm(e.end) + (e.note ? ' · ' + e.note : '')));
      b.appendChild(mid); b.appendChild(el('span', 'dur', dur2(e.end - e.start)));
      b.addEventListener('click', function () { openEdit(e); });
      root.appendChild(b);
    });
  }

  /* ---------- Bearbeiten ---------- */
  var editing = null;
  function fillTopics() {
    var s = $('f-topic'); s.textContent = '';
    CATS.forEach(function (c) {
      var g = document.createElement('optgroup'); g.label = c.name;
      c.topics.forEach(function (t) { var o = document.createElement('option'); o.value = t.id; o.textContent = t.icon + ' ' + t.name; g.appendChild(o); });
      s.appendChild(g);
    });
  }
  function toDateInput(ms) { return dkey(ms); }
  function openEdit(e) {
    editing = e || null; $('f-err').textContent = '';
    $('modal-title').textContent = e ? 'Buchung bearbeiten' : 'Buchung nachtragen';
    var base = e ? e.start : Date.now();
    var sel = $('f-topic');
    if (e && !TOPICS[e.topic]) { var o = document.createElement('option'); o.value = e.topic; o.textContent = e.topic; sel.insertBefore(o, sel.firstChild); }
    sel.value = e ? e.topic : 'training';
    $('f-date').value = toDateInput(base);
    $('f-start').value = e ? hm(e.start) : '08:00';
    $('f-end').value = e ? hm(e.end) : '09:00';
    $('f-note').value = e ? (e.note || '') : '';
    $('f-delete').classList.toggle('hidden', !e);
    $('modal').classList.remove('hidden');
  }
  function closeEdit() { $('modal').classList.add('hidden'); editing = null; }
  function parseLocal(d, t) { var p = d.split('-'), q = t.split(':'); return new Date(+p[0], +p[1] - 1, +p[2], +q[0], +q[1], 0, 0).getTime(); }
  $('edit-form').addEventListener('submit', function (ev) {
    ev.preventDefault();
    var d = $('f-date').value, s = $('f-start').value, e = $('f-end').value;
    if (!d || !s || !e) { $('f-err').textContent = 'Bitte Datum, Start und Ende angeben.'; return; }
    var st = parseLocal(d, s), en = parseLocal(d, e);
    if (en <= st) en += 86400000; // über Mitternacht
    if (en - st > 16 * 3600000) { $('f-err').textContent = 'Die Buchung darf höchstens 16 Stunden dauern.'; return; }
    var rec = { topic: $('f-topic').value, start: st, end: en, note: $('f-note').value.trim() };
    if (editing) Object.assign(editing, rec); else state.entries.push(Object.assign({ id: uid() }, rec));
    save(); closeEdit(); renderAll();
  });
  $('f-cancel').addEventListener('click', closeEdit);
  $('f-delete').addEventListener('click', function () {
    if (!editing || !confirm('Buchung wirklich löschen?')) return;
    state.entries = state.entries.filter(function (x) { return x !== editing; });
    save(); closeEdit(); renderAll();
  });
  $('modal').addEventListener('click', function (ev) { if (ev.target === $('modal')) closeEdit(); });
  $('add-manual').addEventListener('click', function () { openEdit(null); });
  $('r-stop').addEventListener('click', function () { stopActive(); save(); renderAll(); });

  /* ---------- Monat ---------- */
  var now0 = new Date(), mY = now0.getFullYear(), mM = now0.getMonth();
  var MONTHS = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
  function monthEntries() {
    return state.entries.filter(function (e) { var d = new Date(e.start); return d.getFullYear() === mY && d.getMonth() === mM; })
      .sort(function (a, b) { return a.start - b.start; });
  }
  function monthModel() {
    var list = monthEntries(), per = {}, known = {};
    list.forEach(function (e) { per[e.topic] = (per[e.topic] || 0) + (e.end - e.start) / 3600000; });
    var cats = CATS.map(function (c) {
      var topics = c.topics.map(function (t) { known[t.id] = 1; return { name: t.name, hours: per[t.id] || 0 }; });
      return { name: c.name, topics: topics, hours: topics.reduce(function (a, t) { return a + t.hours; }, 0) };
    });
    var other = Object.keys(per).filter(function (k) { return !known[k]; });
    if (other.length) { var ot = other.map(function (k) { return { name: k, hours: per[k] }; }); cats.push({ name: 'Sonstige', topics: ot, hours: ot.reduce(function (a, t) { return a + t.hours; }, 0) }); }
    var total = cats.reduce(function (a, c) { return a + c.hours; }, 0);
    return { list: list, cats: cats, total: total };
  }
  function fh(h) { var m = Math.round(h * 60); return Math.floor(m / 60) + ':' + pad(m % 60) + ' h'; }
  function renderMonth() {
    $('m-label').textContent = MONTHS[mM] + ' ' + mY;
    $('tech-name').value = state.name || '';
    var m = monthModel(), root = $('m-summary'); root.textContent = '';
    if (!m.list.length) { root.appendChild(el('div', 'empty', 'Keine Buchungen in diesem Monat.')); }
    m.cats.forEach(function (c) {
      if (!c.hours) return;
      var box = el('div', 'sum-cat'); var h = el('div', 'h'); h.appendChild(el('span', '', c.name)); h.appendChild(el('span', '', fh(c.hours))); box.appendChild(h);
      c.topics.forEach(function (t) { if (!t.hours) return; var l = el('div', 'l'); l.appendChild(el('span', '', t.name)); l.appendChild(el('span', '', fh(t.hours))); box.appendChild(l); });
      root.appendChild(box);
    });
    if (m.list.length) { var tt = el('div', 'sum-total'); tt.appendChild(el('span', '', 'Gesamt')); tt.appendChild(el('span', '', fh(m.total))); root.appendChild(tt); }
  }
  $('m-prev').addEventListener('click', function () { mM--; if (mM < 0) { mM = 11; mY--; } renderMonth(); });
  $('m-next').addEventListener('click', function () { mM++; if (mM > 11) { mM = 0; mY++; } renderMonth(); });
  $('tech-name').addEventListener('input', function () { state.name = this.value; save(); });

  function serial(ms) { var d = new Date(ms); return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000 + 25569; }
  function frac(ms) { var d = new Date(ms); return (d.getHours() * 3600 + d.getMinutes() * 60 + d.getSeconds()) / 86400; }
  function catOf(id) { return TOPICS[id] ? TOPICS[id].cat.name : 'Sonstige'; }
  function safe(s) { return (s || '').replace(/[^A-Za-z0-9ÄÖÜäöüß_-]+/g, '_').replace(/^_+|_+$/g, ''); }
  $('export').addEventListener('click', function () {
    var msg = $('export-msg'); msg.textContent = '';
    var m = monthModel();
    if (!m.list.length) { msg.textContent = 'Für diesen Monat gibt es keine Buchungen.'; return; }
    var model = {
      name: state.name, monthLabel: MONTHS[mM] + ' ' + mY, categories: m.cats, totalHours: m.total,
      bookings: m.list.map(function (e) { return { date: serial(e.start), start: frac(e.start), end: frac(e.end), category: catOf(e.topic), topic: topicName(e.topic), hours: (e.end - e.start) / 3600000, note: e.note }; })
    };
    var fname = 'Admin-Zeiten_' + mY + '-' + pad(mM + 1) + (safe(state.name) ? '_' + safe(state.name) : '') + '.xlsx';
    XlsxLite.build(JSZip, model, 'blob').then(function (blob) {
      var file = new File([blob], fname, { type: blob.type });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        return navigator.share({ files: [file], title: fname }).catch(function (e) { if (e && e.name !== 'AbortError') throw e; });
      }
      var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = fname;
      document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
      msg.textContent = 'Datei erstellt: ' + fname;
    }).catch(function (e) { msg.textContent = 'Export fehlgeschlagen: ' + (e && e.message ? e.message : e); });
  });

  /* ---------- Tabs ---------- */
  document.querySelectorAll('.tabbar button').forEach(function (b) {
    b.addEventListener('click', function () {
      document.querySelectorAll('.tabbar button').forEach(function (x) { x.classList.toggle('active', x === b); });
      document.querySelectorAll('.tab').forEach(function (t) { t.classList.toggle('active', t.id === 'tab-' + b.dataset.tab); });
      if (b.dataset.tab === 'history') renderHistory();
      if (b.dataset.tab === 'month') renderMonth();
      window.scrollTo(0, 0);
    });
  });

  function renderAll() { renderTiles(); renderRunning(); renderHistory(); renderMonth(); tick(); }
  fillTopics(); renderAll();
  setInterval(tick, 1000);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) { renderAll(); } });
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(function () {});
  window.__AZ = { state: function () { return state; } };
})();
