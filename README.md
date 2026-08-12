# Steady · Habit Tracker

[![Live](https://img.shields.io/badge/live-GitHub%20Pages-2ea44f)](https://nullbytex252.github.io/habit-tracker/)
[![Zero dependencies](https://img.shields.io/badge/dependencies-zero-9cf)]()

A clean, modern habit tracker with streaks, a GitHub-style heatmap, stats, and a weekly review. Built as a single self-contained HTML file — no build step, no server, no frameworks. Runs by double-clicking it, on any static host, or on GitHub Pages.

**▶ Try it live: [nullbytex252.github.io/habit-tracker](https://nullbytex252.github.io/habit-tracker/)**

## Features

- **Today's checklist** — check off habits with a pop + confetti animation, hero greeting and progress bar
- **Streaks** — current and longest streak per habit, with milestone celebrations at 7 / 30 / 100 days
- **Heatmap** — GitHub-style 26-week grid, aggregate or per-habit; click any cell to log or undo a past day
- **Stats** — completion rate (week/month), best streak, most consistent habit, 14-day chart
- **Weekly review** — completion %, best day, sparkline, and a positively-framed closing line
- **Edit / delete / reorder** — kebab menu per habit, confirm dialog, drag to reorder
- **Light/dark mode** — follows system preference, manually toggleable, persisted
- **Empty states** — friendly first-run prompts instead of blank screens
- Keyboard shortcut: press `n` to add a habit

## Screenshots

> Coming soon — the dashboard shows today's checklist, stats, heatmap, and weekly review in one view.

## Data & database

Habits and completion logs are **separate data models**, persisted to a real browser database:

| Model | Object store | Shape |
|-------|-------------|-------|
| Habits | `habits` | `{ id, name, emoji, color, frequency, days, createdAt, order }` |
| Completion log | `logs` | `{ id: "<habitId>::<date>", habitId, date, createdAt }` — one row per completion, indexed by `habitId` and `date` |

The database layer lives in `js/db.js` (IndexedDB: versioned schema, transactions, indexes, queued writes) and is exposed as `window.Steady.db`. The `logs` model is already shaped to add per-entry notes, timestamps, and reminders later without touching the habit model.

- Data from the older localStorage version is **migrated automatically** on first run.
- If IndexedDB is unavailable (very old browsers, strict private mode), the app falls back to localStorage — nothing breaks.
- Data stays in the browser (per-origin). Use one browser, or export/import if you need to move between devices.

## Run it

No build step, no dependencies:

```bash
# Either just open the file…
open index.html

# …or serve the folder
python -m http.server 8000
```

## Development layout

The runnable app is the self-contained `index.html`. The same code lives modularly in `js/`, `js/components/`, and `css/styles.css` for easier editing; keep the bundle in sync when you change the modules.

| File | Purpose |
|------|---------|
| `js/db.js` | IndexedDB database layer (stores, transactions, indexes) |
| `js/state.js` | In-memory store, DB-backed with localStorage fallback + migration |
| `js/dates.js` / `js/streaks.js` | Date keys, streak math, milestones |
| `js/components/` | `HabitCard`, `HabitList`, `StreakBadge`, `TodaySection`, `Heatmap`, `StatsPanel`, `WeekReview`, `HabitFormModal`, `Topbar` |
| `js/main.js` | Bootstrap — renders after the database loads |

## Deploy to GitHub Pages

1. Create a repository on GitHub and push this folder to it.
2. In the repo: **Settings → Pages → Source: Deploy from a branch → `main` → `/ (root)`**.
3. Your app will be live at `https://<username>.github.io/<repo-name>/`.

Every push to `main` redeploys automatically — there is no build step.

## Roadmap

- [x] Core tracking (habits, streaks, heatmap, stats)
- [x] Weekly review + drag-to-reorder
- [x] IndexedDB persistence with migration
- [ ] Per-completion notes and reminders
- [ ] Cross-device sync via a cloud backend (the `logs` schema is ready for it)
- [ ] Installable PWA (manifest + service worker) — first step toward an Android app
- [ ] Android app for the Play Store (PWA wrapper or Capacitor)
