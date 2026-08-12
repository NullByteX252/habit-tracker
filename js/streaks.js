/* streaks.js — scheduling + streak math.
   Habits and completion logs stay separate data models: completions is
   a Map(habitId -> Set('YYYY-MM-DD')). */
(function () {
  'use strict';

  const D = window.Steady.dates;

  const MILESTONES = [7, 30, 100, 365, 500, 1000];

  const isScheduled = (habit, key) =>
    habit.frequency === 'daily' || (habit.days || []).includes(D.weekday(key));

  const isCompleted = (habit, key, completions) => {
    const set = completions.get(habit.id);
    return !!set && set.has(key);
  };

  const startKey = (habit) => (habit.createdAt || D.today()).slice(0, 10);

  // Days completed in a row, counting only scheduled days. Ends today when today
  // is scheduled and done, otherwise ends yesterday.
  const currentStreak = (habit, completions, todayKey) => {
    const start = startKey(habit);
    let cursor = todayKey;
    if (!isScheduled(habit, cursor) || !isCompleted(habit, cursor, completions)) {
      cursor = D.addDays(cursor, -1);
    }
    let n = 0;
    while (cursor >= start) {
      if (isScheduled(habit, cursor)) {
        if (isCompleted(habit, cursor, completions)) n += 1;
        else break;
      }
      cursor = D.addDays(cursor, -1);
    }
    return n;
  };

  const longestStreak = (habit, completions, todayKey) => {
    let best = 0;
    let run = 0;
    let cursor = startKey(habit);
    const end = todayKey;
    while (cursor <= end) {
      if (isScheduled(habit, cursor)) {
        if (isCompleted(habit, cursor, completions)) {
          run += 1;
          if (run > best) best = run;
        } else {
          run = 0;
        }
      }
      cursor = D.addDays(cursor, 1);
    }
    return best;
  };

  const scheduledInRange = (habit, fromKey, toKey) => {
    let n = 0;
    let cursor = fromKey;
    while (cursor <= toKey) {
      if (isScheduled(habit, cursor)) n += 1;
      cursor = D.addDays(cursor, 1);
    }
    return n;
  };

  const completedInRange = (habit, completions, fromKey, toKey) => {
    let n = 0;
    let cursor = fromKey;
    while (cursor <= toKey) {
      if (isScheduled(habit, cursor) && isCompleted(habit, cursor, completions)) n += 1;
      cursor = D.addDays(cursor, 1);
    }
    return n;
  };

  const rateInRange = (habit, completions, fromKey, toKey) => {
    const scheduled = scheduledInRange(habit, fromKey, toKey);
    if (scheduled === 0) return null;
    return completedInRange(habit, completions, fromKey, toKey) / scheduled;
  };

  // Aggregate across all habits: { scheduled, completed, rate|null }
  const aggregate = (habits, completions, fromKey, toKey) => {
    let scheduled = 0;
    let completed = 0;
    for (const habit of habits) {
      scheduled += scheduledInRange(habit, fromKey, toKey);
      completed += completedInRange(habit, completions, fromKey, toKey);
    }
    return { scheduled, completed, rate: scheduled === 0 ? null : completed / scheduled };
  };

  const bestCurrent = (habits, completions, todayKey) => {
    let best = null;
    for (const habit of habits) {
      const streak = currentStreak(habit, completions, todayKey);
      if (streak > 0 && (!best || streak > best.streak)) best = { habit, streak };
    }
    return best;
  };

  // Highest completion rate over the window; requires at least minScheduled days.
  const mostConsistent = (habits, completions, fromKey, toKey, todayKey, minScheduled) => {
    let best = null;
    for (const habit of habits) {
      const scheduled = scheduledInRange(habit, fromKey, toKey);
      if (scheduled < minScheduled) continue;
      const rate = completedInRange(habit, completions, fromKey, toKey) / scheduled;
      const tieBreak = currentStreak(habit, completions, todayKey);
      if (!best || rate > best.rate || (rate === best.rate && tieBreak > best.tieBreak)) {
        best = { habit, rate, tieBreak };
      }
    }
    return best;
  };

  const isMilestone = (n) => MILESTONES.indexOf(n) !== -1;
  const milestoneLabel = (n) => (n >= 1000 ? '1,000' : String(n)) + '-day streak';

  window.Steady = window.Steady || {};
  window.Steady.streaks = {
    MILESTONES, isScheduled, isCompleted, currentStreak, longestStreak,
    scheduledInRange, completedInRange, rateInRange, aggregate,
    bestCurrent, mostConsistent, isMilestone, milestoneLabel, startKey,
  };
})();
