/* dates.js — local-time date helpers. All dates are 'YYYY-MM-DD' string keys. */
(function () {
  'use strict';

  const pad2 = (n) => String(n).padStart(2, '0');

  const toKey = (d) => d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());

  const fromKey = (key) => {
    const p = String(key).split('-').map(Number);
    return new Date(p[0], p[1] - 1, p[2]);
  };

  const today = () => toKey(new Date());

  const addDays = (key, n) => {
    const d = fromKey(key);
    d.setDate(d.getDate() + n);
    return toKey(d);
  };

  const weekday = (key) => fromKey(key).getDay(); // 0 = Sunday

  const DAYS_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const DAYS_FULL = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const MONTHS_FULL = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

  // Monday-based start of week (GitHub-style heatmaps start on Monday)
  const startOfWeek = (key) => {
    const d = fromKey(key);
    const diff = d.getDay() === 0 ? -6 : 1 - d.getDay();
    d.setDate(d.getDate() + diff);
    return toKey(d);
  };

  const monthIndex = (key) => fromKey(key).getMonth();
  const yearIndex = (key) => fromKey(key).getFullYear();

  const formatLong = (key) => {
    const d = fromKey(key);
    const base = DAYS_FULL[d.getDay()] + ', ' + MONTHS_FULL[d.getMonth()] + ' ' + d.getDate();
    return d.getFullYear() === new Date().getFullYear() ? base : base + ', ' + d.getFullYear();
  };

  const formatShort = (key) => {
    const d = fromKey(key);
    return MONTHS_SHORT[d.getMonth()] + ' ' + d.getDate();
  };

  const compare = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

  window.Steady = window.Steady || {};
  window.Steady.dates = {
    toKey, fromKey, today, addDays, weekday,
    DAYS_SHORT, DAYS_FULL, MONTHS_SHORT, MONTHS_FULL,
    startOfWeek, monthIndex, yearIndex, formatLong, formatShort, compare,
  };
})();
