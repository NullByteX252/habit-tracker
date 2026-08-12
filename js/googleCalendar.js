/* googleCalendar.js — optional Google Calendar layer for Steady.
   Connect a Google account (OAuth via Google Identity Services) and
   Steady mirrors every habit with reminders on as a recurring event,
   so Google Calendar notifies you at the set time on the right days —
   on your phone, desktop, or by email, even when the app is closed.

   The OAuth Client ID is created in Google Cloud Console (APIs &
   Services -> Credentials -> OAuth client -> Web application) with this
   site added to the Authorized JavaScript origins. Like the Supabase
   config, it is stored in localStorage; it is public by design.

   The GIS library loads from a CDN <script> tag; if it cannot be
   fetched, the app simply stays local-only. Exposed as
   window.Steady.google. */
(function () {
  'use strict';

  const CONFIG_KEY = 'steady.gcal.config';
  const CONNECTED_KEY = 'steady.gcal.connected';
  const SCOPES = 'https://www.googleapis.com/auth/calendar.events';
  const API = 'https://www.googleapis.com/calendar/v3';
  const DAY_CODES = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];

  let config = null;        // { clientId }
  let tokenClient = null;
  let accessToken = null;
  let tokenExpires = 0;
  let libLoaded = false;
  let connected = false;
  let pendingResolve = null;
  let pendingReject = null;
  const listeners = new Set();
  let persistFn = null;     // callback(habitId, eventId) — store saves the id

  // ---- helpers ---------------------------------------------------------

  function emit() {
    listeners.forEach(function (fn) {
      try { fn(); } catch (e) { console.error(e); }
    });
  }

  function gis() {
    return window.google && window.google.accounts && window.google.accounts.oauth2
      ? window.google.accounts.oauth2 : null;
  }

  function loadConfig() {
    try {
      const raw = localStorage.getItem(CONFIG_KEY);
      if (raw) {
        const c = JSON.parse(raw);
        if (c && typeof c.clientId === 'string' && c.clientId.trim()) {
          config = { clientId: c.clientId.trim() };
        }
      }
    } catch (e) { /* ignore */ }
    try { connected = localStorage.getItem(CONNECTED_KEY) === '1'; } catch (e) { connected = false; }
  }

  function waitForLib(timeoutMs) {
    if (gis()) return Promise.resolve();
    return new Promise(function (resolve) {
      const start = Date.now();
      const timer = setInterval(function () {
        if (gis() || Date.now() - start > timeoutMs) {
          clearInterval(timer);
          resolve();
        }
      }, 100);
    });
  }

  // Boot the layer: pick up config and the CDN library whenever it lands.
  function init() {
    loadConfig();
    waitForLib(3000).then(function () {
      libLoaded = !!gis();
      if (libLoaded) emit();
    });
    if (!gis()) {
      const watcher = setInterval(function () {
        if (gis()) {
          clearInterval(watcher);
          libLoaded = true;
          emit();
        }
      }, 1000);
      setTimeout(function () { clearInterval(watcher); }, 30000);
    }
  }

  // Save a Google Client ID. Resolves true when accepted.
  function configure(clientId) {
    const clean = String(clientId || '').trim();
    if (!clean) return Promise.resolve(false);
    try { localStorage.setItem(CONFIG_KEY, JSON.stringify({ clientId: clean })); } catch (e) { /* ignore */ }
    config = { clientId: clean };
    connected = false;
    accessToken = null;
    tokenExpires = 0;
    tokenClient = null;
    try { localStorage.removeItem(CONNECTED_KEY); } catch (e) { /* ignore */ }
    emit();
    return Promise.resolve(true);
  }

  function clearConfig() {
    try { localStorage.removeItem(CONFIG_KEY); } catch (e) { /* ignore */ }
    config = null;
    connected = false;
    accessToken = null;
    tokenExpires = 0;
    tokenClient = null;
    try { localStorage.removeItem(CONNECTED_KEY); } catch (e) { /* ignore */ }
    emit();
  }

  function makeTokenClient() {
    const o = gis();
    if (!o || !config) return null;
    return o.initTokenClient({
      client_id: config.clientId,
      scope: SCOPES,
      callback: function (res) {
        if (res && res.error) {
          // A hard failure (e.g. invalid client id) means not connected.
          connected = false;
          try { localStorage.removeItem(CONNECTED_KEY); } catch (e) { /* ignore */ }
          emit();
          if (pendingReject) pendingReject(new Error(res.error_description || res.error || 'Google sign-in failed.'));
          pendingResolve = null; pendingReject = null;
          return;
        }
        if (res && res.access_token) {
          accessToken = res.access_token;
          tokenExpires = res.expires_in ? Date.now() + res.expires_in * 1000 : 0;
          connected = true;
          try { localStorage.setItem(CONNECTED_KEY, '1'); } catch (e) { /* ignore */ }
          emit();
          if (pendingResolve) pendingResolve();
        }
        pendingResolve = null; pendingReject = null;
      },
    });
  }

  // Ask the user to connect. Must be called from a user gesture (the
  // Google consent popup counts as one, so a button click is perfect).
  // A timeout guards against popup blockers and abandoned windows so the
  // UI always recovers instead of hanging on "Connecting…".
  function connect() {
    if (!libLoaded) return Promise.reject(new Error('The Google library is still loading — try again in a moment.'));
    if (!config) return Promise.reject(new Error('No Google Client ID configured yet.'));
    if (connected && accessToken) return Promise.resolve();
    return new Promise(function (resolve, reject) {
      let settled = false;
      let timer = null;
      const finish = function (fn, arg) {
        if (settled) return;
        settled = true;
        if (timer) clearTimeout(timer);
        fn(arg);
      };
      try {
        if (!tokenClient) tokenClient = makeTokenClient();
        if (!tokenClient) { finish(reject, new Error('Could not start Google sign-in.')); return; }
        pendingResolve = function () { finish(resolve); };
        pendingReject = function (e) { finish(reject, e); };
        timer = setTimeout(function () {
          pendingResolve = null;
          pendingReject = null;
          finish(reject, new Error('The Google sign-in window did not complete — it may have been blocked. Please try again.'));
        }, 40000);
        tokenClient.requestAccessToken();
      } catch (e) {
        finish(reject, new Error('Google sign-in failed: ' + (e && e.message ? e.message : e)));
      }
    });
  }

  function disconnect() {
    const done = function () {
      accessToken = null;
      tokenExpires = 0;
      connected = false;
      tokenClient = null;
      try { localStorage.removeItem(CONNECTED_KEY); } catch (e) { /* ignore */ }
      emit();
    };
    if (accessToken && gis()) {
      try { gis().revoke(accessToken, done); return; } catch (e) { /* fall through */ }
    }
    done();
  }

  // Make sure we have a fresh access token; refreshes silently when the
  // user's grant is still valid.
  function ensureToken() {
    if (accessToken && (!tokenExpires || Date.now() < tokenExpires - 60000)) {
      return Promise.resolve(accessToken);
    }
    if (!config || !libLoaded) return Promise.reject(new Error('Google Calendar is not connected.'));
    return new Promise(function (resolve, reject) {
      try {
        if (!tokenClient) tokenClient = makeTokenClient();
        if (!tokenClient) { reject(new Error('Google Calendar is not connected.')); return; }
        pendingResolve = function () { resolve(accessToken); };
        pendingReject = reject;
        tokenClient.requestAccessToken({ prompt: '' });
      } catch (e) {
        reject(new Error('Could not refresh Google access: ' + (e && e.message ? e.message : e)));
      }
    });
  }

  // ---- calendar API ----------------------------------------------------

  function api(method, path, body) {
    return ensureToken().then(function (token) {
      return fetch(API + path, {
        method: method,
        headers: {
          Authorization: 'Bearer ' + token,
          'Content-Type': 'application/json',
        },
        body: body ? JSON.stringify(body) : undefined,
      }).then(function (res) {
        if (res.status === 401) {
          // Token no longer valid — drop the connected state.
          accessToken = null;
          connected = false;
          try { localStorage.removeItem(CONNECTED_KEY); } catch (e) { /* ignore */ }
          emit();
        }
        return res.json().catch(function () { return {}; }).then(function (data) {
          if (!res.ok) {
            throw new Error((data.error && data.error.message) || ('Google API error (HTTP ' + res.status + ')'));
          }
          return data;
        });
      });
    });
  }

  function rruleFor(habit) {
    if (habit.frequency === 'weekly') {
      const days = (habit.days && habit.days.length) ? habit.days : [1, 2, 3, 4, 5, 6, 7];
      const codes = [];
      days.forEach(function (d) {
        const code = DAY_CODES[((d % 7) + 7) % 7];
        if (codes.indexOf(code) === -1) codes.push(code);
      });
      return 'RRULE:FREQ=WEEKLY;BYDAY=' + codes.join(',');
    }
    return 'RRULE:FREQ=DAILY';
  }

  function eventPayload(habit) {
    const time = /^\d{2}:\d{2}$/.test(habit.remindTime || '') ? habit.remindTime : '09:00';
    const parts = time.split(':').map(Number);
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate(), parts[0], parts[1], 0);
    if (start.getTime() <= now.getTime()) start.setDate(start.getDate() + 1); // first occurrence in the future
    const end = new Date(start.getTime() + 30 * 60000);
    const pad = function (n) { return String(n).padStart(2, '0'); };
    const fmt = function (d) {
      return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) +
        'T' + pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':00';
    };
    const tz = (Intl.DateTimeFormat().resolvedOptions().timeZone) || 'UTC';
    const label = (habit.emoji ? habit.emoji + ' ' : '') + habit.name;
    return {
      summary: label,
      description: 'Recurring reminder from Steady (' +
        (habit.frequency === 'weekly' ? 'your scheduled days' : 'every day') +
        '). Check it off in Steady to keep your streak going.',
      start: { dateTime: fmt(start), timeZone: tz },
      end: { dateTime: fmt(end), timeZone: tz },
      recurrence: [rruleFor(habit)],
      reminders: { useDefault: false, overrides: [{ method: 'popup', minutes: 0 }] },
      transparency: 'transparent', // habits don't block your calendar as busy
    };
  }

  function createEvent(habit) {
    return api('POST', '/calendars/primary/events', eventPayload(habit)).then(function (ev) {
      if (persistFn && ev && ev.id) {
        try { persistFn(habit.id, ev.id); } catch (e) { console.warn(e); }
      }
      return ev;
    });
  }

  function updateEvent(habit, eventId) {
    return api('PATCH', '/calendars/primary/events/' + encodeURIComponent(eventId), eventPayload(habit));
  }

  function deleteEvent(eventId) {
    return api('DELETE', '/calendars/primary/events/' + encodeURIComponent(eventId));
  }

  // Reconcile events for the given habits: create events for habits with
  // reminders on (and no event yet), update the rest. Habits whose
  // reminders were switched off or were deleted are handled by the store
  // (it knows the event id and calls deleteEvent directly).
  function syncHabits(list) {
    if (!connected) return Promise.resolve({ created: 0, updated: 0 });
    const jobs = [];
    let created = 0, updated = 0;
    (list || []).forEach(function (h) {
      if (!h.remind) return;
      if (h.gcalEventId) {
        jobs.push(updateEvent(h, h.gcalEventId)
          .then(function () { updated++; })
          .catch(function (e) { console.warn('Could not update the calendar event for "' + h.name + '"', e); }));
      } else {
        jobs.push(createEvent(h)
          .then(function () { created++; })
          .catch(function (e) { console.warn('Could not create the calendar event for "' + h.name + '"', e); }));
      }
    });
    return Promise.all(jobs).then(function () { return { created: created, updated: updated }; });
  }

  window.Steady = window.Steady || {};
  window.Steady.google = {
    init: init,
    configure: configure,
    clearConfig: clearConfig,
    connect: connect,
    disconnect: disconnect,
    syncHabits: syncHabits,
    createEvent: createEvent,
    updateEvent: updateEvent,
    deleteEvent: deleteEvent,
    onPersist: function (fn) { persistFn = fn; },
    isLibLoaded: function () { return libLoaded; },
    isConfigured: function () { return !!config; },
    isConnected: function () { return connected; },
    getClientId: function () { return config ? config.clientId : ''; },
    onChange: function (fn) {
      listeners.add(fn);
      return function () { listeners.delete(fn); };
    },
  };
})();
