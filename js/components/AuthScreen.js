/* AuthScreen.js — welcome / connect / sign-in / sign-up overlay.
   Three states, all rendered into #auth-screen:
   - connect:   no Supabase project configured — enter project URL +
                anon key, or continue without an account (local mode).
   - login:     email + password sign-in (used once configured).
   - register:  create a new account.
   Shown automatically on first visit (so sync is discoverable), when a
   project is configured but no one is signed in, and on demand from
   the topbar. Hidden as soon as a user is authenticated.
   Exposed as window.Steady.components.AuthScreen. */
(function () {
  'use strict';

  const sb = window.Steady.supabase || null;
  const G = window.Steady.google || null;
  const N = window.Steady.notifications || null;
  const { esc } = window.Steady.dom;
  const SEEN_KEY = 'steady.auth.seen';

  let screen = null;
  let body = null;
  let visible = false;
  let notice = ''; // sticky notice for the current screen state

  function init() {
    screen = document.getElementById('auth-screen');
    if (!screen) return;
    body = document.getElementById('auth-body');
    const brand = document.getElementById('auth-brand');
    if (brand) brand.innerHTML = '<span class="brand-mark">' + window.Steady.icons.sprout + '</span><span class="brand-name">steady</span>';
    if (sb) sb.onChange(reconsider);
    if (G) G.onChange(function () {
      // Only refresh the Google card so a half-typed form is never wiped.
      if (visible) renderGoogle();
    });
    reconsider();
  }

  // Decide whether the screen should be up.
  function reconsider() {
    if (!screen) return;
    if (sb && sb.isAuthed()) { hide(); return; }
    if (!sb || !sb.isLibLoaded()) {
      if (sb && sb.isConfigured()) {
        show('connect', 'The sync library could not be loaded — check your connection and try again.');
        return;
      }
      hide(); // no cloud available: plain local mode
      return;
    }
    if (!sb.isConfigured()) {
      try { if (localStorage.getItem(SEEN_KEY)) { hide(); return; } } catch (e) { /* ignore */ }
      show('connect');
      return;
    }
    show('login');
  }

  function show(mode, newNotice) {
    if (!screen) return;
    visible = true;
    screen.classList.remove('hidden');
    render(mode || (sb && sb.isConfigured() ? 'login' : 'connect'), newNotice);
  }

  function gcalHtml() {
    return '<div id="gcal-card" class="gcal-card"></div>';
  }

  function hide() {
    visible = false;
    if (screen) screen.classList.add('hidden');
  }

  // ---- rendering -------------------------------------------------------

  function render(mode, newNotice) {
    if (!body) return;
    if (newNotice !== undefined) notice = newNotice;
    else if (mode !== 'connect') notice = ''; // non-connect screens start clean
    const title = document.getElementById('auth-title');
    const sub = document.getElementById('auth-sub');

    if (mode === 'connect') {
      if (title) title.textContent = 'Sync across your devices';
      if (sub) sub.textContent = 'Steady works locally by default. Connect a free Supabase project to back up your habits and follow you anywhere — and link Google Calendar for reminders.';
      body.innerHTML = connectHtml(notice) + gcalHtml();
      bindConnect();
    } else if (mode === 'register') {
      if (title) title.textContent = 'Create your account';
      if (sub) sub.textContent = 'A few seconds, then your habits sync everywhere you sign in.';
      body.innerHTML = formHtml('register', notice) + gcalHtml();
      bindForm('register');
    } else {
      if (title) title.textContent = 'Welcome back';
      if (sub) sub.textContent = 'Log in to pull your habits from the cloud.';
      body.innerHTML = formHtml('login', notice) + gcalHtml();
      bindForm('login');
    }
    renderGoogle();
  }

  function connectHtml(notice) {
    return noticeHtml(notice) +
      '<form class="auth-form" id="auth-connect-form" novalidate>' +
      '<div class="form-row"><label class="form-label" for="auth-url">Project URL</label>' +
      '<input class="input" id="auth-url" type="url" placeholder="https://abcdefghijklm.supabase.co" autocomplete="off"></div>' +
      '<div class="form-row"><label class="form-label" for="auth-anon">Anon (public) key</label>' +
      '<input class="input" id="auth-anon" type="text" placeholder="eyJhbGciOi…" autocomplete="off">' +
      '<p class="auth-hint">Both are in your Supabase project under Settings → API. Anon keys are public by design, so pasting one here is safe.</p></div>' +
      '<button class="btn btn-primary btn-block" type="submit" id="auth-submit">Connect database</button>' +
      '</form>' +
      '<div class="auth-divider">or</div>' +
      '<button class="btn btn-block" id="auth-skip">Continue without an account</button>' +
      '<p class="auth-hint">Without a database, your habits stay in this browser only.</p>';
  }

  function formHtml(mode, notice) {
    const isReg = mode === 'register';
    return noticeHtml(notice) +
      '<form class="auth-form" id="auth-form" novalidate>' +
      '<div class="form-row"><label class="form-label" for="auth-email">Email</label>' +
      '<input class="input" id="auth-email" type="email" autocomplete="email" placeholder="you@example.com"></div>' +
      '<div class="form-row"><label class="form-label" for="auth-pass">Password</label>' +
      '<input class="input" id="auth-pass" type="password" autocomplete="' + (isReg ? 'new-password' : 'current-password') + '" placeholder="' + (isReg ? 'At least 6 characters' : 'Your password') + '"></div>' +
      (isReg ? '<div class="form-row"><label class="form-label" for="auth-pass2">Confirm password</label>' +
        '<input class="input" id="auth-pass2" type="password" autocomplete="new-password" placeholder="Repeat it"></div>' : '') +
      '<button class="btn btn-primary btn-block" type="submit" id="auth-submit">' + (isReg ? 'Create account' : 'Log in') + '</button>' +
      '</form>' +
      '<div class="auth-divider">or</div>' +
      '<div class="auth-links">' +
      '<button class="auth-link" id="auth-goto-other">' + (isReg ? 'Already have an account? Log in' : 'New here? Create an account') + '</button>' +
      '<button class="auth-link" id="auth-disconnect">Use a different database</button>' +
      '<button class="auth-link" id="auth-skip">Continue without an account</button>' +
      '</div>';
  }

  function noticeHtml(notice) {
    if (!notice) return '';
    return '<div class="auth-notice">' + esc(notice) + '</div>';
  }

  // ---- behaviour -------------------------------------------------------

  function bindConnect() {
    const form = document.getElementById('auth-connect-form');
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      const url = document.getElementById('auth-url').value.trim();
      const anon = document.getElementById('auth-anon').value.trim();
      if (!url || !anon) { flash('Please enter both the project URL and the anon key.'); return; }
      const btn = document.getElementById('auth-submit');
      btn.disabled = true;
      btn.textContent = 'Connecting…';
      sb.configure(url, anon).then(function (ok) {
        if (!ok) {
          flash('Could not connect — check the URL and key, and your connection.');
          btn.disabled = false;
          btn.textContent = 'Connect database';
          return;
        }
        // Configured now; reconsider() moves us to the sign-in state.
      });
    });
    document.getElementById('auth-skip').addEventListener('click', function () {
      try { localStorage.setItem(SEEN_KEY, '1'); } catch (err) { /* ignore */ }
      hide();
    });
  }

  function bindForm(mode) {
    const form = document.getElementById('auth-form');
    const isReg = mode === 'register';
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      const email = document.getElementById('auth-email').value.trim();
      const pass = document.getElementById('auth-pass').value;
      const btn = document.getElementById('auth-submit');
      if (!email || !pass) { flash('Please enter your email and password.'); return; }
      if (isReg && pass.length < 6) { flash('Password needs at least 6 characters.'); return; }
      if (isReg && pass !== document.getElementById('auth-pass2').value) { flash('Passwords do not match.'); return; }
      btn.disabled = true;
      btn.textContent = isReg ? 'Creating…' : 'Logging in…';
      const p = isReg ? sb.signUp(email, pass) : sb.signIn(email, pass);
      p.then(function (res) {
        if (res.error) {
          flash(res.error.message || 'Something went wrong. Try again.');
          btn.disabled = false;
          btn.textContent = isReg ? 'Create account' : 'Log in';
          return;
        }
        if (isReg && res.data && res.data.user && !res.data.session) {
          // Email confirmation required.
          flash('Check your inbox to confirm your account, then log in.');
          btn.disabled = false;
          btn.textContent = 'Create account';
          render('login', 'Your account was created — confirm your email first.');
          return;
        }
        // Signed in: the auth change event hides the screen and syncs.
      }).catch(function () {
        flash('Network error — please try again.');
        btn.disabled = false;
        btn.textContent = isReg ? 'Create account' : 'Log in';
      });
    });
    document.getElementById('auth-goto-other').addEventListener('click', function () {
      render(isReg ? 'login' : 'register');
    });
    document.getElementById('auth-disconnect').addEventListener('click', function () {
      try { localStorage.removeItem(SEEN_KEY); } catch (err) { /* ignore */ }
      sb.clearConfig();
      render('connect', 'Database disconnected. You can connect a different project below.');
    });
    document.getElementById('auth-skip').addEventListener('click', function () {
      hide(); // session-only: a configured project will ask again on next load
    });
  }

  // ---- Google Calendar card -------------------------------------------

  function renderGoogle() {
    const card = document.getElementById('gcal-card');
    if (!card) return;
    if (!G) { card.innerHTML = ''; return; }
    if (!G.isLibLoaded()) {
      card.innerHTML =
        '<div class="gcal-head"><span class="gcal-g">G</span>' +
        '<div class="gcal-title"><strong>Google Calendar</strong><span class="gcal-status">library loading…</span></div></div>';
      return;
    }
    if (!G.isConfigured()) {
      card.innerHTML =
        '<div class="gcal-head"><span class="gcal-g">G</span>' +
        '<div class="gcal-title"><strong>Google Calendar reminders</strong><span class="gcal-status">not connected</span></div></div>' +
        '<form class="auth-form" id="gcal-config-form" novalidate>' +
        '<div class="form-row"><label class="form-label" for="gcal-client-id">Google Client ID</label>' +
        '<input class="input" id="gcal-client-id" type="text" placeholder="xxxxxxxx.apps.googleusercontent.com" autocomplete="off">' +
        '<p class="auth-hint">Create one free in Google Cloud Console → APIs &amp; Services → Credentials → OAuth client (Web application), and add this site to <strong>Authorized JavaScript origins</strong>. It is public by design.</p></div>' +
        '<button class="btn btn-block" type="submit" id="gcal-save">Save client ID</button>' +
        '</form>' +
        '<p class="auth-hint">Connect once, then habits with reminders on are mirrored as recurring calendar events that notify you.</p>';
      bindGcalConfig();
      return;
    }
    if (!G.isConnected()) {
      card.innerHTML =
        '<div class="gcal-head"><span class="gcal-g">G</span>' +
        '<div class="gcal-title"><strong>Google Calendar reminders</strong><span class="gcal-status">not connected</span></div></div>' +
        '<button class="btn btn-block" id="gcal-connect">Connect Google Calendar</button>' +
        '<button class="gcal-link" id="gcal-change">Use a different client ID</button>';
      bindGcalConnect();
      return;
    }
    // Connected.
    const notifyLabel = N && N.isSupported()
      ? (N.permission() === 'granted' ? 'Browser notifications: on' : 'Enable browser notifications')
      : '';
    card.innerHTML =
      '<div class="gcal-head"><span class="gcal-g">G</span>' +
      '<div class="gcal-title"><strong>Google Calendar reminders</strong><span class="gcal-status gcal-ok">connected</span></div></div>' +
      '<p class="auth-hint">Habits with reminders on are synced as recurring events. Google Calendar notifies you at the set time on your scheduled days — even when the app is closed.</p>' +
      '<div class="gcal-actions">' +
      '<button class="btn btn-block" id="gcal-sync-now">Sync habits now</button>' +
      (notifyLabel ? '<button class="btn btn-ghost btn-block" id="gcal-notify">' + notifyLabel + '</button>' : '') +
      '<button class="gcal-link" id="gcal-disconnect">Disconnect Google Calendar</button>' +
      '</div>';
    bindGcalConnected(notifyLabel);
  }

  function bindGcalConfig() {
    const form = document.getElementById('gcal-config-form');
    if (!form) return;
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      const id = document.getElementById('gcal-client-id').value.trim();
      if (!id) return;
      G.configure(id).then(function (ok) {
        if (ok) renderGoogle();
      });
    });
  }

  function bindGcalConnect() {
    const btn = document.getElementById('gcal-connect');
    if (!btn) return;
    btn.addEventListener('click', function () {
      btn.disabled = true;
      btn.textContent = 'Connecting…';
      G.connect().then(function () {
        window.Steady.toast.show('Google Calendar connected — syncing your habits.', { type: 'success', title: 'Connected' });
        G.syncHabits(window.Steady.store.habits).then(function (r) {
          if (r && (r.created || r.updated)) {
            window.Steady.toast.show('Created ' + r.created + ', updated ' + r.updated + ' calendar event(s).', { type: 'info', title: 'Synced' });
          }
        }).catch(function () { /* silent — logged upstream */ });
      }).catch(function (err) {
        btn.disabled = false;
        btn.textContent = 'Connect Google Calendar';
        window.Steady.toast.show(err && err.message ? err.message : 'Could not connect Google Calendar.', { type: 'danger', title: 'Google sign-in' });
      });
    });
    const change = document.getElementById('gcal-change');
    if (change) change.addEventListener('click', function () { G.clearConfig(); renderGoogle(); });
  }

  function bindGcalConnected(notifyLabel) {
    const sync = document.getElementById('gcal-sync-now');
    if (sync) sync.addEventListener('click', function () {
      sync.disabled = true;
      G.syncHabits(window.Steady.store.habits).then(function (r) {
        window.Steady.toast.show('Synced — ' + (r.created || 0) + ' created, ' + (r.updated || 0) + ' updated.', { type: 'success', title: 'Calendar synced' });
        sync.disabled = false;
      }).catch(function () { sync.disabled = false; });
    });
    const notify = document.getElementById('gcal-notify');
    if (notify && notifyLabel && notifyLabel.indexOf('Enable') === 0) {
      notify.addEventListener('click', function () {
        if (!N) return;
        N.request().then(function () { renderGoogle(); });
      });
    }
    const disc = document.getElementById('gcal-disconnect');
    if (disc) disc.addEventListener('click', function () {
      G.disconnect();
      window.Steady.toast.show('Google Calendar disconnected.', { type: 'info', title: 'Disconnected' });
    });
  }

  function flash(msg) {
    let el = body.querySelector('.auth-notice');
    if (!el) {
      el = document.createElement('div');
      el.className = 'auth-notice';
      body.insertBefore(el, body.firstChild);
    }
    el.textContent = msg;
    el.classList.add('auth-notice-error');
  }

  window.Steady = window.Steady || {};
  window.Steady.components = window.Steady.components || {};
  window.Steady.components.AuthScreen = {
    init: init,
    show: show,
    hide: hide,
    isVisible: function () { return visible; },
  };
})();
