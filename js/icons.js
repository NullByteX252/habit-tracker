/* icons.js — inline SVG icons (stroke + fill variants). */
(function () {
  'use strict';

  const stroke = (inner, w) =>
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="' + (w || 2) + '" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + inner + '</svg>';

  const fill = (inner) =>
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">' + inner + '</svg>';

  window.Steady = window.Steady || {};
  window.Steady.icons = {
    plus: stroke('<path d="M12 5v14M5 12h14"/>'),
    check: stroke('<path d="M20 6L9 17l-5-5"/>', 2.6),
    x: stroke('<path d="M18 6L6 18M6 6l12 12"/>'),
    pencil: stroke('<path d="M17 3a2.83 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z"/>'),
    trash: stroke('<path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2m3 0v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6z"/><path d="M10 11v6M14 11v6"/>'),
    grip: fill('<circle cx="9" cy="5.5" r="1.6"/><circle cx="15" cy="5.5" r="1.6"/><circle cx="9" cy="12" r="1.6"/><circle cx="15" cy="12" r="1.6"/><circle cx="9" cy="18.5" r="1.6"/><circle cx="15" cy="18.5" r="1.6"/>'),
    kebab: fill('<circle cx="12" cy="5" r="1.9"/><circle cx="12" cy="12" r="1.9"/><circle cx="12" cy="19" r="1.9"/>'),
    sun: stroke('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>'),
    moon: fill('<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>'),
    flame: fill('<path d="M12 23c-4.4 0-8-3.1-8-7 0-2.8 1.7-5.1 3.8-6.8.8 1 1.3 2.2 1.4 3.4C10 11 11 9.6 12 8c1 1.6 2 3 2.8 4.6.1-1.2.6-2.4 1.4-3.4C18.3 10.9 20 13.2 20 16c0 3.9-3.6 7-8 7z"/>'),
    sprout: fill('<path d="M12 21v-7"/><path d="M12 14C8 14 5 11 5 7c4 0 7 3 7 7z"/><path d="M12 14c0-4 3-7 7-7 0 4-3 7-7 7z"/>'),
    sparkle: fill('<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z"/><path d="M19 15l.9 2.4L22.3 18.3l-2.4.9L19 21.6l-.9-2.4-2.4-.9 2.4-.9L19 15z"/>'),
    calendar: stroke('<rect x="3" y="5" width="18" height="16" rx="2.5"/><path d="M8 3v4M16 3v4M3 10h18"/>'),
  };
})();
