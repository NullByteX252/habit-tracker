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
      if (sub) sub.textContent = 'Steady works locally by default. Connect a free Supabase project to back up your habits and follow you anywhere.';
      body.innerHTML = connectHtml(notice);
      bindConnect();
    } else if (mode === 'register') {
      if (title) title.textContent = 'Create your account';
      if (sub) sub.textContent = 'A few seconds, then your habits sync everywhere you sign in.';
      body.innerHTML = formHtml('register', notice);
      bindForm('register');
    } else {
      if (title) title.textContent = 'Welcome back';
      if (sub) sub.textContent = 'Log in to pull your habits from the cloud.';
      body.innerHTML = formHtml('login', notice);
      bindForm('login');
    }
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
