/* supabase.js — optional cloud layer for Steady (auth + Postgres sync).
   The app works fully offline with IndexedDB; connecting a Supabase
   project and signing in mirrors habits and logs to Postgres so they
   follow you across devices.

   The Supabase URL + anon key are stored in localStorage. Anon keys are
   designed to be public (they sit behind Row Level Security), so this is
   safe to keep in the browser. The SDK is loaded from a CDN <script>
   tag; if it cannot be loaded, the app simply stays local-only.

   Mirrors the db.js write API (putHabit / putAllHabits / putLogs /
   deleteLog / deleteHabitWithLogs) so the store routes every mutation
   to whichever backend is active. Exposed as window.Steady.supabase. */
(function () {
  'use strict';

  const CONFIG_KEY = 'steady.supabase.config';

  let config = null;   // { url, anonKey }
  let client = null;   // supabase client instance
  let user = null;     // signed-in user (or null)
  let ready = false;   // client created successfully
  let libLoaded = false; // CDN lib present (regardless of config)
  let booting = false; // bootstrap() in progress
  let readyPromise = null;
  const listeners = new Set();

  // ---- config ---------------------------------------------------------

  function loadConfig() {
    try {
      const raw = localStorage.getItem(CONFIG_KEY);
      if (raw) {
        const c = JSON.parse(raw);
        if (c && typeof c.url === 'string' && c.url.indexOf('http') === 0 && typeof c.anonKey === 'string' && c.anonKey) {
          config = { url: c.url, anonKey: c.anonKey };
        }
      }
    } catch (e) { /* ignore */ }
  }

  function emit() {
    listeners.forEach(function (fn) {
      try { fn(); } catch (e) { console.error(e); }
    });
  }

  function makeClient() {
    if (!config) return null;
    if (!window.supabase || typeof window.supabase.createClient !== 'function') return null;
    try {
      return window.supabase.createClient(config.url, config.anonKey, {
        auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
      });
    } catch (e) {
      console.warn('Could not create Supabase client', e);
      return null;
    }
  }

  // The CDN script loads asynchronously; wait briefly for it to appear.
  function waitForLib(timeoutMs) {
    if (window.supabase && typeof window.supabase.createClient === 'function') return Promise.resolve();
    return new Promise(function (resolve) {
      const start = Date.now();
      const timer = setInterval(function () {
        if ((window.supabase && typeof window.supabase.createClient === 'function') || Date.now() - start > timeoutMs) {
          clearInterval(timer);
          resolve();
        }
      }, 100);
    });
  }

  // Create the client and restore any persisted session. Idempotent.
  function bootstrap() {
    if (booting || client) return Promise.resolve();
    booting = true;
    libLoaded = !!(window.supabase && typeof window.supabase.createClient === 'function');
    client = makeClient();
    ready = !!client;
    if (!client) { booting = false; emit(); return Promise.resolve(); }
    return client.auth.getSession().then(function (res) {
      user = res.data && res.data.session ? res.data.session.user : null;
      client.auth.onAuthStateChange(function (event, session) {
        user = session ? session.user : null;
        emit();
      });
      emit();
      booting = false;
    }).catch(function (e) {
      console.warn('Could not restore session', e);
      user = null;
      emit();
      booting = false;
    });
  }

  // Boot the cloud layer. Never blocks rendering: it resolves quickly and
  // the CDN lib is picked up the moment it arrives (see watcher below).
  function init() {
    loadConfig();
    if (!readyPromise) {
      readyPromise = waitForLib(3000).then(bootstrap);
      // If the CDN script is still downloading, catch it whenever it lands.
      if (!window.supabase) {
        const watcher = setInterval(function () {
          if (window.supabase && typeof window.supabase.createClient === 'function' && !client) {
            clearInterval(watcher);
            bootstrap();
          }
        }, 1000);
        setTimeout(function () { clearInterval(watcher); }, 30000);
      }
    }
    return readyPromise;
  }

  // Save a project config and (re)create the client. Resolves true when
  // the client is usable.
  function configure(url, anonKey) {
    const cleanUrl = String(url || '').trim().replace(/\/+$/, '');
    const cleanKey = String(anonKey || '').trim();
    try { localStorage.setItem(CONFIG_KEY, JSON.stringify({ url: cleanUrl, anonKey: cleanKey })); } catch (e) { /* ignore */ }
    config = { url: cleanUrl, anonKey: cleanKey };
    booting = false;
    client = null;
    ready = false;
    user = null;
    libLoaded = !!(window.supabase && typeof window.supabase.createClient === 'function');
    return bootstrap().then(function () { return ready; });
  }

  function clearConfig() {
    try { localStorage.removeItem(CONFIG_KEY); } catch (e) { /* ignore */ }
    const old = client;
    config = null;
    client = null;
    ready = false;
    user = null;
    if (old) old.auth.signOut().catch(function () { /* ignore */ });
    emit();
  }

  // ---- auth -----------------------------------------------------------

  function signIn(email, password) {
    return client.auth.signInWithPassword({ email: email, password: password });
  }

  function signUp(email, password) {
    return client.auth.signUp({ email: email, password: password });
  }

  function signOut() {
    return client.auth.signOut().catch(function () { /* ignore */ });
  }

  // ---- remote data (habits + logs tables) ------------------------------

  function mapHabit(h) {
    return {
      id: h.id,
      name: h.name,
      emoji: h.emoji || '',
      color: h.color || '#5b9a78',
      frequency: h.frequency || 'daily',
      days: h.days || null,
      created_at: h.createdAt || new Date().toISOString(),
      order: h.order || 0,
      remind: !!h.remind,
      remind_time: h.remindTime || '09:00',
      gcal_event_id: h.gcalEventId || null,
    };
  }

  function unmapHabit(r) {
    return {
      id: r.id,
      name: r.name,
      emoji: r.emoji || '',
      color: r.color,
      frequency: r.frequency || 'daily',
      days: Array.isArray(r.days) ? r.days : null,
      createdAt: r.created_at,
      order: r.order || 0,
      remind: !!r.remind,
      remindTime: r.remind_time || '09:00',
      gcalEventId: r.gcal_event_id || null,
    };
  }

  function mapLog(e) {
    return { id: e.id, habit_id: e.habitId, date: e.date, created_at: e.createdAt || new Date().toISOString() };
  }

  function unmapLog(r) {
    return { id: r.id, habitId: r.habit_id, date: String(r.date).slice(0, 10), createdAt: r.created_at };
  }

  function check(res) {
    if (res && res.error) throw res.error;
    return res;
  }

  function fetchHabits() {
    return client.from('habits').select('*').order('order').then(check).then(function (r) { return r.data || []; });
  }

  function fetchLogs() {
    return client.from('logs').select('*').then(check).then(function (r) { return r.data || []; });
  }

  function putHabit(h) {
    return client.from('habits').upsert(mapHabit(h), { onConflict: 'id' }).then(check);
  }

  function putAllHabits(list) {
    return client.from('habits').upsert((list || []).map(mapHabit), { onConflict: 'id' }).then(check);
  }

  function putLogs(entries) {
    return client.from('logs').upsert((entries || []).map(mapLog), { onConflict: 'id' }).then(check);
  }

  function deleteLog(id) {
    return client.from('logs').delete().eq('id', id).then(check);
  }

  function deleteHabitWithLogs(id) {
    return client.from('logs').delete().eq('habit_id', id)
      .then(check)
      .then(function () { return client.from('habits').delete().eq('id', id); })
      .then(check);
  }

  window.Steady = window.Steady || {};
  window.Steady.supabase = {
    init: init,
    configure: configure,
    clearConfig: clearConfig,
    isReady: function () { return ready && !!client; },
    isLibLoaded: function () { return libLoaded; },
    isAuthed: function () { return ready && !!client && !!user; },
    isConfigured: function () { return !!config; },
    getUser: function () { return user || null; },
    signIn: signIn,
    signUp: signUp,
    signOut: signOut,
    fetchHabits: fetchHabits,
    fetchLogs: fetchLogs,
    putHabit: putHabit,
    putAllHabits: putAllHabits,
    putLogs: putLogs,
    deleteLog: deleteLog,
    deleteHabitWithLogs: deleteHabitWithLogs,
    onChange: function (fn) {
      listeners.add(fn);
      return function () { listeners.delete(fn); };
    },
  };
})();
