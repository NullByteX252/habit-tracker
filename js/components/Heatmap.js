/* Heatmap.js — GitHub-style contribution calendar.
   Modes: 'all' (aggregate across habits) or a specific habit id.
   In per-habit mode, scheduled cells are clickable to log/undo any past day. */
(function () {
  'use strict';

  const D = window.Steady.dates;
  const S = window.Steady.streaks;
  const store = window.Steady.store;
  const { esc } = window.Steady.dom;

  const WEEKS = 26;

  let container = null;
  let mode = 'all';

  function init(el) {
    container = el;
    container.addEventListener('change', function (e) {
      if (e.target.classList.contains('hm-select')) {
        mode = e.target.value;
        render();
      }
    });
    container.addEventListener('click', function (e) {
      const cell = e.target.closest('.hm-cell.clickable');
      if (!cell) return;
      const key = cell.dataset.date;
      const habitId = cell.dataset.habit;
      if (!key || !habitId) return;
      store.toggleCompletion(habitId, key, cell);
    });
    container.addEventListener('mouseover', function (e) {
      const cell = e.target.closest('.hm-cell');
      if (cell) showTooltip(e, cell);
    });
    container.addEventListener('mouseout', function (e) {
      if (e.target.closest('.hm-cell')) hideTooltip();
    });
  }

  function showTooltip(e, cell) {
    let tip = container.querySelector('.hm-tooltip');
    if (!tip) {
      tip = document.createElement('div');
      tip.className = 'hm-tooltip';
      container.appendChild(tip);
    }
    tip.innerHTML = '';
    const line1 = document.createElement('div');
    line1.textContent = D.formatLong(cell.dataset.date);
    const line2 = document.createElement('div');
    line2.className = 'hm-tip-sub';
    line2.textContent = cell.dataset.tip || '';
    tip.appendChild(line1);
    tip.appendChild(line2);

    const cardRect = container.getBoundingClientRect();
    const rect = cell.getBoundingClientRect();
    tip.classList.remove('visible');
    const tipRect = tip.getBoundingClientRect();
    let left = rect.left - cardRect.left + rect.width / 2 - tipRect.width / 2;
    left = Math.max(4, Math.min(left, container.clientWidth - tipRect.width - 4));
    let top = rect.top - cardRect.top - tipRect.height - 8;
    if (top < 4) top = rect.bottom - cardRect.top + 8;
    tip.style.left = left + 'px';
    tip.style.top = top + 'px';
    requestAnimationFrame(function () { tip.classList.add('visible'); });
  }

  function hideTooltip() {
    const tip = container.querySelector('.hm-tooltip');
    if (tip) tip.classList.remove('visible');
  }

  function render() {
    if (!container) return;
    const habits = store.habits;
    const today = D.today();
    const completions = store.completions;

    if (habits.length === 0) {
      container.innerHTML =
        '<div class="card-head">' +
        '<div><h3 class="card-title">Activity</h3>' +
        '<p class="card-sub">Your heatmap will appear here once you add a habit.</p></div>' +
        '</div>';
      return;
    }

    if (habits.every(function (h) { return h.id !== mode; })) mode = 'all';
    const habit = mode === 'all' ? null : store.getHabit(mode);

    // Columns are weeks starting on Monday; the last column is the current week.
    const end = D.startOfWeek(today);
    const cols = [];
    for (let w = WEEKS - 1; w >= 0; w--) cols.push({ start: D.addDays(end, -7 * w) });

    // Month labels along the top (row 1 of the grid)
    let labels = '';
    let prevMonth = -1;
    cols.forEach(function (col, i) {
      const m = D.monthIndex(col.start);
      if (i === 0 || m !== prevMonth) {
        labels += '<span class="hm-label" style="grid-column:' + (i + 1) + ';grid-row:1">' + D.MONTHS_SHORT[m] + '</span>';
        prevMonth = m;
      }
    });

    let cells = '';
    let legend = '';
    let hint = '';

    if (habit) {
      const startKey = S.startKey(habit);
      cols.forEach(function (col) {
        for (let d = 0; d < 7; d++) {
          const key = D.addDays(col.start, d);
          let state = 'st-na';
          let tip = 'Before you started';
          let clickable = false;
          if (key >= startKey) {
            if (!S.isScheduled(habit, key)) { state = 'st-none'; tip = 'Not scheduled'; }
            else if (S.isCompleted(habit, key, completions)) { state = 'st-done'; tip = 'Done'; clickable = true; }
            else { state = 'st-missed'; tip = 'Scheduled — not done'; clickable = true; }
          }
          cells += '<span class="hm-cell ' + state + (clickable ? ' clickable' : '') +
            '" style="grid-row:' + (d + 2) + '" data-date="' + key + '" data-habit="' + habit.id +
            '" data-tip="' + esc(tip) + '"></span>';
        }
      });
      legend =
        '<span class="legend-cell st-done"></span><span>Done</span>' +
        '<span class="legend-cell st-missed"></span><span>Missed</span>' +
        '<span class="legend-cell st-none"></span><span>Not scheduled</span>';
      hint = 'Tip: click a day to log or undo it for this habit — even past days.';
    } else {
      // Aggregate: intensity by count of habits completed that day
      let maxCount = 0;
      const counts = [];
      cols.forEach(function (col) {
        for (let d = 0; d < 7; d++) {
          const key = D.addDays(col.start, d);
          let count = 0;
          for (const h of habits) if (S.isCompleted(h, key, completions)) count += 1;
          counts.push(count);
          if (count > maxCount) maxCount = count;
        }
      });
      let ci = 0;
      cols.forEach(function (col) {
        for (let d = 0; d < 7; d++) {
          const key = D.addDays(col.start, d);
          const count = counts[ci];
          ci += 1;
          const level = count === 0 ? 0 : (maxCount <= 1 ? 1 : Math.max(1, Math.round((count / maxCount) * 4)));
          const scheduled = habits.filter(function (h) { return S.isScheduled(h, key); }).length;
          cells += '<span class="hm-cell l' + level + '" style="grid-row:' + (d + 2) + '" data-date="' + key +
            '" data-tip="' + count + ' of ' + scheduled + ' habits done"></span>';
        }
      });
      legend =
        '<span>Less</span>' +
        [0, 1, 2, 3, 4].map(function (l) { return '<span class="legend-cell l' + l + '"></span>'; }).join('') +
        '<span>More</span>';
      hint = 'Every habit you checked off, across the last ' + WEEKS + ' weeks.';
    }

    const select =
      '<select class="hm-select" aria-label="Heatmap scope">' +
      '<option value="all">All habits</option>' +
      habits.map(function (h) {
        return '<option value="' + esc(h.id) + '"' + (mode === h.id ? ' selected' : '') + '>' +
          esc((h.emoji ? h.emoji + ' ' : '') + h.name) + '</option>';
      }).join('') +
      '</select>';

    container.innerHTML =
      '<div class="card-head">' +
      '<div><h3 class="card-title">Activity</h3>' +
      '<p class="card-sub">' + (habit ? esc(habit.name) + ' · last ' + WEEKS + ' weeks' : 'All habits · last ' + WEEKS + ' weeks') + '</p></div>' +
      select +
      '</div>' +
      '<div class="hm-scroll"><div class="hm-grid" style="--cols:' + cols.length + '">' +
      labels +
      '<div class="hm-cells">' + cells + '</div>' +
      '</div></div>' +
      '<div class="hm-legend">' + legend + '</div>' +
      '<p class="hm-hint">' + esc(hint) + '</p>';
  }

  window.Steady = window.Steady || {};
  window.Steady.components = window.Steady.components || {};
  window.Steady.components.Heatmap = { init: init, render: render };
})();
