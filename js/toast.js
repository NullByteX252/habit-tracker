/* toast.js — lightweight toast notifications. */
(function () {
  'use strict';

  const ICONS = {
    success: window.Steady.icons.check,
    info: window.Steady.icons.sparkle,
    warm: window.Steady.icons.flame,
    danger: window.Steady.icons.x,
  };

  function root() {
    return document.getElementById('toast-root');
  }

  function show(message, opts) {
    opts = opts || {};
    const type = ICONS[opts.type || 'info'] ? opts.type : 'info';
    const r = root();
    if (!r) return;
    while (r.children.length >= 3) r.removeChild(r.firstChild);

    const el = document.createElement('div');
    el.className = 'toast toast-' + type;
    el.setAttribute('role', 'status');
    el.innerHTML =
      '<div class="toast-icon">' + ICONS[type] + '</div>' +
      '<div class="toast-body">' +
      (opts.title ? '<div class="toast-title"></div>' : '') +
      '<div class="toast-msg"></div></div>';
    if (opts.title) el.querySelector('.toast-title').textContent = opts.title;
    el.querySelector('.toast-msg').textContent = message;
    r.appendChild(el);

    requestAnimationFrame(function () { el.classList.add('in'); });

    const duration = opts.duration == null ? 4500 : opts.duration;
    const timer = setTimeout(remove, duration);
    function remove() {
      clearTimeout(timer);
      if (!el.isConnected) return;
      el.classList.remove('in');
      el.classList.add('leaving');
      el.addEventListener('transitionend', function () { el.remove(); }, { once: true });
      setTimeout(function () { el.remove(); }, 600); // fallback
    }
    el.addEventListener('click', remove);
  }

  window.Steady = window.Steady || {};
  window.Steady.toast = { show };
})();
