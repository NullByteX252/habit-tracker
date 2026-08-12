/* StreakBadge.js — current-streak pill with milestone glow levels. */
(function () {
  'use strict';

  const D = window.Steady.dates;
  const S = window.Steady.streaks;

  function render(habit, completions, today) {
    const cur = S.currentStreak(habit, completions, today);
    const longest = S.longestStreak(habit, completions, today);
    if (!cur) return '';
    const cls = cur >= 100 ? 'm100' : cur >= 30 ? 'm30' : cur >= 7 ? 'm7' : '';
    const plural = cur === 1 ? '' : 's';
    const pluralL = longest === 1 ? '' : 's';
    return (
      '<span class="streak-badge ' + cls + '" title="Current: ' + cur + ' day' + plural +
      ' · Longest: ' + longest + ' day' + pluralL + '">' +
      window.Steady.icons.flame +
      '<span class="streak-num">' + cur + '</span></span>'
    );
  }

  window.Steady = window.Steady || {};
  window.Steady.components = window.Steady.components || {};
  window.Steady.components.StreakBadge = { render: render };
})();
