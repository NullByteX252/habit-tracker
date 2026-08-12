/* WeekReview.js — compact weekly review card. */
(function () {
  'use strict';

  const D = window.Steady.dates;
  const S = window.Steady.streaks;
  const store = window.Steady.store;
  const { esc } = window.Steady.dom;

  let container = null;

  function init(el) { container = el; }

  function closingLine(rate) {
    if (rate == null) return 'Nothing was scheduled this week — add a habit to get rolling. 🌤️';
    if (rate >= 0.9) return 'Outstanding week — you are on fire. 🔥';
    if (rate >= 0.7) return 'Strong week — keep the momentum going. 🌿';
    if (rate >= 0.4) return 'A decent week — small steps compound. 🌱';
    return 'Every week is a fresh start — pick one habit and begin again. 🌙';
  }

  function render() {
    if (!container) return;
    const habits = store.habits;
    const today = D.today();
    const completions = store.completions;

    if (habits.length === 0) {
      container.innerHTML =
        '<div class="card-head"><div><h3 class="card-title">Weekly review</h3>' +
        '<p class="card-sub">Your week in review will appear here.</p></div></div>';
      return;
    }

    const from = D.addDays(today, -6);
    const agg = S.aggregate(habits, completions, from, today);

    // Best day of the week
    let bestDay = null;
    let bestCount = 0;
    for (let i = 6; i >= 0; i--) {
      const key = D.addDays(today, -i);
      let count = 0;
      for (const h of habits) if (S.isCompleted(h, key, completions)) count += 1;
      if (count > bestCount) { bestCount = count; bestDay = key; }
    }

    const consistent = S.mostConsistent(habits, completions, from, today, today, 3);

    // 7-day sparkline
    let spark = '<div class="spark">';
    for (let i = 6; i >= 0; i--) {
      const key = D.addDays(today, -i);
      let count = 0;
      for (const h of habits) if (S.isCompleted(h, key, completions)) count += 1;
      spark += '<span class="spark-bar" style="height:' + (count === 0 ? 3 : Math.max(8, Math.min(100, count * 22))) + '%" ' +
        'title="' + D.formatLong(key) + ' · ' + count + ' completed"></span>';
    }
    spark += '</div>';

    const rateLine = agg.rate == null
      ? 'No scheduled checks this week'
      : agg.completed + ' of ' + agg.scheduled + ' scheduled checks · ' + Math.round(agg.rate * 100) + '%';

    container.innerHTML =
      '<div class="card-head"><div><h3 class="card-title">Weekly review</h3>' +
      '<p class="card-sub">The last 7 days</p></div>' +
      '<span class="review-badge">' + (agg.rate == null ? '—' : Math.round(agg.rate * 100) + '%') + '</span></div>' +
      spark +
      '<ul class="review-list">' +
      reviewItem('Checks done', rateLine) +
      reviewItem('Best day', bestDay ? D.formatLong(bestDay) + (bestCount > 0 ? ' · ' + bestCount + ' habits' : '') : '—') +
      reviewItem('Most consistent', consistent ? esc(consistent.habit.name) + ' · ' + Math.round(consistent.rate * 100) + '%' : 'needs more scheduled days') +
      '</ul>' +
      '<p class="review-closing">' + esc(closingLine(agg.rate)) + '</p>';
  }

  function reviewItem(label, value) {
    return '<li class="review-item"><span class="review-label">' + esc(label) + '</span>' +
      '<span class="review-value">' + esc(value) + '</span></li>';
  }

  window.Steady = window.Steady || {};
  window.Steady.components = window.Steady.components || {};
  window.Steady.components.WeekReview = { init: init, render: render };
})();
