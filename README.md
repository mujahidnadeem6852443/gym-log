# 🏋️ Gym Log

A fast, mobile-first, offline-first workout logger built for simple strength-training tracking.

Gym Log lets you record exercises, sets, reps, weights, muscle groups, and workout duration directly from your phone. Your workout is saved locally as you type, so the app continues working even without an internet connection. It also tells you whether you're actually progressing — every exercise you've logged more than once gets a trend chart comparing each session's total volume to the one before it.

Optionally, you can sign in with Google and sync your workout history to a private Google Sheet stored inside your own Google Drive.

No backend server.  
No database subscription.  
No App Store.  
No monthly cost.

---

## 🌐 Live App

**Gym Log:**  
https://mujahidnadeem6852443.github.io/gym-log/

The app can also be installed on your phone as a Progressive Web App (PWA).

---

## ✨ Features

### Workout Logging

Log:

- Exercise name
- Muscle group
- Sets
- Reps
- Weight
- Workout duration

Exercises can contain as many sets as needed.

Your current workout is automatically saved locally while you are entering it.

**Exercises you've logged are suggested as you type.** A name is suggested only
once it has been saved in a workout with at least one set — just typing it isn't
enough, and fixing a typo with **Edit**, or deleting the workout, removes the old
name. Tap the name field to see every logged exercise in a scrollable list (touch
and drag to scroll; a tap picks one). Don't want one suggested any more? Tap the
**✕** beside it — you'll be asked to confirm in an in-app dialog. Your logged
workouts and Progress are never touched by this, and if you log that name again
it comes back.

**Save Workout opens a final check first.** You see the complete workout as it
will be stored — every set, drop sets, the automatic set / rest times, total
load and the session time — plus a heads-up about anything odd (empty sets
that won't be saved, an exercise with no name). **Modify** takes you back to
fix it with nothing lost (the stopwatch keeps running); saving again shows
the check again, and **Confirm & Save** is the real save.

A **Today's load** figure sits above the exercise list, updating live as you
log sets — the same reps × weight, summed-across-sets math behind the
Weekly/Monthly/Yearly Attendance totals below, just scoped to today. If
you'd already saved part of today's workout earlier and came back to log
more, it's the saved amount plus whatever's currently in the unsaved list,
so it always reflects the true total for the day. The same figure shows up
next to each day in **Workout History** and in the **Calendar**'s day-detail
view, so "how much did I lift today" is answered consistently everywhere a
day's workout is shown.

### 📝 Notes

Always optional. Tap **+ Add note** on an exercise ("use the narrow grip"), or
**+ Add note for today** for the day as a whole ("slept badly"). Nothing changes
if you never use them.

Notes show in the final check, History and the Calendar day view, can be added or
changed later with **Edit**, and History search finds them. If you already saved
today's workout, you can add a day note and save again without logging new sets.

**Rest day notes** ("was sick", "travelling") are optional too. Tap any past day
or today in the **Calendar** and choose **+ Add note**, or type today's note and
tap **Save Workout** with nothing logged — you'll be asked to save it as a rest
day note. They appear in History marked **Rest day**, can be edited or deleted
there, and show as ✎ in the Calendar. They never count as a workout in
attendance, progress or load. If you do train that day after all, the note moves
to the workout's day note. In your Sheet they're kept in a **Rest Day Notes**
tab.

**🤒 Sick days.** Tap a rest day (today or earlier) in the Calendar and choose
**Mark as sick day** — no note needed, though you can add one. The day turns red
and reads **SICK** in the Calendar, and is tagged **Sick day** in History, where
searching "sick" finds it. Tap the button again to remove it. Only days without
a workout can be sick days: if you log a workout on one, the mark is removed.
The Sheet records it in the **Sick Day** column of the Rest Day Notes tab.

They sync to your Sheet in the date tab, under **Exercise Note** (column L) and
**Day Note** (column M), and come back when you restore. As with everything else,
edits made on a second device don't merge.

### ⤵ Drop Sets

Any set can be marked as a drop set — you finish it, drop the weight, and
keep going without resting, and Gym Log tracks every stage of it.

Tap **Drop Set** on a set to add a continuation (its own reps and weight),
and **+ Add Drop** for another stage after that. Each stage shows inline
everywhere sets are displayed:

```text
Set 1: 12 reps × 60 kg  ⤵ 8×50 kg  ⤵ 5×40 kg
```

Every stage counts toward that set's total volume, so a drop set correctly
adds more to your Progress trend and weekly/monthly Attendance load than a
plain set with the same top-line reps and weight would.

### 🏋️ Bodyweight Exercises

Push-ups, pull-ups, dips, and anything else where your body is the
resistance get their own toggle. Check **Bodyweight Exercise** on any
exercise and its weight field relabels to **Added Weight** — for sets
where you're not adding anything extra, just leave it blank.

Because Gym Log doesn't add your body weight (see **Body Weight** below)
into set totals, a bodyweight set with no added weight counts its reps
directly as its training load, so it still shows up meaningfully in
Progress and Attendance instead of contributing zero. A set with added
weight (e.g. a weighted pull-up) uses the normal reps × weight math on
just that added weight.

### ⏱ Workout Timer

Gym Log includes a built-in session stopwatch.

You can:

- Start the timer
- Stop the timer
- Reset it
- Save workout time independently from exercises

Workout duration is stored with the day's workout and can also be synchronized to Google Sheets.

**It starts and stops itself, if you let it.** If you forgot to press Start,
the stopwatch starts automatically the moment you log your first set (a
note under it says so) — but only if it's sitting untouched at 00:00:00, so a
stopwatch you've started, paused or reset yourself is never overridden. When
you save the workout it stops and its time is stored with the workout, so a
forgotten Stop never loses the session length. Pressing Start / Stop / Reset
yourself always works exactly as before. If the stopwatch started itself and
you then remove the only thing you logged, it resets itself too. If a session
shows more than 4 hours, the final check points it out.

### ⚙️ Weight Unit (kg / lb)

Pick it in **Settings**, signed in or not. It's a label: **changing it does not
convert the numbers you already logged**, so if you have any data the app asks
you to confirm first.

### ⏲ Per-Set Timing

**Rest is timed automatically — there's nothing to press.** A set counts as
done the moment you write its reps down, and the rest ends when you add the
next set (the **+** button) or the next exercise. A **Resting** counter runs
under your exercises in between, and the finished rest shows on the next set
(`Rest 01:00`) and is saved with the workout. It carries across exercises,
not just within one, and the very first set of a workout has no rest.

**Set time is automatic too.** From adding a set to writing its reps down is
shown as `Set 00:35`, live while the set is in progress, and saved with the
workout. If you'd rather not record it for a particular set, tap the small
**✕** next to it. The first set of a workout never gets an automatic set time
— its row may have been sitting there long before you did the set. For exact
timing, **Start Set** / **Stop** still work and take priority: Start marks
the true beginning of the set (ending the rest before it), and Stop its true
end.

Automatic times ignore the obviously wrong: a rest over an hour, or an
automatic set time over five minutes (a row added well before you did the
set), is dropped rather than recorded.

Every exercise shows a running summary once at least one of its sets has
been timed:

```text
Set time: 03:12 · Rest time: 08:45
```

A few things worth knowing:

- **Fully optional, and independent of each other.** Drop sets, bodyweight
  exercises, and per-set timing don't depend on one another — use whichever
  fit how you train, ignore the rest, and everything else behaves exactly
  as it always did.
- **Only one set can be timed at a time.** Starting a set automatically
  stops whatever else was running, so there's never any ambiguity about
  which set is currently being timed.
- **Only the most recently stopped set can be resumed.** Once you've moved
  on to a different set or exercise, the earlier one locks — it shows its
  finalized time as plain text, so you can never accidentally resume
  something you've already moved past.

### 📅 Workout Calendar

The calendar highlights days where workouts were recorded.

Workout days can show short muscle-group indicators such as:

- `C` — Chest
- `B` — Back
- `Bi` — Biceps
- `Tri` — Triceps
- `F` — Forearms
- `S` — Shoulders
- `L` — Legs
- `A` — Abs

For example:

```text
C/Tri
```

means Chest and Triceps were trained that day.

Tap a workout day to see the exercises and sets recorded for that date.

### 📖 Workout History

Gym Log keeps one main history record per calendar day.

If you:

1. Save part of a workout
2. Add more exercises later
3. Save again
4. Save additional workout time

the information is merged into that day's workout instead of creating unnecessary duplicate history entries.

Saved workouts can also be edited from history. An edit is saved on your device
immediately, even offline, and reaches your Sheet on the next sync. A background
sync never discards an edit you're in the middle of making.

**Deleted workouts stay deleted.** The app remembers what you deleted, so it
isn't pulled back in from the Sheet, even if you deleted it while offline.

The list pages one calendar week at a time (same Monday-start week used
throughout the app), defaulting to whichever week your most recent workout
falls in. A **‹ / ›** pair above the list steps to the week before or after —
the label always shows the exact range on screen (e.g. "Aug 9 – Aug 15"),
and the right arrow disables itself once you're back on the most recent
week, since there's nothing newer to page to. Typing in the search box
bypasses the week boundary entirely and searches your **complete** history,
since searching means you're looking for something specific, not browsing
what's recent.

### 🚀 Launch Screen

On every open, Gym Log shows a brief (~2 second) splash screen with the app
logo before revealing the app — the same idea as a native app's launch
screen, so the app doesn't flash unstyled content while it loads.

### 📈 Progress & Progressive Overload

Gym Log tracks whether you're actually getting stronger at each exercise —
not just logging numbers, but telling you what they mean.

For every exercise you've logged **twice or more**, Gym Log computes that
session's **total volume** (reps × weight, summed across every set) and
compares it to your **previous session of that same exercise**:

| Change vs. last time | Status |
|---|---|
| More than +2% | 🟢 **Improved** |
| Within ±2% | 🔵 **Stable** |
| More than -2% | 🔴 **Declined** |

This is shown as a line chart — pick an exercise from the dropdown and see
every logged session plotted over time, with each segment colored by
whether that step improved, held steady, or dropped. The most recent value
is labeled directly on the chart, a legend keeps the colors unambiguous,
and a plain-language summary line spells it out either way:

```text
↑ up 6% vs last time (1958 kg)
```

Below the chart, every session for that exercise is also listed with its
date, total volume, and trend badge — the full detail behind the chart, not
just the picture.

A few things worth knowing:

- **One point per day per exercise.** If you log the same exercise twice in a
  day, both are added together.
- **Two sessions minimum.** An exercise you've only logged once has nothing
  to compare against yet, so it won't appear in the picker until you log it
  again.
- **This is entirely local.** Progress is computed from whatever is in your
  device's history — it doesn't read from or write to the Google Sheet, and
  it updates automatically the moment you save, edit, delete, or restore a
  workout, since it's always derived fresh from the same history those
  actions already keep in sync.
- **Exercise names are matched the same way autocomplete works** —
  case-insensitively, so "Bench Press" and "bench press" are tracked as the
  same exercise.
- **Pages one calendar month at a time.** Months of logging the same
  exercise would otherwise cram the chart and the session list with more
  points than you can read at a glance, so both default to just that
  exercise's most recent month with sessions, and a **‹ / ›** pair above
  the chart steps to the adjacent month — swipe back to compare against
  last month, then forward again to return to today. Switching exercises
  in the dropdown always resets the page to that exercise's own latest
  month, not wherever the previous exercise happened to be. Trend badges
  (Improved / Stable / Declined) are always computed against your full
  history first, so they're correct even for the first session of a month
  whose actual "previous session" falls in the month before.
- **Big totals are compacted.** Once total volume climbs past 1,000, it's
  shown like `34.9K` instead of `34932` — same number, just easier to read
  at a glance. This applies everywhere a total shows up: the chart's axis
  and endpoint label, the summary line, and the session list.

#### Muscle groups (weekly)

Below the per-exercise chart, the Progress section also has a **Muscle
groups** card: which muscle groups you trained in a given week, and how the
load on each compares to the week before. Every exercise's volume (same
reps × weight math as everywhere else) is credited to the muscle group you
picked for it; bars are sorted by load, and each group gets a badge —
**↑ / ↓ %** versus its own load the previous week, **Stable** within ±2%, or
**New** if it wasn't trained the week before. A summary line compares the
week's total load against the previous week's. Exercises with no muscle
group selected are counted under **No group**.

Weeks start on Monday and open on the week of your most recent workout; the
**‹ / ›** arrows step to earlier weeks. The card itself is derived entirely
from your history, so there's nothing extra to sync.

**Workouts you did before muscle groups existed are included too:**

- An exercise with no group of its own is credited to whichever group that
  same exercise name has been given anywhere else (newest workout first,
  then the remembered-exercise list) — so a "Curl" logged without a group
  still counts under Biceps once any other "Curl" has one. Nothing stored is
  changed by this.
- **It reads from your Google Sheet automatically.** There's no import
  button: whenever the app opens signed in (and on every sign-in), it quietly
  pulls in whatever your Sheet has that this device doesn't — workouts,
  body weight entries, and muscle groups missing on workouts already here.
  It's the same additive restore as in Settings, so it never overwrites
  anything already saved on this device (including a muscle group you've
  already set). Because History, Calendar, Progress, Muscle groups,
  Attendance and Body Weight are all drawn from that same data, they all
  fill in together.

### 📅 Attendance Progress

Separate from per-exercise Progress above, Gym Log also tracks how
consistently you're training overall — how many days you went, and how much
total work you did, week to week, month to month, and year to year.

Switch between three views:

- **Weekly** — attendance and total training load for each week, with weeks
  starting on **Monday**
- **Monthly** — the same two numbers rolled up by calendar month
- **Yearly** — the same two numbers rolled up by calendar year

Each view shows two charts sharing the same time periods on their x-axis:

- A **line chart** of total training load (reps × weight, summed across
  every set of every exercise, every day in the period)
- A **bar chart** of days attended, with a dashed reference line at the
  maximum possible days in that period (7 for a week, 28–31 for a month,
  365/366 for a year)

Each period is compared to the one before it and colored the same way as
Progress — improved, stable, or declined — with a plain-language summary:

```text
↑ up 6% load vs last week · up on attendance (5/7 days)
```

Below the charts, every period is also listed with its date range, days
attended, and total load.

A few things worth knowing:

- **Fully independent from per-exercise Progress.** Attendance Progress has
  its own data, its own charts, and its own Google Sheet tabs — it never
  reads or affects exercise-level trend tracking, and vice versa.
- **This is entirely local**, same as Progress — it's derived fresh from
  your device's workout history every time you save, edit, delete, or
  restore a workout.
- **Google Sheets sync** writes Attendance Progress to its own tabs (see
  **Google Sheet Structure** below) so weekly/monthly/yearly history
  survives a restore on another device, same as your workouts.
- **Each view opens on a compact page, not your full history:**
  - **Weekly** shows a fixed page of **4 weeks** at a time, with a
    **‹ / ›** pair above the chart to step to the 4 weeks before or after —
    the range label (e.g. "Jul 19 – Aug 15") always shows exactly what's on
    screen. The right arrow disables itself once you're back at the most
    recent 4 weeks — there's nothing newer to page to.
  - **Monthly** shows a fixed calendar half-year at a time — **Jan–Jun** or
    **Jul–Dec** — with the same **‹ / ›** pair to move a half-year at a
    time. This keeps a chart with up to 12 months of bars from ever showing
    more than 6 at once, and naturally resets to a short page the moment a
    new half starts.
  - **Yearly** shows the last **5 years** with a **Load older years**
    button, since years accumulate slowly enough that a page-by-page
    pager isn't needed.

  For Weekly and Monthly, the right arrow is always disabled once you're
  viewing the page that contains today — you can look back as far as your
  history goes, but not page into the future. Trend badges are always
  computed against the complete, unwindowed history first, so a week's
  Improved/Stable/Declined status is correct even across a month boundary —
  the first week of a new month still compares against the real last week
  of the month before, whether or not that earlier week is on the current
  page.
- **Big totals are compacted** the same way as Progress — `34.9K` instead
  of `34932` — in the chart, the summary line, and every row of the list.

### ⚖️ Body Weight

Separate from your workouts entirely — Gym Log can also track your body
weight over time, at the very bottom of the page.

A **+ Log Weight** button is the only thing shown by default; tap it to
reveal a small date + weight form (Cancel or Save hides it again). Logging
on a date you've already logged updates that entry instead of creating a
duplicate, so there's always at most one weight per day. Reopening the form
on today's date pre-fills whatever you already logged today, so you can
correct it without hunting for the right row below.

The chart, trend summary, and log list are always visible once you have at
least one entry — same visual language as the per-exercise Progress chart
above (a line, a compact plain-language summary, a full log underneath),
with one deliberate difference: **the coloring is neutral.** Progress marks
sessions green/red for improved/declined because more volume is the goal;
body weight doesn't work that way — more or less can both be exactly what
someone wants, so the chart, arrows, and log rows only ever say "up,"
"down," or "stable" (±2%, same threshold as everywhere else in the app),
never implying either direction is good or bad.

Tap the **✕** beside an entry to delete it (you'll be asked to confirm).

A couple of things worth knowing:

- **Fully synced to Google Sheets**, same as workouts and Attendance — every
  log gets written to its own **Body Weight** tab (see **Google Sheet
  Structure** below), and **Restore From Google Sheets** brings any weight
  entries logged on another device into this one. Unlike Weekly/Monthly/
  Yearly Progress (which are purely derived from your workout history),
  body weight is its own independent data, so it's actually read back on
  restore, not just written.
- **Restore never overwrites a local entry.** If you logged a weight for a
  date on this device, that value wins — restore only adds entries for
  dates you don't already have here, same "never touch what's already
  saved" policy workouts follow.
- **Sync reads the tab before writing it**, so weights that are only in the
  Sheet are kept, and rows you typed there yourself are left in place.
- **Each Google account has its own weight log** on a shared device, the same
  as workouts.
- **Independent of your workout weight unit setting** in name only — it
  reads the same kg/lb preference from Settings, so switching units there
  relabels Body Weight too.

### 👋 Your Name

Gym Log can greet you by name — a small personal touch, not an account
system.

The very first time you open the app, the Settings panel opens automatically
and asks:

```text
👋 Welcome! What should we call you?
```

Enter a name once and save it. From then on, it's shown right under the
logo:

```text
Gym·Log
Hi, Bruce Wayne
```

You can change it anytime from **Settings → Your Name**.

A few things worth knowing:

- **Stored locally first.** Your name is saved on the device the moment you
  save it — no sign-in required.
- **Follows your Google account, not the device.** If you're signed in,
  saving or editing your name also writes it to the `Overview` tab of your
  Google Sheet. Signing in on a new device with no local name yet adopts
  whatever's already saved in the Sheet, so your name follows you rather
  than resetting per device.
- **Falls back to your Google account's name** only if the Sheet has no name
  saved yet (e.g. brand new spreadsheet) — after that, the Sheet's value
  takes over as the source of truth.
- **A name already entered on a device is never silently overwritten** by
  sign-in — the auto-adopt only fills in a name when the device doesn't
  have one yet.

### 🔒 Staying Signed In

Once you sign in with Google, you **stay signed in until you tap Sign out
yourself** — there's no timeout. Reloading, closing and reopening the app,
or leaving it for days doesn't sign you out.

Google only hands a browser-only app like this a short-lived (about an
hour) access token — there's no refresh token without a backend server — and
a new one can only be requested from a tap. So:

- **It reconnects by itself on your next button tap** (+, Add Exercise, Save
  and so on), then syncs. A Google window may flash for a moment. Tapping into
  a text field never triggers it, and if an attempt fails it waits two minutes
  before trying again.
- Until that tap you're **still signed in**: Settings may show "Signed in ·
  sync paused", and everything you log is saved on this device.
- **Reconnect sync** in Settings is still there as a manual fallback.

---

## 💾 Can I Use Gym Log Without Signing In?

**Yes.**

Google sign-in is not required for normal local workout logging.

Without signing in, Gym Log uses browser `localStorage`, so you can still:

- Log workouts
- Add exercises
- Record sets, reps, and weight
- Select muscle groups
- Log drop sets and bodyweight exercises
- Use the workout timer, and time individual sets and rest
- Save workout duration
- View history
- Use the calendar
- Edit locally stored workouts
- See progressive-overload trend charts
- See weekly and monthly attendance progress
- Set and edit your display name

### Limitation of local-only mode

Your workout data belongs to that browser/device.

If you clear site data, switch browsers, reset the phone, or lose the device, local-only history can be lost.

Google sign-in adds the cloud backup, sync, and restore layer.

---

## ☁️ Google Sheets Sync

When you sign in with Google, Gym Log can mirror your workout data into a private Google Sheet in your own Google Drive.

```text
Phone / Browser
      |
      |---- localStorage
      |
      |---- Google OAuth
                |
                v
        Google Drive API
        Google Sheets API
                |
                v
          Gym Log Data
          Google Sheet
```

There is no Gym Log backend server.

The browser communicates directly with Google's APIs.

---

## 👤 Separate Data for Every Google Account

Each Google account gets its own private spreadsheet.

```text
User A
   |
   v
User A's Google Drive
   |
   v
Gym Log Data
```

```text
User B
   |
   v
User B's Google Drive
   |
   v
Gym Log Data
```

Two users' workouts do not mix into one Sheet.

The same OAuth Client ID can be used by multiple authorized users, while each signed-in Google account accesses its own Drive and its own Gym Log data.

### Switching accounts on the same device

That same separation holds on-device too, if more than one Google account
signs into Gym Log in the same browser — not just in the Sheet each
account owns.

- **Switching accounts automatically loads that account's data.** Sign
  out of Account A and into Account B, and the app fetches Account B's
  own Sheet and shows it — no confirmation prompt, and Account A's
  workouts are never visible while Account B is signed in.
- **Nothing is ever lost in the switch.** Account A's local data is set
  aside (not deleted) the moment you switch away, and comes right back
  the next time you sign into Account A on that device.
- **Logging locally before your first sign-in still works exactly as
  before.** If you use Gym Log without signing in and then sign in for
  the first time, that local history becomes the new account's history
  (and syncs up to its Sheet) rather than being treated as some other
  account's leftover data.

---

## 📊 Google Sheet Structure

The app creates a spreadsheet named:

```text
Gym Log Data
```

It contains an `Overview` tab, a `Weekly Progress` tab, a `Monthly Progress`
tab, a `Yearly Progress` tab, a `Body Weight` tab, and every workout day
gets its own date tab.

Example:

```text
Gym Log Data

├── Overview
├── Weekly Progress
├── Monthly Progress
├── Yearly Progress
├── Body Weight
├── Rest Day Notes      (appears once you write one)
├── 6 Aug 2026
├── 7 Aug 2026
├── 8 Aug 2026
└── ...
```

The `Overview` tab also holds your display name, in cell `B4` (with the
label `Name` in `A4`, right below the intro text in `A1`/`A2`) — this is
what lets your name follow your account across devices.

Each daily tab holds one row **per set**, not per exercise, so every cell
holds exactly one value:

| Exercise | Set | Reps | Weight (KG) | Set Time | Rest Time | Muscle | Type |
|----------|-----|------|-------------|----------|-----------|--------|------|
| Bench Press | 1 | 12/8/5 | 60/50/40 | 0:32 | - | Chest | |
| Bench Press | 2 | 10 | 65 | 0:28 | 1:35 | Chest | |
| Push Ups | 1 | 20 | - | - | - | Chest | Bodyweight |
| Push Ups | 2 | 15 | 10 | - | - | Chest | Bodyweight |

Reading this table: **Bench Press, Set 1** was a drop set — 12 reps at 60 kg,
dropped to 8 at 50 kg, dropped to 5 at 40 kg (the `/`-joined stages within
that one set's own Reps/Weight cell — a drop set is still one set, just with
continuations). It took 32 seconds. **Set 2** was a plain 10 reps at 65 kg,
with 1 minute 35 seconds of rest beforehand. **Push Ups** is a separate
exercise marked `Bodyweight`, so its first set (no added weight) shows a
plain `-` in Weight.

**Set Time** and **Rest Time** read `-` for a set the timer wasn't used on.
The very first set logged that day always has no Rest Time (nothing to rest
from yet) — every set after does, including the first set of a new exercise,
since rest is tracked continuously through the whole workout, not reset at
each exercise boundary.

Workout duration is stored separately (`Duration` in column J of the tab) so
it can also be restored on another device.

Values are written exactly as typed, so a drop set like `12/10/8` stays text and
is never turned into a date by Sheets. Plain reps and weights are stored as
numbers. Your own tabs, with names that aren't dates, are never rewritten.

### Existing data migrates automatically

Gym Log used to store one row per **exercise**, with every set's reps and
weight packed into the same cell (`"12+10"`, `"60+65"`). Any tab still in
that older format is detected and converted the next time you sign in or
sync — automatically, with no button to press and no data lost:

1. **Detect** — each tab's header is checked; an old-format tab is
   recognized immediately and left alone otherwise.
2. **Read everything** — every row is parsed, including the hidden tags
   that let Edit and Delete find the right rows later.
3. **Rewrite in a staging copy** — the converted, one-row-per-set version
   is written to a temporary tab first and fully verified.
4. **Swap in** — only once that's confirmed complete does the old tab get
   removed and the staging tab renamed into its place.

If a migration is ever interrupted partway (lost connection, closed app),
nothing is corrupted — either the original tab is untouched, or a
retryable staging copy is sitting alongside it. The next sign-in or sync
picks up cleanly from there. Once migrated, a tab is simply a normal
current-format tab — there's no ongoing "legacy mode" to think about, and
your History and Calendar look exactly as they did before migrating:
same exercises, same sets, no duplicates, no missing workouts, just
different cells behind the scenes.

The `Weekly Progress` tab holds one row per week, including the week's date range:

| Week Start | Week End | Days Attended | Total Load |
|------------|----------|----------------|------------|
| 2026-08-02 | 2026-08-08 | 5 | 7200 |

The `Monthly Progress` tab holds one row per calendar month:

| Month | Days Attended | Total Load |
|-------|----------------|------------|
| Aug 2026 | 7 | 9440 |

The `Yearly Progress` tab holds one row per calendar year:

| Year | Days Attended | Total Load |
|------|----------------|------------|
| 2026 | 192 | 721600 |

Unlike the daily workout tabs, these three tabs are derived summaries, not
an append-only log — each sync recomputes them from your full history and
rewrites the tab, so they always reflect the current state rather than
accumulating stale rows. They also always hold your **complete** history —
the paging described under **Attendance Progress** above (4 weeks at a
time, a calendar half-year at a time, 5 years at a time) is a UI
convenience for the app screen only, not a limit on what's synced or
storable.

The `Body Weight` tab holds one row per logged day:

| Date | Weight (KG) |
|------|-------------|
| 2026-08-10 | 75.2 |
| 2026-08-12 | 74.5 |

Unlike the three tabs above, it is merged rather than simply rewritten: each
sync reads it first, adds anything the device is missing, then writes the
combined list (only if something changed). It is also read back on restore,
since body weight isn't derived from anything else the way Weekly/Monthly/Yearly
Progress are. The `Date` column is written as literal text (not a Sheets
date value) specifically so restoring never depends on the spreadsheet's
locale or date-display settings.

---

## 🔄 Duplicate-Safe Sync

Gym Log is designed so that repeatedly pressing Sync does not keep appending the same workout again and again.

The sync behavior is intended to be idempotent:

```text
Workout created
      |
      v
Saved locally
      |
      v
Synced to Google Sheet
      |
      v
Already stored
```

When a workout is edited, its Sheet representation can be safely replaced rather than blindly appended.

The app also tracks workout IDs that were merged into a same-day history record so old IDs do not get resurrected repeatedly during restore.

How sync protects your data:

- Everything is saved on the device **first**; Google is updated afterwards.
- Only one sync runs at a time. Anything saved while one is running is picked up
  by a follow-up run, so it isn't marked **Synced** before it is uploaded.
- At launch it reads from the Sheet before writing to it.
- If Google says "too many requests", it waits and retries. Entries stay
  **Pending** until they upload.
- A new spreadsheet is created only when none exists. A temporary Google error
  never creates a second one.

Limitation: editing the same workout on two devices does not merge the edits.
Use one device at a time.

---

## ♻️ Restore From Google Sheets

Google Sheets also acts as a backup.

If local browser data is lost, sign in with the same Google account and restore your workout history — and body weight log — from its `Gym Log Data` spreadsheet.

```text
Google Sheet
     |
     v
Restore
     |
     v
Local Gym Log history + Body Weight log
```

Restore is designed to avoid adding the same workout — or the same day's weight entry — repeatedly if it already exists locally. Things you deleted are not restored.

---

## 🔐 Google OAuth

Gym Log uses Google OAuth for Google Drive and Google Sheets access.

The app does not receive your Google password.

Authentication is handled by Google, and the browser uses the resulting OAuth access token to communicate directly with Google APIs.

The project is designed around limited access to:

- Files created by the application
- Google Sheets data used by Gym Log
- Basic signed-in account identification

Do not place an OAuth **Client Secret** inside the frontend.

A browser OAuth **Client ID** is expected to be public.

---

## 🛡 Privacy Architecture

Gym Log intentionally has no central application backend.

```text
You
 |
 |---- Local browser storage
 |
 `---- Google APIs
          |
          `---- Your Google Drive
```

Workout data stays either:

1. On your device
2. In your own Google Drive

There is no central Gym Log database collecting every user's workout history.

---

# ⚙️ Self-Hosting Setup

## 1. Create a Google Cloud Project

Open:

https://console.cloud.google.com/

Create a project such as:

```text
Gym Log
```

---

## 2. Enable Google APIs

Go to:

```text
APIs & Services
→ Library
```

Enable:

```text
Google Sheets API
Google Drive API
```

---

## 3. Configure Google Auth

Open:

```text
Google Auth Platform
```

For testing/personal use:

```text
Audience: External
Publishing status: Testing
```

Add the Google accounts that are allowed to use the app under:

```text
Audience
→ Test users
```

Example:

```text
youraccount@gmail.com
friend@gmail.com
anotheraccount@gmail.com
```

Multiple test users can use the same OAuth Client ID.

---

## 4. Create an OAuth Client

Go to:

```text
Google Auth Platform
→ Clients
→ Create Client
```

Choose:

```text
Application type:
Web application
```

---

## 5. Configure the Authorized JavaScript Origin

For GitHub Pages:

```text
https://YOUR_USERNAME.github.io
```

Example:

```text
https://mujahidnadeem6852443.github.io
```

Do not include the repository path in the JavaScript origin.

✅ Correct:

```text
https://mujahidnadeem6852443.github.io
```

❌ Incorrect:

```text
https://mujahidnadeem6852443.github.io/gym-log/
```

The app itself can still live at:

```text
https://mujahidnadeem6852443.github.io/gym-log/
```

---

## 6. Copy the OAuth Client ID

Google will generate a Client ID similar to:

```text
1234567890-xxxxxxxxxxxxxxxx.apps.googleusercontent.com
```

Use that Client ID in the app configuration.

The Client ID is not a password or secret.

Never expose the OAuth Client Secret in your HTML or JavaScript.

---

# 🚀 Deploy With GitHub Pages

```bash
git init
git add .
git commit -m "Initial Gym Log"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/gym-log.git
git push -u origin main
```

Then open:

```text
Repository
→ Settings
→ Pages
```

Choose:

```text
Deploy from branch
```

Then:

```text
main
/root
```

Your app will be published at:

```text
https://YOUR_USERNAME.github.io/gym-log/
```

---

# 🧪 Local Development

Do not rely on opening the HTML directly with `file://` if you want Google OAuth to work.

Serve the app locally:

```bash
python3 -m http.server 8080
```

Then open:

```text
http://localhost:8080
```

For local Google OAuth testing, also add:

```text
http://localhost:8080
```

to your OAuth client's Authorized JavaScript Origins.

---

# 📱 Install as an App

Gym Log can be installed as a PWA.

## iPhone

Open Gym Log in Safari:

```text
Share
→ Add to Home Screen
→ Add
```

## Android

Open Gym Log in Chrome:

```text
⋮
→ Install app
```

or:

```text
Add to Home screen
```

---

# 🩺 Troubleshooting

**The app is stuck on the Gym Log logo.** This used to happen after an update
when your phone briefly held a new page with an old script (GitHub Pages
caches files for 10 minutes). Three things now prevent and recover from it:

- The app's service worker always checks the server for fresh files when
  you're online, so the page and script can't come from different releases.
- A start-up watchdog: if the app hasn't started after ~8 seconds, the logo
  screen shows **Fix and reload**, which clears the app's cached files and
  reloads. It never touches your saved workouts.
- One broken section of saved data can no longer stop the whole app from
  starting.

If you're stuck on an older version of the app, wait up to 10 minutes and
reopen it. Avoid clearing the site's data in your browser settings — that also
deletes anything on the device that hasn't synced to your Sheet yet.

---

# 🧱 Technology Stack

Gym Log intentionally uses a small stack:

```text
HTML
CSS
Vanilla JavaScript
Browser localStorage
Google OAuth
Google Drive API
Google Sheets API
GitHub Pages
PWA
```

There is currently:

```text
No Node.js backend
No Express server
No PostgreSQL
No Firebase database
No AWS infrastructure
No monthly hosting bill
```

---

# 🏗 Architecture

```text
                   ┌────────────────────┐
                   │     Gym Log PWA    │
                   │   HTML / CSS / JS  │
                   └─────────┬──────────┘
                             │
             ┌───────────────┴───────────────┐
             │                               │
             ▼                               ▼
       localStorage                    Google OAuth
             │                               │
             │                         Access Token
             │                               │
             │                     ┌─────────┴─────────┐
             │                     ▼                   ▼
             │               Google Drive       Google Sheets
             │                    API                API
             │                     │                   │
             └─────────────────────┴─────────┬─────────┘
                                             │
                                             ▼
                                      Gym Log Data
                                        Spreadsheet
```

---

# 🎯 Design Goal

Gym Log focuses on one core idea:

> Make logging a workout fast enough that the tracker never gets in the way of the workout.

The current focus is:

- Fast exercise entry
- Reliable local storage
- One history record per day
- Workout calendar with muscle-group indicators
- Session duration, saved independently of exercises
- Progressive-overload trend tracking per exercise
- Weekly and monthly attendance and training-load tracking
- A personal touch (display name) that follows your account
- Drop sets, bodyweight exercises, and per-set/rest timing — each optional
- Staying signed in until you sign out
- Google Sheets backup
- Restore capability
- Duplicate-safe synchronization
- Mobile installation

---

# 🔮 Future Ideas

Already shipped, despite once being on this list: exercise autocomplete,
"last time" values shown while logging, training-volume analytics, exercise
progression charts (see **Progress & Progressive Overload** above), and a
rest timer between sets (see **Per-Set Timing** above).

Possible future improvements still on the table:

- Personal records (heaviest weight, best-rep-at-weight, per exercise)
- Estimated 1RM
- Active progressive-overload suggestions (a target weight/rep goal for your
  next session, not just a trend after the fact)
- Workout templates (e.g. Push / Pull / Legs)
- RPE / RIR tracking
- Per-exercise and per-workout notes

The goal is to add these features without sacrificing the simplicity and speed of the current app.

---

# 💰 Cost

Gym Log can run using free services:

- GitHub Pages
- Google OAuth
- Google Sheets
- Google Drive
- Browser localStorage

For normal personal use, no dedicated server is required.

---

# 👨‍💻 Author

**Mohammad Mujahid Nadeem**

Built as a personal strength-training tracker focused on simplicity, privacy, offline usability, and user-owned data.

Gym Log was originally created by **Mohammad Mujahid Nadeem**.

This project is licensed under the MIT License. If you copy, modify, or
redistribute substantial portions of the project, the original copyright
and license notice must be preserved.

See [LICENSE](LICENSE) for details.

---

## ⭐ Why Gym Log?

Most workout trackers require an account, backend database, subscription, or large mobile application.

Gym Log takes a simpler approach:

```text
Open it.
Log your workout.
Keep your data.
```

Use it locally with no account, or connect Google and keep a private backup in your own Drive.


## 📄 License

This project is licensed under the MIT License.

You are free to use, modify, and distribute Gym Log in accordance with the
terms of the license.
