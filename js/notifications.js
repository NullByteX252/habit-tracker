/* notifications.js — in-app reminders.
   While Steady is open, a habit with a reminder time fires a browser
   Notification when that time arrives (as long as it isn't already
   checked off for the day). Google Calendar handles the notifications
   when the app is closed — this covers the app being open.
   Exposed as window.Steady.notifications. */
(function () {
  'use strict';

  let store = null;
  let ticker = null;
  const fired = new Set(); // '<habitId>:<date>' already notified this session

  function isSupported() {
    return typeof window.Notification !== 'undefined';
  }

  function permission() {
    return isSupported() ? Notification.permission : 'unsupported';
  }

  function request() {
    if (!isSupported()) return Promise.resolve('unsupported');
    return Notification.requestPermission();
  }

  function dueNow(habit) {
    if (!habit.remind || !habit.remindTime) return false;
    const parts = habit.remindTime.split(':').map(Number);
    if (parts.length !== 2 || isNaN(parts[0]) || isNaN(parts[1])) return false;
    const now = new Date();
    return now.getHours() === parts[0] && now.getMinutes() === parts[1];
  }

  function tick() {
    if (!store || !isSupported() || Notification.permission !== 'granted') return;
    const today = window.Steady.dates.today();
    store.habits.forEach(function (h) {
      if (!h.remind || !dueNow(h)) return;
      const key = h.id + ':' + today;
      if (fired.has(key)) return;
      const done = store.completions.get(h.id);
      if (done && done.has(today)) return;
      fired.add(key);
      try {
        new Notification((h.emoji ? h.emoji + ' ' : '') + h.name, {
          body: 'Time for your habit — one small step keeps the streak alive. 🌱',
          tag: 'steady:' + key,
        });
      } catch (e) { /* notifications are best-effort */ }
    });
  }

  function start() {
    store = window.Steady.store;
    if (ticker) return;
    ticker = setInterval(tick, 20000);
    tick();
  }

  function stop() {
    if (ticker) { clearInterval(ticker); ticker = null; }
  }

  window.Steady = window.Steady || {};
  window.Steady.notifications = {
    isSupported: isSupported,
    permission: permission,
    request: request,
    start: start,
    stop: stop,
  };
})();
