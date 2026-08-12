/* main.js — bootstrap and wiring. Loads local data (IndexedDB, with
   localStorage migration), restores any Supabase session, syncs when
   signed in, then renders — showing the auth screen first whenever a
   connection is configured but nobody is signed in. */
(function () {
  'use strict';

  const store = window.Steady.store;
  const sb = window.Steady.supabase || null;
  const G = window.Steady.google || null;
  const N = window.Steady.notifications || null;
  const C = window.Steady.components;

  store.initTheme();

  function renderAll() {
    C.TodaySection.render();
    C.HabitList.render();
    C.StatsPanel.render();
    C.Heatmap.render();
    C.WeekReview.render();
  }
  store.subscribe(renderAll);

  // Keyboard shortcut: 'n' opens the new-habit form (when not typing).
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'n' && e.key !== 'N') return;
    const t = e.target;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return;
    if (document.querySelector('.modal-overlay')) return;
    if (document.querySelector('.auth-screen:not(.hidden)')) return;
    e.preventDefault();
    C.HabitForm.open();
  });

  // Kick off the cloud layers (never blocks rendering — the libs are
  // picked up whenever the async CDN scripts land).
  if (sb) sb.init();
  if (G) G.init();

  store.load().then(function () {
    C.Topbar.init();
    C.TodaySection.init(document.getElementById('today-hero'));
    C.HabitList.init(document.getElementById('habit-list'));
    C.StatsPanel.init(document.getElementById('stats'));
    C.Heatmap.init(document.getElementById('heatmap'));
    C.WeekReview.init(document.getElementById('review'));
    renderAll();

    // Sign-ins / restores re-sync; sign-outs re-gate the UI.
    if (sb) sb.onChange(function () {
      if (sb.isAuthed()) store.sync();
    });

    // Decides whether to show the welcome / sign-in screen.
    C.AuthScreen.init();

    // In-app browser notifications for habit reminder times (while the
    // app is open). Google Calendar covers the rest.
    if (N) N.start();
  });
})();
