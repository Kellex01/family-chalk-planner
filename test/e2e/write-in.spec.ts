/*
===============================================================================
 Family Chalk Planner | Tests | Browser | write-in.spec.ts
===============================================================================
 Version:   1.6.0
 Author:    Joshua D. Miller, Claude
 Updated:   2026-12-15

 Purpose:
     Writing in the month like a paper planner: turn on ✍️ Write in, tap a
     day, type "swim 6", see what the board read, save it, flip a wrong
     guess, and move to the next day with Tab.
===============================================================================
 CHANGELOG
===============================================================================
 Version   Date         Author    Description
 -------   ----------   -------   --------------------------------------------
 1.6.0     2026-12-13   joshua    Written: write in a day, save, flip AM/PM,
                        claude    next day. With a pen: tapping another
                                  day saves, ✓ Save, Done writing saves.

 1.6.0    2026-12-15   joshua    Crossing out and drawing across days.
                        claude
===============================================================================
*/

import { test, expect, thisMonth } from './fixtures.ts';

const day = (page, date) => page.locator(`#grid [data-date="${date}"]`);

test('write events into the days like a paper planner', async ({ as }) => {
  const page = await as('tablet');
  const { date } = thisMonth();
  await page.locator('#writeBtn').click();
  await expect(page.locator('#writeBtn')).toHaveAttribute('aria-pressed', 'true');
  await day(page, date).click({ position: { x: 6, y: 6 } });
  const box = page.getByLabel(`Write an event on ${date}`);
  await expect(box).toBeFocused();

  // a bare 6 for swim reads as 6 pm (no history yet), then flip it to the morning
  await box.fill('Swim lesson 6');
  await expect(page.locator('.writein .wsay')).toContainText('6:00');
  await page.locator('.writein button', { hasText: 'AM?' }).click();
  await expect(page.locator('.writein .wsay')).toContainText('6:00 AM');
  const fixed = page.waitForResponse(r => r.url().includes('/api/when/fix'));
  const saved = page.waitForResponse(r => r.url().endsWith('/api/events') && r.request().method() === 'POST');
  await box.press('Enter');
  expect((await fixed).ok()).toBe(true);
  expect((await saved).ok()).toBe(true);
  await expect(day(page, date)).toContainText('Swim lesson');
  await expect(box).toHaveValue('');

  // the board now remembers swim lesson is in the morning
  const when = await page.evaluate(() => fetch('api/when').then(r => r.json()));
  expect(Object.values(when.fixes)).toContain(360);

  // Tab goes to the next day's box
  await box.press('Tab');
  const next = page.locator('.writein input');
  await expect(next).not.toHaveAttribute('aria-label', `Write an event on ${date}`);
  await next.press('Escape');
  await expect(page.locator('.writein')).toHaveCount(0);

  // with a pen there's no Enter: tapping another day saves what's written, like moving down the page
  const other = date.slice(0, 8) + (Number(date.slice(8)) > 15 ? '03' : '20');
  await day(page, date).click({ position: { x: 6, y: 6 } });
  await box.fill('Piano 4-4:30');
  await day(page, other).click({ position: { x: 6, y: 6 } });
  await expect(page.getByLabel(`Write an event on ${other}`)).toBeFocused();
  await expect(day(page, date)).toContainText('Piano');
  // ✓ Save, then ✍️ Done writing saves what's left too
  const there = page.getByLabel(`Write an event on ${other}`);
  await there.fill('Library books due');
  await page.locator('.writein .wsave').click();
  await expect(day(page, other)).toContainText('Library books due');
  await there.fill('Bake sale');
  await page.locator('#writeBtn').click();
  await expect(day(page, other)).toContainText('Bake sale');
  await expect(page.locator('.writein')).toHaveCount(0);
  await expect(page.locator('#writeBtn')).toHaveAttribute('aria-pressed', 'false');
  expect(page.errors).toEqual([]);
});

test('a pen line through an event cancels it (after asking); a line across days makes one event over them', async ({
  as,
  board
}) => {
  const page = await as('tablet');
  const { ym } = thisMonth();
  const [a, c] = [ym + '-09', ym + '-11'];
  await board.admin.post('/api/events', { title: 'Dentist', date: a, allDay: false, time: '10:00', minutes: 30 });
  await page.reload();
  await page.locator('#writeBtn').click();
  const line = async (from, to) => {
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    for (let i = 1; i <= 8; i++)
      await page.mouse.move(from.x + ((to.x - from.x) * i) / 8, from.y + ((to.y - from.y) * i) / 8);
    await page.mouse.up();
  };
  // through Dentist: asked, then it's gone
  const ev = (await day(page, a).locator('.ev', { hasText: 'Dentist' }).boundingBox())!;
  await line({ x: ev.x + 2, y: ev.y + ev.height / 2 }, { x: ev.x + ev.width - 2, y: ev.y + ev.height / 2 });
  await expect(page.locator('#crossBar')).toContainText('Dentist');
  await expect(page.locator('.writein')).toHaveCount(0); // (a line, not a tap on the day)
  await page.locator('#crossYes').click();
  await expect(day(page, a)).not.toContainText('Dentist');

  // across three days: one event over them
  const d1 = (await day(page, a).boundingBox())!;
  const d3 = (await day(page, c).boundingBox())!;
  await line({ x: d1.x + 10, y: d1.y + d1.height - 12 }, { x: d3.x + d3.width - 10, y: d3.y + d3.height - 12 });
  const box = page.getByLabel(`Write an event on ${a}`);
  await expect(box).toBeFocused();
  await box.fill('Grandma visits');
  await expect(page.locator('.writein .wthrough')).toBeVisible();
  await box.press('Enter');
  await expect(page.locator('#grid .bar', { hasText: 'Grandma visits' })).toBeVisible();
  const evs = (await (await board.admin.api('/api/month?ym=' + ym)).json()).events;
  const g = evs.find(e => e.title === 'Grandma visits');
  expect([g.start, g.end]).toEqual([a, c]);
  expect(page.errors).toEqual([]);
});
