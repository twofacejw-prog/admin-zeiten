/* Admin-Zeiten Tracker – Logik */
(function (root) {
  'use strict';

  // ---------- Kategorien ----------
  const GROUPS = [
    { id: 'general', name: 'General Admin', color: '#0a84ff', items: [
      { id: 'Trainings', icon: '🎓' },
      { id: 'Spare Part Management', icon: '📦' },
      { id: 'KPI Overview', icon: '📊' },
      { id: 'Tool & Equipment Management', icon: '🧰' } ] },
    { id: 'other', name: 'Other Admin', color: '#bf5af2', items: [
      { id: 'Support ProCare Customer Experience Team', icon: '🛟' } ] },
    { id: 'customer', name: 'Customer', color: '#30b050', items: [
      { id: 'Customer intern', icon: '🏢' },
      { id: 'Customer extern', icon: '🏥' },
      { id: 'Organizing Customer Visits', icon: '📅' },
      { id: 'Sales Support', icon: '💼' } ] },
    { id: 'project', name: 'Projekt Work', color: '#ff9f0a', items: [
      { id: 'Q12', icon: '📋' },
      { id: 'SME', icon: '🧠' },
      { id: 'EU-Projects', icon: '🇪🇺' } ] },
  ];
  const ALL = [];
  GROUPS.forEach(g => g.items.forEach(i => ALL.push({ group: g.name, groupId: g.id, topic: i.id, icon: i.icon, color: g.color })));
  const find = (group, topic) => ALL.find(a => a.group === group && a.topic === topic);

  // ---------- Hilfsfunktionen ----------
  const pad = n => String(n).padStart(2, '0');
  const durMin = e => Math.max(1, Math.round((e.end - e.start) / 60000));
  const fmtHM = min => `${Math.floor(min / 60)}:${pad(min % 60)}`;
  const fmtTime = ms => { const d = new Date(ms); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
  const dayKey = ms => { const d = new Date(ms); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
  const monthKey = ms => dayKey(ms).slice(0, 7);
  const MONTHS = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
  const WD = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
  const monthLabel = k => { const [y, m] = k.split('-'); return `${MONTHS[+m - 1]} ${y}`; };
  const excelDate = ms => { const d = new Date(ms); return (Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(1899, 11, 30)) / 86400000; };
  const escHtml = s => String(s).replace(/[<>&"]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c]));

  // ---------- Excel-Export ----------
  function buildWorkbook(entries, tech, mKey) {
    const { Sheet, build, S } = root.XLSXLite;
    const list = entries.filter(e => monthKey(e.start) === mKey).sort((a, b) => a.start - b.start);

    // Blatt 2: Buchungen
    const b = new Sheet('Buchungen', [12, 8, 8, 18, 42, 12, 14, 40]);
    b.freeze = 1;
    b.add(['Datum', 'Start', 'Ende', 'Hauptkategorie', 'Thema', 'Dauer (h)', 'Dauer (hh:mm)', 'Notiz'].map(v => ({ v, s: S.HEADER })));
    list.forEach(e => {
      const m = durMin(e);
      b.add([{ v: excelDate(e.start), s: S.DATE }, fmtTime(e.start), fmtTime(e.end), e.group, e.topic,
        { v: m / 60, s: S.NUM }, fmtHM(m), e.note || '']);
    });

    // Blatt 1: Zusammenfassung
    const sum = (g, t) => list.filter(e => e.group === g && (t === undefined || e.topic === t)).reduce((s, e) => s + durMin(e) / 60, 0);
    const total = list.reduce((s, e) => s + durMin(e) / 60, 0);
    const z = new Sheet('Zusammenfassung', [20, 44, 12, 10]);
    z.add([{ v: 'Admin-Zeiten', s: S.TITLE }]);
    z.add([{ v: 'Techniker:', s: S.BOLD }, tech || '–']);
    z.add([{ v: 'Monat:', s: S.BOLD }, monthLabel(mKey)]);
    z.add([]);
    z.add(['Hauptkategorie', 'Thema', 'Stunden', 'Anteil'].map(v => ({ v, s: S.HEADER })));
    const first = z.rows.length + 1;
    const totalRow = first + ALL.length + 1; // Zeile der Gesamtsumme
    ALL.forEach((a, i) => {
      const r = first + i, h = sum(a.group, a.topic);
      z.add([a.group, a.topic,
        { f: `SUMIFS(Buchungen!$F:$F,Buchungen!$D:$D,A${r},Buchungen!$E:$E,B${r})`, v: h, s: S.NUM },
        { f: `IF($C$${totalRow}=0,0,C${r}/$C$${totalRow})`, v: total ? h / total : 0, s: S.PCT }]);
    });
    z.add([{ v: 'Gesamt', s: S.BOLD }, null,
      { f: `SUM(C${first}:C${first + ALL.length - 1})`, v: total, s: S.BOLDNUM }, null]);
    z.add([]);
    z.add(['Summe je Hauptkategorie', null, null, null].map(v => v && { v, s: S.HEADER }).map(v => v || { v: '', s: S.HEADER }));
    GROUPS.forEach(g => {
      const r = z.rows.length + 1, h = sum(g.name);
      z.add([{ v: g.name, s: S.BOLD }, null,
        { f: `SUMIFS(Buchungen!$F:$F,Buchungen!$D:$D,A${r})`, v: h, s: S.BOLDNUM },
        { f: `IF($C$${totalRow}=0,0,C${r}/$C$${totalRow})`, v: total ? h / total : 0, s: S.BOLDPCT }]);
    });
    return build([z, b]);
  }

  root.AdminTime = { GROUPS, ALL, buildWorkbook, durMin, fmtHM, monthKey, monthLabel };
  if (typeof window === 'undefined') return; // Node-Test: ab hier nur Browser-UI

  // ---------- Zustand ----------
  const $ = s => document.querySelector(s);
  const load = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v === null ? d : v; } catch (e) { return d; } };
  const save = (k, v) => localStorage.setItem(k, JSON.stringify(v));
  let entries = load('entries', []);
  let active = load('active', null); // {group, topic, start}
  let tech = load('tech', '');
  let viewMonth = monthKey(Date.now());
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

  // ---------- Tracken ----------
  function stopActive() {
    if (!active) return null;
    const end = Date.now();
    let e = null;
    if (end - active.start >= 30000) {
      e = { id: uid(), group: active.group, topic: active.topic, start: active.start, end, note: '' };
      entries.push(e); save('entries', entries);
    }
    active = null; save('active', null);
    return e;
  }
  function tapTile(group, topic) {
    if (active && active.group === group && active.topic === topic) {
      const e = stopActive();
      toast(e ? `Gestoppt: ${topic} (${fmtHM(durMin(e))} h)` : 'Zu kurz – nicht gespeichert');
      if (e && durMin(e) > 600) toast('Timer lief über 10 Stunden – bitte im Verlauf prüfen', 4500);
    } else {
      stopActive();
      active = { group, topic, start: Date.now() }; save('active', active);
      toast(`Gestartet: ${topic}`);
    }
    renderTrack();
  }

  function renderTrack() {
    $('#tiles').innerHTML = GROUPS.map(g => `
      <section class="grp"><h2 style="color:${g.color}">${g.name}</h2><div class="grid">
      ${g.items.map(i => {
        const on = active && active.group === g.name && active.topic === i.id;
        return `<button class="tile ${on ? 'on' : ''}" style="--c:${g.color}" data-g="${g.name}" data-t="${i.id}">
          <span class="ic">${i.icon}</span><span class="lb">${escHtml(i.id)}</span>${on ? '<span class="badge">● läuft</span>' : ''}</button>`;
      }).join('')}</div></section>`).join('');
    document.querySelectorAll('.tile').forEach(b => b.onclick = () => tapTile(b.dataset.g, b.dataset.t));
    tick();
  }

  function tick() {
    const bar = $('#now');
    const todayMin = entries.filter(e => dayKey(e.start) === dayKey(Date.now())).reduce((s, e) => s + durMin(e), 0);
    let runMin = 0;
    if (active) {
      const sec = Math.floor((Date.now() - active.start) / 1000);
      runMin = Math.floor(sec / 60);
      const a = find(active.group, active.topic);
      bar.className = 'now run';
      bar.innerHTML = `<div><div class="nt">${a ? a.icon : ''} ${escHtml(active.topic)}</div><div class="ns">${escHtml(active.group)} · seit ${fmtTime(active.start)}</div></div>
        <div class="clock">${pad(Math.floor(sec / 3600))}:${pad(Math.floor(sec / 60) % 60)}:${pad(sec % 60)}</div>`;
    } else {
      bar.className = 'now';
      bar.innerHTML = `<div><div class="nt">Kein Timer aktiv</div><div class="ns">Kachel antippen zum Starten</div></div>`;
    }
    $('#today').textContent = `Heute: ${fmtHM(todayMin + runMin)} h`;
  }
  setInterval(tick, 1000);
  document.addEventListener('visibilitychange', tick);

  // ---------- Monatsauswahl ----------
  function monthOptions() {
    const set = new Set([monthKey(Date.now()), viewMonth]);
    entries.forEach(e => set.add(monthKey(e.start)));
    const d = new Date(); for (let i = 0; i < 6; i++) { set.add(monthKey(new Date(d.getFullYear(), d.getMonth() - i, 1).getTime())); }
    return [...set].sort().reverse();
  }
  function renderMonthSelects() {
    const html = monthOptions().map(k => `<option value="${k}" ${k === viewMonth ? 'selected' : ''}>${monthLabel(k)}</option>`).join('');
    document.querySelectorAll('.msel').forEach(s => { s.innerHTML = html; s.onchange = () => { viewMonth = s.value; renderHistory(); renderExport(); renderMonthSelects(); }; });
  }

  // ---------- Verlauf ----------
  function renderHistory() {
    const list = entries.filter(e => monthKey(e.start) === viewMonth).sort((a, b) => b.start - a.start);
    if (!list.length) { $('#hist').innerHTML = '<p class="empty">Keine Buchungen in diesem Monat.</p>'; return; }
    let html = '', cur = '';
    list.forEach(e => {
      const dk = dayKey(e.start);
      if (dk !== cur) {
        cur = dk;
        const dm = list.filter(x => dayKey(x.start) === dk).reduce((s, x) => s + durMin(x), 0);
        const d = new Date(e.start);
        html += `<div class="day"><span>${WD[d.getDay()]}, ${pad(d.getDate())}.${pad(d.getMonth() + 1)}.</span><span>${fmtHM(dm)} h</span></div>`;
      }
      const a = find(e.group, e.topic);
      html += `<button class="row" data-id="${e.id}"><span class="ic">${a ? a.icon : '•'}</span>
        <span class="rt"><b>${escHtml(e.topic)}</b><small>${fmtTime(e.start)}–${fmtTime(e.end)}${e.note ? ' · ' + escHtml(e.note) : ''}</small></span>
        <span class="rd">${fmtHM(durMin(e))}</span></button>`;
    });
    $('#hist').innerHTML = html;
    document.querySelectorAll('#hist .row').forEach(r => r.onclick = () => openEdit(entries.find(e => e.id === r.dataset.id)));
  }

  // ---------- Bearbeiten / Manuell ----------
  function openEdit(e) {
    const isNew = !e;
    const now = new Date();
    const sod = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const s = e ? new Date(e.start) : new Date(Math.max(sod, now.getTime() - 1800000)), en = e ? new Date(e.end) : now;
    const dateStr = `${s.getFullYear()}-${pad(s.getMonth() + 1)}-${pad(s.getDate())}`;
    const opts = ALL.map((a, i) => `<option value="${i}" ${e && a.group === e.group && a.topic === e.topic ? 'selected' : ''}>${a.icon} ${escHtml(a.group)} – ${escHtml(a.topic)}</option>`).join('');
    $('#modal').innerHTML = `<div class="sheet"><h3>${isNew ? 'Zeit manuell erfassen' : 'Buchung bearbeiten'}</h3>
      <label>Thema<select id="f-topic">${opts}</select></label>
      <label>Datum<input type="date" id="f-date" value="${dateStr}"></label>
      <div class="two"><label>Start<input type="time" id="f-start" value="${pad(s.getHours())}:${pad(s.getMinutes())}"></label>
      <label>Ende<input type="time" id="f-end" value="${pad(en.getHours())}:${pad(en.getMinutes())}"></label></div>
      <label>Notiz (optional)<input type="text" id="f-note" value="${e ? escHtml(e.note || '') : ''}" maxlength="120"></label>
      <div class="btns">${isNew ? '' : '<button class="danger" id="f-del">Löschen</button>'}<button id="f-cancel">Abbrechen</button><button class="primary" id="f-ok">Speichern</button></div></div>`;
    $('#modal').classList.add('open');
    $('#f-cancel').onclick = closeModal;
    if (!isNew) $('#f-del').onclick = () => { if (confirm('Buchung löschen?')) { entries = entries.filter(x => x.id !== e.id); save('entries', entries); closeModal(); refreshAll(); } };
    $('#f-ok').onclick = () => {
      const a = ALL[+$('#f-topic').value];
      const [y, m, d] = $('#f-date').value.split('-').map(Number);
      const [sh, sm] = $('#f-start').value.split(':').map(Number);
      const [eh, em] = $('#f-end').value.split(':').map(Number);
      if (!y || isNaN(sh) || isNaN(eh)) return alert('Bitte Datum, Start und Ende angeben.');
      const start = new Date(y, m - 1, d, sh, sm).getTime(), end = new Date(y, m - 1, d, eh, em).getTime();
      if (end <= start) return alert('Das Ende muss nach dem Start liegen.');
      const rec = { id: e ? e.id : uid(), group: a.group, topic: a.topic, start, end, note: $('#f-note').value.trim() };
      if (e) Object.assign(e, rec); else entries.push(rec);
      save('entries', entries); viewMonth = monthKey(start); closeModal(); refreshAll();
    };
  }
  function closeModal() { $('#modal').classList.remove('open'); $('#modal').innerHTML = ''; }

  // ---------- Export ----------
  function renderExport() {
    const list = entries.filter(e => monthKey(e.start) === viewMonth);
    const total = list.reduce((s, e) => s + durMin(e), 0);
    let html = `<div class="card"><div class="big">${fmtHM(total)} h</div><div class="sub">${list.length} Buchungen · ${monthLabel(viewMonth)}</div></div>`;
    GROUPS.forEach(g => {
      const m = list.filter(e => e.group === g.name).reduce((s, e) => s + durMin(e), 0);
      html += `<div class="sumrow" style="border-color:${g.color}"><b>${g.name}</b><b>${fmtHM(m)} h</b></div>`;
      g.items.forEach(i => {
        const mm = list.filter(e => e.group === g.name && e.topic === i.id).reduce((s, e) => s + durMin(e), 0);
        html += `<div class="sumsub"><span>${i.icon} ${escHtml(i.id)}</span><span>${fmtHM(mm)}</span></div>`;
      });
    });
    $('#sum').innerHTML = html;
  }

  async function doExport() {
    if (!tech) return askName(doExport);
    if (active && !confirm('Es läuft noch ein Timer. Soll er vor dem Export gestoppt werden?')) { /* weiter ohne Stopp */ }
    else if (active) { stopActive(); refreshAll(); }
    const bytes = buildWorkbook(entries, tech, viewMonth);
    const safe = tech.replace(/[^\wäöüÄÖÜß-]+/g, '_');
    const name = `Admin-Zeiten_${viewMonth}_${safe}.xlsx`;
    const type = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
    const file = new File([bytes], name, { type });
    try {
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: `Admin-Zeiten ${monthLabel(viewMonth)}`, text: `Admin-Zeiten ${monthLabel(viewMonth)} – ${tech}` });
        return;
      }
    } catch (err) { if (err && err.name === 'AbortError') return; }
    const url = URL.createObjectURL(new Blob([bytes], { type }));
    const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 2000);
  }

  // ---------- Name ----------
  function askName(then) {
    $('#modal').innerHTML = `<div class="sheet"><h3>Dein Name</h3><p class="hint">Wird in der Excel-Datei angezeigt.</p>
      <label>Vor- und Nachname<input type="text" id="f-name" value="${escHtml(tech)}" autocomplete="name"></label>
      <div class="btns"><button class="primary" id="f-ok">Speichern</button></div></div>`;
    $('#modal').classList.add('open');
    $('#f-ok').onclick = () => {
      const v = $('#f-name').value.trim(); if (!v) return;
      tech = v; save('tech', tech); closeModal(); $('#who').textContent = tech; if (then) then();
    };
  }

  // ---------- UI ----------
  let tt;
  function toast(msg, ms) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('show'), ms || 2200); }
  function refreshAll() { renderTrack(); renderMonthSelects(); renderHistory(); renderExport(); }
  function showTab(n) {
    document.querySelectorAll('.tab').forEach(t => t.classList.toggle('on', t.id === 'tab-' + n));
    document.querySelectorAll('.nav button').forEach(b => b.classList.toggle('on', b.dataset.tab === n));
    if (n !== 'track') { viewMonth = viewMonth; renderMonthSelects(); renderHistory(); renderExport(); }
    window.scrollTo(0, 0);
  }

  document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('.nav button').forEach(b => b.onclick = () => showTab(b.dataset.tab));
    $('#who').textContent = tech || 'Name festlegen';
    $('#who').onclick = () => askName();
    $('#add').onclick = () => openEdit(null);
    $('#export').onclick = doExport;
    refreshAll();
    if (!tech) askName();
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  });
})(typeof window !== 'undefined' ? window : globalThis);
