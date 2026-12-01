/*
===============================================================================
 Family Chalk Planner | Tests | calendar-routes.test.ts
===============================================================================
 Version:   1.4.0
 Author:    CodeRabbit
 Created:   2026-12-01
 Updated:   2026-12-01

 Purpose:
     Exercise today’s agenda and countdown cleanup through their routes.
===============================================================================
 CHANGELOG
===============================================================================
 Version   Date         Author    Description
 -------   ----------   -------   --------------------------------------------
 1.4.0     2026-12-01   CodeRabbit New file.
===============================================================================
*/

import test from 'node:test';
import type { TestContext } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import type { AddressInfo } from 'node:net';
import { registerCalendarRoutes } from '../server/calendar/routes.ts';
import type { BoardEvent } from '../server/calendar/ical.ts';
import type { CalendarSource } from '../server/calendar/source.ts';
import { makeClock } from '../server/dates.ts';

const today = '2026-11-27';
const now = new Date(today + 'T12:00:00Z');

async function calendar(t: TestContext, source: Partial<CalendarSource>, kv = new Map<string, unknown>()) {
  const app = express();
  app.use(express.json());
  const broadcasts: string[] = [];
  const clock = makeClock({ timeZone: 'UTC', time24: true, weekStart: 0, southern: false });
  registerCalendarRoutes({
    app,
    // Stub just the calendar operations exercised by these routes.
    source: source as CalendarSource,
    clock: { ...clock, today: () => today, zoned: () => clock.zoned(now) },
    kvGet: key => kv.get(key),
    kvSet: (key, value) => void kv.set(key, value),
    broadcast: event => broadcasts.push(event),
    holidays: { between: () => [], ofYear: () => [] },
    showHolidays: false,
    status: () => ({})
  });
  const server = app.listen(0, '127.0.0.1');
  t.after(() => new Promise<void>((resolve, reject) => server.close(err => (err ? reject(err) : resolve()))));
  await new Promise<void>((resolve, reject) => {
    server.once('listening', resolve).once('error', reject);
  });
  const base = 'http://127.0.0.1:' + (server.address() as AddressInfo).port;
  return { broadcasts, request: (path: string, init?: RequestInit) => fetch(base + path, init) };
}

const timed = (title: string, day: string, cal: string, hour: number): BoardEvent => ({
  title,
  cal,
  start: day,
  end: day,
  allDay: false,
  time: hour + ':00',
  hm: hour + ':00',
  minutes: 60,
  sort: hour * 60
});

test('today keeps past events and calendar identity, while the regular agenda looks ahead', async t => {
  const practice = timed('Practice', today, 'Family', 8);
  const later = timed('Library', today, 'Family', 15);
  const tomorrow = timed('Swim', '2026-11-28', 'Family', 9);
  const events = [tomorrow, later, practice, { ...practice }, { ...practice, cal: 'School' }];
  const { request } = await calendar(t, {
    eventsForMonth: async ym => (ym === '2026-11' ? events : [])
  });
  const daily = await (await request('/api/upnext?today=1')).json();
  assert.equal(daily.today, today);
  assert.deepEqual(
    daily.events.map(e => [e.title, e.cal]),
    [
      ['Practice', 'Family'],
      ['Practice', 'School'],
      ['Library', 'Family']
    ]
  );
  const upcoming = await (await request('/api/upnext')).json();
  assert.deepEqual(
    upcoming.events.map(e => e.title),
    ['Library', 'Swim']
  );
  assert.ok(upcoming.events.every(e => !('cal' in e)));
});

test('deleting one occurrence preserves the other countdowns; deleting the series removes its own', async t => {
  const href = '/calendar/practice.ics';
  const rid = '20261127';
  const occurrence = href + '|' + rid;
  const series = href + '|';
  const anotherDate = href + '|20261128';
  const unrelated = '/calendar/other.ics|';
  const countdown = { title: 'Practice', date: today };
  const kv = new Map<string, unknown>([
    ['countdowns', Object.fromEntries([series, occurrence, anotherDate, unrelated].map(key => [key, countdown]))]
  ]);
  const changeEvent = t.mock.fn<CalendarSource['changeEvent']>(async () => {});
  const { request, broadcasts } = await calendar(t, { changeEvent }, kv);
  const remove = (ref: { href: string; rid?: string }, scope: string) =>
    request('/api/events/delete', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ref, scope, origDate: today })
    });
  changeEvent.mock.mockImplementationOnce(async () => {
    throw new Error('Calendar offline');
  });
  assert.equal((await remove({ href, rid }, 'one')).status, 502);
  assert.deepEqual(Object.keys(kv.get('countdowns') as object), [series, occurrence, anotherDate, unrelated]);
  assert.deepEqual(broadcasts, []);

  assert.equal((await remove({ href, rid }, 'one')).status, 200);
  assert.deepEqual(changeEvent.mock.calls[1].arguments, [{ href, rid }, 'one', null]);
  assert.deepEqual(Object.keys(kv.get('countdowns') as object), [series, anotherDate, unrelated]);

  assert.equal((await remove({ href }, 'all')).status, 200);
  assert.deepEqual(changeEvent.mock.calls[2].arguments, [{ href }, 'all', null]);
  assert.deepEqual(kv.get('countdowns'), { [unrelated]: countdown });
  assert.deepEqual(
    broadcasts.filter(e => e === 'countdowns'),
    ['countdowns', 'countdowns']
  );
});
