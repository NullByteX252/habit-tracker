/* Topbar.js — brand, account state, theme toggle, and the primary
   "New habit" action. */
(function () {
  'use strict';

  const store = window.Steady.store;
  const sb = window.Steady.supabase || null;
  const { esc } = window.Steady.dom;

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
        '<div id="account-chip"></div>' +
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
      renderAccount();
      if (sb) sb.onChange(renderAccount);
    }
  }

  // Reflects auth state: avatar chip (sign out on click) when signed in,
  // a "Sign in" button when a project is configured, or a "Sync" button
  // when the app is running local-only so sync stays discoverable.
  function renderAccount() {
    const holder = document.getElementById('account-chip');
    if (!holder) return;
    if (sb && sb.isAuthed()) {
      const u = sb.getUser();
      const email = (u && (u.email || '')) || 'Account';
      const initial = String(email).charAt(0).toUpperCase() || '?';
      holder.innerHTML = '<button id="account-btn" class="chip-user" title="' + esc(email) + ' — sign out">' + esc(initial) + '</button>';
      document.getElementById('account-btn').addEventListener('click', function () {
        sb.signOut();
        window.Steady.toast.show('Signed out. Your local copy is safe.', { title: 'Bye for now' });
      });
    } else if (sb && sb.isLibLoaded() && sb.isConfigured()) {
      holder.innerHTML = '<button id="sign-in-btn" class="btn btn-ghost">Sign in</button>';
      document.getElementById('sign-in-btn').addEventListener('click', function () {
        window.Steady.components.AuthScreen.show('login');
      });
    } else if (sb && sb.isLibLoaded()) {
      holder.innerHTML = '<button id="sync-btn" class="btn btn-ghost">' + window.Steady.icons.calendar + ' Sync</button>';
      document.getElementById('sync-btn').addEventListener('click', function () {
        window.Steady.components.AuthScreen.show('connect');
      });
    } else {
      holder.innerHTML = '';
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
