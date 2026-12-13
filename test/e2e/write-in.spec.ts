/*
===============================================================================
 Family Chalk Planner | Tests | Browser | write-in.spec.ts
===============================================================================
 Version:   1.6.0
 Author:    Joshua D. Miller, Claude
 Updated:   2026-12-13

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
                        claude    next day.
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
  await page.locator('#writeBtn').click();
  await expect(page.locator('#writeBtn')).toHaveAttribute('aria-pressed', 'false');
  expect(page.errors).toEqual([]);
});
