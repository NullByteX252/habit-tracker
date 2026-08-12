/* StatsPanel.js — quick stats grid + last-14-days bar chart. */
(function () {
  'use strict';

  const D = window.Steady.dates;
  const S = window.Steady.streaks;
  const store = window.Steady.store;
  const { esc } = window.Steady.dom;

  let container = null;

  function init(el) { container = el; }

  function pct(rate) {
    return rate == null ? '—' : Math.round(rate * 100) + '%';
  }

  function render() {
    if (!container) return;
    const habits = store.habits;
    const today = D.today();
    const completions = store.completions;

    if (habits.length === 0) {
      container.innerHTML =
        '<div class="stats-grid">' +
        statCard('This week', '—', 'add a habit to start') +
        statCard('This month', '—', 'add a habit to start') +
        statCard('Best streak', '—', 'add a habit to start') +
        statCard('Habits', '0', 'being tracked') +
        statCard('Most consistent', '—', 'add a habit to start') +
        '</div>';
      return;
    }

    const week = S.aggregate(habits, completions, D.addDays(today, -6), today);
    const month = S.aggregate(habits, completions, D.addDays(today, -29), today);
    const best = S.bestCurrent(habits, completions, today);
    const consistent = S.mostConsistent(habits, completions, D.addDays(today, -29), today, today, 3);

    const bestSub = best
      ? esc(best.habit.name) + ' · longest ever ' + S.longestStreak(best.habit, completions, today) + 'd'
      : 'no active streak yet';
    const consistentSub = consistent
      ? pct(consistent.rate) + ' over 30 days'
      : 'needs a few more scheduled days';

    container.innerHTML =
      '<div class="stats-grid">' +
      statCard('This week', pct(week.rate), 'completion, last 7 days') +
      statCard('This month', pct(month.rate), 'completion, last 30 days') +
      statCard('Best streak', best ? String(best.streak) : '—', bestSub, 'flame') +
      statCard('Habits', String(habits.length), 'being tracked') +
      statCard('Most consistent', consistent ? esc(consistent.habit.name) : '—', consistentSub) +
      '</div>' +
      '<div class="card chart-card">' +
      '<div class="card-head"><div><h3 class="card-title">Last 14 days</h3>' +
      '<p class="card-sub">Habits completed each day</p></div></div>' +
      chartHtml(habits, completions, today) +
      '</div>';
  }

  function statCard(label, value, sub, icon) {
    const iconHtml = icon === 'flame' ? '<span class="stat-icon">' + window.Steady.icons.flame + '</span>' : '';
    return (
      '<div class="stat-card">' +
      '<div class="stat-label">' + esc(label) + '</div>' +
      '<div class="stat-value">' + iconHtml + esc(value) + '</div>' +
      '<div class="stat-sub">' + esc(sub) + '</div>' +
      '</div>'
    );
  }

  function chartHtml(habits, completions, today) {
    const bars = [];
    let max = 0;
    const days = [];
    for (let i = 13; i >= 0; i--) {
      const key = D.addDays(today, -i);
      let count = 0;
      for (const h of habits) if (S.isCompleted(h, key, completions)) count += 1;
      days.push({ key: key, count: count });
      if (count > max) max = count;
    }

    if (max === 0) {
      return '<p class="chart-hint">No completions yet — your chart fills up as you check things off.</p>';
    }

    let html = '<div class="chart" role="img" aria-label="Habits completed per day over the last 14 days">';
    days.forEach(function (day) {
      const height = day.count === 0 ? 3 : Math.max(6, Math.round((day.count / max) * 100));
      const isToday = day.key === today;
      html +=
        '<div class="bar-col">' +
        '<div class="bar-track">' +
        '<div class="bar' + (isToday ? ' is-today' : '') + '" style="height:' + height + '%" ' +
        'title="' + D.formatLong(day.key) + ' · ' + day.count + ' habit' + (day.count === 1 ? '' : 's') + '"></div>' +
        '</div>' +
        '<span class="bar-label">' + (isToday ? 'Today' : String(D.fromKey(day.key).getDate())) + '</span>' +
        '</div>';
    });
    html += '</div>';
    return html;
  }

  window.Steady = window.Steady || {};
  window.Steady.components = window.Steady.components || {};
  window.Steady.components.StatsPanel = { init: init, render: render };
})();
