/* TodaySection.js — the hero: greeting, date, progress toward today's checklist. */
(function () {
  'use strict';

  const D = window.Steady.dates;
  const S = window.Steady.streaks;
  const store = window.Steady.store;
  const { esc } = window.Steady.dom;

  let container = null;

  function init(el) { container = el; }

  function greeting() {
    const h = new Date().getHours();
    if (h < 5) return 'Still up? 🌙';
    if (h < 12) return 'Good morning ☀️';
    if (h < 18) return 'Good afternoon 🌤️';
    return 'Good evening 🌙';
  }

  function render() {
    if (!container) return;
    const habits = store.habits;
    const today = D.today();
    if (habits.length === 0) {
      container.innerHTML = '';
      return;
    }

    const scheduled = habits.filter(function (h) { return S.isScheduled(h, today); });
    const done = scheduled.filter(function (h) { return S.isCompleted(h, today, store.completions); }).length;
    const total = scheduled.length;
    const pct = total ? Math.round((done / total) * 100) : 0;

    let status;
    if (total === 0) status = 'Nothing scheduled today — enjoy the day 🌿';
    else if (done === 0) status = 'A fresh day — let\'s go 🌱';
    else if (done === total) status = 'All done for today — beautifully done 🎉';
    else status = done + ' of ' + total + ' done today · keep going';

    const progress = total
      ? '<div class="progress"><div class="progress-fill' + (done === total ? ' is-full' : '') + '" style="width:' + pct + '%"></div></div>'
      : '';

    container.innerHTML =
      '<div class="hero-head">' +
      '<div><h1 class="hero-greeting">' + greeting() + '</h1>' +
      '<p class="hero-date">' + esc(D.formatLong(today)) + '</p></div>' +
      (total
        ? '<div class="hero-count" aria-hidden="true"><span class="hero-count-num">' + done + '</span>' +
          '<span class="hero-count-total">/' + total + '</span></div>'
        : '') +
      '</div>' +
      '<p class="hero-status">' + esc(status) + '</p>' +
      progress;
  }

  window.Steady = window.Steady || {};
  window.Steady.components = window.Steady.components || {};
  window.Steady.components.TodaySection = { init: init, render: render };
})();
