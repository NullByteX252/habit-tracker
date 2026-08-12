/* Topbar.js — brand, theme toggle, and the primary "New habit" action. */
(function () {
  'use strict';

  const store = window.Steady.store;

  let themeBtn = null;

  function init() {
    const brand = document.getElementById('brand');
    const actions = document.getElementById('topbar-actions');
    if (brand) {
      brand.innerHTML =
        '<span class="brand-mark">' + window.Steady.icons.sprout + '</span>' +
        '<span class="brand-name">steady</span>';
    }
    if (actions) {
      actions.innerHTML =
        '<button id="theme-toggle" class="icon-btn" aria-label="Toggle dark mode" title="Toggle theme"></button>' +
        '<button id="new-habit-btn" class="btn btn-primary">' + window.Steady.icons.plus + ' New habit</button>';
      themeBtn = document.getElementById('theme-toggle');
      updateThemeIcon();
      themeBtn.addEventListener('click', function () {
        store.setTheme(store.getTheme() === 'dark' ? 'light' : 'dark');
        updateThemeIcon();
      });
      document.getElementById('new-habit-btn').addEventListener('click', function () {
        window.Steady.components.HabitForm.open();
      });
    }
  }

  function updateThemeIcon() {
    if (!themeBtn) return;
    const dark = store.getTheme() === 'dark';
    themeBtn.innerHTML = dark ? window.Steady.icons.sun : window.Steady.icons.moon;
    themeBtn.setAttribute('aria-label', dark ? 'Switch to light mode' : 'Switch to dark mode');
  }

  window.Steady = window.Steady || {};
  window.Steady.components = window.Steady.components || {};
  window.Steady.components.Topbar = { init: init, updateThemeIcon: updateThemeIcon };
})();
