# Setup Sheet — Race Weekend Tracker

Weekend/session scheduling, live countdowns, a car prep checklist, an engineering
notes feed, and session history — shared in real time between Admin, Engineering,
and the Car account, backed by Supabase.

## 1. Create the Supabase project

1. Go to [supabase.com](https://supabase.com), sign up (free tier is plenty for this), **New project**.
2. Once it's provisioned, open **SQL Editor** → **New query**, paste in the entire contents of `supabase/schema.sql`, and run it. This creates all five tables and their security policies.
3. Go to **Authentication → Providers** and make sure **Email** is enabled — that covers standard email/password sign-in, no extra provider setup needed.
4. Go to **Authentication → URL Configuration** and set the **Site URL** to wherever you'll host the app (you'll have this once you deploy in step 4 — you can come back and update it).
5. Go to **Project Settings → API**. You'll need the **Project URL** and the **anon public** key for the next step.

## 2. Run it locally

```bash
cp .env.example .env
# edit .env, paste in your Project URL and anon key from step 1.5

npm install
npm run dev
```

Open the local URL it gives you. Sign in with your email — you'll land on an
"Awaiting a role" screen. Click **"No admin yet — claim Admin for myself"** to
give your account the Admin role (this only works because the profiles table is
currently empty; after that, an Admin adds everyone else — see step 5).

## 3. Push to GitHub

```bash
git init
git add .
git commit -m "Initial commit"
gh repo create racetracker --private --source=. --push
# or create the repo on github.com and follow its "push an existing repo" instructions
```

`.env` is already in `.gitignore` — your Supabase keys won't get committed. That's
fine even if they did leak, since the anon key is meant to be public, but no need
to expose it unnecessarily.

## 4. Deploy (Vercel)

1. Go to [vercel.com](https://vercel.com), **New Project**, import your GitHub repo.
2. It should auto-detect Vite. Before deploying, add the two environment variables
   from your `.env` (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`) under
   **Settings → Environment Variables**.
3. Deploy. You'll get a real `https://your-app.vercel.app` URL — this works from
   any phone or computer with a browser, no install needed. Every future
   `git push` auto-redeploys.
4. Go back to Supabase **Authentication → URL Configuration** and update the
   **Site URL** (and add a **Redirect URL**) to your real Vercel URL, so any confirmation
   links point to the right place.

For a garage/timing-stand display you want permanently on the Car account and
full-screen, add the page to the device's home screen (Safari/Chrome "Add to
Home Screen") — it'll open without browser chrome, closer to a kiosk.

## 5. Add your team

Everyone creates their own account once (email + password, via "New here?
Create an account" on the sign-in screen) — that creates their Supabase Auth
account, but they'll sit on "Awaiting a role" until you assign one. As Admin,
go to Supabase **Table Editor → profiles**, find their row, and set `role` to
`admin`, `engineering`, or `car`. They'll see the right screens next time they
sign in.

By default Supabase requires confirming your email address once when you
first create an account (a single confirmation email, not a magic link every
time) — that still needs the custom SMTP setup covered above to actually
arrive reliably. If you'd rather skip email confirmation entirely for a small
trusted team, go to Supabase **Authentication → Providers → Email** and turn
off **Confirm email** — accounts become usable immediately on sign-up, no
email step at all. Trade-off: anyone could then create an account under an
email address they don't actually own, so only do this if you're comfortable
relying on the `profiles` role-assignment step as your actual gatekeeper.

There's no "forgot password" screen built in yet — if that comes up, let me
know and I'll add it.

## 6. Connect the weather station

Once the trackside Arduino/GSM build (see `arduino/weather_station.ino`) is
posting readings, they land in the `sensor_readings` table and show up over
Supabase Realtime like everything else. Fill in your Supabase project ref and
anon key in the sketch before uploading — read the comment block at the top of
that file, it flags an important caveat about SIM800L vs HTTPS.

## Multiple cars

Admin has a new **Cars** tab — add each car's name and a colour. That colour is
what tints its zone on the Car Prep page: every checklist item is a button
split into one zone per car (left-to-right in the order cars were added), each
tinted with that car's colour until it's checked off, then that zone turns
green. So at a glance you can see which colour (car) still needs doing.

When scheduling a session, you can tick which cars it applies to (defaults to
all cars) — the Car Prep page only shows zones for the cars relevant to
whichever session is selected.

## Setup Sheet

A new **Setup Sheet** tab (Admin + Engineering) mirrors your paper sheet:
driver, tyre pressures (cold and hot, all four corners), front/rear camber,
toe, ride height, droop, spring rates, shock bump/rebound, roll spring
colour and shims. Pick a session and a car at the top — one sheet is saved
per car per session, so multi-car weekends don't overwrite each other.

Track conditions (track temp, air temp, humidity, pressure, wind) sit above
the mechanical fields, pulled from the same weather fields already on the
session. Hit **"Pull from weather station"** to copy in whatever the
Arduino's most recent `sensor_readings` row says — no retyping numbers off
a screen.

**Already ran the database setup before?** Don't re-run all of `schema.sql` —
it'll error on policies that already exist. Just run
`supabase/migration_setup_sheets.sql` instead, which only adds the new
`setup_sheets` table. New projects can ignore this and just use the full
`schema.sql`, which already includes it.

## Car account: hot tyre pressures only

The Car account doesn't get the Setup Sheet tab — camber, toe, springs, etc.
stay Admin/Engineering-only. But hot tyre pressures are logged trackside, so
there's a narrow exception: a "Hot Tyre Pressures" section at the bottom of
the Car Prep page, one card per car, four corners each. Saving it doesn't go
through the normal setup sheet write path — it calls a dedicated Postgres
function (`set_hot_tyre_pressure`) that only ever touches that one field, no
matter what. Even if the Car role were compromised or a bug sent bad data,
there's no path from that button to anything else on the setup sheet.

**Already ran the earlier migrations?** Run `supabase/migration_hot_tyres.sql`
to add this function. New projects: it's already included in `schema.sql`.

## Engineering tab removed

The standalone Engineering tab (free-text notes with a resolve/unresolve
workflow) is gone — the Setup Sheet's own **Notes** field covers that now,
and it's scoped to the actual session and car instead of floating separately.
The `engineering_notes` table is untouched in the database if you ever want
it back, the app just no longer reads from it.

One knock-on effect: the 20-minute flashing alert on the Car account used to
fire when an unresolved engineering note existed. It's now re-targeted at the
**"Setup Changes Made"** prep checkbox instead (already one of the five prep
items) — if a session is under 20 minutes out and that box isn't ticked yet
for a relevant car, the screen flashes, same as before, just driven by
something that already lives on the prep checklist rather than a separate
table.

**Engineering doesn't see the Schedule tab at all** — they get what they need
from the Timer tab instead. They do get a **view-only Car Prep** page (same
checklist the Car account sees, colours and all, but the toggle buttons are
disabled — only the Car account can actually check things off).

Worth knowing: these role boundaries (Schedule hidden from Engineering, Prep
view-only for Engineering) are enforced in the interface, not in the
database's Row Level Security — see the note on `sessions` write access
below. Fine for a small trusted team; flag it if you want this locked down
harder at the database level.

## Setup Sheet: carries forward automatically, no more Driver field

- Removed the **Driver** field from the Setup Sheet — the car dropdown at the
  top already identifies which car (and by extension driver) the sheet is for.
- Opening a session + car combo that doesn't have a sheet yet no longer
  starts blank — it looks for the most recent previous session's sheet for
  that same car and carries every mechanical field forward automatically
  (camber, toe, springs, ride heights, etc.). **Tyre pressures (cold and hot)
  always start blank**, regardless, since those should be measured fresh
  each session, not copied from last time. A small banner shows when values
  have been carried forward so it's obvious at a glance.

## Save button feedback

The Save button on the Setup Sheet wasn't giving you any acknowledgment —
it likely *was* saving correctly (the form just silently reloads the same
values it already had, since nothing visibly changes), but with zero
feedback that's indistinguishable from doing nothing. Fixed: it now shows
"Saving…", then "Saved" with a checkmark, or a red error message if the
write actually failed (e.g. a permissions issue) — so you'll always know
which happened.

## Pitstops

A setup sheet is no longer "one per car per session" — a car can now have
several **pitstops** within one session (handy for practice, where you might
make 5+ rounds of changes chasing a setup). Each pitstop is its own snapshot:
- A row of numbered pitstop buttons sits above the form — click one to view
  it, or **"New Pitstop"** to start the next one.
- Everything except tyre pressures carries forward from the previous pitstop
  automatically (or from the last pitstop of the previous session, if this
  is pitstop 1 of a new session). Tyre pressures always start blank.
- An **"All Pitstops This Session"** list at the bottom shows every pitstop
  for the selected car with its note and timestamp — click one to jump back
  to it. So for a session with 5 stops, you can see exactly what changed at
  each one.
- The **Notes** field is specifically "what changed this pitstop" — see below
  for where that surfaces.

## Notes now show on the Car account, linked to "Setup Changes Made"

Whatever you write in a pitstop's Notes field shows up automatically on the
Car account's **Timer** and **Prep** pages (and the 30-second idle overlay)
as a callout, per car. It stays visible until someone on the Car account
ticks **"Setup Changes Made"** in the prep checklist — at which point it's
considered acknowledged and fades out. If a new pitstop with a note gets
logged afterward, that checkbox automatically resets to unticked, so a new
round of changes always needs fresh acknowledgment.

The 20-minute flashing alert is tied to this same signal: if the next
session is under 20 minutes away and there's a note that hasn't been
acknowledged yet, it flashes red — on the banner, the Timer page, the Prep
page, and the idle overlay.

**To deploy this:** run `supabase/migration_pitstops.sql` if you've already
set the database up before. New projects: it's already in `schema.sql`.

## Session length: laps and duration

Sessions now have an optional **Laps** field alongside Duration when
scheduling — some sessions are lap-limited rather than time-limited (or
both, e.g. "20 laps or 25 minutes, whichever's first"). Leave it blank if
it doesn't apply. Wherever a session shows up — the Schedule list, the
Timer page, and the Car account's idle overlay — it now displays session
length (e.g. "30 min", "20 laps", or "30 min · 20 laps") alongside the
countdown.

**To deploy:** run `supabase/migration_laps.sql` if you've already set the
database up before. New projects: it's already in `schema.sql`.

## Tyre tracking (barcode scanning)

A new **Tyres** tab (Admin, Engineering, Car — all three, since tyres get
physically handled by whoever's trackside) lets you scan a tyre's barcode
with the phone's camera and log it:

- **First time scanning a barcode:** prompts for which car it belongs to
  (pulled from your Cars list) and its starting corner (LF/RF/LR/RR) — an
  optional "Set" label too, if you want to group tyres bought/fitted together
  (e.g. "Set A"). This registers the tyre.
- **Scanning a barcode you've already registered:** prompts for its corner
  now (in case it's been rotated) and optionally which session it's going on
  — this logs a new entry without losing the tyre's history.
- **The Tyre Log table** shows every tyre with its car, current corner, set,
  a running "life" count (how many times it's been logged in use), and
  status. Click a row to expand its full history — every registration,
  fitment, and rotation, with timestamps.
- Retire a tyre from the table when it's done, without deleting its history.

**Browser camera access needs HTTPS** — this works fine once deployed on
Vercel (which is HTTPS by default), but won't prompt for camera permission
on a plain `http://` connection, so don't expect it to work if you're
testing on `localhost` over plain HTTP with certain browsers (some allow
`localhost` as an exception, some don't).

**To deploy:** run `supabase/migration_tyres.sql` if you've already set the
database up before. New projects: it's already in `schema.sql`. Also run
`npm install` again locally since this adds a new dependency
(`@zxing/browser`, the barcode-reading library) — Vercel will pick it up
automatically on its next build from `package.json`, no action needed there.

**Update:** re-scanning an existing tyre now also lets you reassign it to a
**different car**, not just a different corner — useful if a tyre gets
shuffled between cars. Both are just fields in the same prompt; leave the
car dropdown as-is if you're only rotating corners.

## Setup Sheet: laps completed + fastest time

Each pitstop now has a **Stint Result** section — Laps Completed and
Fastest Time — sitting under the tyre pressure grids. Unlike the mechanical
fields, these don't carry forward to the next pitstop (they describe what
actually happened on that specific stint, not a repeat of last time), so
they always start blank on a new pitstop, same treatment as tyre pressures.
They show up in the "All Pitstops This Session" list too, so you can scan
down a session and see lap counts/times alongside what changed at each stop.

**To deploy this update:** run `supabase/migration_laps_fastest_time.sql`
if you've already set the database up before. New projects: already in
`schema.sql`.

## Barcode scanning fix: format detection

Code 39 and Code 128 weren't reading — genuine bug, not something wrong on
your end. The scanner was left with no explicit list of barcode formats to
look for, and the underlying library isn't reliable at 1D formats like
those without one. Fixed: it now explicitly scans for Code 128, Code 39,
Code 93, EAN-13/8, UPC-A/E, ITF, Codabar, and QR — covering pretty much
anything you'd find printed on a tyre or part label. Also turned on
"try harder" mode, which spends a little more time per frame for better
accuracy on trickier scans (worn labels, bad angles) at a small speed cost.

## Tyre lookup

Scanning a tyre that's already registered no longer jumps straight into the
edit form — it shows a **lookup card** first: who it belongs to, current
corner, when it was first scanned, its set, sessions used, laps used, and
how many times it's been logged in total. A "Log Rotation / Use" button on
that card takes you into the edit flow if you actually want to change
something; otherwise just close it.

Laps used is a best-effort figure — it's pulled from the Setup Sheet's Laps
Completed field for whichever sessions the tyre's been logged against, on
whatever car it's *currently* assigned to. If a tyre's been reassigned
between cars partway through its life, the laps figure won't perfectly
split out which car it earned which laps on — flag it if that precision
matters and I'll build proper per-car-at-the-time tracking.

## Barcode scanner fix: camera flashing/restarting

If the camera kept flashing on and off roughly every second while scanning
— genuine bug. The app has a live countdown ticking in the background,
which was causing the whole page to re-render regularly, and the scanner
was mistakenly treating each of those re-renders as "the setup changed,"
tearing the camera down and restarting it each time. Fixed: the camera now
starts once when you open the scanner and just keeps running, completely
unaffected by anything else on the page re-rendering around it.

## Barcode scanner fix: repeated camera permission prompts

If accepting the camera permission kept re-triggering the same prompt —
the scanner was letting the barcode library manage camera access
internally, which some mobile browsers don't handle cleanly (repeatedly
re-requesting access, or not fully releasing the camera between scans).
Fixed: the app now requests the camera itself, exactly once, and
explicitly releases it (stops every track) every time the scanner closes,
rather than relying on the library to manage that lifecycle.

Mobile camera permission handling varies a fair bit between browsers, so
if this specific symptom persists on your device after redeploying, let me
know which browser/phone you're testing on — that narrows down what's
actually happening a lot faster than guessing blind.

## Setup Sheet: defaults to upcoming, Engineering scoped to current weekend

The Setup Sheet now defaults to the **upcoming session** for everyone,
instead of whichever session happened to sort first. For Engineering
specifically, the session dropdown only lists sessions from the **current
weekend** (whichever weekend the next session belongs to) — reviewing a
past weekend's setups now happens through History instead. Admin's dropdown
is unchanged (full list, every weekend).

## Hot tyre pressure save — likely fix for silent failures

If mechanics were confident they hit Save on hot tyre pressures but it
never showed up on the Setup Sheet — found a real bug that matches this
exactly: the button gave no feedback either way, so a failed save (e.g. a
dropped connection trackside) looked identical to a successful one. It's
now got the same Saving/Saved/error states as the rest of the app, so a
failure will actually show a red error message instead of silently doing
nothing. If it keeps happening after this, it points to a genuine
connectivity issue at the track rather than the app itself, and might be
worth a "retry when back online" queue — let me know if that comes up.

## Cold tyre pressures on Car Prep (view-only)

Added a **Cold Tyre Pressures** section to the Car Prep page — read-only,
sourced straight from whatever Engineering set on the Setup Sheet, sitting
above the editable Hot Tyre Pressures section. Mechanics can see the
reference numbers without being able to change them.

## What's intentionally simple right now

- **Session `update` access** is shared across all three roles rather than
  locked to specific columns (Admin edits the schedule, Engineering edits
  environmental data, Car toggles the prep checklist — all via the same table).
  For a small trusted team this is fine; if you want it properly enforced later
  (e.g. Car literally cannot touch the schedule fields even via a bug), that
  needs a Postgres function per action instead of direct table writes. Say the
  word and I'll add that layer.
- **No password reset / "forgot password" flow yet** — Supabase supports it
  (`resetPasswordForEmail`), it's just not wired into the UI. Say the word and
  I'll add a reset screen.
