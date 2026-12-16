# Minimal Mode Implementation Plan

> An idea from Jon Schiavi: a minimal mode for smaller screens, with all of the board's functions and a more
> utilitarian feel. It keeps the chalkboard: Minimal is a layout, and the chalk look stays the default.
> Mockups: [the chalk Minimal](../mockups/2026-12-15-minimal-mode.html) and, for the optional Plain look,
> [docs/superpowers/mockups/2026-12-15-plain-mode.html](../mockups/2026-12-15-plain-mode.html).

**Goal:** Any screen can pick **Minimal** instead of the full board (⚙️ Settings → 🖥️ This screen, or the admin
console for a wall). Minimal shows the same calendar, chores, jars, meals, lists, ✍️ Write in and settings,
arranged to read at a glance on a small screen, **on the same slate, in the board's chalk letters and colors**
(it follows 🎨 Board style, so a font or color picked there shows here too). Drawings, stickers, the border, the
slideshow's photos and the Notes column are set aside on that screen, never deleted. A second, separate choice,
**Look: Same as the board | Plain**, keeps Plain (system letters and flat colors) as an option for anyone who
wants it; the default is the same look as the main board. **Jon's screen is a small tablet** (an iPad mini, a Fire HD 8), so that's the layout to get right
first: standing up, the whole month on top with today and tomorrow, the chores and the meal plan underneath;
sideways, the month with a Today column at the right. On a phone, the calendar opens as a list of the days ahead
(List | Month), and Minimal can turn on by itself there.

**Architecture:** One new per-screen setting, `minimal`, through `screenSetting` (server/favorites.ts), so a
screen sets its own and the console sets anyone's. On the screen, `useMinimal()` (web/src/lib/minimal.ts) settles
it (the setting, or "auto" and the screen's width) and puts `data-minimal` (and `data-plain="light|dark"` when the
Plain look is picked) on `<html>`. The layout is CSS over the existing pieces (web/src/ui/minimal.css), plus a
Plain sheet (web/src/ui/plain.css); no component draws itself twice. New React: the Today/Tomorrow, chores and
meals panel under the month (or beside it, sideways), and the phone's **List** (web/src/board/Agenda.tsx).

**Tech Stack:** Node TS, Express 5, node:sqlite kv, React/Vite, node:test, Playwright.

## Global Constraints
- `minimal` value: `{ layout: 'full' | 'minimal' | 'auto', look: 'board' | 'plain', colors: 'light' | 'dark' |
  'system', start: 'list' | 'month' }`; null is `{ layout: 'auto', look: 'board', colors: 'system', start: 'list' }`.
  `colors` only matters for Plain. "auto" is Minimal on a phone (below 600 px wide), the full board on anything
  bigger: a family's ordinary tablet standing up is about as wide as a small one, and must not change by surprise.
  A small tablet goes Minimal when it's picked for it (once, in ⚙️ Settings). A wall (no one signed in) is never
  "auto".
- The default look is the main board's own: Minimal uses the same slate, fonts and colors (🎨 Board style) and
  the cork bar, so a change to the board's style shows on the small screen too. Plain is only ever chosen, never automatic.
- Set aside in Minimal, never changed: art, stickers, the border, photos in the slideshow and the Notes column.
  Saving anything in Minimal must never touch them.
- Every action stays reachable: + Add, ✍️ Write in, a day's events, chores, jars, meals, lists, ⚙️ Settings,
  the ☰ menu. Minimal is a layout, not a smaller app.
- Readability: text 4.5:1 against its background in both looks (the existing HardToRead check), tap targets
  at least 44 px on a phone.
- The wall's download stays under its budget: the Minimal panel, the List and the Plain CSS come only to a screen
  that uses them (`later()`), checked by test/e2e/speed.spec.ts.
- Spanish for every new word (shared/i18n-es.ts); the family's own names keep translate="no".

## Tasks
- [x] **Setting:** `screenSetting('minimal', …)` with its check; the kv's doc in the file header; a smoke test for
  good and bad values and the console's `/api/devices/minimal`.
- [x] **useMinimal():** the setting plus the width (`matchMedia('(max-width: 599px)')`) and, for Plain, the
  system's dark mode; `<html data-minimal data-plain>`; a unit test for "auto" at 390 px, 744 px and 1024 px, and a
  wall never auto.
- [x] **minimal.css (chalk):** hide `.art`, stickers, the border, photos and the Notes column under
  `html[data-minimal]`; the month title in the board's script, small, at the top left; events in the person's chalk
  color with the time dimmer; all-day events underlined in their color; today circled in pink.
- [x] **A small tablet standing up (744 × 1133), first:** the month on top (about half the height), today and
  tomorrow underneath on the left (trash day as a tag), the chores to check off and the meal plan on the right;
  ✍️ Write in and + Add event at the bottom right, the cork bar below.
- [x] **Sideways (1133 × 744) and small displays:** the month, with a Today column at the right (the clock, today's
  events, chores to check off, the meal plan) in place of the Notes column.
- [x] **The phone's List** (Agenda.tsx): today and the next 14 days that have something, each day with trash day
  and "Chores 3/5"; tap an event to change it; + and ✍️ Write in at the bottom right. List | Month switch.
- [x] **plain.css (optional look):** system font, flat background, thin lines, events as a dot in the person's
  color, Plain light and Plain dark.
- [x] **⚙️ Settings → 🖥️ This screen:** Layout (🖼️ Full board | ▤ Minimal), Look (🖍️ Same as the board, the default | ▭ Plain, and
  Plain's colors), On a phone (Minimal by itself | Never), a phone's start. The admin console's 📺 Screens line
  gets the same for a wall.
- [x] **Tests:** a browser test at 744 × 1133 with Minimal picked (slate and chalk font kept, no art on the page,
  the month and today underneath, a chore checked, an event added), the same with Plain, 390 × 844 (auto Minimal,
  the List, switch to Month, tap a day), 744 × 1133 not picked (still the full board) and 1133 × 744 (the Today
  column); the languages test; the speed budget.
- [x] **Docs:** the user guide's This screen section, CHANGELOG ("an idea from Jon Schiavi"), file headers.

Built as planned, with two simplifications: the panel's text comes from the board's own style sheet
(lib/minimal.ts, board/minimal.css, board/MinimalPanel.tsx), and on a phone the panel is under the month
(Month) or replaced by the List. Not done: trash day as a tag on Today (it's on the day in the month).

## Open questions for Jon
1. ~~Which screen?~~ A small tablet (answered).
2. ~~Lose the chalkboard?~~ No: Minimal keeps the chalk by default, Plain is an option (answered).
3. Decorations set aside in Minimal (the plan), or a few shown small?
