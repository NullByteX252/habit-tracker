/* HabitCard.js — one habit row in the checklist. */
(function () {
  'use strict';

  const D = window.Steady.dates;
  const S = window.Steady.streaks;
  const { esc } = window.Steady.dom;

  const DAY_LABELS = { 0: 'Sun', 1: 'Mon', 2: 'Tue', 3: 'Wed', 4: 'Thu', 5: 'Fri', 6: 'Sat' };
  const WEEKDAY_ORDER = [1, 2, 3, 4, 5, 6, 0];

  function scheduleLabel(habit) {
    if (habit.frequency === 'daily') return 'Every day';
    const days = habit.days || [];
    const ordered = WEEKDAY_ORDER.filter(function (d) { return days.indexOf(d) !== -1; })
      .map(function (d) { return DAY_LABELS[d]; });
    if (ordered.length === 0) return 'No days set';
    if (ordered.length === 7) return 'Every day';
    return ordered.join(' · ');
  }

  // ctx: { completions, today, off, celebrating, index, menuOpen }
  function render(habit, ctx) {
    const done = ctx.off ? false : S.isCompleted(habit, ctx.today, ctx.completions);
    const cls = ['habit-row'];
    if (done) cls.push('is-done');
    if (ctx.off) cls.push('is-off');
    if (ctx.celebrating) cls.push('is-celebrating');
    if (ctx.menuOpen) cls.push('menu-open');

    const initial = (habit.name || '?').trim().charAt(0).toUpperCase();
    const emojiHtml = habit.emoji
      ? esc(habit.emoji)
      : '<span class="habit-initial">' + esc(initial) + '</span>';

    const sub = scheduleLabel(habit) + (ctx.off ? ' · Off today' : '');

    const check = ctx.off
      ? '<span class="habit-off-dot" aria-hidden="true"></span>'
      : '<button class="habit-check' + (done ? ' is-checked' : '') + '" data-action="toggle" aria-pressed="' +
        (done ? 'true' : 'false') + '" aria-label="' + (done ? 'Mark incomplete' : 'Mark complete') +
        ' for ' + esc(habit.name) + ' today">' + window.Steady.icons.check + '</button>';

    const badge = window.Steady.components.StreakBadge.render(habit, ctx.completions, ctx.today);

    const menu =
      '<div class="habit-actions">' +
      '<button class="icon-btn kebab" data-action="menu" aria-label="Options for ' + esc(habit.name) + '">' +
      window.Steady.icons.kebab + '</button>' +
      '<div class="kebab-menu">' +
      '<button class="kebab-item" data-action="edit">' + window.Steady.icons.pencil + '<span>Edit</span></button>' +
      '<button class="kebab-item danger" data-action="delete">' + window.Steady.icons.trash + '<span>Delete</span></button>' +
      '</div></div>';

    return (
      '<li class="' + cls.join(' ') + '" data-id="' + esc(habit.id) + '"' +
      ' style="--habit-color:' + esc(habit.color) + ';--i:' + (ctx.index || 0) + '"' +
      (ctx.off ? '' : ' draggable="true"') + '>' +
      '<span class="drag-handle" aria-hidden="true">' + window.Steady.icons.grip + '</span>' +
      check +
      '<span class="habit-emoji">' + emojiHtml + '</span>' +
      '<span class="habit-text">' +
      '<span class="habit-name">' + esc(habit.name) + '</span>' +
      '<span class="habit-sub">' + esc(sub) + '</span>' +
      '</span>' +
      badge +
      menu +
      '</li>'
    );
  }

  window.Steady = window.Steady || {};
  window.Steady.components = window.Steady.components || {};
  window.Steady.components.HabitCard = { render: render, scheduleLabel: scheduleLabel };
})();
