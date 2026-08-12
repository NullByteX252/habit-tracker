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
- **Google Calendar reminders** — connect a Google account, flip the reminder switch on a habit, and Steady mirrors it as a recurring calendar event that notifies you at the set time (plus in-app browser notifications while the app is open)
- **Light/dark mode** — follows system preference, manually toggleable, persisted
- **Empty states** — friendly first-run prompts instead of blank screens
- Keyboard shortcut: press `n` to add a habit

## Screenshots

> Coming soon — the dashboard shows today's checklist, stats, heatmap, and weekly review in one view.

## Data & database

Habits and completion logs are **separate data models**, persisted to a real browser database:

| Model | Object store | Shape |
|-------|-------------|-------|
| Habits | `habits` | `{ id, name, emoji, color, frequency, days, remind, remindTime, gcalEventId, createdAt, order }` |
| Completion log | `logs` | `{ id: "<habitId>::<date>", habitId, date, createdAt }` — one row per completion, indexed by `habitId` and `date` |

The database layer lives in `js/db.js` (IndexedDB: versioned schema, transactions, indexes, queued writes) and is exposed as `window.Steady.db`. The `logs` model is already shaped to add per-entry notes, timestamps, and reminders later without touching the habit model.

- Data from the older localStorage version is **migrated automatically** on first run.
- If IndexedDB is unavailable (very old browsers, strict private mode), the app falls back to localStorage — nothing breaks.
- By default data stays in the browser (per-origin).
- **Optional:** connect a [Supabase](https://supabase.com) project (free tier is plenty) and create an account to sync your habits across devices — see below.

## Cloud sync (optional, Supabase)

The app is local-first: everything works offline with IndexedDB, and when you connect a Supabase project and sign in, habits and logs are mirrored to Postgres so they follow you across devices. The Supabase SDK is loaded from a CDN; if it can't be fetched, the app simply stays local-only.

### 1. Create a project

1. Sign up at [supabase.com](https://supabase.com) and create a new project (free tier is fine).
2. In your project: **SQL Editor → New query**, paste the SQL below, and run it. This creates the `habits` and `logs` tables with **Row Level Security** (each user can only see their own rows).
3. Copy your **Project URL** and **anon (public) key** from **Settings → API**. Anon keys are designed to be public — safe to embed in a client app.

```sql
-- habits: one row per habit
create table if not exists public.habits (
  id text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  emoji text not null default '',
  color text not null default '#5b9a78',
  frequency text not null default 'daily',
  days text[],
  remind boolean not null default false,
  remind_time text not null default '09:00',
  gcal_event_id text,
  created_at timestamptz not null default now(),
  "order" integer not null default 0
);

-- logs: one row per completion (the log is its own data model)
create table if not exists public.logs (
  id text primary key,
  habit_id text not null references public.habits (id) on delete cascade,
  date date not null,
  created_at timestamptz not null default now()
);
create index if not exists logs_habit_id_idx on public.logs (habit_id);
create index if not exists logs_date_idx on public.logs (date);

-- Row Level Security: users only ever see their own data
alter table public.habits enable row level security;
alter table public.logs enable row level security;

create policy "own habits" on public.habits
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "own logs" on public.logs
  for all using (exists (
    select 1 from public.habits h
    where h.id = habit_id and h.user_id = auth.uid()
  ));
```

> **Note:** email confirmation is on by default — new users get a confirmation email before they can sign in. You can also enable password recovery in **Authentication → Providers → Email**.
>
> **Already created the tables before reminders existed?** Just add the three new columns:
>
> ```sql
> alter table public.habits add column if not exists remind boolean not null default false;
> alter table public.habits add column if not exists remind_time text not null default '09:00';
> alter table public.habits add column if not exists gcal_event_id text;
> ```

### 2. Connect in the app

On the welcome screen (or via the **Sync** button in the top bar): paste your project URL and anon key, hit **Connect database**, then **create an account** or **log in**.

### How sync works

- Every mutation is written to the active backend — Supabase when signed in, IndexedDB otherwise — and mirrored to the other.
- On sign-in, the cloud copy is pulled into the local database (on a brand-new project, your local data is pushed up first).
- Data is never shared between accounts: RLS scopes every row to its owner.
- Signing out keeps your local copy intact; the **avatar chip** in the top bar signs you out.

## Google Calendar reminders (optional)

Beyond cloud sync, Steady can mirror habits into your Google Calendar as recurring events that **notify you at the set time on the right days** — on your phone, desktop, or by email, even when the app is closed. While the app is open, it can also fire browser notifications.

### 1. Create an OAuth Client ID (free, ~3 minutes)

1. Go to [console.cloud.google.com](https://console.cloud.google.com) and create (or pick) a project.
2. **APIs & Services → Credentials → Create credentials → OAuth client ID** → type **Web application**.
3. Under **Authorized JavaScript origins**, add **exactly the origin you'll run the app from** — for the live site that's `https://nullbytex252.github.io`, and for local testing `http://localhost:8000` (matching whatever port you use). You can add several.
4. Under **Authorized redirect URIs**, leave it empty (this flow uses a popup).
5. Copy the **Client ID** (something like `xxxxxxx-xxxxxxxx.apps.googleusercontent.com`).

> No billing, no API keys, and no other configuration needed — the Calendar API works through your OAuth consent.

### 2. Connect in the app

1. Open the **Sync** screen (top bar).
2. In the **Google Calendar** card, paste your Client ID and hit **Save client ID**.
3. Click **Connect Google Calendar** and approve the Google consent popup.

### 3. Turn reminders on per habit

In **New habit** (or **Edit**): flip the **Reminder** switch and pick a time. The habit is synced as a recurring event — daily, or on the exact weekdays you scheduled. Switch the reminder off (or delete the habit) and the event is removed from your calendar automatically.

Notes:

- Events are created in your primary calendar with a popup reminder at the event time. Notifications are delivered by **Google Calendar** (phone app push, email, desktop) using your account's notification settings.
- The in-app browser notification needs permission — the card shows **Enable browser notifications**.
- Google data stays between you and Google; Steady never sees your calendar. The token lives in your browser.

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
| `js/supabase.js` | Optional cloud layer — Supabase auth + Postgres sync |
| `js/googleCalendar.js` | Optional Google Calendar sync — OAuth via Google Identity Services + Calendar API |
| `js/notifications.js` | In-app browser notifications for reminder times |
| `js/state.js` | In-memory store; routes writes to Supabase (when signed in) or IndexedDB (local) |
| `js/dates.js` / `js/streaks.js` | Date keys, streak math, milestones |
| `js/components/` | `HabitCard`, `HabitList`, `StreakBadge`, `TodaySection`, `Heatmap`, `StatsPanel`, `WeekReview`, `HabitFormModal`, `AuthScreen`, `Topbar` |
| `js/main.js` | Bootstrap — renders after local data loads, gates on auth |

## Deploy to GitHub Pages

1. Create a repository on GitHub and push this folder to it.
2. In the repo: **Settings → Pages → Source: Deploy from a branch → `main` → `/ (root)`**.
3. Your app will be live at `https://<username>.github.io/<repo-name>/`.

Every push to `main` redeploys automatically — there is no build step.

## Roadmap

- [x] Core tracking (habits, streaks, heatmap, stats)
- [x] Weekly review + drag-to-reorder
- [x] IndexedDB persistence with migration
- [x] Accounts + cross-device sync via Supabase (auth, RLS-protected tables)
- [x] Google Calendar reminders (recurring events + notifications)
- [ ] Per-completion notes
- [ ] Installable PWA (manifest + service worker) — first step toward an Android app
- [ ] Android app for the Play Store (PWA wrapper or Capacitor)
