/* confetti.js — tiny DOM confetti burst anchored to an element. */
(function () {
  'use strict';

  const FALLBACK_COLORS = ['#5b9a78', '#5b93a8', '#8f7bb0', '#c0876b', '#b99b56', '#6fa79c', '#b4799b'];

  function burst(anchor, opts) {
    opts = opts || {};
    if (!anchor || !anchor.isConnected) return;
    const card = anchor.closest('.habit-row') || anchor.closest('.card') || anchor.parentElement;
    if (!card) return;
    const a = anchor.getBoundingClientRect();
    const c = card.getBoundingClientRect();
    const x = a.left - c.left + a.width / 2;
    const y = a.top - c.top + a.height / 2;
    const colors = opts.colors && opts.colors.length ? opts.colors : FALLBACK_COLORS;
    const count = opts.count || 16;
    const spread = opts.spread || 90;

    for (let i = 0; i < count; i++) {
      const p = document.createElement('span');
      p.className = 'confetti-p';
      const size = 5 + Math.random() * 5;
      const angle = Math.random() * Math.PI * 2;
      const dist = spread * (0.35 + Math.random() * 0.65);
      const dx = Math.cos(angle) * dist;
      const dy = Math.sin(angle) * dist - 26;
      p.style.cssText =
        'left:' + x.toFixed(1) + 'px;top:' + y.toFixed(1) + 'px;' +
        'width:' + size.toFixed(1) + 'px;height:' + (size * (0.6 + Math.random() * 0.6)).toFixed(1) + 'px;' +
        '--dx:' + dx.toFixed(1) + 'px;--dy:' + dy.toFixed(1) + 'px;' +
        '--rot:' + Math.round(Math.random() * 360) + 'deg;' +
        'background:' + colors[i % colors.length] + ';';
      card.appendChild(p);
      p.addEventListener('animationend', function () { p.remove(); }, { once: true });
      setTimeout(function () { p.remove(); }, 1300);
    }
  }

  window.Steady = window.Steady || {};
  window.Steady.confetti = { burst, FALLBACK_COLORS };
})();
