# Plain Mode Implementation Plan

> An idea from Jon Schiavi: a minimal mode for smaller screens. All of the board's functions, with a plainer,
> utilitarian look. Mockup: [docs/superpowers/mockups/2026-12-15-plain-mode.html](../mockups/2026-12-15-plain-mode.html).

**Goal:** Any screen can pick **Plain** instead of the chalkboard (⚙️ Settings → 🖥️ This screen, or the admin
console for a wall). Plain shows the same calendar, chores, jars, meals, lists, ✍️ Write in and settings in clean
system letters, flat colors and thin lines. Drawings, stickers, the border and the slideshow's photos are hidden
there, never deleted: the chalkboard screens still have them. **Jon's screen is a small tablet** (an iPad mini, a
Fire HD 8), so that's the layout to get right first: standing up, the whole month on top with today and tomorrow,
the chores and the meal plan underneath; sideways, the month with a Today column at the right. On a phone, the
calendar opens as a list of the days ahead (List | Month), and Plain can turn on by itself there.

**Architecture:** One new per-screen setting, `plain`, through `screenSetting` (server/favorites.ts), so a screen
sets its own and the console sets anyone's. On the screen, `usePlain()` (web/src/lib/plain.ts) settles it (the
setting, or "auto" and the screen's width) and puts `data-plain="light|dark"` on `<html>`. The look is CSS only
(web/src/ui/plain.css), the way `data-look` already restyles the cards: no component draws itself twice. Two new
pieces of React: the phone's **List** (web/src/board/Agenda.tsx) and a plain **Today** column for a wide screen.

**Tech Stack:** Node TS, Express 5, node:sqlite kv, React/Vite, node:test, Playwright.

## Global Constraints
- `plain` value: `{ on: 'yes' | 'no' | 'auto', colors: 'light' | 'dark' | 'system', start: 'list' | 'month' }`;
  null is `{ on: 'auto', colors: 'system', start: 'list' }`. "auto" is Plain on a phone (below 600 px wide), the
  chalkboard on anything bigger: a family's ordinary tablet standing up is about as wide as a small one, and must
  not turn Plain by surprise. A small tablet goes Plain when it's picked for it (once, in ⚙️ Settings).
  A wall (no one signed in) is never "auto": a wall only goes Plain when it's picked for it.
- Hidden in Plain, never changed: art, stickers, the border, the month title's lettering (the title is plain text),
  photos in the slideshow and the Notes column. Saving anything in Plain must never touch them.
- Every action stays reachable: + Add, ✍️ Write in, a day's events, chores, jars, meals, lists, ⚙️ Settings,
  the ☰ menu. Plain is a look, not a smaller app.
- Readability: text 4.5:1 against its background in both colors (the existing HardToRead check), tap targets
  at least 44 px on a phone.
- The wall's download stays under its budget: the List and the plain CSS come only to a screen that's Plain
  (`later()`), checked by test/e2e/speed.spec.ts.
- Spanish for every new word (shared/i18n-es.ts); the family's own names keep translate="no".

## Tasks
- [ ] **Setting:** `screenSetting('plain', …)` with its check; the kv's doc in the file header; a smoke test for
  good and bad values and the console's `/api/devices/plain`.
- [ ] **usePlain():** the setting plus the width (`matchMedia('(max-width: 599px)')`) and the system's dark mode;
  `<html data-plain>`; a unit test for "auto" at 390 px, 744 px and 1024 px, and a wall never auto.
- [ ] **plain.css:** system font, flat background, thin `--line` borders; events as a dot in the person's color, the
  time in grey; all-day events as soft bars; today as a filled circle; Plain light and Plain dark. Hide `.art`,
  stickers, the border and photos under `html[data-plain]`.
- [ ] **The phone's List** (Agenda.tsx): today and the next 14 days that have something, each day with trash day
  and "Chores 3/5"; tap an event to change it; + and ✍️ Write in at the bottom right. List | Month switch; the
  month shows dots and the tapped day's events underneath.
- [ ] **A small tablet standing up (744 × 1133), first:** the month on top (about half the height), today and
  tomorrow underneath on the left, the chores to check off and the meal plan on the right; + and ✍️ Write in.
- [ ] **A wide Plain screen (a small tablet sideways, a small display):** the month, with a Today column at the right (the clock, today's events, chores to
  check off, the meal plan), in place of the Notes column's chalk pages.
- [ ] **⚙️ Settings → 🖥️ This screen → Look:** Chalkboard | Plain, its colors, a phone's start, turn on by itself.
  The admin console's 📺 Screens line gets the same for a wall.
- [ ] **Tests:** a browser test at 744 × 1133 with Plain picked (the month and today underneath, a chore checked,
  an event added), at 390 × 844 (auto Plain, the List, switch to Month, tap a day), at 744 × 1133 not picked (still
  the chalkboard) and at 1024 × 600 with Plain picked (no art on the page, the Today column, a chore checked); the languages test; the
  speed budget.
- [ ] **Docs:** the user guide's This screen section, CHANGELOG ("an idea from Jon Schiavi"), file headers.

## Open questions for Jon
1. ~~Which screen?~~ A small tablet (answered).
2. How plain: clean like a phone's calendar (the mockup), or bare black-and-white text?
3. Decorations hidden in Plain (the plan), or shown small?
