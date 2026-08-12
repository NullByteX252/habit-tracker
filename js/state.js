/* state.js — in-memory store, backed by two interchangeable backends.
   Two separate data models live here, mirrored to object stores / tables:
   - habits:      array of habit records            -> `habits` store/table
   - completions: Map(habitId -> Set('YYYY-MM-DD')) -> `logs` store/table
                   (one row per completion, so notes/reminders can be added
                    per entry without touching the habit model)

   Persistence routing (per mutation):
   1. Supabase (js/supabase.js) — when configured AND signed in
   2. IndexedDB (js/db.js)      — default local database
   3. localStorage             — last-resort fallback
   Legacy localStorage data is migrated into the database on first run.
   When a user signs in, sync() pulls the cloud copy (or pushes local
   state up on a brand-new project). */
(function () {
  'use strict';

  const D = window.Steady.dates;
  const S = window.Steady.streaks;
  const db = window.Steady.db || null;
  const sb = window.Steady.supabase || null;
  const G = window.Steady.google || null;

  const LEGACY_KEY = 'steady.data.v1';
  const THEME_KEY = 'steady.theme';

  const PALETTE = ['#5b9a78', '#5b93a8', '#8f7bb0', '#c0876b', '#b99b56', '#6fa79c', '#b4799b'];

  let habits = [];
  let completions = new Map();
  let celebrating = new Set();
  const listeners = new Set();

  function uid() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return 'h-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
  }

  // ---- persistence -----------------------------------------------------

  function serialize() {
    const out = {};
    completions.forEach(function (set, id) { out[id] = Array.from(set); });
    return JSON.stringify({ version: 1, habits: habits, completions: out });
  }

  // Fallback write: whole state to localStorage as one blob.
  function lsWrite() {
    try { localStorage.setItem(LEGACY_KEY, serialize()); } catch (e) { console.warn('Could not save data', e); }
  }

  // Route a persistence write to the active backend. Fire-and-forget:
  // errors are logged, never thrown into the UI path.
  function write(fn) {
    if (sb && sb.isReady() && sb.isAuthed()) {
      try {
        const p = fn(sb);
        if (p && p.catch) p.catch(function (e) { console.warn('Could not save to cloud', e); });
      } catch (e) { console.warn('Could not save to cloud', e); }
      return;
    }
    if (!db || !db.isAvailable()) { lsWrite(); return; }
    try { fn(db); } catch (e) { console.warn('Could not save data', e); }
  }

  function readLegacy() {
    try {
      const raw = localStorage.getItem(LEGACY_KEY);
      if (!raw) return null;
      const data = JSON.parse(raw);
      return {
        habits: Array.isArray(data.habits) ? data.habits : [],
        completions: data.completions && typeof data.completions === 'object' ? data.completions : {},
      };
    } catch (e) { return null; }
  }

  function applyHabits(list) {
    habits = (list || []).filter(function (h) { return h && typeof h.id === 'string'; });
    habits.sort(function (a, b) { return (a.order || 0) - (b.order || 0); });
  }

  function applyLogsFromObject(obj) {
    completions = new Map();
    for (const id in obj) {
      if (Array.isArray(obj[id])) completions.set(id, new Set(obj[id]));
    }
  }

  function applyLogsFromRows(rows) {
    completions = new Map();
    (rows || []).forEach(function (row) {
      if (!row || !row.habitId || !row.date) return;
      let set = completions.get(row.habitId);
      if (!set) { set = new Set(); completions.set(row.habitId, set); }
      set.add(row.date);
    });
  }

  function loadFromLocalStorage() {
    const legacy = readLegacy();
    if (!legacy) return;
    applyHabits(legacy.habits);
    applyLogsFromObject(legacy.completions);
  }

  function getHabit(id) {
    return habits.find(function (h) { return h.id === id; });
  }

  // Push a habit's recurring event to Google Calendar (create or update).
  function syncToCalendar(list) {
    if (!G || !G.isConnected()) return;
    G.syncHabits(list || habits).catch(function (e) {
      console.warn('Calendar sync failed', e);
    });
  }

  // Save the Google event id a habit was just given so later edits and
  // deletes can target the same event.
  if (G) G.onPersist(function (habitId, eventId) {
    const h = getHabit(habitId);
    if (!h) return;
    h.gcalEventId = eventId;
    write(function (t) { t.putHabit(h); });
  });

  // Move a legacy localStorage payload into the database, then drop the
  // legacy key so stale copies never shadow newer data.
  function migrateLegacy(legacy) {
    const rows = [];
    const seen = new Set();
    for (const id in legacy.completions) {
      (legacy.completions[id] || []).forEach(function (date) {
        const rowId = id + '::' + date;
        if (seen.has(rowId)) return;
        seen.add(rowId);
        rows.push({ id: rowId, habitId: id, date: date, createdAt: new Date().toISOString() });
      });
    }
    return db.ready
      .then(function () { return db.putAllHabits(legacy.habits); })
      .then(function () { return db.putLogs(rows); })
      .then(function () {
        try { localStorage.removeItem(LEGACY_KEY); } catch (e) { /* ignore */ }
      });
  }

  // Load state from the database (migrating legacy localStorage data when
  // the database is empty). Resolves when the app is ready to render.
  function load() {
    if (!db || !db.isAvailable()) {
      loadFromLocalStorage();
      return Promise.resolve();
    }
    return db.ready
      .then(function () { return Promise.all([db.getAllHabits(), db.getAllLogs()]); })
      .then(function (results) {
        const hs = results[0], rows = results[1];
        if (hs.length || rows.length) {
          applyHabits(hs);
          applyLogsFromRows(rows);
          return;
        }
        const legacy = readLegacy();
        if (!legacy) {
          applyHabits([]);
          applyLogsFromRows([]);
          return;
        }
        return migrateLegacy(legacy).then(function () {
          applyHabits(legacy.habits);
          applyLogsFromObject(legacy.completions);
        });
      })
      .catch(function (e) {
        console.warn('Database unavailable — falling back to localStorage', e);
        loadFromLocalStorage();
      });
  }

  // Full-state write (kept for compatibility and bulk recovery).
  function save() {
    const rows = [];
    completions.forEach(function (set, id) {
      set.forEach(function (date) {
        rows.push({ id: id + '::' + date, habitId: id, date: date, createdAt: new Date().toISOString() });
      });
    });
    write(function (t) { t.putAllHabits(habits); t.putLogs(rows); });
  }

  // ---- cloud sync ------------------------------------------------------

  let syncing = false;

  function mirrorToDb() {
    if (!db || !db.isAvailable()) { lsWrite(); return; }
    const rows = [];
    completions.forEach(function (set, id) {
      set.forEach(function (date) {
        rows.push({ id: id + '::' + date, habitId: id, date: date, createdAt: new Date().toISOString() });
      });
    });
    db.ready
      .then(function () { return db.putAllHabits(habits); })
      .then(function () { return db.putLogs(rows); })
      .catch(function (e) { console.warn('Could not mirror to local database', e); });
  }

  function pushLocal() {
    if (!sb || !sb.isReady() || !sb.isAuthed()) return;
    const rows = [];
    completions.forEach(function (set, id) {
      set.forEach(function (date) {
        rows.push({ id: id + '::' + date, habitId: id, date: date, createdAt: new Date().toISOString() });
      });
    });
    write(function (t) { t.putAllHabits(habits); t.putLogs(rows); });
  }

  // Pull the cloud copy into local state (remote is authoritative), or
  // push local state up on the first sign-in from a fresh project.
  function sync() {
    if (syncing || !sb || !sb.isReady() || !sb.isAuthed()) return Promise.resolve();
    syncing = true;
    return Promise.all([sb.fetchHabits(), sb.fetchLogs()])
      .then(function (results) {
        const hs = results[0] || [], rows = results[1] || [];
        if (hs.length || rows.length) {
          applyHabits(hs);
          applyLogsFromRows(rows);
          mirrorToDb();
        } else {
          pushLocal();
        }
        emit();
      })
      .catch(function (e) {
        console.warn('Cloud sync failed — staying on local data', e);
      })
      .then(function () { syncing = false; });
  }

  function emit() {
    listeners.forEach(function (fn) {
      try { fn(); } catch (e) { console.error(e); }
    });
  }

  const subscribe = function (fn) {
    listeners.add(fn);
    return function () { listeners.delete(fn); };
  };

  function addHabit(data) {
    const habit = {
      id: uid(),
      name: String(data.name || '').trim(),
      emoji: String(data.emoji || '').trim(),
      color: data.color || PALETTE[habits.length % PALETTE.length],
      frequency: data.frequency === 'weekly' ? 'weekly' : 'daily',
      days: data.frequency === 'weekly' ? Array.from(data.days || []) : null,
      remind: !!data.remind,
      remindTime: /^\d{2}:\d{2}$/.test(String(data.remindTime || '')) ? data.remindTime : '09:00',
      gcalEventId: null,
      createdAt: new Date().toISOString(),
      order: habits.length,
    };
    habits.push(habit);
    write(function (t) { t.putHabit(habit); });
    emit();
    if (habit.remind) syncToCalendar([habit]);
    return habit;
  }

  function updateHabit(id, patch) {
    const habit = habits.find(function (h) { return h.id === id; });
    if (!habit) return;
    if (patch.name != null) habit.name = String(patch.name).trim();
    if (patch.emoji != null) habit.emoji = String(patch.emoji).trim();
    if (patch.color != null) habit.color = patch.color;
    if (patch.frequency != null) {
      habit.frequency = patch.frequency === 'weekly' ? 'weekly' : 'daily';
      habit.days = patch.frequency === 'weekly' ? Array.from(patch.days || []) : null;
    }
    if (patch.remind != null) habit.remind = !!patch.remind;
    if (patch.remindTime != null && /^\d{2}:\d{2}$/.test(String(patch.remindTime))) {
      habit.remindTime = patch.remindTime;
    }
    write(function (t) { t.putHabit(habit); });
    emit();
    // Keep Google Calendar in step with the edited habit.
    if (habit.remind) {
      syncToCalendar([habit]);
    } else if (habit.gcalEventId) {
      const ev = habit.gcalEventId;
      habit.gcalEventId = null;
      write(function (t) { t.putHabit(habit); });
      if (G && G.isConnected()) {
        G.deleteEvent(ev).catch(function (e) { console.warn('Could not remove the calendar event', e); });
      }
    }
  }

  function deleteHabit(id) {
    const habit = getHabit(id);
    habits = habits.filter(function (h) { return h.id !== id; });
    completions.delete(id);
    write(function (t) { t.deleteHabitWithLogs(id); });
    emit();
    if (habit && habit.gcalEventId && G && G.isConnected()) {
      G.deleteEvent(habit.gcalEventId).catch(function (e) { console.warn('Could not remove the calendar event', e); });
    }
  }

  function reorderHabits(ids) {
    const byId = new Map(habits.map(function (h) { return [h.id, h]; }));
    const next = [];
    for (const id of ids) {
      const h = byId.get(id);
      if (h) next.push(h);
    }
    for (const h of habits) {
      if (next.indexOf(h) === -1) next.push(h);
    }
    habits = next;
    habits.forEach(function (h, i) { h.order = i; });
    write(function (t) { t.putAllHabits(habits); });
    emit();
  }

  // Toggle a completion entry for (habitId, dateKey). Returns info about
  // the change so callers can celebrate, toast, etc. `anchor` is the
  // element to burst confetti from (the check button or heatmap cell).
  function toggleCompletion(habitId, key, anchor) {
    const habit = habits.find(function (h) { return h.id === habitId; });
    if (!habit || !key) return null;
    const today = D.today();
    const prev = S.currentStreak(habit, completions, today);

    let set = completions.get(habitId);
    if (!set) { set = new Set(); completions.set(habitId, set); }
    const wasDone = set.has(key);
    if (wasDone) set.delete(key);
    else set.add(key);

    const now = S.currentStreak(habit, completions, today);

    // One database row per completion entry — the log is its own data model.
    const rowId = habitId + '::' + key;
    if (wasDone) write(function (t) { t.deleteLog(rowId); });
    else write(function (t) { t.putLogs([{ id: rowId, habitId: habitId, date: key, createdAt: new Date().toISOString() }]); });
    emit();

    const result = { habit: habit, key: key, completed: !wasDone, prev: prev, now: now };

    if (!wasDone && now > prev) {
      celebrate(habitId, anchor, S.isMilestone(now));
      if (S.isMilestone(now)) {
        window.Steady.toast.show(
          'You just hit a ' + S.milestoneLabel(now) + ' on "' + habit.name + '" — that is incredible consistency. 🌟',
          { type: 'success', title: 'Streak milestone!' }
        );
      }
    } else if (wasDone && now < prev && prev >= 1) {
      window.Steady.toast.show(
        'The ' + prev + '-day streak on "' + habit.name + '" reset. No worries — every restart counts, and today is a fresh one. 🌱',
        { type: 'warm', title: 'It happens' }
      );
    }
    return result;
  }

  function celebrate(habitId, anchor, big) {
    celebrating.add(habitId);
    if (anchor) {
      const habit = habits.find(function (h) { return h.id === habitId; });
      window.Steady.confetti.burst(anchor, {
        count: big ? 44 : 16,
        spread: big ? 150 : 90,
        colors: habit && habit.color ? [habit.color] : undefined,
      });
    }
    setTimeout(function () {
      celebrating.delete(habitId);
      emit();
    }, 1300);
  }

  const isCelebrating = function (id) { return celebrating.has(id); };

  // ---- theme ----
  function initTheme() {
    let theme = null;
    try { theme = localStorage.getItem(THEME_KEY); } catch (e) { /* ignore */ }
    if (!theme) {
      theme = window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    }
    setTheme(theme);
  }

  function setTheme(theme) {
    const next = theme === 'dark' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', next);
    try { localStorage.setItem(THEME_KEY, next); } catch (e) { /* ignore */ }
  }

  const getTheme = function () {
    return document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
  };

  window.Steady = window.Steady || {};
  window.Steady.store = {
    PALETTE: PALETTE,
    get habits() { return habits; },
    get completions() { return completions; },
    load: load,
    save: save,
    sync: sync,
    subscribe: subscribe,
    emit: emit,
    addHabit: addHabit,
    updateHabit: updateHabit,
    deleteHabit: deleteHabit,
    reorderHabits: reorderHabits,
    toggleCompletion: toggleCompletion,
    isCelebrating: isCelebrating,
    getHabit: getHabit,
    initTheme: initTheme,
    setTheme: setTheme,
    getTheme: getTheme,
  };
})();
