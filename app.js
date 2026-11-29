/* Dotday – a free, offline habit tracker.
 * All data lives in this browser's localStorage. No accounts, no servers.
 */
(() => {
  'use strict';

  // ---------- Constants ----------
  const STORE_KEY = 'dotday:v1';
  const COLORS = ['#22c55e', '#3b82f6', '#a855f7', '#f97316', '#ef4444', '#eab308', '#14b8a6', '#ec4899', '#64748b'];
  const EMOJIS = ['🏃', '📖', '🧘', '💧', '🥗', '😴', '🏋️', '✍️', '🎸', '🧠', '🙏', '🚭', '🦷', '🌱', '💊', '📵', '🧹', '💰', '🗣️', '☀️'];
  const MOODS = ['😞', '🙁', '😐', '🙂', '😄'];
  const PERIOD_LABEL = { day: 'day', week: 'week', month: 'month' };
  const CARD_WEEKS = 18;

  // ---------- State ----------
  const defaultState = () => ({
    version: 1,
    habits: [],
    checks: {},   // { habitId: { 'YYYY-MM-DD': count } }
    notes: {},    // { habitId: { 'YYYY-MM-DD': { text, mood } } }
    settings: { theme: 'system', weekStart: 1 },
  });

  let state = load();
  let activeCategory = 'All';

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
    const out = {
      version: 1,
      habits: data.habits.filter(h => h && h.id && h.name).map((h, i) => ({
        id: String(h.id),
        name: String(h.name).slice(0, 60),
        emoji: String(h.emoji || '✅').slice(0, 8),
        color: COLORS.includes(h.color) || /^#[0-9a-f]{6}$/i.test(h.color || '') ? h.color : COLORS[0],
        category: String(h.category || '').slice(0, 30),
        period: ['day', 'week', 'month'].includes(h.period) ? h.period : 'day',
        times: Math.min(Math.max(parseInt(h.times, 10) || 1, 1), 99),
        createdAt: typeof h.createdAt === 'string' ? h.createdAt : dkey(new Date()),
        archived: !!h.archived,
        order: Number.isFinite(h.order) ? h.order : i,
      })),
      checks: typeof data.checks === 'object' && data.checks ? data.checks : {},
      notes: typeof data.notes === 'object' && data.notes ? data.notes : {},
      settings: Object.assign(base.settings, data.settings || {}),
    };
    return out;
  }

  function save() {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(state));
    } catch (e) {
      toast('Could not save – storage may be full');
    }
  }

  // ---------- Date helpers (all local time) ----------
  function dkey(d) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }
  function fromKey(k) {
    const [y, m, d] = k.split('-').map(Number);
    return new Date(y, m - 1, d);
  }
  function addDays(d, n) { const x = new Date(d); x.setDate(x.getDate() + n); return x; }
  function today() { const t = new Date(); return new Date(t.getFullYear(), t.getMonth(), t.getDate()); }
  function startOfWeek(d) {
    const ws = state.settings.weekStart;
    const diff = (d.getDay() - ws + 7) % 7;
    return addDays(d, -diff);
  }
  function startOfMonth(d) { return new Date(d.getFullYear(), d.getMonth(), 1); }
  function periodStart(h, d) {
    if (h.period === 'week') return startOfWeek(d);
    if (h.period === 'month') return startOfMonth(d);
    return new Date(d);
  }
  function nextPeriodStart(h, start) {
    if (h.period === 'week') return addDays(start, 7);
    if (h.period === 'month') return new Date(start.getFullYear(), start.getMonth() + 1, 1);
    return addDays(start, 1);
  }
  function prevPeriodStart(h, start) {
    if (h.period === 'week') return addDays(start, -7);
    if (h.period === 'month') return new Date(start.getFullYear(), start.getMonth() - 1, 1);
    return addDays(start, -1);
  }
  const fmtLong = d => d.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
  const fmtShort = d => d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });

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
  const periodDone = (h, start) => periodCount(h, start) >= h.times;

  // How strongly to color a single day's pixel (0..1)
  function dayStrength(h, k) {
    const c = countOn(h, k);
    if (!c) return 0;
    if (h.period === 'day') return Math.min(c / h.times, 1);
    return 1;
  }

  function streaks(h) {
    const created = periodStart(h, fromKey(h.createdAt));
    const earliestCheck = Object.keys(state.checks[h.id] || {}).sort()[0];
    let first = created;
    if (earliestCheck) {
      const ec = periodStart(h, fromKey(earliestCheck));
      if (ec < first) first = ec;
    }
    const cur = periodStart(h, today());

    // current streak: the in-progress period doesn't break it
    let current = 0;
    let p = cur;
    if (periodDone(h, p)) current++;
    p = prevPeriodStart(h, p);
    while (p >= first && periodDone(h, p)) { current++; p = prevPeriodStart(h, p); }

    // best streak
    let best = 0, run = 0;
    for (let q = new Date(first); q <= cur; q = nextPeriodStart(h, q)) {
      if (periodDone(h, q)) { run++; best = Math.max(best, run); } else if (q < cur) run = 0;
    }

    // success rate over the last N finished-or-current periods since creation
    const window = h.period === 'day' ? 30 : 12;
    let done = 0, counted = 0;
    let r = cur;
    while (counted < window && r >= first) {
      counted++;
      if (periodDone(h, r)) done++;
      r = prevPeriodStart(h, r);
    }
    const rate = counted ? Math.round((done / counted) * 100) : 0;

    let total = 0;
    for (const v of Object.values(state.checks[h.id] || {})) total += v;

    return { current, best, rate, total, window: counted };
  }

  function goalText(h) {
    const t = h.times === 1 ? 'once' : h.times === 2 ? 'twice' : `${h.times} times`;
    if (h.period === 'day') return h.times === 1 ? 'Every day' : `${t} a day`;
    return `${t[0].toUpperCase() + t.slice(1)} a ${PERIOD_LABEL[h.period]}`;
  }
  const unit = h => (h.period === 'day' ? 'day' : PERIOD_LABEL[h.period]);

  // ---------- Utilities ----------
  const $ = sel => document.querySelector(sel);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const visibleHabits = () => state.habits.filter(h => !h.archived).sort((a, b) => a.order - b.order);
  const categories = () => [...new Set(state.habits.filter(h => !h.archived && h.category).map(h => h.category))].sort();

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
    document.querySelector('meta[name="theme-color"]').setAttribute('content', dark ? '#0b1020' : '#f4f5f8');
  }
  mq.addEventListener && mq.addEventListener('change', applyTheme);

  // ---------- Pixel grid ----------
  function gridHTML(h, weeks, big) {
    const t = today();
    const tk = dkey(t);
    const start = addDays(startOfWeek(t), -(weeks - 1) * 7);
    let cells = '';
    for (let i = 0; i < weeks * 7; i++) {
      const d = addDays(start, i);
      const k = dkey(d);
      if (d > t) { cells += '<span class="cell future"></span>'; continue; }
      const s = dayStrength(h, k);
      const note = noteOn(h, k);
      const cls = ['cell', s ? 'filled' : '', k === tk ? 'today' : '', note && (note.text || note.mood != null) ? 'has-note' : ''].join(' ');
      const style = s ? ` style="opacity:${(0.35 + 0.65 * s).toFixed(2)}"` : '';
      const label = `${fmtShort(d)}: ${countOn(h, k)} check-in${countOn(h, k) === 1 ? '' : 's'}`;
      cells += `<button type="button" class="${cls}" data-day="${k}" data-habit="${h.id}" aria-label="${esc(label)}"${style}></button>`;
    }
    return `<div class="grid${big ? ' big' : ''}" style="--cols:${weeks};--hc:${h.color}">${cells}</div>`;
  }

  function monthLabelsHTML(weeks) {
    const start = addDays(startOfWeek(today()), -(weeks - 1) * 7);
    let out = '';
    let last = -1;
    for (let w = 0; w < weeks; w++) {
      const d = addDays(start, w * 7);
      const m = d.getMonth();
      out += `<span>${m !== last ? d.toLocaleDateString(undefined, { month: 'short' }) : ''}</span>`;
      last = m;
    }
    return `<div class="month-labels" style="--cols:${weeks}">${out}</div>`;
  }

  // ---------- Main render ----------
  function render() {
    applyTheme();
    const t = today();
    const habits = visibleHabits();
    const doneToday = habits.filter(h => periodDone(h, periodStart(h, t))).length;
    $('#today-line').textContent = habits.length
      ? `${fmtLong(t)} · ${doneToday}/${habits.length} goals met`
      : fmtLong(t);

    // chips
    const cats = categories();
    if (activeCategory !== 'All' && !cats.includes(activeCategory)) activeCategory = 'All';
    const chips = $('#category-chips');
    chips.hidden = cats.length === 0;
    chips.innerHTML = ['All', ...cats].map(c =>
      `<button type="button" class="chip${c === activeCategory ? ' active' : ''}" data-cat="${esc(c)}">${esc(c)}</button>`).join('');

    const shown = habits.filter(h => activeCategory === 'All' || h.category === activeCategory);
    $('#empty-state').hidden = habits.length > 0;
    $('#habit-list').innerHTML = shown.map(cardHTML).join('');
  }

  function cardHTML(h) {
    const t = today();
    const ps = periodStart(h, t);
    const pc = periodCount(h, ps);
    const done = pc >= h.times;
    const st = streaks(h);
    const simple = h.period === 'day' && h.times === 1;
    const btnInner = simple
      ? (done ? '✓' : '')
      : `<span>${pc}/${h.times}</span>`;
    const streakTxt = st.current ? ` · 🔥 ${st.current} ${unit(h)}${st.current === 1 ? '' : 's'}` : '';
    return `
      <article class="habit-card" style="--hc:${h.color}">
        <div class="habit-head">
          <div class="habit-emoji" style="background:${hexA(h.color, 0.16)}">${esc(h.emoji)}</div>
          <button type="button" class="habit-info" data-open="${h.id}">
            <div class="habit-name">${esc(h.name)}</div>
            <div class="habit-meta">${esc(goalText(h))}${streakTxt}</div>
          </button>
          <button type="button" class="check-btn${done ? ' done' : ''}" data-check="${h.id}"
            aria-label="${done ? 'Done' : 'Check in'}: ${esc(h.name)}">${btnInner}</button>
        </div>
        ${gridHTML(h, CARD_WEEKS, false)}
      </article>`;
  }

  // ---------- Check-ins ----------
  function quickCheck(id) {
    const h = state.habits.find(x => x.id === id);
    if (!h) return;
    const k = dkey(today());
    const before = countOn(h, k);
    const simple = h.period === 'day' && h.times === 1;
    if (simple && before >= 1) {
      setCount(h, k, 0);
      render();
      toast(`${h.name}: unchecked`, 'Undo', () => { setCount(h, k, before); render(); });
      return;
    }
    setCount(h, k, before + 1);
    if (navigator.vibrate) navigator.vibrate(15);
    render();
    const ps = periodStart(h, today());
    const pc = periodCount(h, ps);
    const when = h.period === 'day' ? 'today' : `this ${unit(h)}`;
    const msg = pc === h.times ? `${h.name}: goal met! 🎉` : `${h.name}: ${pc}/${h.times} ${when}`;
    toast(msg, 'Undo', () => { setCount(h, k, before); render(); });
  }

  // ---------- Sheet (bottom dialog) ----------
  let sheetOpen = false;
  function openSheet(html, mount) {
    $('#toast').hidden = true;
    $('#sheet-content').innerHTML = html;
    $('#sheet').hidden = false;
    $('#sheet-backdrop').hidden = false;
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
    if (history.state && history.state.sheet) history.back(); // triggers popstate -> hideSheet
    else hideSheet();
  }
  window.addEventListener('popstate', () => { if (sheetOpen) { hideSheet(); render(); } });
  $('#sheet-backdrop').addEventListener('click', () => { closeSheet(); render(); });

  // ---------- Add / edit habit ----------
  function openEditor(id) {
    const existing = id ? state.habits.find(h => h.id === id) : null;
    const h = existing ? { ...existing } : {
      name: '', emoji: '🏃', color: COLORS[state.habits.length % COLORS.length],
      category: '', period: 'day', times: 1,
    };
    const cats = [...new Set(state.habits.map(x => x.category).filter(Boolean))];
    openSheet(`
      <h2>${existing ? 'Edit habit' : 'New habit'}</h2>
      <form id="habit-form" autocomplete="off">
        <label class="field" for="f-name">Name</label>
        <input class="input" id="f-name" maxlength="60" required placeholder="e.g. Morning run" value="${esc(h.name)}">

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
          <button type="button" id="f-minus" aria-label="Fewer">−</button>
          <div class="value"><span id="f-times">${h.times}</span> <small id="f-unit"></small></div>
          <button type="button" id="f-plus" aria-label="More">+</button>
        </div>
        <p class="hint" id="f-goal-hint"></p>

        <label class="field" for="f-cat">Category (optional)</label>
        <input class="input" id="f-cat" list="cat-list" maxlength="30" placeholder="e.g. Health" value="${esc(h.category)}">
        <datalist id="cat-list">${cats.map(c => `<option value="${esc(c)}">`).join('')}</datalist>

        <div class="btn-row">
          <button type="button" class="btn" id="f-cancel">Cancel</button>
          <button type="submit" class="btn primary">${existing ? 'Save' : 'Add habit'}</button>
        </div>
      </form>`, root => {
      const updateGoal = () => {
        root.querySelector('#f-times').textContent = h.times;
        root.querySelector('#f-unit').textContent = `× / ${PERIOD_LABEL[h.period]}`;
        root.querySelector('#f-goal-hint').textContent =
          h.period === 'day'
            ? (h.times === 1 ? 'Tap once a day to check in.' : `Tap up to ${h.times} times a day – the dot gets darker as you go.`)
            : `Any day you check in gets a dot. The goal is ${h.times} check-in${h.times > 1 ? 's' : ''} per ${PERIOD_LABEL[h.period]}.`;
      };
      updateGoal();
      root.querySelector('#f-name').focus();
      root.querySelector('.emoji-picks').addEventListener('click', e => {
        const b = e.target.closest('[data-emoji]'); if (!b) return;
        h.emoji = b.dataset.emoji;
        root.querySelector('#f-emoji').value = h.emoji;
        root.querySelectorAll('.emoji-pick').forEach(x => x.classList.toggle('selected', x === b));
      });
      root.querySelector('#f-emoji').addEventListener('input', e => { h.emoji = e.target.value.trim(); });
      root.querySelector('.swatches').addEventListener('click', e => {
        const b = e.target.closest('[data-color]'); if (!b) return;
        h.color = b.dataset.color;
        root.querySelectorAll('.swatch').forEach(x => x.classList.toggle('selected', x === b));
      });
      root.querySelector('#f-period').addEventListener('click', e => {
        const b = e.target.closest('[data-period]'); if (!b) return;
        h.period = b.dataset.period;
        root.querySelectorAll('#f-period button').forEach(x => x.classList.toggle('active', x === b));
        updateGoal();
      });
      root.querySelector('#f-minus').onclick = () => { h.times = Math.max(1, h.times - 1); updateGoal(); };
      root.querySelector('#f-plus').onclick = () => { h.times = Math.min(99, h.times + 1); updateGoal(); };
      root.querySelector('#f-cancel').onclick = () => closeSheet();
      root.querySelector('#habit-form').addEventListener('submit', e => {
        e.preventDefault();
        const name = root.querySelector('#f-name').value.trim();
        if (!name) return;
        const data = {
          name,
          emoji: (root.querySelector('#f-emoji').value.trim() || '✅'),
          color: h.color, period: h.period, times: h.times,
          category: root.querySelector('#f-cat').value.trim(),
        };
        if (existing) {
          Object.assign(existing, data);
        } else {
          const maxOrder = state.habits.reduce((m, x) => Math.max(m, x.order), -1);
          state.habits.push({ id: uid(), createdAt: dkey(today()), archived: false, order: maxOrder + 1, ...data });
        }
        save();
        closeSheet();
        render();
        toast(existing ? 'Habit updated' : 'Habit added');
      });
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
      <h2>${esc(h.emoji)} ${esc(h.name)}</h2>
      <p class="sub">${esc(fmtLong(d))}${k === dkey(today()) ? ' · Today' : ''}</p>
      <label class="field">Check-ins this day</label>
      <div class="stepper">
        <button type="button" id="d-minus" aria-label="Remove one">−</button>
        <div class="value" id="d-count">${count}</div>
        <button type="button" id="d-plus" aria-label="Add one">+</button>
      </div>
      <label class="field">Mood</label>
      <div class="moods">${MOODS.map((m, i) => `<button type="button" class="mood${mood === i ? ' selected' : ''}" data-mood="${i}">${m}</button>`).join('')}</div>
      <label class="field" for="d-note">Note</label>
      <textarea class="input" id="d-note" maxlength="1000" placeholder="How did it go?">${esc(note.text || '')}</textarea>
      <div class="btn-row">
        <button type="button" class="btn" id="d-cancel">Cancel</button>
        <button type="button" class="btn primary" id="d-save">Save</button>
      </div>`, root => {
      const upd = () => { root.querySelector('#d-count').textContent = count; };
      root.querySelector('#d-minus').onclick = () => { count = Math.max(0, count - 1); upd(); };
      root.querySelector('#d-plus').onclick = () => { count = Math.min(999, count + 1); upd(); };
      root.querySelector('.moods').addEventListener('click', e => {
        const b = e.target.closest('[data-mood]'); if (!b) return;
        const v = Number(b.dataset.mood);
        mood = mood === v ? null : v;
        root.querySelectorAll('.mood').forEach(x => x.classList.toggle('selected', Number(x.dataset.mood) === mood));
      });
      root.querySelector('#d-cancel').onclick = () => closeSheet();
      root.querySelector('#d-save').onclick = () => {
        setCount(h, k, count);
        const text = root.querySelector('#d-note').value.trim();
        if (!state.notes[h.id]) state.notes[h.id] = {};
        if (text || mood !== null) state.notes[h.id][k] = { text, mood };
        else delete state.notes[h.id][k];
        save();
        closeSheet();
        render();
        toast('Saved');
      };
    });
  }

  // ---------- Habit detail ----------
  function openDetail(id) {
    const h = state.habits.find(x => x.id === id);
    if (!h) return;
    const st = streaks(h);
    const notes = Object.entries(state.notes[h.id] || {})
      .filter(([, n]) => n && (n.text || n.mood != null))
      .sort((a, b) => b[0].localeCompare(a[0]))
      .slice(0, 15);
    const u = unit(h);
    openSheet(`
      <h2>${esc(h.emoji)} ${esc(h.name)}</h2>
      <p class="sub">${esc(goalText(h))}${h.category ? ' · ' + esc(h.category) : ''} · since ${esc(fmtShort(fromKey(h.createdAt)))}</p>
      <div class="stats">
        <div class="stat"><div class="num">🔥 ${st.current}</div><div class="lbl">Current streak (${u}s)</div></div>
        <div class="stat"><div class="num">🏆 ${st.best}</div><div class="lbl">Best streak (${u}s)</div></div>
        <div class="stat"><div class="num">${st.rate}%</div><div class="lbl">Success, last ${st.window} ${u}${st.window === 1 ? '' : 's'}</div></div>
        <div class="stat"><div class="num">${st.total}</div><div class="lbl">Total check-ins</div></div>
      </div>
      <div class="section-title">Last 12 months</div>
      <div class="grid-scroll" id="year-scroll">${gridHTML(h, 53, true)}${monthLabelsHTML(53)}</div>
      <p class="hint">Tap any dot to add a past check-in, a note or your mood.</p>
      ${notes.length ? `<div class="section-title">Notes</div><div class="list">${notes.map(([k, n]) => `
        <button type="button" class="list-item" data-day="${k}" data-habit="${h.id}" style="text-align:left">
          <span style="font-size:22px">${n.mood != null ? MOODS[n.mood] : '📝'}</span>
          <span class="grow"><span class="note-date">${esc(fmtShort(fromKey(k)))}</span><br>${esc(n.text || '')}</span>
        </button>`).join('')}</div>` : ''}
      <div class="btn-row">
        <button type="button" class="btn" id="h-edit">✏️ Edit</button>
        <button type="button" class="btn" id="h-up">↑ Up</button>
        <button type="button" class="btn" id="h-down">↓ Down</button>
      </div>
      <div class="btn-row">
        <button type="button" class="btn" id="h-archive">🗄️ Archive</button>
        <button type="button" class="btn danger" id="h-delete">🗑️ Delete</button>
      </div>`, root => {
      const sc = root.querySelector('#year-scroll');
      sc.scrollLeft = sc.scrollWidth; // show the most recent weeks first
      root.querySelector('#h-edit').onclick = () => openEditor(h.id);
      root.querySelector('#h-up').onclick = () => { move(h.id, -1); };
      root.querySelector('#h-down').onclick = () => { move(h.id, 1); };
      root.querySelector('#h-archive').onclick = () => {
        h.archived = true; save(); closeSheet(); render();
        toast(`${h.name} archived`, 'Undo', () => { h.archived = false; save(); render(); });
      };
      root.querySelector('#h-delete').onclick = () => {
        if (!confirm(`Delete "${h.name}" and all its history? This can't be undone.`)) return;
        state.habits = state.habits.filter(x => x.id !== h.id);
        delete state.checks[h.id];
        delete state.notes[h.id];
        save(); closeSheet(); render();
        toast('Habit deleted');
      };
    });
  }

  function move(id, dir) {
    const list = visibleHabits();
    const i = list.findIndex(h => h.id === id);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= list.length) { toast(dir < 0 ? 'Already at the top' : 'Already at the bottom'); return; }
    list.forEach((h, idx) => { h.order = idx; });
    [list[i].order, list[j].order] = [list[j].order, list[i].order];
    save();
    render();
    toast(dir < 0 ? 'Moved up' : 'Moved down');
  }

  // ---------- Overview ----------
  function openOverview() {
    const habits = visibleHabits();
    const t = today();
    const days = [];
    for (let i = 13; i >= 0; i--) {
      const d = addDays(t, -i);
      const k = dkey(d);
      days.push({ d, total: habits.reduce((s, h) => s + countOn(h, k), 0) });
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
    const weekStart = startOfWeek(t);
    let weekTotal = 0;
    for (let i = 0; i < 7; i++) weekTotal += habits.reduce((s, h) => s + countOn(h, dkey(addDays(weekStart, i))), 0);
    const doneNow = habits.filter(h => periodDone(h, periodStart(h, t))).length;
    const ranked = habits.map(h => ({ h, s: streaks(h) })).sort((a, b) => b.s.current - a.s.current).slice(0, 5);

    openSheet(`
      <h2>Overview</h2>
      <div class="stats">
        <div class="stat"><div class="num">${doneNow}/${habits.length}</div><div class="lbl">Goals met right now</div></div>
        <div class="stat"><div class="num">${weekTotal}</div><div class="lbl">Check-ins this week</div></div>
      </div>
      <div class="section-title">Check-ins, last 14 days</div>
      <div class="bars">${days.map(x => `<div class="bar" style="height:${(x.total / max) * 100}%" title="${x.total}"></div>`).join('')}</div>
      <div class="bar-labels">${days.map(x => `<span>${x.d.getDate()}</span>`).join('')}</div>
      ${ranked.length ? `<div class="section-title">Top streaks</div><div class="list">${ranked.map(({ h, s }) => `
        <div class="list-item"><span style="font-size:22px">${esc(h.emoji)}</span><span class="grow">${esc(h.name)}</span><strong>🔥 ${s.current} ${h.period === 'day' ? 'd' : h.period === 'week' ? 'wk' : 'mo'}</strong></div>`).join('')}</div>` : ''}
      <div class="section-title">Mood, last 30 days</div>
      ${moodDays ? `<div class="moods">${MOODS.map((m, i) => `<div class="mood" style="display:grid;place-items:center;height:auto;padding:8px 0">${m}<small style="font-size:13px">${moodCounts[i]}</small></div>`).join('')}</div>`
        : '<p class="hint">Tap a dot on any habit to log your mood for that day.</p>'}
      <div class="btn-row"><button type="button" class="btn block" id="o-close">Close</button></div>
    `, root => { root.querySelector('#o-close').onclick = () => closeSheet(); });
  }

  // ---------- Settings ----------
  function openSettings() {
    const s = state.settings;
    const archived = state.habits.filter(h => h.archived);
    openSheet(`
      <h2>Settings</h2>
      <label class="field">Theme</label>
      <div class="seg" id="s-theme">
        ${['system', 'light', 'dark'].map(t => `<button type="button" data-theme="${t}" class="${s.theme === t ? 'active' : ''}">${t[0].toUpperCase() + t.slice(1)}</button>`).join('')}
      </div>
      <label class="field">Week starts on</label>
      <div class="seg" id="s-week">
        <button type="button" data-ws="1" class="${s.weekStart === 1 ? 'active' : ''}">Monday</button>
        <button type="button" data-ws="0" class="${s.weekStart === 0 ? 'active' : ''}">Sunday</button>
      </div>

      <div class="section-title">Backup</div>
      <p class="hint" style="margin-top:0">Your data is stored only on this device. Export a backup now and then (e.g. to Google Drive) so you never lose it.</p>
      <div class="btn-row">
        <button type="button" class="btn" id="s-export">⬇️ Export</button>
        <button type="button" class="btn" id="s-import">⬆️ Import</button>
      </div>

      <div class="section-title">Archived habits</div>
      ${archived.length ? `<div class="list">${archived.map(h => `
        <div class="list-item">
          <span style="font-size:22px">${esc(h.emoji)}</span>
          <span class="grow">${esc(h.name)}</span>
          <button type="button" class="btn" data-restore="${h.id}">Restore</button>
        </div>`).join('')}</div>` : '<p class="hint" style="margin-top:0">Nothing archived.</p>'}

      <div class="section-title">About</div>
      <p class="hint" style="margin-top:0">Dotday is free and open source. No account, no ads, no tracking — everything stays on your phone.</p>
      <div class="btn-row"><button type="button" class="btn danger" id="s-reset">Erase all data</button></div>
    `, root => {
      root.querySelector('#s-theme').addEventListener('click', e => {
        const b = e.target.closest('[data-theme]'); if (!b) return;
        s.theme = b.dataset.theme; save(); applyTheme();
        root.querySelectorAll('#s-theme button').forEach(x => x.classList.toggle('active', x === b));
      });
      root.querySelector('#s-week').addEventListener('click', e => {
        const b = e.target.closest('[data-ws]'); if (!b) return;
        s.weekStart = Number(b.dataset.ws); save(); render();
        root.querySelectorAll('#s-week button').forEach(x => x.classList.toggle('active', x === b));
      });
      root.querySelector('#s-export').onclick = exportData;
      root.querySelector('#s-import').onclick = () => $('#import-file').click();
      root.querySelectorAll('[data-restore]').forEach(b => {
        b.onclick = () => {
          const h = state.habits.find(x => x.id === b.dataset.restore);
          if (h) { h.archived = false; save(); render(); b.closest('.list-item').remove(); toast(`${h.name} restored`); }
        };
      });
      root.querySelector('#s-reset').onclick = () => {
        if (!confirm('Erase ALL habits and history from this device? Export a backup first if you might want it back.')) return;
        state = defaultState(); save(); closeSheet(); render(); toast('All data erased');
      };
    });
  }

  function exportData() {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `dotday-backup-${dkey(today())}.json`;
    document.body.appendChild(a);
    a.click();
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
      state = data;
      save();
      closeSheet();
      render();
      toast('Backup restored');
    } catch (err) {
      toast('That file is not a valid Dotday backup');
    }
  });

  // ---------- Events ----------
  document.addEventListener('click', e => {
    const chk = e.target.closest('[data-check]');
    if (chk) { quickCheck(chk.dataset.check); return; }
    const open = e.target.closest('[data-open]');
    if (open) { openDetail(open.dataset.open); return; }
    const day = e.target.closest('[data-day]');
    if (day) { openDay(day.dataset.habit, day.dataset.day); return; }
    const chip = e.target.closest('[data-cat]');
    if (chip) { activeCategory = chip.dataset.cat; render(); }
  });
  $('#btn-add').onclick = () => openEditor();
  $('#btn-empty-add').onclick = () => openEditor();
  $('#btn-settings').onclick = openSettings;
  $('#btn-stats').onclick = openOverview;

  // Re-render when coming back to the app (the date may have changed)
  let lastDay = dkey(today());
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && dkey(today()) !== lastDay) { lastDay = dkey(today()); if (!sheetOpen) render(); }
  });
  window.addEventListener('storage', e => { if (e.key === STORE_KEY) { state = load(); render(); } });

  // ---------- Offline support ----------
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('sw.js').catch(err => console.warn('Service worker failed', err));
    });
  }

  // Ask the browser not to clear our data when storage is low
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});

  render();
})();
