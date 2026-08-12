/* main.js — bootstrap and wiring. Renders only after the database has
   loaded (IndexedDB opens asynchronously), so the first paint never shows
   stale or empty data. */
(function () {
  'use strict';

  const store = window.Steady.store;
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
    e.preventDefault();
    C.HabitForm.open();
  });

  store.load().then(function () {
    C.Topbar.init();
    C.TodaySection.init(document.getElementById('today-hero'));
    C.HabitList.init(document.getElementById('habit-list'));
    C.StatsPanel.init(document.getElementById('stats'));
    C.Heatmap.init(document.getElementById('heatmap'));
    C.WeekReview.init(document.getElementById('review'));
    renderAll();
  });
})();
