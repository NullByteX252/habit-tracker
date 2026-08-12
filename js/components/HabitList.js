/* HabitList.js — the today checklist. Owns a stable container and delegates
   all row interactions (toggle, kebab menu, edit/delete, drag-to-reorder). */
(function () {
  'use strict';

  const D = window.Steady.dates;
  const S = window.Steady.streaks;
  const store = window.Steady.store;
  const Card = window.Steady.components.HabitCard;
  let container = null;
  let openMenuId = null;
  let dragId = null;
  let dragOverId = null;
  let firstRender = true;

  function init(el) {
    container = el;
    container.addEventListener('click', onClick);
    container.addEventListener('dragstart', onDragStart);
    container.addEventListener('dragover', onDragOver);
    container.addEventListener('drop', onDrop);
    container.addEventListener('dragend', onDragEnd);
    document.addEventListener('click', onDocClick);
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && openMenuId) {
        openMenuId = null;
        render();
      }
    });
  }

  function onClick(e) {
    const menuBtn = e.target.closest('[data-action="menu"]');
    if (menuBtn) {
      e.stopPropagation();
      const id = menuBtn.closest('.habit-row').dataset.id;
      openMenuId = openMenuId === id ? null : id;
      render();
      return;
    }

    const item = e.target.closest('.kebab-item');
    if (item) {
      e.stopPropagation();
      const id = item.closest('.habit-row').dataset.id;
      const habit = store.getHabit(id);
      openMenuId = null;
      render();
      if (item.dataset.action === 'edit' && habit) {
        window.Steady.components.HabitForm.open(habit);
      } else if (item.dataset.action === 'delete' && habit) {
        window.Steady.components.HabitForm.confirmDelete(habit);
      }
      return;
    }

    const addFirst = e.target.closest('[data-action="add-first"]');
    if (addFirst) {
      window.Steady.components.HabitForm.open();
      return;
    }

    const row = e.target.closest('.habit-row');
    if (!row || row.classList.contains('is-off')) return;
    if (e.target.closest('.drag-handle') || e.target.closest('.kebab-menu')) return;
    const check = row.querySelector('.habit-check');
    store.toggleCompletion(row.dataset.id, D.today(), check);
  }

  function render() {
    if (!container) return;
    const habits = store.habits;
    const today = D.today();
    const completions = store.completions;

    if (habits.length === 0) {
      container.innerHTML =
        '<div class="empty-state">' +
        '<div class="empty-art">🌱</div>' +
        '<h2>Start small, grow steady</h2>' +
        '<p>Add your first habit — a glass of water, ten minutes of reading, a short walk. Small steps, every day.</p>' +
        '<button class="btn btn-primary" data-action="add-first">' + window.Steady.icons.plus +
        ' Add your first habit</button>' +
        '</div>';
      return;
    }

    const scheduled = habits.filter(function (h) { return S.isScheduled(h, today); });
    const off = habits.filter(function (h) { return !S.isScheduled(h, today); });

    container.classList.toggle('animate', firstRender);
    firstRender = false;

    let html = '<ul class="habit-list">';
    scheduled.forEach(function (h, i) {
      html += Card.render(h, {
        completions: completions,
        today: today,
        off: false,
        celebrating: store.isCelebrating(h.id),
        index: i,
        menuOpen: openMenuId === h.id,
      });
    });
    if (off.length) {
      html += '<li class="list-divider"><span>Off today</span></li>';
      off.forEach(function (h, i) {
        html += Card.render(h, {
          completions: completions,
          today: today,
          off: true,
          celebrating: false,
          index: i,
          menuOpen: openMenuId === h.id,
        });
      });
    }
    html += '</ul>';
    container.innerHTML = html;

    if (dragOverId) {
      const row = container.querySelector('.habit-row[data-id="' + dragOverId + '"]');
      if (row) row.classList.add('drop-before');
    }
  }

  function onDocClick(e) {
    if (openMenuId && !e.target.closest('.kebab-menu') && !e.target.closest('[data-action="menu"]')) {
      openMenuId = null;
      render();
    }
  }

  // ---- drag to reorder (HTML5 DnD, desktop) ----
  function onDragStart(e) {
    const row = e.target.closest('.habit-row');
    if (!row || row.classList.contains('is-off')) return;
    dragId = row.dataset.id;
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', dragId);
    row.classList.add('dragging');
    setTimeout(function () { row.classList.add('dragging-lift'); }, 0);
  }

  function onDragOver(e) {
    if (!dragId) return;
    const row = e.target.closest('.habit-row');
    if (!row || row.classList.contains('is-off')) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverId !== row.dataset.id) {
      container.querySelectorAll('.drop-before').forEach(function (n) { n.classList.remove('drop-before'); });
      dragOverId = row.dataset.id;
      row.classList.add('drop-before');
    }
  }

  function onDrop(e) {
    if (!dragId) return;
    e.preventDefault();
    const row = e.target.closest('.habit-row');
    if (row && !row.classList.contains('is-off')) {
      const list = Array.prototype.map.call(
        container.querySelectorAll('.habit-row:not(.is-off)'),
        function (n) { return n.dataset.id; }
      );
      const from = list.indexOf(dragId);
      let to = list.indexOf(row.dataset.id);
      if (from !== -1 && to !== -1) {
        list.splice(from, 1);
        if (from < to) to -= 1;
        list.splice(to, 0, dragId);
      }
      // off-today habits stay grouped at the end
      Array.prototype.forEach.call(
        container.querySelectorAll('.habit-row.is-off'),
        function (n) { list.push(n.dataset.id); }
      );
      store.reorderHabits(list);
    }
    onDragEnd();
  }

  function onDragEnd() {
    dragId = null;
    dragOverId = null;
    container.querySelectorAll('.drop-before, .dragging, .dragging-lift')
      .forEach(function (n) { n.classList.remove('drop-before', 'dragging', 'dragging-lift'); });
  }

  window.Steady = window.Steady || {};
  window.Steady.components = window.Steady.components || {};
  window.Steady.components.HabitList = { init: init, render: render };
})();
