/*
===============================================================================
 Family Chalk Planner | Tests | plan.test.ts
===============================================================================
 Version:   1.6.0
 Author:    Joshua D. Miller, Claude
 Created:   2026-12-15
 Updated:   2026-12-15

 Purpose:
     🗓️ Plan next week (web/src/board/plan.ts): the last 7 days' events
     offered a week on; what next week already has, holidays, other
     calendars and days-long events never offered.
===============================================================================
 CHANGELOG
===============================================================================
 Version   Date         Author    Description
 -------   ----------   -------   --------------------------------------------
 1.6.0    2026-12-15   joshua    New file.
                        claude
===============================================================================
*/

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { offers } from '../web/src/board/plan.ts';

const ev = (title: string, start: string, more = {}) => ({
  title,
  start,
  end: start,
  allDay: false,
  hm: '16:00',
  ...more
});

test('last week’s events, a week on, in order; nothing twice', () => {
  const today = '2026-12-13'; // a Sunday
  const got = offers(
    [
      ev('Piano', '2026-12-09'),
      ev('Swim', '2026-12-08', { hm: '06:00' }),
      ev('Swim', '2026-12-10', { hm: '06:00' }),
      ev('Old', '2026-12-06'), // 8 days ago: not last week
      ev('Today too', '2026-12-13'),
      ev('Soccer', '2026-12-12'),
      ev('Soccer', '2026-12-19'), // next week already has it (it repeats)
      ev('Winter break', '2026-12-07', { end: '2026-12-09' }),
      ev('Christmas', '2026-12-07', { holiday: true }),
      ev('Work', '2026-12-08', { cal: 'Dad’s work' }),
      ev('Shared', '2026-12-08', { readOnly: true })
    ],
    today
  );
  assert.deepEqual(
    got.map(o => [o.date, o.ev.title]),
    [
      ['2026-12-15', 'Swim'],
      ['2026-12-16', 'Piano'],
      ['2026-12-17', 'Swim'],
      ['2026-12-20', 'Today too']
    ]
  );
});
