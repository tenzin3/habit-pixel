/* Dotday – a free, offline habit tracker.
 * All data lives in this browser's localStorage. No accounts, no servers.
 */
(() => {
  'use strict';

  // ---------- Constants ----------
  const STORE_KEY = 'dotday:v1';
  const COLORS = ['#22c55e', '#3b82f6', '#a855f7', '#f59e0b', '#ef4444', '#14b8a6', '#ec4899', '#f97316', '#64748b'];
  const EMOJIS = ['🏃', '📖', '🪷', '💧', '🥗', '😴', '🏋️', '✍️', '🎸', '🧠', '🙏', '🚭', '🪥', '🌱', '💊', '📵', '🧹', '💰', '🗣️', '☀️', '🍺', '🍰', '🎯', '💻'];
  const MOODS = ['😞', '🙁', '😐', '🙂', '😄'];
  const CARD_WEEKS = 34;
  const LIB_CAT = {
    'Fitness & Movement': 'Fitness', 'Health': 'Health', 'Nutrition': 'Nutrition', 'Mind & Learning': 'Mind',
    'Productivity': 'Productivity', 'Self-care & Home': 'Self-care', 'Social': 'Social', 'Finance': 'Finance',
    'Stop': 'Quit', 'Limit': 'Quit',
  };
  const CAT_ICON = { Fitness: '🏋️', Health: '❤️', Nutrition: '🥗', Mind: '🧠', Productivity: '🎯', 'Self-care': '🌿', Social: '👥', Finance: '💰', Quit: '🚫' };
  const CAT_COLOR = { Fitness: '#f59e0b', Health: '#3b82f6', Nutrition: '#22c55e', Mind: '#a855f7', Productivity: '#14b8a6', 'Self-care': '#ec4899', Social: '#f97316', Finance: '#ca8a04', Quit: '#10b981' };
  const ICON_CHECK = '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
  const ICON_X = '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>';

  // ---------- State ----------
  const defaultState = () => ({
    version: 1,
    habits: [],
    checks: {},   // { habitId: { 'YYYY-MM-DD': count } }
    notes: {},    // { habitId: { 'YYYY-MM-DD': { text, mood } } }
    settings: { theme: 'light', weekStart: 1, sort: 'custom' },
  });

  let state = load();
  let activeCategory = 'All';
  let page = 'habits';
  let selDate = null;          // null = today
  let search = '';
  let reordering = false;

  function load() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (!raw) return defaultState();
      return normalize(JSON.parse(raw));
    } catch (e) {
      console.error('Could not load data', e);
      return defaultState();
    }
  }

  function normalize(data) {
    const base = defaultState();
    if (!data || typeof data !== 'object' || !Array.isArray(data.habits)) throw new Error('Not a Dotday backup');
    return {
      version: 1,
      habits: data.habits.filter(h => h && h.id && h.name).map((h, i) => {
        const neg = !!h.neg;
        return {
          id: String(h.id),
          name: String(h.name).slice(0, 60),
          desc: String(h.desc || '').slice(0, 120),
          emoji: String(h.emoji || '✅').slice(0, 8),
          color: /^#[0-9a-f]{6}$/i.test(h.color || '') ? h.color : COLORS[0],
          category: String(h.category || '').slice(0, 30),
          neg,
          period: neg ? 'day' : (['day', 'week', 'month'].includes(h.period) ? h.period : 'day'),
          times: Math.min(Math.max(parseInt(h.times, 10) || 0, neg ? 0 : 1), 99),
          unit: String(h.unit || '').slice(0, 16),
          createdAt: typeof h.createdAt === 'string' ? h.createdAt : dkey(new Date()),
          archived: !!h.archived,
          order: Number.isFinite(h.order) ? h.order : i,
        };
      }),
      checks: typeof data.checks === 'object' && data.checks ? data.checks : {},
      notes: typeof data.notes === 'object' && data.notes ? data.notes : {},
      settings: Object.assign(base.settings, data.settings || {}),
    };
  }

  function save() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); }
    catch (e) { toast('Could not save – storage may be full'); }
  }

  // ---------- Date helpers (local time) ----------
  function dkey(d) {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }
  function fromKey(k) { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); }
  function addDays(d, n) { const x = new Date(d); x.setDate(x.getDate() + n); return x; }
  function today() { const t = new Date(); return new Date(t.getFullYear(), t.getMonth(), t.getDate()); }
  const selDay = () => (selDate ? fromKey(selDate) : today());
  function startOfWeek(d) { return addDays(d, -((d.getDay() - state.settings.weekStart + 7) % 7)); }
  function periodStart(h, d) {
    if (h.period === 'week') return startOfWeek(d);
    if (h.period === 'month') return new Date(d.getFullYear(), d.getMonth(), 1);
    return new Date(d);
  }
  function nextPeriodStart(h, s) {
    if (h.period === 'week') return addDays(s, 7);
    if (h.period === 'month') return new Date(s.getFullYear(), s.getMonth() + 1, 1);
    return addDays(s, 1);
  }
  function prevPeriodStart(h, s) {
    if (h.period === 'week') return addDays(s, -7);
    if (h.period === 'month') return new Date(s.getFullYear(), s.getMonth() - 1, 1);
    return addDays(s, -1);
  }
  const fmtLong = d => d.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
  const fmtShort = d => d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
  const MON = d => d.toLocaleDateString('en', { month: 'short' }).toUpperCase();
  const WDAY = d => d.toLocaleDateString('en', { weekday: 'short' }).toUpperCase();

  // ---------- Habit math ----------
  const countOn = (h, k) => (state.checks[h.id] && state.checks[h.id][k]) || 0;
  const noteOn = (h, k) => (state.notes[h.id] && state.notes[h.id][k]) || null;

  function setCount(h, k, n) {
    if (!state.checks[h.id]) state.checks[h.id] = {};
    if (n <= 0) delete state.checks[h.id][k];
    else state.checks[h.id][k] = Math.min(n, 999);
    save();
  }
  function periodCount(h, start) {
    const end = nextPeriodStart(h, start);
    let total = 0;
    for (let d = new Date(start); d < end; d = addDays(d, 1)) total += countOn(h, dkey(d));
    return total;
  }
  const periodDone = (h, start) => (h.neg ? periodCount(h, start) <= h.times : periodCount(h, start) >= h.times);

  // 0 = empty, 0..1 = fill strength, -1 = over the limit
  function dayStrength(h, d) {
    const k = dkey(d);
    const c = countOn(h, k);
    if (h.neg) {
      if (k < h.createdAt || d > today()) return 0;
      return c <= h.times ? 1 : -1;
    }
    if (!c) return 0;
    if (h.period === 'day') return Math.min(c / h.times, 1);
    return 1;
  }

  function firstPeriod(h) {
    let first = periodStart(h, fromKey(h.createdAt));
    if (!h.neg) {
      const ec = Object.keys(state.checks[h.id] || {}).sort()[0];
      if (ec) { const p = periodStart(h, fromKey(ec)); if (p < first) first = p; }
    }
    return first;
  }

  function streaks(h) {
    const first = firstPeriod(h);
    const cur = periodStart(h, today());
    let current = 0;
    let p = cur;
    if (periodDone(h, p)) current++;
    p = prevPeriodStart(h, p);
    while (p >= first && periodDone(h, p)) { current++; p = prevPeriodStart(h, p); }

    let best = 0, run = 0;
    for (let q = new Date(first); q <= cur; q = nextPeriodStart(h, q)) {
      if (periodDone(h, q)) { run++; best = Math.max(best, run); } else if (q < cur) run = 0;
    }
    const win = h.period === 'day' ? 30 : 12;
    let done = 0, counted = 0, r = cur;
    while (counted < win && r >= first) { counted++; if (periodDone(h, r)) done++; r = prevPeriodStart(h, r); }
    let total = 0;
    for (const v of Object.values(state.checks[h.id] || {})) total += v;
    return { current, best, rate: counted ? Math.round(done / counted * 100) : 0, total, window: counted };
  }

  const PER_SHORT = { day: 'D', week: 'WK', month: 'MO' };
  const goalShort = h => `${h.neg ? '≤' : ''}${h.times}${h.unit ? ' ' + h.unit.toUpperCase() : 'X'}/${PER_SHORT[h.period]}`;
  const unitWord = h => ({ day: 'day', week: 'week', month: 'month' }[h.period]);
  function defaultDesc(h) {
    if (h.neg) return h.times === 0 ? 'Tap only if you slip' : `Stay at or under ${h.times}${h.unit ? ' ' + h.unit : ''} a day`;
    return `Tap ✓ after you ${h.name.toLowerCase()}`;
  }

  // ---------- Utilities ----------
  const $ = sel => document.querySelector(sel);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const activeHabits = () => state.habits.filter(h => !h.archived).sort((a, b) => a.order - b.order);
  const categories = () => [...new Set(activeHabits().filter(h => h.category).map(h => h.category))];
  function hexA(hex, a) {
    const n = parseInt(hex.slice(1), 16);
    return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
  }

  let toastTimer;
  function toast(msg, actionLabel, action) {
    const el = $('#toast');
    el.innerHTML = `<span>${esc(msg)}</span>${actionLabel ? `<button type="button">${esc(actionLabel)}</button>` : ''}`;
    el.hidden = false;
    if (actionLabel) el.querySelector('button').onclick = () => { el.hidden = true; action(); };
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.hidden = true; }, 3500);
  }

  // ---------- Theme ----------
  const mq = window.matchMedia('(prefers-color-scheme: dark)');
  function applyTheme() {
    const t = state.settings.theme;
    const dark = t === 'dark' || (t === 'system' && mq.matches);
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    document.querySelector('meta[name="theme-color"]').setAttribute('content', dark ? '#17171a' : '#ffffff');
  }
  mq.addEventListener && mq.addEventListener('change', applyTheme);

  // ---------- Pixel grid ----------
  function gridHTML(h, weeks, opts = {}) {
    const t = today();
    const sk = dkey(selDay());
    const start = addDays(startOfWeek(t), -(weeks - 1) * 7);
    let cells = '';
    for (let i = 0; i < weeks * 7; i++) {
      const d = addDays(start, i);
      const k = dkey(d);
      if (d > t) { cells += '<span class="cell future"></span>'; continue; }
      const s = dayStrength(h, d);
      const note = noteOn(h, k);
      const cls = ['cell', s > 0 ? 'filled' : '', s < 0 ? 'over' : '', k === sk ? 'sel' : '',
        note && (note.text || note.mood != null) ? 'has-note' : ''].join(' ');
      const style = s > 0 && s < 1 ? ` style="opacity:${(0.3 + 0.7 * s).toFixed(2)}"` : '';
      const c = countOn(h, k);
      cells += `<button type="button" class="${cls}" data-day="${k}" data-habit="${h.id}" aria-label="${esc(fmtShort(d))}: ${c}"${style}></button>`;
    }
    // weekday labels
    const wl = [];
    for (let i = 0; i < 7; i++) wl.push(WDAY(addDays(start, i))[0]);
    // month labels (skip if too close to the previous one)
    let months = '', lastCol = -9, lastM = -1;
    for (let w = 0; w < weeks; w++) {
      const d = addDays(start, w * 7 + 6);
      const m = d.getMonth();
      if (m !== lastM && w - lastCol >= 3 && w < weeks - 1) { months += `<span style="grid-column:${w + 1}">${MON(d)}</span>`; lastCol = w; }
      lastM = m;
    }
    return `
      <div class="grid-wrap" style="--hc:${h.color};--tint:${hexA(h.color, 0.14)}">
        <div class="wk-labels">${wl.map(x => `<span>${x}</span>`).join('')}</div>
        <div class="grid" style="--cols:${weeks}">${cells}</div>
        <div class="month-labels" style="--cols:${weeks}">${months}</div>
      </div>`;
  }

  // ---------- Pages ----------
  function render() {
    applyTheme();
    document.querySelectorAll('.page').forEach(p => { p.hidden = p.id !== 'page-' + page; });
    document.querySelectorAll('.tab').forEach(t => t.classList.toggle('active', t.dataset.page === page));
    document.body.classList.toggle('no-strip', page !== 'habits');
    if (page === 'habits') renderHabits();
    else if (page === 'journal') renderJournal();
    else if (page === 'analytics') renderAnalytics();
    else renderSettings();
  }

  function renderHabits() {
    const habits = activeHabits();
    document.body.classList.toggle('reordering', reordering);
    if (reordering) { renderReorder(habits); return; }
    const cats = categories();
    if (activeCategory !== 'All' && !cats.includes(activeCategory)) activeCategory = 'All';
    $('#category-chips').innerHTML = cats.map(c =>
      `<button type="button" class="chip${c === activeCategory ? ' active' : ''}" data-cat="${esc(c)}"><span class="ci">${CAT_ICON[c] || '🏷️'}</span>${esc(c)}</button>`).join('');

    let shown = habits.filter(h => activeCategory === 'All' || h.category === activeCategory);
    if (search) {
      const q = search.toLowerCase();
      shown = shown.filter(h => (h.name + ' ' + h.desc + ' ' + h.category).toLowerCase().includes(q));
    }
    const sort = state.settings.sort;
    if (sort === 'name') shown.sort((a, b) => a.name.localeCompare(b.name));
    if (sort === 'streak') { const m = new Map(shown.map(h => [h.id, streaks(h).current])); shown.sort((a, b) => m.get(b.id) - m.get(a.id)); }
    $('#btn-sort').classList.toggle('active', sort !== 'custom');
    $('#sort-note').hidden = sort === 'custom';
    $('#sort-note').textContent = sort === 'name' ? 'Sorted A → Z · tap ⇅ to change' : 'Sorted by streak · tap ⇅ to change';
    $('#btn-calendar').classList.toggle('active', !!selDate);

    $('#empty-state').hidden = habits.length > 0;
    $('#habit-list').innerHTML = shown.length || !habits.length ? shown.map(cardHTML).join('')
      : '<p class="hint" style="text-align:center;padding:20px">No habits match.</p>';
    renderDateStrip();
  }

  function cardHTML(h) {
    const d = selDay();
    const ps = periodStart(h, d);
    const pc = periodCount(h, ps);
    const dc = countOn(h, dkey(d));
    const st = streaks(h);
    let cls = '', inner;
    if (h.neg) {
      inner = `<span>${dc}</span>`;
      if (dc > h.times) cls = ' over';
    } else if (h.period === 'day' && h.times === 1) {
      inner = ICON_CHECK;
      if (pc >= 1) cls = ' done';
    } else {
      inner = pc >= h.times ? ICON_CHECK : `<span>${pc}/${h.times}</span>`;
      if (pc >= h.times) cls = ' done';
    }
    return `
      <article class="habit-card" data-card="${h.id}" style="--hc:${h.color};--tint:${hexA(h.color, 0.14)}">
        <div class="habit-head">
          <div class="habit-icon" style="background:${hexA(h.color, 0.18)}">${esc(h.emoji)}</div>
          <button type="button" class="habit-info" data-open="${h.id}">
            <div class="habit-name">${esc(h.name)}</div>
            <div class="habit-desc">${esc(h.desc || defaultDesc(h))}</div>
          </button>
          <button type="button" class="check-btn${cls}" data-check="${h.id}" aria-label="${h.neg ? 'Log a slip' : 'Check in'}: ${esc(h.name)}">${inner}</button>
        </div>
        <div class="info-strip"><span>🔥 ${st.current}</span><span class="right">${esc(goalShort(h))}${h.category ? ' | ' + (CAT_ICON[h.category] || '') : ''}</span></div>
        ${gridHTML(h, CARD_WEEKS)}
      </article>`;
  }

  function renderDateStrip() {
    const t = today();
    const sk = dkey(selDay());
    const habits = activeHabits();
    let html = '';
    for (let i = 29; i >= 0; i--) {
      const d = addDays(t, -i);
      const k = dkey(d);
      const done = habits.length && habits.every(h => h.neg ? countOn(h, k) <= h.times : (h.period === 'day' ? countOn(h, k) >= h.times : countOn(h, k) > 0));
      html += `<button type="button" class="day-pill${k === sk ? ' active' : ''}" data-date="${k}">
        <span class="num">${d.getDate()}</span>
        <span class="lbl"><b>${i === 0 ? 'TODAY' : WDAY(d)}</b><br>${MON(d)} ${d.getFullYear()}</span>
        ${done ? '<span class="ring" style="background:#22c55e"></span>' : ''}
      </button>`;
    }
    const strip = $('#date-strip');
    const keep = strip.dataset.built === sk;
    strip.innerHTML = html;
    if (!keep) {
      const act = strip.querySelector('.active');
      if (act) strip.scrollLeft = act.offsetLeft - strip.clientWidth + act.offsetWidth + 10;
      strip.dataset.built = sk;
    }
  }

  function renderJournal() {
    const entries = [];
    for (const h of state.habits) {
      for (const [k, n] of Object.entries(state.notes[h.id] || {})) {
        if (n && (n.text || n.mood != null)) entries.push({ h, k, n });
      }
    }
    entries.sort((a, b) => b.k.localeCompare(a.k));
    let html = '<h2 class="page-title">Journal</h2>';
    if (!entries.length) {
      html += `<div class="panel"><p class="hint" style="margin:0">Your notes and moods show up here. Tap any dot on a habit to write how it went and how you felt.</p></div>`;
    } else {
      let last = '';
      for (const { h, k, n } of entries.slice(0, 200)) {
        if (k !== last) { html += `<div class="section-title">${esc(fmtLong(fromKey(k)))}</div>`; last = k; }
        html += `<button type="button" class="list-item" data-day="${k}" data-habit="${h.id}">
          <span style="font-size:24px">${n.mood != null ? MOODS[n.mood] : '📝'}</span>
          <span class="grow"><span class="small">${esc(h.emoji)} ${esc(h.name)}</span><br>${esc(n.text || '')}</span>
        </button>`;
      }
    }
    $('#page-journal').innerHTML = html;
  }

  function renderAnalytics() {
    const habits = activeHabits();
    const t = today();
    const days = [];
    for (let i = 13; i >= 0; i--) {
      const d = addDays(t, -i);
      days.push({ d, total: habits.filter(h => !h.neg).reduce((s, h) => s + countOn(h, dkey(d)), 0) });
    }
    const max = Math.max(1, ...days.map(x => x.total));
    const moodCounts = [0, 0, 0, 0, 0];
    let moodDays = 0;
    const since = dkey(addDays(t, -29));
    for (const hid of Object.keys(state.notes)) {
      for (const [k, n] of Object.entries(state.notes[hid] || {})) {
        if (k >= since && n && typeof n.mood === 'number') { moodCounts[n.mood]++; moodDays++; }
      }
    }
    const ws = startOfWeek(t);
    let weekTotal = 0;
    for (let i = 0; i < 7; i++) weekTotal += habits.filter(h => !h.neg).reduce((s, h) => s + countOn(h, dkey(addDays(ws, i))), 0);
    const doneNow = habits.filter(h => periodDone(h, periodStart(h, t))).length;
    const ranked = habits.map(h => ({ h, s: streaks(h) })).sort((a, b) => b.s.rate - a.s.rate);
    const unitS = h => (h.period === 'day' ? 'D' : h.period === 'week' ? 'WK' : 'MO');

    $('#page-analytics').innerHTML = `
      <h2 class="page-title">Analytics</h2>
      <div class="stats">
        <div class="stat"><div class="num">${doneNow}/${habits.length}</div><div class="lbl">Goals on track now</div></div>
        <div class="stat"><div class="num">${weekTotal}</div><div class="lbl">Check-ins this week</div></div>
      </div>
      <div class="panel">
        <div class="section-title" style="margin-top:0">Check-ins · last 14 days</div>
        <div class="bars">${days.map(x => `<div class="bar" style="height:${(x.total / max) * 100}%" title="${x.total}"></div>`).join('')}</div>
        <div class="bar-labels">${days.map(x => `<span>${x.d.getDate()}</span>`).join('')}</div>
      </div>
      ${ranked.length ? `<div class="section-title">Habits</div><div class="list">${ranked.map(({ h, s }) => `
        <button type="button" class="list-item" data-open="${h.id}">
          <span style="font-size:22px">${esc(h.emoji)}</span>
          <span class="grow">${esc(h.name)}<br><span class="small">🔥 ${s.current} ${unitS(h)} · best ${s.best} · ${s.rate}% success</span></span>
        </button>`).join('')}</div>` : ''}
      <div class="section-title">Mood · last 30 days</div>
      ${moodDays ? `<div class="moods">${MOODS.map((m, i) => `<div class="mood" style="display:grid;place-items:center;height:auto;padding:8px 0">${m}<small style="font-size:12px">${moodCounts[i]}</small></div>`).join('')}</div>`
        : '<p class="hint">Tap a dot on any habit to log your mood for that day.</p>'}`;
  }

  function renderSettings() {
    const s = state.settings;
    const archived = state.habits.filter(h => h.archived);
    $('#page-settings').innerHTML = `
      <h2 class="page-title">Settings</h2>
      <div class="panel">
        <label class="field" style="margin-top:0">Theme</label>
        <div class="seg" id="s-theme">${['light', 'dark', 'system'].map(t => `<button type="button" data-theme="${t}" class="${s.theme === t ? 'active' : ''}">${t}</button>`).join('')}</div>
        <label class="field">Week starts on</label>
        <div class="seg" id="s-week">
          <button type="button" data-ws="1" class="${s.weekStart === 1 ? 'active' : ''}">Monday</button>
          <button type="button" data-ws="0" class="${s.weekStart === 0 ? 'active' : ''}">Sunday</button>
        </div>
      </div>
      <div class="panel">
        <label class="field" style="margin-top:0">Backup</label>
        <p class="hint" style="margin-top:0">Your data is stored only on this device. Export a backup now and then (e.g. to Google Drive) so you never lose it.</p>
        <div class="btn-row">
          <button type="button" class="btn" id="s-export">Export</button>
          <button type="button" class="btn" id="s-import">Import</button>
        </div>
      </div>
      <div class="section-title">Archived habits</div>
      ${archived.length ? `<div class="list">${archived.map(h => `
        <div class="list-item">
          <span style="font-size:22px">${esc(h.emoji)}</span>
          <span class="grow">${esc(h.name)}</span>
          <button type="button" class="btn" data-restore="${h.id}">Restore</button>
        </div>`).join('')}</div>` : '<p class="hint">Nothing archived. Hold a habit card and choose Archive.</p>'}
      <div class="section-title">About</div>
      <p class="hint">Dotday is free and open source. No account, no ads, no tracking — everything stays on your phone.</p>
      <a class="btn block" style="display:block;text-align:center;text-decoration:none;color:inherit;margin-top:10px"
         href="https://github.com/tenzin3/habit-pixel/releases/latest/download/dotday.apk">⬇ Download Android app (.apk)</a>
      <div class="btn-row"><button type="button" class="btn danger" id="s-reset">Erase all data</button></div>`;

    const root = $('#page-settings');
    root.querySelector('#s-theme').onclick = e => {
      const b = e.target.closest('[data-theme]'); if (!b) return;
      s.theme = b.dataset.theme; save(); render();
    };
    root.querySelector('#s-week').onclick = e => {
      const b = e.target.closest('[data-ws]'); if (!b) return;
      s.weekStart = Number(b.dataset.ws); save(); render();
    };
    root.querySelector('#s-export').onclick = exportData;
    root.querySelector('#s-import').onclick = () => $('#import-file').click();
    root.querySelectorAll('[data-restore]').forEach(b => {
      b.onclick = () => {
        const h = state.habits.find(x => x.id === b.dataset.restore);
        if (h) { h.archived = false; save(); render(); toast(`${h.name} restored`); }
      };
    });
    root.querySelector('#s-reset').onclick = () => {
      if (!confirm('Erase ALL habits and history from this device? Export a backup first if you might want it back.')) return;
      state = defaultState(); save(); render(); toast('All data erased');
    };
  }

  // ---------- Check-ins ----------
  function quickCheck(id) {
    const h = state.habits.find(x => x.id === id);
    if (!h) return;
    const d = selDay();
    const k = dkey(d);
    const before = countOn(h, k);
    const when = selDate ? fmtShort(d) : 'today';
    const undo = () => { setCount(h, k, before); render(); };
    if (!h.neg && h.period === 'day' && h.times === 1 && before >= 1) {
      setCount(h, k, 0); render();
      toast(`${h.name}: unchecked`, 'Undo', undo);
      return;
    }
    setCount(h, k, before + 1);
    if (navigator.vibrate) navigator.vibrate(15);
    render();
    if (h.neg) {
      const c = before + 1;
      toast(c > h.times ? `${h.name}: ${c} – over your limit` : `${h.name}: ${c} of ≤${h.times} ${when}`, 'Undo', undo);
    } else {
      const pc = periodCount(h, periodStart(h, d));
      const msg = pc === h.times ? `${h.name}: goal met!` : `${h.name}: ${pc}/${h.times} ${h.period === 'day' ? when : 'this ' + unitWord(h)}`;
      toast(msg, 'Undo', undo);
    }
  }

  // ---------- Sheet ----------
  let sheetOpen = false;
  function openSheet(html, mount, full) {
    $('#toast').hidden = true;
    $('#sheet').classList.toggle('full', !!full);
    $('#sheet-content').innerHTML = html;
    $('#sheet-content').style.cssText = full ? 'display:flex;flex-direction:column;height:100%' : '';
    $('#sheet').hidden = false;
    $('#sheet-backdrop').hidden = !!full;
    $('#sheet').scrollTop = 0;
    if (!sheetOpen) history.pushState({ sheet: true }, '');
    sheetOpen = true;
    if (mount) mount($('#sheet-content'));
  }
  function hideSheet() {
    $('#sheet').hidden = true;
    $('#sheet-backdrop').hidden = true;
    $('#sheet-content').innerHTML = '';
    sheetOpen = false;
  }
  function closeSheet() {
    if (!sheetOpen) return;
    if (history.state && history.state.sheet) history.back();
    else hideSheet();
  }
  window.addEventListener('popstate', () => { if (sheetOpen) { hideSheet(); render(); } });
  $('#sheet-backdrop').addEventListener('click', () => closeSheet());

  // ---------- Quick habits library ----------
  function openLibrary() {
    const lib = window.HABIT_LIBRARY;
    let tab = 'positive';
    let q = '';
    const picked = new Set();
    const have = new Set(state.habits.map(h => h.name.toLowerCase()));
    const keyOf = (t, i) => `${t}:${i}`;

    openSheet(`
      <div class="qh-head">
        <div class="sheet-title">
          <div><h2>Quick habits</h2><p class="sub">Choose ready-made habits to get started</p></div>
          <button type="button" class="x-btn" id="qh-close" aria-label="Close">${ICON_X}</button>
        </div>
        <div class="seg" id="qh-tabs" style="margin-top:12px">
          <button type="button" data-tab="positive" class="active">♡+ Positive</button>
          <button type="button" data-tab="negative">♡− Negative</button>
        </div>
        <input class="input mono" id="qh-search" placeholder="SEARCH" style="margin-top:10px" autocomplete="off">
      </div>
      <div class="qh-body" id="qh-body"></div>
      <div class="qh-foot"><button type="button" class="btn dark block" id="qh-go">Create custom habit →</button></div>
    `, root => {
      const body = root.querySelector('#qh-body');
      const go = root.querySelector('#qh-go');
      const card = (it, key) => {
        const cat = LIB_CAT[it.c];
        const color = CAT_COLOR[cat] || COLORS[0];
        const added = have.has(it.n.toLowerCase());
        return `<button type="button" class="qh-card${picked.has(key) ? ' selected' : ''}${added ? ' added' : ''}" data-key="${key}">
          <span class="radio"></span>
          <span class="qi" style="background:${hexA(color, 0.2)}">${it.e}</span>
          <span class="qn">${esc(it.n)}</span>
          <span class="qd">${esc(it.d)}</span>
          <span class="qg">${added ? 'Already added' : esc(goalShort({ neg: !!it.neg, times: it.t, unit: it.u, period: it.p }))}</span>
        </button>`;
      };
      const draw = () => {
        const list = lib[tab];
        const items = list.map((it, i) => ({ it, key: keyOf(tab, i) }));
        let html = '';
        if (q) {
          const hits = items.filter(({ it }) => (it.n + ' ' + it.d + ' ' + it.c).toLowerCase().includes(q));
          html += `<div class="qh-section">Results<span class="hatch"></span>(${hits.length})</div>`;
          html += hits.length ? `<div class="qh-grid">${hits.map(x => card(x.it, x.key)).join('')}</div>` : '<p class="hint">Nothing found – create a custom habit below.</p>';
        } else {
          const groups = [['Popular', items.filter(x => x.it.pop)]];
          for (const c of [...new Set(list.map(x => x.c))]) groups.push([c, items.filter(x => x.it.c === c)]);
          for (const [name, g] of groups) {
            html += `<div class="qh-section">${esc(name)}<span class="hatch"></span>(${g.length})</div><div class="qh-grid">${g.map(x => card(x.it, x.key)).join('')}</div>`;
          }
        }
        body.innerHTML = html;
        go.textContent = picked.size ? `Add ${picked.size} habit${picked.size > 1 ? 's' : ''} →` : 'Create custom habit →';
      };
      draw();
      root.querySelector('#qh-close').onclick = () => closeSheet();
      root.querySelector('#qh-tabs').onclick = e => {
        const b = e.target.closest('[data-tab]'); if (!b) return;
        tab = b.dataset.tab;
        root.querySelectorAll('#qh-tabs button').forEach(x => x.classList.toggle('active', x === b));
        body.scrollTop = 0; draw();
      };
      root.querySelector('#qh-search').oninput = e => { q = e.target.value.trim().toLowerCase(); draw(); };
      body.onclick = e => {
        const c = e.target.closest('[data-key]'); if (!c || c.classList.contains('added')) return;
        const k = c.dataset.key;
        picked.has(k) ? picked.delete(k) : picked.add(k);
        c.classList.toggle('selected', picked.has(k));
        go.textContent = picked.size ? `Add ${picked.size} habit${picked.size > 1 ? 's' : ''} →` : 'Create custom habit →';
      };
      go.onclick = () => {
        if (!picked.size) { openEditor(); return; }
        let order = state.habits.reduce((m, x) => Math.max(m, x.order), -1);
        for (const k of picked) {
          const [t, i] = k.split(':');
          const it = lib[t][Number(i)];
          const cat = LIB_CAT[it.c];
          state.habits.push({
            id: uid(), name: it.n, desc: it.d, emoji: it.e, color: CAT_COLOR[cat] || COLORS[0], category: cat,
            neg: !!it.neg, period: it.p, times: it.t, unit: it.u || '', createdAt: dkey(today()), archived: false, order: ++order,
          });
        }
        save();
        const n = picked.size;
        closeSheet();
        page = 'habits';
        render();
        toast(`${n} habit${n > 1 ? 's' : ''} added`);
      };
    }, true);
  }

  // ---------- Add / edit habit ----------
  function openEditor(id) {
    const existing = id ? state.habits.find(h => h.id === id) : null;
    const h = existing ? { ...existing } : {
      name: '', desc: '', emoji: '🏃', color: COLORS[state.habits.length % COLORS.length],
      category: '', period: 'day', times: 1, neg: false, unit: '',
    };
    const cats = [...new Set([...Object.keys(CAT_ICON), ...state.habits.map(x => x.category).filter(Boolean)])];
    openSheet(`
      <div class="sheet-title">
        <div><h2>${existing ? 'Edit habit' : 'Custom habit'}</h2></div>
        <button type="button" class="x-btn" id="f-x" aria-label="Close">${ICON_X}</button>
      </div>
      <form id="habit-form" autocomplete="off">
        <label class="field">Type</label>
        <div class="seg" id="f-type">
          <button type="button" data-neg="0" class="${!h.neg ? 'active' : ''}">♡+ Build</button>
          <button type="button" data-neg="1" class="${h.neg ? 'active' : ''}">♡− Quit / limit</button>
        </div>

        <label class="field" for="f-name">Name</label>
        <input class="input" id="f-name" maxlength="60" required placeholder="e.g. Morning run" value="${esc(h.name)}">
        <label class="field" for="f-desc">Description (optional)</label>
        <input class="input" id="f-desc" maxlength="120" placeholder="e.g. Tap ✓ after your run" value="${esc(h.desc)}">

        <label class="field" for="f-emoji">Icon</label>
        <input class="input" id="f-emoji" maxlength="8" value="${esc(h.emoji)}" style="width:80px;text-align:center;font-size:22px">
        <div class="emoji-picks">${EMOJIS.map(e => `<button type="button" class="emoji-pick${e === h.emoji ? ' selected' : ''}" data-emoji="${e}">${e}</button>`).join('')}</div>

        <label class="field">Color</label>
        <div class="swatches">${COLORS.map(c => `<button type="button" class="swatch${c === h.color ? ' selected' : ''}" data-color="${c}" style="background:${c}" aria-label="Color ${c}"></button>`).join('')}</div>

        <label class="field">Goal</label>
        <div class="seg" id="f-period">
          ${['day', 'week', 'month'].map(p => `<button type="button" data-period="${p}" class="${h.period === p ? 'active' : ''}">${p === 'day' ? 'Daily' : p === 'week' ? 'Weekly' : 'Monthly'}</button>`).join('')}
        </div>
        <div class="stepper">
          <button type="button" id="f-minus" aria-label="Less">−</button>
          <div class="value"><span id="f-times">${h.times}</span><small id="f-unit"></small></div>
          <button type="button" id="f-plus" aria-label="More">+</button>
        </div>
        <p class="hint" id="f-goal-hint" style="text-align:center"></p>
        <label class="field" for="f-u">Unit (optional)</label>
        <input class="input" id="f-u" maxlength="16" placeholder="e.g. glasses, hours, pages" value="${esc(h.unit)}">

        <label class="field" for="f-cat">Category</label>
        <input class="input" id="f-cat" list="cat-list" maxlength="30" placeholder="e.g. Health" value="${esc(h.category)}">
        <datalist id="cat-list">${cats.map(c => `<option value="${esc(c)}">`).join('')}</datalist>

        <div class="btn-row">
          <button type="button" class="btn" id="f-cancel">Cancel</button>
          <button type="submit" class="btn dark">${existing ? 'Save' : 'Add habit'}</button>
        </div>
      </form>`, root => {
      const updateGoal = () => {
        if (h.neg) { h.period = 'day'; }
        if (!h.neg && h.times < 1) h.times = 1;
        root.querySelector('#f-period').style.display = h.neg ? 'none' : '';
        root.querySelector('#f-times').textContent = (h.neg ? '≤' : '') + h.times;
        const u = root.querySelector('#f-u').value.trim();
        root.querySelector('#f-unit').textContent = `${u || 'times'} / ${unitWord(h)}`;
        root.querySelector('#f-goal-hint').textContent = h.neg
          ? (h.times === 0 ? 'Every day you stay clean fills a dot. Tap only if you slip.' : `Stay at or under ${h.times} a day. Days over the limit turn dark.`)
          : h.period === 'day'
            ? (h.times === 1 ? 'Tap once a day to check in.' : `Tap up to ${h.times} times a day – the dot fills as you go.`)
            : `Each day you check in gets a dot. Goal: ${h.times} per ${unitWord(h)}.`;
      };
      updateGoal();
      if (!existing) root.querySelector('#f-name').focus();
      root.querySelector('#f-type').onclick = e => {
        const b = e.target.closest('[data-neg]'); if (!b) return;
        h.neg = b.dataset.neg === '1';
        if (h.neg && !existing) h.times = 0;
        root.querySelectorAll('#f-type button').forEach(x => x.classList.toggle('active', x === b));
        updateGoal();
      };
      root.querySelector('.emoji-picks').onclick = e => {
        const b = e.target.closest('[data-emoji]'); if (!b) return;
        h.emoji = b.dataset.emoji;
        root.querySelector('#f-emoji').value = h.emoji;
        root.querySelectorAll('.emoji-pick').forEach(x => x.classList.toggle('selected', x === b));
      };
      root.querySelector('.swatches').onclick = e => {
        const b = e.target.closest('[data-color]'); if (!b) return;
        h.color = b.dataset.color;
        root.querySelectorAll('.swatch').forEach(x => x.classList.toggle('selected', x === b));
      };
      root.querySelector('#f-period').onclick = e => {
        const b = e.target.closest('[data-period]'); if (!b) return;
        h.period = b.dataset.period;
        root.querySelectorAll('#f-period button').forEach(x => x.classList.toggle('active', x === b));
        updateGoal();
      };
      root.querySelector('#f-u').oninput = updateGoal;
      root.querySelector('#f-minus').onclick = () => { h.times = Math.max(h.neg ? 0 : 1, h.times - 1); updateGoal(); };
      root.querySelector('#f-plus').onclick = () => { h.times = Math.min(99, h.times + 1); updateGoal(); };
      root.querySelector('#f-cancel').onclick = () => closeSheet();
      root.querySelector('#f-x').onclick = () => closeSheet();
      root.querySelector('#habit-form').onsubmit = e => {
        e.preventDefault();
        const name = root.querySelector('#f-name').value.trim();
        if (!name) return;
        const data = {
          name, desc: root.querySelector('#f-desc').value.trim(),
          emoji: root.querySelector('#f-emoji').value.trim() || '✅',
          color: h.color, period: h.neg ? 'day' : h.period, times: h.times, neg: h.neg,
          unit: root.querySelector('#f-u').value.trim(),
          category: root.querySelector('#f-cat').value.trim(),
        };
        if (existing) Object.assign(existing, data);
        else {
          const maxOrder = state.habits.reduce((m, x) => Math.max(m, x.order), -1);
          state.habits.push({ id: uid(), createdAt: dkey(today()), archived: false, order: maxOrder + 1, ...data });
        }
        save(); closeSheet(); page = 'habits'; render();
        toast(existing ? 'Habit updated' : 'Habit added');
      };
    });
  }

  // ---------- Day sheet: retro check-in, note, mood ----------
  function openDay(id, k) {
    const h = state.habits.find(x => x.id === id);
    if (!h) return;
    const d = fromKey(k);
    let count = countOn(h, k);
    const note = noteOn(h, k) || {};
    let mood = typeof note.mood === 'number' ? note.mood : null;
    openSheet(`
      <div class="sheet-title">
        <div><h2>${esc(h.emoji)} ${esc(h.name)}</h2><p class="sub">${esc(fmtLong(d))}${k === dkey(today()) ? ' · Today' : ''}</p></div>
        <button type="button" class="x-btn" id="d-x" aria-label="Close">${ICON_X}</button>
      </div>
      <label class="field">${h.neg ? 'Times slipped this day' : 'Check-ins this day'}</label>
      <div class="stepper">
        <button type="button" id="d-minus" aria-label="Remove one">−</button>
        <div class="value"><span id="d-count">${count}</span><small>${h.neg ? 'limit ≤' + h.times : 'goal ' + h.times + '/' + PER_SHORT[h.period]}</small></div>
        <button type="button" id="d-plus" aria-label="Add one">+</button>
      </div>
      <label class="field">Mood</label>
      <div class="moods">${MOODS.map((m, i) => `<button type="button" class="mood${mood === i ? ' selected' : ''}" data-mood="${i}">${m}</button>`).join('')}</div>
      <label class="field" for="d-note">Note</label>
      <textarea class="input" id="d-note" maxlength="1000" placeholder="How did it go?">${esc(note.text || '')}</textarea>
      <div class="btn-row">
        <button type="button" class="btn" id="d-cancel">Cancel</button>
        <button type="button" class="btn dark" id="d-save">Save</button>
      </div>`, root => {
      const upd = () => { root.querySelector('#d-count').textContent = count; };
      root.querySelector('#d-minus').onclick = () => { count = Math.max(0, count - 1); upd(); };
      root.querySelector('#d-plus').onclick = () => { count = Math.min(999, count + 1); upd(); };
      root.querySelector('.moods').onclick = e => {
        const b = e.target.closest('[data-mood]'); if (!b) return;
        const v = Number(b.dataset.mood);
        mood = mood === v ? null : v;
        root.querySelectorAll('.mood').forEach(x => x.classList.toggle('selected', Number(x.dataset.mood) === mood));
      };
      root.querySelector('#d-cancel').onclick = () => closeSheet();
      root.querySelector('#d-x').onclick = () => closeSheet();
      root.querySelector('#d-save').onclick = () => {
        setCount(h, k, count);
        const text = root.querySelector('#d-note').value.trim();
        if (!state.notes[h.id]) state.notes[h.id] = {};
        if (text || mood !== null) state.notes[h.id][k] = { text, mood };
        else delete state.notes[h.id][k];
        save(); closeSheet(); render(); toast('Saved');
      };
    });
  }

  // ---------- Habit detail / options ----------
  function openDetail(id) {
    const h = state.habits.find(x => x.id === id);
    if (!h) return;
    const st = streaks(h);
    const u = unitWord(h);
    openSheet(`
      <div class="sheet-title">
        <div><h2>${esc(h.emoji)} ${esc(h.name)}</h2>
        <p class="sub">${esc(goalShort(h))}${h.category ? ' · ' + esc(h.category) : ''} · since ${esc(fmtShort(fromKey(h.createdAt)))}</p></div>
        <button type="button" class="x-btn" id="h-x" aria-label="Close">${ICON_X}</button>
      </div>
      <div class="stats">
        <div class="stat"><div class="num">🔥 ${st.current}</div><div class="lbl">Current streak (${u}s)</div></div>
        <div class="stat"><div class="num">🏆 ${st.best}</div><div class="lbl">Best streak (${u}s)</div></div>
        <div class="stat"><div class="num">${st.rate}%</div><div class="lbl">Success · last ${st.window} ${u}s</div></div>
        <div class="stat"><div class="num">${st.total}</div><div class="lbl">${h.neg ? 'Total slips' : 'Total check-ins'}</div></div>
      </div>
      <div class="section-title">Last 12 months</div>
      <div class="grid-scroll" id="year-scroll">${gridHTML(h, 53)}</div>
      <p class="hint">Tap any dot to add a past check-in, a note or your mood.</p>
      <div class="btn-row">
        <button type="button" class="btn" id="h-edit">Edit</button>
        <button type="button" class="btn" id="h-up">↑ Up</button>
        <button type="button" class="btn" id="h-down">↓ Down</button>
      </div>
      <div class="btn-row">
        <button type="button" class="btn" id="h-archive">Archive</button>
        <button type="button" class="btn danger" id="h-delete">Delete</button>
      </div>`, root => {
      const sc = root.querySelector('#year-scroll');
      sc.scrollLeft = sc.scrollWidth;
      root.querySelector('#h-x').onclick = () => closeSheet();
      root.querySelector('#h-edit').onclick = () => openEditor(h.id);
      root.querySelector('#h-up').onclick = () => move(h.id, -1);
      root.querySelector('#h-down').onclick = () => move(h.id, 1);
      root.querySelector('#h-archive').onclick = () => {
        h.archived = true; save(); closeSheet(); render();
        toast(`${h.name} archived`, 'Undo', () => { h.archived = false; save(); render(); });
      };
      root.querySelector('#h-delete').onclick = () => {
        if (!confirm(`Delete "${h.name}" and all its history? This can't be undone.`)) return;
        state.habits = state.habits.filter(x => x.id !== h.id);
        delete state.checks[h.id]; delete state.notes[h.id];
        save(); closeSheet(); render(); toast('Habit deleted');
      };
    });
  }

  function move(id, dir) {
    const list = activeHabits();
    const i = list.findIndex(h => h.id === id);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= list.length) { toast(dir < 0 ? 'Already at the top' : 'Already at the bottom'); return; }
    list.forEach((h, idx) => { h.order = idx; });
    [list[i].order, list[j].order] = [list[j].order, list[i].order];
    if (state.settings.sort !== 'custom') state.settings.sort = 'custom';
    save(); render(); toast(dir < 0 ? 'Moved up' : 'Moved down');
  }

  // ---------- Sorting & drag to reorder ----------
  function openSortMenu() {
    const cur = state.settings.sort;
    const opt = (v, label) => `<button type="button" class="list-item" data-sort="${v}"><span>${cur === v ? '●' : '○'}</span><span class="grow">${label}</span></button>`;
    openSheet(`
      <div class="sheet-title">
        <div><h2>Sort habits</h2></div>
        <button type="button" class="x-btn" id="so-x" aria-label="Close">${ICON_X}</button>
      </div>
      <div class="list">
        ${opt('custom', 'My order')}
        ${opt('name', 'A → Z')}
        ${opt('streak', 'By streak')}
      </div>
      <button type="button" class="btn dark block" id="so-reorder" style="margin-top:14px">≡ Reorder habits (drag)</button>
    `, root => {
      root.querySelector('#so-x').onclick = () => closeSheet();
      root.querySelectorAll('[data-sort]').forEach(b => {
        b.onclick = () => { state.settings.sort = b.dataset.sort; save(); closeSheet(); render(); };
      });
      root.querySelector('#so-reorder').onclick = () => startReorder();
    });
  }

  function startReorder() {
    if (activeHabits().length < 2) { closeSheet(); toast('Add at least 2 habits to reorder'); return; }
    state.settings.sort = 'custom'; save();
    reordering = true;
    closeSheet();
    page = 'habits';
    window.scrollTo(0, 0);
    render();
  }

  function renderReorder(habits) {
    $('#empty-state').hidden = true;
    $('#sort-note').hidden = true;
    $('#habit-list').innerHTML = `
      <div class="re-bar">
        <span>Drag ≡ to reorder</span>
        <button type="button" class="btn dark" id="re-done">Done</button>
      </div>
      <div class="re-list" id="re-list">
        ${habits.map(h => `
          <div class="re-row" data-rid="${h.id}">
            <span class="re-icon" style="background:${hexA(h.color, 0.18)}">${esc(h.emoji)}</span>
            <span class="re-name">${esc(h.name)}</span>
            <span class="re-handle" aria-label="Drag to move ${esc(h.name)}">
              <svg viewBox="0 0 24 24"><path d="M5 8h14M5 12h14M5 16h14"/></svg>
            </span>
          </div>`).join('')}
      </div>`;
    $('#re-done').onclick = () => { reordering = false; render(); toast('Order saved'); };
    renderDateStrip();
  }

  function saveDomOrder(list) {
    const ids = [...list.querySelectorAll('[data-rid]')].map(r => r.dataset.rid);
    ids.forEach((id, i) => { const h = state.habits.find(x => x.id === id); if (h) h.order = i; });
    save();
  }

  // Pointer-based drag (works with touch and mouse)
  let drag = null;
  document.addEventListener('pointerdown', e => {
    const handle = e.target.closest('.re-handle');
    if (!handle) return;
    const row = handle.closest('.re-row');
    e.preventDefault();
    drag = { row, list: row.parentElement, startY: e.pageY, id: e.pointerId };
    row.classList.add('dragging');
    try { handle.setPointerCapture(e.pointerId); } catch (_) {}
    if (navigator.vibrate) navigator.vibrate(10);
  });
  document.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    e.preventDefault();
    // auto-scroll near the edges of the screen
    const edge = 90;
    if (e.clientY < edge) window.scrollBy(0, -8);
    else if (e.clientY > window.innerHeight - edge - 70) window.scrollBy(0, 8);
    const { row, list } = drag;
    let dy = e.pageY - drag.startY;
    const next = row.nextElementSibling;
    const prev = row.previousElementSibling;
    if (next && dy > next.offsetHeight / 2 + 4) {
      list.insertBefore(next, row);
      drag.startY += next.offsetHeight + 8;
      dy = e.pageY - drag.startY;
    } else if (prev && dy < -(prev.offsetHeight / 2 + 4)) {
      list.insertBefore(row, prev);
      drag.startY -= prev.offsetHeight + 8;
      dy = e.pageY - drag.startY;
    }
    row.style.transform = `translateY(${dy}px)`;
  }, { passive: false });
  const endDrag = e => {
    if (!drag || (e && e.pointerId !== drag.id)) return;
    drag.row.classList.remove('dragging');
    drag.row.style.transform = '';
    saveDomOrder(drag.list);
    drag = null;
  };
  document.addEventListener('pointerup', endDrag);
  document.addEventListener('pointercancel', endDrag);

  // ---------- Backup ----------
  function exportData() {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `dotday-backup-${dkey(today())}.json`;
    document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    toast('Backup downloaded');
  }
  $('#import-file').addEventListener('change', async e => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    try {
      const data = normalize(JSON.parse(await file.text()));
      if (!confirm(`Replace your current data with this backup (${data.habits.length} habits)?`)) return;
      state = data; save(); render(); toast('Backup restored');
    } catch (err) { toast('Not a valid Dotday backup'); }
  });

  // ---------- Events ----------
  let longPressTimer = null, longPressed = false;
  document.addEventListener('pointerdown', e => {
    const c = e.target.closest('[data-card]');
    if (!c || e.target.closest('[data-check]')) return;
    longPressed = false;
    longPressTimer = setTimeout(() => { longPressed = true; if (navigator.vibrate) navigator.vibrate(20); openDetail(c.dataset.card); }, 550);
  });
  ['pointerup', 'pointercancel', 'pointermove'].forEach(ev => document.addEventListener(ev, e => {
    if (ev === 'pointermove' && Math.abs(e.movementX) + Math.abs(e.movementY) < 4) return;
    clearTimeout(longPressTimer);
  }));
  document.addEventListener('contextmenu', e => { if (e.target.closest('[data-card]')) e.preventDefault(); });

  document.addEventListener('click', e => {
    if (longPressed) { longPressed = false; e.preventDefault(); return; }
    const chk = e.target.closest('[data-check]');
    if (chk) { quickCheck(chk.dataset.check); return; }
    const open = e.target.closest('[data-open]');
    if (open) { openDetail(open.dataset.open); return; }
    const day = e.target.closest('[data-day]');
    if (day) { openDay(day.dataset.habit, day.dataset.day); return; }
    const chip = e.target.closest('[data-cat]');
    if (chip) { activeCategory = activeCategory === chip.dataset.cat ? 'All' : chip.dataset.cat; render(); return; }
    const pill = e.target.closest('[data-date]');
    if (pill) { selDate = pill.dataset.date === dkey(today()) ? null : pill.dataset.date; render(); return; }
    const tab = e.target.closest('[data-page]');
    if (tab) { page = tab.dataset.page; reordering = false; window.scrollTo(0, 0); render(); }
  });

  $('#btn-add').onclick = openLibrary;
  $('#btn-empty-add').onclick = openLibrary;
  $('#btn-search').onclick = () => {
    const row = $('#search-row');
    row.hidden = !row.hidden;
    $('#btn-search').classList.toggle('active', !row.hidden);
    if (!row.hidden) $('#search-input').focus();
    else { search = ''; $('#search-input').value = ''; render(); }
  };
  $('#search-input').oninput = e => { search = e.target.value.trim(); renderHabits(); };
  $('#btn-sort').onclick = openSortMenu;
  $('#btn-calendar').onclick = () => {
    const inp = $('#date-input');
    inp.max = dkey(today());
    inp.value = dkey(selDay());
    if (inp.showPicker) { try { inp.showPicker(); return; } catch (e) { /* fall through */ } }
    inp.focus(); inp.click();
  };
  $('#date-input').onchange = e => {
    const v = e.target.value;
    if (!v || v > dkey(today())) return;
    selDate = v === dkey(today()) ? null : v;
    render();
    if (selDate) toast(`Logging for ${fmtShort(fromKey(selDate))}`);
  };

  let lastDay = dkey(today());
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && dkey(today()) !== lastDay) { lastDay = dkey(today()); selDate = null; if (!sheetOpen) render(); }
  });
  window.addEventListener('storage', e => { if (e.key === STORE_KEY) { state = load(); render(); } });

  // ---------- Offline support ----------
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    window.addEventListener('load', () => { navigator.serviceWorker.register('sw.js').catch(err => console.warn('Service worker failed', err)); });
  }
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});

  render();
})();
