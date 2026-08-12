/* db.js — the database layer for Steady. IndexedDB is a real, structured
   browser database: versioned schema, transactions, and indexes.
   Data models live in separate object stores so they can grow independently:
   - habits  { id, name, emoji, color, frequency, days, createdAt, order }
   - logs    one row per completion:
             { id: `${habitId}::${date}`, habitId, date, createdAt }
             (indexed by habitId and date — ready for per-entry notes,
              timestamps, reminders, etc.)
   - meta    key/value bookkeeping (migrations, settings)
   Writes are queued so they always apply in order, even across rapid
   toggles. If IndexedDB is unavailable (old browsers / strict private
   mode), the store module falls back to localStorage — nothing breaks.
   Exposed as window.Steady.db. */
(function () {
  'use strict';

  const DB_NAME = 'steady';
  const DB_VERSION = 1;

  let db = null;
  let failed = false;
  let chain = Promise.resolve();

  // Serialize every write so operations apply in the order they were issued.
  function queue(fn) {
    const next = chain.then(fn);
    chain = next.catch(function () { /* keep the chain alive after errors */ });
    return next;
  }

  function open() {
    if (db) return Promise.resolve(db);
    if (failed) return Promise.reject(new Error('IndexedDB unavailable'));
    if (typeof indexedDB === 'undefined') {
      failed = true;
      return Promise.reject(new Error('IndexedDB not supported'));
    }
    return new Promise(function (resolve, reject) {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = function () {
        const d = req.result;
        if (!d.objectStoreNames.contains('habits')) {
          d.createObjectStore('habits', { keyPath: 'id' });
        }
        if (!d.objectStoreNames.contains('logs')) {
          const logs = d.createObjectStore('logs', { keyPath: 'id' });
          logs.createIndex('habitId', 'habitId', { unique: false });
          logs.createIndex('date', 'date', { unique: false });
        }
        if (!d.objectStoreNames.contains('meta')) {
          d.createObjectStore('meta', { keyPath: 'key' });
        }
      };
      req.onsuccess = function () {
        db = req.result;
        db.onversionchange = function () { db.close(); db = null; };
        // Best-effort: ask the browser not to evict this origin's storage.
        if (navigator.storage && navigator.storage.persist) {
          navigator.storage.persist().catch(function () { /* ignore */ });
        }
        resolve(db);
      };
      req.onerror = function () {
        failed = true;
        reject(req.error || new Error('Could not open database'));
      };
    });
  }

  // Run a transaction, resolving when it commits.
  function run(storeNames, mode, work) {
    return open().then(function (d) {
      return new Promise(function (resolve, reject) {
        const t = d.transaction(storeNames, mode);
        work(t);
        t.oncomplete = function () { resolve(); };
        t.onerror = function () { reject(t.error || new Error('Database error')); };
        t.onabort = function () { reject(t.error || new Error('Transaction aborted')); };
      });
    });
  }

  // Read every record from a store (optionally via an index).
  function all(store, indexName) {
    return open().then(function (d) {
      return new Promise(function (resolve, reject) {
        const t = d.transaction(store, 'readonly');
        const src = indexName ? t.objectStore(store).index(indexName) : t.objectStore(store);
        const req = src.getAll();
        req.onsuccess = function () { resolve(req.result || []); };
        req.onerror = function () { reject(req.error); };
      });
    });
  }

  // Eagerly open the database so the first render has nothing to wait on.
  const ready = open();

  const api = {
    DB_NAME: DB_NAME,
    DB_VERSION: DB_VERSION,

    ready: ready,

    isAvailable: function () {
      return !failed && typeof indexedDB !== 'undefined';
    },

    // ---- habits ----
    getAllHabits: function () { return all('habits'); },
    putHabit: function (habit) {
      return queue(function () {
        return run('habits', 'readwrite', function (t) { t.objectStore('habits').put(habit); });
      });
    },
    putAllHabits: function (habits) {
      return queue(function () {
        return run('habits', 'readwrite', function (t) {
          const s = t.objectStore('habits');
          (habits || []).forEach(function (h) { s.put(h); });
        });
      });
    },
    deleteHabitWithLogs: function (id) {
      return queue(function () {
        return run(['habits', 'logs'], 'readwrite', function (t) {
          t.objectStore('habits').delete(id);
          const idx = t.objectStore('logs').index('habitId');
          const req = idx.openCursor(IDBKeyRange.only(id));
          req.onsuccess = function () {
            const c = req.result;
            if (c) { c.delete(); c.continue(); }
          };
        });
      });
    },

    // ---- completion log ----
    getAllLogs: function () { return all('logs'); },
    putLogs: function (entries) {
      return queue(function () {
        return run('logs', 'readwrite', function (t) {
          const s = t.objectStore('logs');
          (entries || []).forEach(function (e) { s.put(e); });
        });
      });
    },
    deleteLog: function (id) {
      return queue(function () {
        return run('logs', 'readwrite', function (t) { t.objectStore('logs').delete(id); });
      });
    },

    // ---- meta ----
    getMeta: function (key) {
      return open().then(function (d) {
        return new Promise(function (resolve, reject) {
          const t = d.transaction('meta', 'readonly');
          const req = t.objectStore('meta').get(key);
          req.onsuccess = function () { resolve(req.result ? req.result.value : null); };
          req.onerror = function () { reject(req.error); };
        });
      });
    },
    setMeta: function (key, value) {
      return queue(function () {
        return run('meta', 'readwrite', function (t) { t.objectStore('meta').put({ key: key, value: value }); });
      });
    },

    // ---- maintenance ----
    clearAll: function () {
      return queue(function () {
        return run(['habits', 'logs', 'meta'], 'readwrite', function (t) {
          t.objectStore('habits').clear();
          t.objectStore('logs').clear();
          t.objectStore('meta').clear();
        });
      });
    },
  };

  window.Steady = window.Steady || {};
  window.Steady.db = api;
})();
