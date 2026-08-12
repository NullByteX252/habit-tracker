/* HabitFormModal.js — add / edit habit form, and a small delete-confirm dialog. */
(function () {
  'use strict';

  const D = window.Steady.dates;
  const S = window.Steady.streaks;
  const store = window.Steady.store;
  const { esc } = window.Steady.dom;

  const QUICK_EMOJIS = ['💧', '🏃', '📚', '🧘', '💪', '🥗', '😴', '✍️', '🧹', '🌅', '🎨', '🐶', '🎸', '💊'];
  const DAYS = [
    { v: 1, l: 'M' }, { v: 2, l: 'T' }, { v: 3, l: 'W' }, { v: 4, l: 'T' },
    { v: 5, l: 'F' }, { v: 6, l: 'S' }, { v: 0, l: 'S' },
  ];

  let editingId = null;
  let formState = null;

  function open(habit) {
    editingId = habit ? habit.id : null;
    formState = habit
      ? {
          name: habit.name,
          emoji: habit.emoji || '',
          color: habit.color,
          frequency: habit.frequency,
          days: new Set(habit.days || []),
          remind: !!habit.remind,
          remindTime: habit.remindTime || '09:00',
        }
      : {
          name: '',
          emoji: '',
          color: store.PALETTE[store.habits.length % store.PALETTE.length],
          frequency: 'daily',
          days: new Set(),
          remind: false,
          remindTime: '09:00',
        };
    build();
  }

  function close() {
    const ov = document.getElementById('steady-modal');
    if (ov) {
      ov.classList.add('closing');
      setTimeout(function () { ov.remove(); }, 180);
    }
    document.body.classList.remove('modal-open');
  }

  function build() {
    const root = document.getElementById('modal-root');
    root.innerHTML = '';
    const habit = editingId ? store.getHabit(editingId) : null;
    const title = habit ? 'Edit habit' : 'New habit';

    let meta = '';
    if (habit) {
      const longest = S.longestStreak(habit, store.completions, D.today());
      meta = '<div class="form-meta">Created ' + esc(D.formatLong(habit.createdAt.slice(0, 10))) +
        (longest > 0 ? ' · Longest streak: ' + longest + ' days' : '') + '</div>';
    }

    const ov = document.createElement('div');
    ov.className = 'modal-overlay';
    ov.id = 'steady-modal';
    ov.innerHTML =
      '<div class="modal" role="dialog" aria-modal="true" aria-label="' + esc(title) + '">' +
      '<div class="modal-head"><h2>' + title + '</h2>' +
      '<button class="icon-btn" data-close aria-label="Close">' + window.Steady.icons.x + '</button></div>' +
      '<div class="modal-body">' +
      '<div class="form-row"><label class="form-label" for="hf-name">Name</label>' +
      '<input id="hf-name" class="input" maxlength="48" placeholder="e.g. Morning run" autocomplete="off">' +
      '<div class="form-error">Give your habit a name</div></div>' +
      '<div class="form-row"><label class="form-label" for="hf-emoji">Icon <span class="form-hint">(optional)</span></label>' +
      '<input id="hf-emoji" class="input input-emoji" maxlength="4" placeholder="Pick an emoji" autocomplete="off">' +
      '<div class="emoji-row">' +
      QUICK_EMOJIS.map(function (e) { return '<button type="button" class="emoji-pick" data-emoji="' + e + '">' + e + '</button>'; }).join('') +
      '</div></div>' +
      '<div class="form-row"><span class="form-label">Color</span>' +
      '<div class="swatches">' + swatchHtml() + '</div></div>' +
      '<div class="form-row"><span class="form-label">Frequency</span>' +
      '<div class="segmented">' +
      '<button type="button" class="seg-btn" data-freq="daily">Every day</button>' +
      '<button type="button" class="seg-btn" data-freq="weekly">Specific days</button>' +
      '</div></div>' +
      '<div class="form-row days-row"><span class="form-label">Days</span>' +
      '<div class="day-chips">' +
      DAYS.map(function (d) { return '<button type="button" class="day-chip" data-day="' + d.v + '">' + d.l + '</button>'; }).join('') +
      '</div><div class="days-error">Pick at least one day</div></div>' +
      '<div class="form-row remind-row">' +
      '<label class="form-label" for="hf-remind">Reminder <span class="form-hint">(Google Calendar)</span></label>' +
      '<div class="remind-controls">' +
      '<label class="switch"><input type="checkbox" id="hf-remind" aria-label="Remind me in Google Calendar"><span class="switch-track"></span></label>' +
      '<input type="time" id="hf-remind-time" class="input input-time" aria-label="Reminder time">' +
      '</div>' +
      '<p class="form-hint">Syncs a recurring event to your Google Calendar and notifies you at that time. Connect Google Calendar in Sync first.</p>' +
      '</div>' +
      meta +
      '</div>' +
      '<div class="modal-foot">' +
      (habit ? '<button class="btn btn-danger-ghost" data-delete>Delete</button>' : '') +
      '<span class="foot-spacer"></span>' +
      '<button class="btn btn-ghost" data-cancel>Cancel</button>' +
      '<button class="btn btn-primary" data-save>' + (habit ? 'Save changes' : 'Add habit') + '</button>' +
      '</div>' +
      '</div>';
    root.appendChild(ov);

    const nameInput = ov.querySelector('#hf-name');
    const emojiInput = ov.querySelector('#hf-emoji');
    const remindInput = ov.querySelector('#hf-remind');
    const timeInput = ov.querySelector('#hf-remind-time');
    nameInput.value = formState.name;
    emojiInput.value = formState.emoji;
    remindInput.checked = formState.remind;
    timeInput.value = formState.remindTime;
    syncUI(ov);

    nameInput.focus();
    nameInput.setSelectionRange(nameInput.value.length, nameInput.value.length);

    ov.addEventListener('click', function (e) {
      if (e.target === ov) { close(); return; }
      if (e.target.closest('[data-close]') || e.target.closest('[data-cancel]')) { close(); return; }
      if (e.target.closest('[data-save]')) { submit(); return; }
      if (e.target.closest('[data-delete]') && habit) { startDelete(ov, habit); return; }
      const emojiPick = e.target.closest('[data-emoji]');
      if (emojiPick) { formState.emoji = emojiPick.dataset.emoji; emojiInput.value = formState.emoji; return; }
      const swatch = e.target.closest('[data-color]');
      if (swatch) { formState.color = swatch.dataset.color; syncUI(ov); return; }
      const freq = e.target.closest('[data-freq]');
      if (freq) {
        formState.frequency = freq.dataset.freq;
        if (formState.frequency === 'weekly' && formState.days.size === 0) {
          formState.days.add(D.weekday(D.today()));
        }
        syncUI(ov);
        return;
      }
      const day = e.target.closest('[data-day]');
      if (day) {
        const v = Number(day.dataset.day);
        if (formState.days.has(v)) formState.days.delete(v);
        else formState.days.add(v);
        syncUI(ov);
      }
    });

    nameInput.addEventListener('input', function () { formState.name = nameInput.value; });
    emojiInput.addEventListener('input', function () { formState.emoji = emojiInput.value; });
    remindInput.addEventListener('change', function () { formState.remind = remindInput.checked; syncUI(ov); });
    timeInput.addEventListener('input', function () { formState.remindTime = timeInput.value; });
    nameInput.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); submit(); } });
    emojiInput.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); submit(); } });
    ov.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') close();
      if (e.key === 'Tab') trapTab(e, ov);
    });

    document.body.classList.add('modal-open');
    requestAnimationFrame(function () { ov.classList.add('in'); });
  }

  function swatchHtml() {
    return store.PALETTE.map(function (c) {
      return '<button type="button" class="swatch" data-color="' + c + '" style="--swatch:' + c + '" aria-label="Pick color ' + c + '"></button>';
    }).join('');
  }

  function syncUI(ov) {
    ov.querySelectorAll('.swatch').forEach(function (s) {
      s.classList.toggle('is-selected', s.dataset.color === formState.color);
    });
    ov.querySelectorAll('.seg-btn').forEach(function (b) {
      b.classList.toggle('is-active', b.dataset.freq === formState.frequency);
    });
    const daysRow = ov.querySelector('.days-row');
    if (daysRow) daysRow.classList.toggle('is-weekly', formState.frequency === 'weekly');
    ov.querySelectorAll('.day-chip').forEach(function (c) {
      c.classList.toggle('is-on', formState.days.has(Number(c.dataset.day)));
    });
    const remindRow = ov.querySelector('.remind-row');
    if (remindRow) remindRow.classList.toggle('has-remind', formState.remind);
  }

  function submit() {
    const name = formState.name.trim();
    const nameInput = document.getElementById('hf-name');
    if (!name) {
      if (nameInput) {
        nameInput.classList.add('input-error');
        nameInput.focus();
        nameInput.addEventListener('input', function () { nameInput.classList.remove('input-error'); }, { once: true });
      }
      return;
    }
    if (formState.frequency === 'weekly' && formState.days.size === 0) {
      const row = document.querySelector('.days-row');
      if (row) {
        row.classList.add('has-error');
        row.addEventListener('click', function () { row.classList.remove('has-error'); }, { once: true });
      }
      return;
    }
    const patch = {
      name: name,
      emoji: formState.emoji,
      color: formState.color,
      frequency: formState.frequency,
      days: Array.from(formState.days),
      remind: formState.remind,
      remindTime: formState.remindTime,
    };
    if (editingId) {
      store.updateHabit(editingId, patch);
      window.Steady.toast.show('Habit updated.', { type: 'success', title: 'Saved' });
    } else {
      const habit = store.addHabit(patch);
      window.Steady.toast.show('First step taken — "' + habit.name + '" added. ✨', { type: 'success', title: 'Habit created' });
    }
    close();
  }

  function startDelete(ov, habit) {
    const foot = ov.querySelector('.modal-foot');
    foot.innerHTML =
      '<div class="confirm-row">' +
      '<span>Delete "' + esc(habit.name) + '" and all of its history?</span>' +
      '<button class="btn btn-ghost" data-confirm-cancel>Keep it</button>' +
      '<button class="btn btn-danger" data-confirm-delete>Delete</button>' +
      '</div>';
    foot.addEventListener('click', function (e) {
      if (e.target.closest('[data-confirm-cancel]')) close();
      else if (e.target.closest('[data-confirm-delete]')) {
        const name = habit.name;
        store.deleteHabit(editingId);
        window.Steady.toast.show('"' + name + '" deleted.', { type: 'info', title: 'Removed' });
        close();
      }
    }, { once: true });
  }

  function trapTab(e, ov) {
    const focusables = ov.querySelectorAll('button, input, select, textarea, [tabindex]:not([tabindex="-1"])');
    if (!focusables.length) return;
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }

  // Small standalone confirm dialog used from the kebab menu.
  function confirmDelete(habit) {
    const root = document.getElementById('modal-root');
    root.innerHTML = '';
    const ov = document.createElement('div');
    ov.className = 'modal-overlay';
    ov.id = 'steady-modal';
    ov.innerHTML =
      '<div class="modal modal-sm" role="alertdialog" aria-modal="true" aria-label="Delete habit">' +
      '<div class="modal-head"><h2>Delete habit?</h2></div>' +
      '<div class="modal-body"><p class="confirm-text">"' + esc(habit.name) + '" and all of its history will be removed. This cannot be undone.</p></div>' +
      '<div class="modal-foot">' +
      '<span class="foot-spacer"></span>' +
      '<button class="btn btn-ghost" data-cancel>Keep it</button>' +
      '<button class="btn btn-danger" data-delete>Delete</button>' +
      '</div></div>';
    root.appendChild(ov);
    ov.addEventListener('click', function (e) {
      if (e.target === ov) close();
      else if (e.target.closest('[data-cancel]')) close();
      else if (e.target.closest('[data-delete]')) {
        const name = habit.name;
        store.deleteHabit(habit.id);
        window.Steady.toast.show('"' + name + '" deleted.', { type: 'info', title: 'Removed' });
        close();
      }
    });
    ov.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
    document.body.classList.add('modal-open');
    requestAnimationFrame(function () { ov.classList.add('in'); });
    const keepBtn = ov.querySelector('[data-cancel]');
    if (keepBtn) keepBtn.focus();
  }

  window.Steady = window.Steady || {};
  window.Steady.components = window.Steady.components || {};
  window.Steady.components.HabitForm = { open: open, close: close, confirmDelete: confirmDelete };
})();
