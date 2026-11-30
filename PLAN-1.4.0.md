# 1.4.0 plan — Kids & family

The working plan for 1.4.0. The ideas are in [ROADMAP.md](ROADMAP.md) (Kids & family). Same rules as 1.3.0:
nothing changes after an update unless someone turns it on, everything a screen sends is checked on the server,
and each feature comes with Spanish words, a test, the user guide and the changelog.

## Already there before 1.4.0
- **"How many sleeps"**: a kid's tablet counts down in sleeps, big, with a paper chain (1.1.0).
- **Birthdays**: a cake and a countdown to every one (0.16.0). Big-day mode builds on them.

## What 1.4.0 holds, in order
1. **Routines and picture chores.** A daily chore can belong to the *morning* or *bedtime* routine, have a time
   ("7:15") and a picture from ⭐ Pictures. A kid's tablet shows a routine as steps in order, the next one big,
   with its picture, so a kid who can't read yet can follow it. Kept in the chores table (new columns), so
   ticking, resetting each day and the kid-only rule all work as they do for chores.
2. **Jars that fill themselves.** A jar can belong to a person. Each chore they finish puts a piece in; a whole
   routine finished puts one in too. Undoing takes it back out. **Streaks**: each day a routine is finished is
   kept, and the kid's tablet shows "5 mornings in a row ⭐".
3. **My day**: a kid's own page, extra large: today's events that are theirs (their name in the title, or a
   calendar named for them), their routine, and the next countdown in sleeps.
4. **Countdowns between activities**: a timer can count to a clock time ("until we leave at 8:15"), drawn as
   a shrinking chalk ring; the kid's tablet shows the running ones.
5. **Big-day mode**: on a birthday (and any event starred for it) the board shows a border, the name big,
   confetti (not with reduced motion) and a "🎂 Today" card in Notes.
6. **Chalk notes from a phone**: a phone writes or draws a note; the wall shows it, and it's wiped after a day.
7. **Firefox and WebKit in CI** (moved from 1.3.1): GitHub's runners install them; this container can't.

## Decisions
- An event is a kid's when their name is a word in its title or its calendar is named for them. Calendars
  have no owner of their own, so this is the honest way to know without asking for more setup.
- A shared chore for several people puts its piece in the jar of whoever ticked it on their own tablet; on a
  family screen, only when the chore is for one person (or "each their own").
- Streaks count days the routine was *finished*; today not done yet doesn't break the streak until tomorrow.

## Progress
- **2026-11-28: routines and picture chores, jars that fill themselves, streaks** (1 and 2). Database step 2
  (`server/migrations.ts`) adds the chores' routine, time and picture, a jar's owner and `routine_days`.
  `server/chores.ts` gives a piece to the person's jar when a chore or whole routine is finished (and takes
  it back on undo); `web/src/pages/Routines.tsx` shows the steps. The jar editor picks whose jar it is.
  Tested: `test/lists.test.ts` (rewards, streaks), `chores-jars-meals.spec.ts` (a kid's routine, the editor).
- **2026-11-28: 🌟 My day** (3). `web/src/pages/MyDay.tsx`; `/api/upnext?today=1` gives all of today's events
  with their calendar's name. Also fixed: `/albums` (1.3.0) was served with the looser security rules, as the
  list of pages in `server/access/access.ts` had drifted; `test/smoke.test.ts` now checks every page in
  `APP_PAGES`. Tested: `chores-jars-meals.spec.ts` (a kid's own events, another kid's not; a tablet picks).
- **2026-11-28: countdowns between activities** (4). `web/src/ui/TimerRing.tsx`: the ring, and the running
  timers on a kid's tablet (Chores and My day). **+ Timer → Until a time** works out the minutes on the
  screen, so the server's timers didn't change. Tested: `app-pages.spec.ts` (until a time, a kid's tablet).
- **2026-11-28: big days** (5). `/api/bigday` (`server/calendar/routes.ts`, with `bigName()` for the name in a
  birthday's title), `web/src/board/BigDay.tsx` (the border, confetti) and the Notes heading. A setting in
  Birthdays, off by default. The person's photos are left for the photos work (ROADMAP 1.5.0 already lists
  "big-day mode uses the person's Immich photos"). The Notes heading is the name, rather than a page of its
  own, so the column keeps its room. Also fixed: removing a starred event left its countdown (and so a big
  day) behind. Tested: `test/lists.test.ts`, `countdowns.spec.ts`.
- **2026-11-28: chalk notes from a phone** (6). `server/chalknotes.ts` (database step 3: `chalk_notes`),
  `web/src/pages/Note.tsx` (/note: write or draw), `web/src/ui/NoteArt.tsx` (the newest at the top of the Notes
  column; it leaves by itself when its day is up). A drawing is kept as strokes, checked on the server (size,
  points on the board, chalk colors only). Family screens and signed-in people send them; the wall and kids'
  tablets only show them. Tested: `test/lists.test.ts`, `app-pages.spec.ts`.
- **2026-11-29: after a first look** (Josh): the paper chain under a kid's countdown is a festive garland now
  (lights for Christmas, eggs for Easter, pumpkins, hearts, balloons for a birthday, flags otherwise:
  `garlandOf()` in `web/src/board/Countdown.tsx`), and the chore picture picker keeps to one style (Colorful:
  Fluent's flat emoji, or Chalk: the chalk drawings), using the set of each look that `/api/clip/search` now
  sends. Seen in screenshots; `countdowns.spec.ts` checks the garland's kind.
- **Known:** in the whole browser suite, `screens.spec.ts` (the wall's tapped day) once found the overnight
  slideshow over the wall, left on by an earlier test on the same board; it passes on its own (3 of 3) and CI
  retries once. Worth isolating.
- **2026-11-30: the screen off through FreeKiosk or Home Assistant** (from the 1.3.1 list). `server/screenpower.ts`:
  the admin console sets each screen's way (a Home Assistant entity in the Home Assistant app, or a FreeKiosk
  address on the home network and its key, kept encrypted); the screen only says when its night starts and ends
  (`POST /api/screen/power`, with when it ends), and the board turns it on again by itself then, in case the
  page is paused with the screen off. Tested: `test/screenpower.test.ts` (a stand-in following FreeKiosk's
  docs/rest-api.md), `test/homeassistant.test.ts` (the mock), and `homeassistant.spec.ts` against the real
  Home Assistant in CI (`input_boolean.board_screen`). A real FreeKiosk tablet is still to try.
- **2026-11-30: Firefox and WebKit in CI, first run:** Firefox 133 passed, 4 failed. Fixed: drawing a chalk note
  (Firefox can refuse the pointer capture), and the slow-screen test is Chromium-only (CDP). Still to look at in
  Firefox: pinning with a long press (More), the console's photo thumbnails (no width), and a board that didn't
  start in time once. WebKit: 135 passed, 2 failed (the slow-screen test, now Chromium-only, and the slideshow's
  swipe: the page closed mid-swipe, still to look at); Spanish was flaky because WebKit reports requests cut
  short by going to another page as errors, which the tests now leave out.
- **2026-11-30: every browser test passes in Chromium, Firefox and WebKit.** With `cdn.playwright.dev` allowed
  in this session's environment, Firefox and WebKit ran here too. The causes: the test phone's `isMobile`, which
  Firefox doesn't have, stopped the mouse sending pointer events there (so drawing and the long press "failed");
  the mock album's photo was an arithmetic-coded JPEG, which Firefox and Safari don't decode; and in WebKit a
  swipe over the slideshow started dragging the photo, which crashed the page (a real bug for Safari:
  `-webkit-user-drag: none` in `slides.css`). Firefox's link drag also cancelled a long press on a menu tile
  (real: tiles aren't draggable now). The Firefox and WebKit job in CI is required now.
- **2026-11-30: CodeRabbit's review of #52** (20 items). Fixed: undoing a shared chore takes the piece from
  whoever got it (a check-off keeps `credit`); a jar save keeps pieces added while it was open; too big a drawing
  is refused, not cut short; the screen's wake keeps its target, tries again if the tablet can't be reached, and
  one screen's off and on go in turn; a timer starts from a fresh clock (also Go on and Again); big-day confetti
  has its own class (it was changing the countdown's), and comes at 6 for a big day found before then; when the
  night ends is stepped on the clock itself (the night the clocks go back); an old picture search's late answer is
  ignored; My day forgets a kid taken off the list; a chalk note can't change while it's being sent, and the
  phone's list lets old notes go too; routine steps show "1 of 3"; today's events keep each calendar's own; only
  pinnable menu tiles don't drag; CHROMIUM_PATH only for Chromium; the roadmap says what's left for screen off.
  Left as it is: taking back a piece that a full jar (200) never got: a jar's goal is at most 100.
- **2026-11-30: Colby Way's v1-Cleanup, merged in (his commits keep his name).** Quick buttons beside the ☰ in a
  corner (up to 6, replacing the single ✏️ checkbox; a screen that had ✏️ keeps it), 📍 Back to today, ⚙️ Settings
  and ⛶ Full screen for those and the Notes column's row, and the holiday border on a taller board. Touched up
  here: Prettier, a byte-order mark at the start of Month.tsx, ⛶ when the browser says no, ⚙️ opening the Settings
  card as the menu does, the server still refusing a `draw` that isn't true or false, Spanish, headers. Tested:
  `household.test.ts` (the quick buttons), `menu-drawer.spec.ts` (📍 back to this month, ⚙️, ⛶, the row of 4).
