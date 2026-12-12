'use strict';

/* ============================================================
   Gym Log – Trainingsplan (6 Wochen, Personal Training)
   Daten liegen nur auf diesem Gerät (localStorage).
   ============================================================ */

const APP_VERSION = '1.0.0';
const STORE_KEY = 'gymlog.v1';
const BACKUP_WARN_DAYS = 14;

// Übungstypen: w = Gewicht + Wdh, r = nur Wdh, t = Zeit (Sekunden)
const PLANS = {
  upper: {
    name: 'Upper Body', sub: 'Oberkörper',
    warmup: 'Aufwärmen: 1 Aufwärmsatz pro Muskelgruppe.',
    ex: [
      ['Brustpresse – untere Brust', 3, '8–10'],
      ['Latzug', 3, '8–10'],
      ['Brustpresse – obere Brust', 3, '8–10'],
      ['Rudern zum Bauch', 2, '8–10'],
      ['Rudern zur Brust', 2, '8–10'],
      ['Seitheben am Seilzug', 3, '10–12'],
      ['Trizeps am Seilzug', 2, '10–12'],
      ['Bizepscurls', 2, '10–12'],
    ],
  },
  lower: {
    name: 'Lower Body', sub: 'Unterkörper',
    warmup: 'Aufwärmen: 10–15 Minuten am Rad oder Laufband.',
    ex: [
      ['Beinpresse', 3, '8–10'],
      ['Beinstrecker', 3, '8–10'],
      ['Beinbeuger', 3, '8–10'],
      ['Wadenheben', 3, '10–12'],
      ['Untere-Rücken-Maschine', 2, '10–12'],
      ['Sit-ups', 2, '15–20', 'r'],
      ['Plank', 2, '1 min', 't'],
    ],
  },
  fb1: {
    name: 'Full Body 1', sub: 'Ganzkörper',
    warmup: 'Aufwärmen: 10 Minuten laufen, anschließend ein Aufwärmsatz.',
    ex: [
      ['Brustpresse – normal', 3, '8–10'],
      ['Latzug', 2, '8–10'],
      ['Schulterdrücken', 3, '8–10'],
      ['Rudern zum Bauch', 2, '8–10'],
      ['Beinpresse', 3, '8–10'],
      ['Wadenheben', 3, '10–12'],
      ['Trizeps am Seilzug', 2, '10–12'],
      ['Bizepscurls', 2, '10–12'],
      ['Sit-ups', 2, '15–20', 'r'],
    ],
  },
  fb2: {
    name: 'Full Body 2', sub: 'Ganzkörper',
    warmup: 'Aufwärmen: 10 Minuten laufen, anschließend ein Aufwärmsatz.',
    ex: [
      ['Butterfly', 3, '8–10'],
      ['Latzug', 2, '8–10'],
      ['Schulterdrücken', 3, '8–10'],
      ['Rudern zur Brust', 2, '8–10'],
      ['Beinbeuger', 2, '8–10'],
      ['Beinstrecker', 2, '8–10'],
      ['Wadenheben', 3, '10–12'],
      ['Trizeps am Seilzug', 2, '10–12'],
      ['Bizepscurls', 2, '10–12'],
      ['Plank', 2, '1 min', 't'],
    ],
  },
};

// Übungen in Objekte umwandeln; der Schlüssel ist planübergreifend gleich,
// damit „Letztes Mal“ z. B. beim Latzug aus jedem Training kommt.
const slug = (s) => s.toLowerCase()
  .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
  .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
for (const p of Object.values(PLANS)) {
  p.ex = p.ex.map(([n, s, r, t]) => ({ k: slug(n), n, s, r, t: t || 'w' }));
}

const OPTION_WORKOUTS = { 1: ['upper', 'lower', 'fb1', 'fb2'], 2: ['fb1', 'fb2'] };

/* ---------------- Speicher ---------------- */

function emptyState() {
  return { v: 1, settings: { option: 1 }, sessions: [], lastBackup: null };
}
let state = load();

function load() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return emptyState();
    const s = JSON.parse(raw);
    if (!s || !Array.isArray(s.sessions)) return emptyState();
    s.settings = Object.assign({ option: 1 }, s.settings || {});
    return s;
  } catch (e) {
    return emptyState();
  }
}
function save() {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(state));
  } catch (e) {
    toast('Speichern fehlgeschlagen – Speicher voll?');
  }
}
if (navigator.storage && navigator.storage.persist) {
  navigator.storage.persist().catch(() => {});
}

/* ---------------- Hilfsfunktionen ---------------- */

const $ = (sel, el = document) => el.querySelector(sel);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

function todayStr() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
function dayNum(dateStr) { // Tage seit Epoche (UTC, ohne Zeitzonenprobleme)
  const [y, m, d] = dateStr.split('-').map(Number);
  return Math.floor(Date.UTC(y, m - 1, d) / 86400000);
}
function mondayNum(dateStr) {
  const n = dayNum(dateStr);
  const dow = (new Date(n * 86400000).getUTCDay() + 6) % 7; // Mo = 0
  return n - dow;
}
function fmtDate(dateStr, withWeekday = true) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  const wd = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'][dt.getDay()];
  return `${withWeekday ? wd + ', ' : ''}${d}.${m}.`;
}
function fmtNum(v) {
  if (v === '' || v == null) return '';
  return String(v).replace('.', ',');
}
function parseNum(v) {
  const s = String(v).trim().replace(',', '.');
  if (s === '') return '';
  const n = Number(s);
  return Number.isFinite(n) ? n : '';
}

function sortedSessions() {
  return state.sessions.slice().sort((a, b) =>
    a.date === b.date ? a.startedAt - b.startedAt : (a.date < b.date ? -1 : 1));
}
function hasData(sess) {
  return Object.values(sess.entries).some((sets) => sets.some((x) => x.done));
}
function firstDate() {
  const withData = sortedSessions().filter(hasData);
  return withData.length ? withData[0].date : null;
}
function weekNo(dateStr) {
  const f = firstDate();
  if (!f) return 1;
  return Math.max(1, Math.floor((mondayNum(dateStr) - mondayNum(f)) / 7) + 1);
}

// Letzte erledigte Sätze einer Übung vor einer bestimmten Session
function lastPerf(exKey, beforeSess) {
  const list = sortedSessions();
  let idx = beforeSess ? list.findIndex((s) => s.id === beforeSess.id) : list.length;
  if (idx < 0) idx = list.length;
  for (let i = idx - 1; i >= 0; i--) {
    const sets = list[i].entries[exKey];
    if (!sets) continue;
    const done = sets.filter((x) => x.done);
    if (done.length) return { date: list[i].date, sets: done };
  }
  return null;
}

function lastFinished(keys) {
  let best = null;
  for (const s of state.sessions) {
    if (!s.finishedAt || !keys.includes(s.workout) || !hasData(s)) continue;
    if (!best || s.finishedAt > best.finishedAt) best = s;
  }
  return best;
}

// Vorschlag fürs nächste Training
function suggestion() {
  if (state.settings.option === 2) return 'fb';
  const last = lastFinished(['upper', 'lower', 'fb1', 'fb2']);
  if (!last) return 'upper';
  if (last.workout === 'upper') return 'lower';
  if (last.workout === 'lower') return 'fb';
  return 'upper';
}

function openSession() {
  return state.sessions.find((s) => !s.finishedAt);
}

function setsSummary(ex, sets) {
  if (ex.t === 'r') return sets.map((x) => x.reps).join(' / ') + ' Wdh.';
  if (ex.t === 't') return sets.map((x) => x.reps).join(' / ') + ' s';
  const kgs = sets.map((x) => x.kg);
  const allSame = kgs.every((k) => k === kgs[0]);
  if (allSame && kgs[0] !== '') return `${fmtNum(kgs[0])} kg × ${sets.map((x) => x.reps).join(' / ')}`;
  return sets.map((x) => `${x.kg === '' ? '–' : fmtNum(x.kg)}×${x.reps}`).join(' · ') + ' (kg×Wdh.)';
}

/* ---------------- Toast ---------------- */

let toastTimer;
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 2600);
}

/* ---------------- Routing ---------------- */

const view = $('#view');
function setTop(title, meta = '', backHref = null) {
  $('#title').textContent = title;
  $('#topmeta').textContent = meta;
  const b = $('#back');
  b.hidden = !backHref;
  b.onclick = backHref ? () => { location.hash = backHref; } : null;
}
function setTab(tab) {
  document.querySelectorAll('.tabbar a').forEach((a) => a.classList.toggle('active', a.dataset.tab === tab));
}

function route() {
  const h = location.hash.replace(/^#/, '') || '/';
  document.body.classList.remove('in-session');
  window.scrollTo(0, 0);
  if (h.startsWith('/s/')) return renderSession(h.slice(3));
  if (h === '/verlauf') return renderHistory();
  if (h === '/einstellungen') return renderSettings();
  return renderHome();
}
window.addEventListener('hashchange', route);

/* ---------------- Startseite ---------------- */

function backupDaysAgo() {
  if (!state.lastBackup) return null;
  return Math.floor((Date.now() - state.lastBackup) / 86400000);
}

function renderHome() {
  setTab('home');
  const wk = state.sessions.some(hasData) ? weekNo(todayStr()) : 1;
  setTop('Gym Log', `Woche ${wk} · Option ${state.settings.option}`);

  const open = openSession();
  let html = '';

  if (open) {
    const p = PLANS[open.workout];
    html += `
      <div class="card hero">
        <h2>Laufendes Training</h2>
        <h3>${esc(p.name)}</h3>
        <div class="meta">${fmtDate(open.date)} · Woche ${weekNo(open.date)}</div>
        <a class="btn" href="#/s/${open.id}">Training fortsetzen</a>
      </div>`;
  } else {
    const sug = suggestion();
    if (sug === 'fb') {
      const lastFb = lastFinished(['fb1', 'fb2']);
      const hint = lastFb ? `Zuletzt: ${PLANS[lastFb.workout].name} (${fmtDate(lastFb.date, false)})` : 'Noch kein Full Body gemacht';
      html += `
        <div class="card hero">
          <h2>Nächstes Training</h2>
          <h3>Full Body</h3>
          <div class="meta">${esc(hint)}</div>
          <div class="btn-row">
            <button class="btn" data-start="fb1">Full Body 1</button>
            <button class="btn" data-start="fb2">Full Body 2</button>
          </div>
        </div>`;
    } else {
      const p = PLANS[sug];
      html += `
        <div class="card hero">
          <h2>Nächstes Training</h2>
          <h3>${esc(p.name)}</h3>
          <div class="meta">${esc(p.sub)} · ${p.ex.length} Übungen</div>
          <button class="btn" data-start="${sug}">Training starten</button>
        </div>`;
    }
  }

  // Backup-Hinweis
  const days = backupDaysAgo();
  if (state.sessions.some(hasData) && (days === null || days >= BACKUP_WARN_DAYS)) {
    html += `
      <div class="card notice">
        <strong>${days === null ? 'Noch kein Backup gemacht' : `Letztes Backup vor ${days} Tagen`}</strong>
        <div class="small">Deine Daten liegen nur auf diesem Handy.</div>
        <button class="btn secondary" data-action="backup">Backup jetzt speichern</button>
      </div>`;
  }

  if (!open) {
    const others = OPTION_WORKOUTS[state.settings.option];
    html += `<div class="section-title">Anderes Training wählen</div><div class="list">`;
    for (const k of others) {
      html += `<button class="list-item" data-start="${k}">
        <span><span class="t">${esc(PLANS[k].name)}</span><br><span class="s">${esc(PLANS[k].sub)}</span></span>
        <span class="chev">›</span></button>`;
    }
    html += `</div>`;
  }

  const recent = sortedSessions().filter((s) => s.finishedAt && hasData(s)).reverse().slice(0, 6);
  if (recent.length) {
    html += `<div class="section-title">Letzte Trainings</div><div class="list">`;
    for (const s of recent) {
      const done = Object.values(s.entries).reduce((n, sets) => n + sets.filter((x) => x.done).length, 0);
      html += `<a class="list-item" href="#/s/${s.id}">
        <span><span class="t">${esc(PLANS[s.workout].name)}</span><br>
        <span class="s">${fmtDate(s.date)} · Woche ${weekNo(s.date)} · ${done} Sätze</span></span>
        <span class="chev">›</span></a>`;
    }
    html += `</div>`;
  }

  if (deferredInstall && !isStandalone()) {
    html += `<button class="btn secondary" style="margin-top:18px" data-action="install">📲 App installieren</button>`;
  }

  view.innerHTML = html;
  view.querySelectorAll('[data-start]').forEach((b) => b.addEventListener('click', () => startSession(b.dataset.start)));
  view.querySelector('[data-action="backup"]')?.addEventListener('click', exportBackup);
  view.querySelector('[data-action="install"]')?.addEventListener('click', doInstall);
}

function startSession(workout) {
  const existing = openSession();
  if (existing) { location.hash = `#/s/${existing.id}`; return; }
  const plan = PLANS[workout];
  const sess = { id: uid(), workout, date: todayStr(), startedAt: Date.now(), finishedAt: null, entries: {} };
  // Gewichte vom letzten Mal vorausfüllen
  for (const ex of plan.ex) {
    const prev = lastPerf(ex.k, null);
    sess.entries[ex.k] = Array.from({ length: ex.s }, (_, i) => {
      const ps = prev ? (prev.sets[i] || prev.sets[prev.sets.length - 1]) : null;
      return { kg: ex.t === 'w' && ps ? ps.kg : '', reps: '', done: false };
    });
  }
  state.sessions.push(sess);
  save();
  location.hash = `#/s/${sess.id}`;
}

/* ---------------- Training ---------------- */

function renderSession(id) {
  const sess = state.sessions.find((s) => s.id === id);
  if (!sess) { location.hash = '#/'; return; }
  const plan = PLANS[sess.workout];
  const isOpen = !sess.finishedAt;
  document.body.classList.add('in-session');
  setTop(plan.name, `Woche ${weekNo(sess.date)} · ${fmtDate(sess.date)}`, '#/');

  let html = `<div class="warmup">🔥 ${esc(plan.warmup)}</div>`;

  plan.ex.forEach((ex) => {
    if (!sess.entries[ex.k]) sess.entries[ex.k] = Array.from({ length: ex.s }, () => ({ kg: '', reps: '', done: false }));
    const sets = sess.entries[ex.k];
    const prev = lastPerf(ex.k, sess);
    const lastTxt = prev
      ? `Letztes Mal (${fmtDate(prev.date, false)}): <b>${esc(setsSummary(ex, prev.sets))}</b>`
      : 'Letztes Mal: –';
    html += `<div class="card ex" data-ex="${ex.k}">
      <div class="ex-head"><p class="ex-name">${esc(ex.n)}</p><span class="ex-target">${ex.s} × ${esc(ex.r)}</span></div>
      <div class="ex-last">${lastTxt}</div>`;
    sets.forEach((st, i) => {
      const ps = prev ? (prev.sets[i] || prev.sets[prev.sets.length - 1]) : null;
      const repPh = ps ? ps.reps : (ex.t === 't' ? '60' : ex.r.replace('–', '-'));
      html += `<div class="set ${ex.t === 'w' ? '' : 'no-kg'} ${st.done ? 'done' : ''}" data-i="${i}">
        <span class="set-label">Satz ${i + 1}</span>
        ${ex.t === 'w' ? `<div class="field"><input data-f="kg" inputmode="decimal" enterkeyhint="next" autocomplete="off" value="${esc(fmtNum(st.kg))}" placeholder="–"><span class="unit">kg</span></div>` : ''}
        <div class="field"><input data-f="reps" inputmode="numeric" enterkeyhint="done" autocomplete="off" value="${esc(st.reps)}" placeholder="${esc(repPh)}" data-ph="${ps ? esc(ps.reps) : ''}"><span class="unit">${ex.t === 't' ? 'Sek' : 'Wdh'}</span></div>
        <button class="check" aria-label="Satz erledigt">✓</button>
      </div>`;
    });
    html += `</div>`;
  });

  html += `<div class="finish">`;
  if (isOpen) {
    html += `<button class="btn" data-action="finish">Training abschließen</button>
             <button class="btn danger" data-action="discard">Training verwerfen</button>`;
  } else {
    html += `<a class="btn secondary" href="#/">Fertig</a>
             <button class="btn danger" data-action="discard">Training löschen</button>`;
  }
  html += `</div>`;

  view.innerHTML = html;
  markComplete();

  view.querySelectorAll('.ex').forEach((card) => {
    const exKey = card.dataset.ex;
    card.querySelectorAll('.set').forEach((row) => {
      const i = Number(row.dataset.i);
      const st = sess.entries[exKey][i];
      const kgIn = row.querySelector('[data-f="kg"]');
      const repIn = row.querySelector('[data-f="reps"]');
      const btn = row.querySelector('.check');

      kgIn?.addEventListener('input', () => {
        st.kg = parseNum(kgIn.value);
        save();
      });
      repIn.addEventListener('input', () => {
        const v = repIn.value.replace(/[^0-9]/g, '');
        if (v !== repIn.value) repIn.value = v;
        st.reps = v === '' ? '' : Number(v);
        st.done = v !== '';
        row.classList.toggle('done', st.done);
        save();
        markComplete();
      });
      btn.addEventListener('click', () => {
        if (st.done) {
          st.done = false; st.reps = ''; repIn.value = '';
        } else {
          if (repIn.value === '' && repIn.dataset.ph) {
            repIn.value = repIn.dataset.ph;
            st.reps = Number(repIn.dataset.ph);
          }
          if (repIn.value === '') { repIn.focus(); toast('Wiederholungen eintragen'); return; }
          if (kgIn) st.kg = parseNum(kgIn.value);
          st.done = true;
        }
        row.classList.toggle('done', st.done);
        save();
        markComplete();
      });
    });
  });

  view.querySelector('[data-action="finish"]')?.addEventListener('click', () => {
    if (!hasData(sess)) {
      toast('Noch kein Satz eingetragen');
      return;
    }
    sess.finishedAt = Date.now();
    save();
    toast('Training gespeichert 💪');
    location.hash = '#/';
  });
  view.querySelector('[data-action="discard"]')?.addEventListener('click', () => {
    if (!confirm(isOpen ? 'Dieses Training verwerfen?' : 'Dieses Training endgültig löschen?')) return;
    state.sessions = state.sessions.filter((s) => s.id !== sess.id);
    save();
    location.hash = '#/';
  });

  function markComplete() {
    view.querySelectorAll('.ex').forEach((card) => {
      const sets = sess.entries[card.dataset.ex];
      card.classList.toggle('complete', sets.every((x) => x.done));
    });
  }
}

/* ---------------- Verlauf ---------------- */

let histWorkout = null;

function renderHistory() {
  setTab('verlauf');
  setTop('Verlauf', '');
  const order = state.settings.option === 2 ? ['fb1', 'fb2', 'upper', 'lower'] : ['upper', 'lower', 'fb1', 'fb2'];
  if (!histWorkout) histWorkout = order[0];
  const plan = PLANS[histWorkout];

  // Sessions dieses Trainings nach Woche
  const byWeek = {};
  let maxWeek = 6;
  for (const s of sortedSessions()) {
    if (s.workout !== histWorkout || !hasData(s)) continue;
    const w = weekNo(s.date);
    byWeek[w] = s; // spätere Session in derselben Woche gewinnt
    maxWeek = Math.max(maxWeek, w);
  }
  const curWeek = state.sessions.some(hasData) ? weekNo(todayStr()) : 1;

  let html = `<div class="chips">` + order.map((k) =>
    `<button class="chip ${k === histWorkout ? 'active' : ''}" data-w="${k}">${esc(PLANS[k].name)}</button>`).join('') + `</div>`;

  html += `<div class="table-wrap"><table class="hist"><thead><tr><th class="ex-col">Übung</th>`;
  for (let w = 1; w <= maxWeek; w++) {
    const s = byWeek[w];
    html += `<th class="${w === curWeek ? 'cur' : ''}">Wo ${w}${s ? `<br><span style="font-weight:400;text-transform:none">${fmtDate(s.date, false)}</span>` : ''}</th>`;
  }
  html += `</tr></thead><tbody>`;

  for (const ex of plan.ex) {
    html += `<tr><td class="ex-col">${esc(ex.n)}<br><span class="muted small">${ex.s} × ${esc(ex.r)}</span></td>`;
    for (let w = 1; w <= maxWeek; w++) {
      const s = byWeek[w];
      const cls = w === curWeek ? 'cur' : '';
      const sets = s && s.entries[ex.k] ? s.entries[ex.k].filter((x) => x.done) : [];
      if (!sets.length) { html += `<td class="${cls} empty">–</td>`; continue; }
      const reps = sets.map((x) => x.reps).join('·');
      if (ex.t === 'w') {
        const kgs = sets.map((x) => x.kg).filter((k) => k !== '');
        const top = kgs.length ? Math.max(...kgs) : '';
        html += `<td class="${cls}"><span class="kg">${top === '' ? '–' : fmtNum(top)}</span><span class="reps">${reps}</span></td>`;
      } else {
        html += `<td class="${cls}"><span class="kg">${reps}</span><span class="reps">${ex.t === 't' ? 'Sek' : 'Wdh'}</span></td>`;
      }
    }
    html += `</tr>`;
  }
  html += `</tbody></table></div>
    <p class="muted small" style="margin:10px 4px">Große Zahl = höchstes Gewicht in kg, darunter die Wiederholungen pro Satz. Tippe auf ein Training unter „Letzte Trainings“, um es zu bearbeiten.</p>`;

  view.innerHTML = html;
  view.querySelectorAll('.chip').forEach((c) => c.addEventListener('click', () => { histWorkout = c.dataset.w; renderHistory(); }));
}

/* ---------------- Einstellungen ---------------- */

function renderSettings() {
  setTab('einstellungen');
  setTop('Einstellungen', '');
  const opt = state.settings.option;
  const days = backupDaysAgo();
  const fd = firstDate();
  const backupTxt = days === null ? 'Noch kein Backup gemacht.' : (days === 0 ? 'Letztes Backup: heute.' : `Letztes Backup vor ${days} ${days === 1 ? 'Tag' : 'Tagen'}.`);
  const canShare = !!(navigator.canShare && window.File && navigator.canShare({ files: [new File(['x'], 'x.json', { type: 'application/json' })] }));

  view.innerHTML = `
    <div class="card">
      <h2>Trainingsplan</h2>
      <div class="seg">
        <button data-opt="1" class="${opt === 1 ? 'active' : ''}">Option 1 · 3 Tage</button>
        <button data-opt="2" class="${opt === 2 ? 'active' : ''}">Option 2 · 2 Tage</button>
      </div>
      <div class="opt-desc">${opt === 1
        ? 'Upper Body → Lower Body → Full Body. Beim Full Body wählst du FB1 oder FB2 selbst (wöchentlich abwechseln).'
        : 'Full Body 1 und Full Body 2 – beide Einheiten jede Woche.'}</div>
    </div>

    <div class="card">
      <h2>Backup</h2>
      <p style="margin:6px 0 12px">${backupTxt} <span class="muted">Deine Daten liegen nur auf diesem Handy – bei Handywechsel oder gelöschten Browserdaten sind sie sonst weg.</span></p>
      <button class="btn" data-action="backup">Backup herunterladen</button>
      ${canShare ? '<button class="btn secondary" data-action="share">Backup teilen (z. B. Google Drive)</button>' : ''}
      <button class="btn secondary" data-action="import">Backup importieren</button>
      <input type="file" id="importFile" accept="application/json,.json" class="hidden">
    </div>

    <div class="card">
      <h2>Info</h2>
      <p class="small muted" style="margin:6px 0 0">
        ${fd ? `Woche 1 begann mit deinem ersten Training (${fmtDate(fd)}).` : 'Woche 1 beginnt mit deinem ersten Training.'}
        Danach zählt jede Kalenderwoche (Mo–So) eine Woche weiter.<br><br>
        Satzpausen 1,5–2,5 Min. · Übungen kontrolliert, kurz vor dem Muskelversagen stoppen.<br><br>
        Gym Log ${APP_VERSION} · ${state.sessions.filter(hasData).length} Trainings gespeichert
      </p>
    </div>
    ${deferredInstall && !isStandalone() ? '<button class="btn secondary" data-action="install">📲 App installieren</button>' : ''}
  `;

  view.querySelectorAll('[data-opt]').forEach((b) => b.addEventListener('click', () => {
    state.settings.option = Number(b.dataset.opt);
    save();
    renderSettings();
    toast(`Option ${state.settings.option} aktiv`);
  }));
  view.querySelector('[data-action="backup"]').addEventListener('click', exportBackup);
  view.querySelector('[data-action="share"]')?.addEventListener('click', shareBackup);
  view.querySelector('[data-action="install"]')?.addEventListener('click', doInstall);
  const fileIn = $('#importFile');
  view.querySelector('[data-action="import"]').addEventListener('click', () => fileIn.click());
  fileIn.addEventListener('change', () => importBackup(fileIn.files[0]));
}

/* ---------------- Backup ---------------- */

function backupBlob() {
  const data = { app: 'gym-log', version: 1, exportedAt: new Date().toISOString(), data: state };
  return new Blob([JSON.stringify(data, null, 1)], { type: 'application/json' });
}
const backupName = () => `gym-log-backup-${todayStr()}.json`;

function exportBackup() {
  const url = URL.createObjectURL(backupBlob());
  const a = document.createElement('a');
  a.href = url; a.download = backupName();
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  state.lastBackup = Date.now();
  save();
  toast('Backup gespeichert (Downloads)');
  route();
}

async function shareBackup() {
  try {
    const file = new File([backupBlob()], backupName(), { type: 'application/json' });
    await navigator.share({ files: [file], title: 'Gym Log Backup' });
    state.lastBackup = Date.now();
    save();
    toast('Backup geteilt');
    route();
  } catch (e) {
    if (e && e.name !== 'AbortError') toast('Teilen nicht möglich – bitte herunterladen');
  }
}

function importBackup(file) {
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(reader.result);
      const data = parsed && parsed.app === 'gym-log' ? parsed.data : parsed;
      if (!data || !Array.isArray(data.sessions)) throw new Error('format');
      const n = data.sessions.length;
      if (!confirm(`Backup mit ${n} Trainings importieren? Die aktuellen Daten auf diesem Handy werden ersetzt.`)) return;
      data.settings = Object.assign({ option: 1 }, data.settings || {});
      state = data;
      save();
      toast('Backup importiert');
      location.hash = '#/';
      route();
    } catch (e) {
      toast('Diese Datei ist kein Gym-Log-Backup');
    }
  };
  reader.readAsText(file);
}

/* ---------------- Installation / Service Worker ---------------- */

let deferredInstall = null;
const isStandalone = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone;
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredInstall = e;
  if (!location.hash.startsWith('#/s/')) route();
});
async function doInstall() {
  if (!deferredInstall) return;
  deferredInstall.prompt();
  await deferredInstall.userChoice.catch(() => {});
  deferredInstall = null;
  route();
}
window.addEventListener('appinstalled', () => { deferredInstall = null; toast('Gym Log installiert'); });

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}

route();
