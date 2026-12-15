/*
===============================================================================
 Family Chalk Planner | Tests | lists.test.ts
===============================================================================
 Version:   1.6.0
 Author:    Joshua D. Miller, Colby Way, Claude
 Updated:   2026-12-15

 Purpose:
     The lists (chores, meals, jars) in their own tables: copied over from
     older versions, changed one item at a time so two screens saving
     together both count, and a database from a newer version is refused.
===============================================================================
 CHANGELOG
===============================================================================
 Version   Date         Author    Description
 -------   ----------   -------   --------------------------------------------
 0.13.0    2026-11-07   joshua    Database migrations; chores, meals and jars
                        colby     in their own tables.
                        claude

 1.4.0     2026-11-28   joshua    Routines, jars that fill themselves,
                        claude    streaks; big days, with a calendar to add
                                  events to.

                                  Chalk notes.

                                  Its calendar on a port no other test uses.

                                  A shared chore undone on another kid's
                                  tablet; drawings too big are refused.

                                  A routine step shared by two kids (drafted
                                  by CodeRabbit).

 1.6.0    2026-12-15   joshua    Chores that rotate; people's colors on their
                        claude    events.

 1.6.0    2026-12-15   joshua    The chore chart's days.
                        claude
===============================================================================
*/

import test from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { client, makeAdmin, startServer } from './helpers.ts';
import * as mockCaldav from './mock-caldav.ts';

const PORT = 3988;
const DAV = 3979;
const base = `http://127.0.0.1:${PORT}`;
const data = fs.mkdtempSync(path.join(os.tmpdir(), 'fcp-lists-'));
let board: Awaited<ReturnType<typeof startServer>>;
let ed: ReturnType<typeof client>;
let dav: Awaited<ReturnType<typeof mockCaldav.start>>;

// a database as 0.12 left it: the lists as single values in kv
function oldDatabase() {
  const db = new DatabaseSync(path.join(data, 'chalkboard.db'));
  db.exec('CREATE TABLE kv (key TEXT PRIMARY KEY, data TEXT NOT NULL)');
  const put = (k: string, v: unknown) =>
    db.prepare('INSERT INTO kv (key, data) VALUES (?, ?)').run(k, JSON.stringify(v));
  put('chores', {
    people: [
      { id: 'dad', name: 'Dad' },
      { id: 'k1', name: 'Theo', kid: true }
    ],
    chores: [
      { id: 'c1', title: 'Dishes', who: ['dad'], every: 'day', times: 1 },
      { id: 'c2', title: 'Make bed', who: ['dad', 'k1'], every: 'day', times: 1, each: true }
    ]
  });
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'America/New_York' });
  put('chore_done', { c1: { p: today, n: 1, by: 'Dad', at: 1 } });
  put('meals', {
    items: [
      { t: 'Tacos', done: false },
      { t: 'Soup', done: true }
    ]
  });
  put('jars', [
    { id: 'theo', name: 'Theo', pieces: ['star', 'heart'], count: 3, items: ['star', 'heart', 'star'], goal: 10 }
  ]);
  db.close();
}

test.before(async () => {
  oldDatabase();
  dav = await mockCaldav.start(DAV);
  const cal = {
    CALDAV_URL: `http://127.0.0.1:${DAV}/`,
    CALDAV_USER: 'u',
    CALDAV_PASSWORD: 'p',
    CALDAV_CALENDAR: 'Family'
  };
  board = await startServer(PORT, cal, data);
  assert.ok(board.up, board.output());
  const adm = await makeAdmin(base, data);
  ed = client(base, adm.cookie);
});
test.after(async () => {
  await board.stop();
  await dav.close();
  fs.rmSync(data, { recursive: true, force: true });
});

test('an older database is brought up to date: the lists are copied into their tables', async () => {
  assert.match(board.output(), /database updated \(1: lists in their own tables\)/);
  const ch = await (await ed.api('/api/chores')).json();
  assert.deepEqual(
    ch.people.map(p => p.name),
    ['Dad', 'Theo']
  );
  assert.equal(ch.chores.find(c => c.id === 'c1').done, 1, 'today’s tick came along');
  assert.deepEqual(ch.chores.find(c => c.id === 'c2').doneEach, { dad: 0, k1: 0 });
  const m = await (await ed.api('/api/meals')).json();
  assert.deepEqual(
    m.items.map(x => [x.t, x.day, x.done]),
    [
      ['Tacos', '', false],
      ['Soup', '', true]
    ]
  );
  assert.ok(m.items.every(x => /^[a-z0-9]+$/.test(x.id)));
  const j = await (await ed.api('/api/jars')).json();
  assert.equal(j[0].count, 3);
  assert.deepEqual(j[0].items, ['star', 'heart', 'star']);
});

test('meals: one at a time, with a day; two screens adding at once both count', async () => {
  await Promise.all([
    ed.post('/api/meals/item', { meal: { t: 'Pizza', day: 'fri' } }),
    ed.post('/api/meals/item', { meal: { t: 'Pasta', day: 'mon' } }),
    ed.post('/api/meals/item', { meal: { t: '[tue] Stir fry' } })
  ]);
  let m = await (await ed.api('/api/meals')).json();
  const day = (t: string) => m.items.find(x => x.t === t)?.day;
  assert.equal(day('Pizza'), 'fri');
  assert.equal(day('Pasta'), 'mon');
  assert.equal(day('Stir fry'), 'tue', 'Colby’s "[tue] ..." form still reads');
  // the old board sends the whole list without days: the days stay
  const r = await ed.post('/api/meals', { items: m.items.map(x => ({ t: x.t, done: x.t === 'Pizza' })) });
  assert.equal(r.status, 200);
  m = await r.json();
  assert.equal(day('Pizza'), 'fri');
  assert.equal(m.items.find(x => x.t === 'Pizza').done, true);
  const id = m.items.find(x => x.t === 'Pasta').id;
  m = await (await ed.post('/api/meals/item/delete', { id })).json();
  assert.ok(!m.items.some(x => x.t === 'Pasta'));
  assert.equal((await ed.post('/api/meals/item', { meal: { t: '  ' } })).status, 400);
});

test('jars: pieces dropped in from several screens at once all land', async () => {
  await Promise.all(Array.from({ length: 6 }, () => ed.post('/api/jars/piece', { id: 'theo' })));
  let j = (await (await ed.api('/api/jars')).json())[0];
  assert.equal(j.count, 9);
  assert.deepEqual(j.items.slice(3, 5), ['heart', 'star'], 'the jar’s own rotation');
  j = (await (await ed.post('/api/jars/piece', { id: 'theo', piece: 'rainbow' })).json())[0];
  assert.equal(j.items.at(-1), 'rainbow');
  j = (await (await ed.post('/api/jars/piece', { id: 'theo', out: true })).json())[0];
  assert.equal(j.count, 9);
  assert.equal((await ed.post('/api/jars/piece', { id: 'nope' })).status, 404);
});

test('chores: one chore at a time; removing a person takes them off their chores', async () => {
  let v = await (
    await ed.post('/api/chores/item', { chore: { id: 'c3', title: 'Feed cats', who: ['k1'], every: 'day', times: 2 } })
  ).json();
  assert.equal(v.chores.find(c => c.id === 'c3').times, 2);
  v = await (
    await ed.post('/api/chores/item', { chore: { id: 'c3', title: 'Feed the cats', who: ['k1'], every: 'day' } })
  ).json();
  assert.equal(v.chores.filter(c => c.id === 'c3').length, 1);
  assert.equal(v.chores.find(c => c.id === 'c3').title, 'Feed the cats');
  assert.equal(
    (await ed.post('/api/chores/item', { chore: { id: 'c4', title: 'X', who: ['ghost'], every: 'day' } })).status,
    400
  );
  v = await (await ed.post('/api/chores/people', { people: [{ id: 'dad', name: 'Dad' }] })).json();
  assert.deepEqual(
    v.chores.map(c => c.id),
    ['c1', 'c2'],
    'Theo’s only chore went with him'
  );
  assert.deepEqual(v.chores.find(c => c.id === 'c2').who, ['dad']);
  v = await (await ed.post('/api/chores/item/delete', { id: 'c2' })).json();
  assert.deepEqual(
    v.chores.map(c => c.id),
    ['c1']
  );
});

test('routines: steps with a time and a picture; finishing a chore or a whole routine fills the jar; streaks', async () => {
  await ed.post('/api/chores/people', {
    people: [
      { id: 'dad', name: 'Dad' },
      { id: 'k1', name: 'Theo', kid: true }
    ]
  });
  const jars = await (await ed.api('/api/jars')).json();
  await ed.post('/api/jars', { jars: jars.map(j => ({ ...j, who: 'k1' })) });
  const jar = async () => (await (await ed.api('/api/jars')).json())[0].count;
  const before = await jar();
  const add = (chore: Record<string, unknown>) => ed.post('/api/chores/item', { chore });
  await add({
    id: 'r1',
    title: 'Brush teeth',
    who: ['k1'],
    every: 'day',
    routine: 'morning',
    at: '07:00',
    icon: 'tooth'
  });
  await add({ id: 'r2', title: 'Get dressed', who: ['k1'], every: 'day', routine: 'morning', at: '07:10' });
  await add({ id: 'f1', title: 'Feed the fish', who: ['k1'], every: 'day' });
  let v = await (
    await add({ id: 'w1', title: 'Tidy', who: ['k1'], every: 'week', routine: 'bedtime', at: '25:00', icon: '../x' })
  ).json();
  const r1 = v.chores.find(c => c.id === 'r1');
  assert.deepEqual([r1.routine, r1.at, r1.icon], ['morning', '07:00', 'tooth']);
  const w1 = v.chores.find(c => c.id === 'w1');
  assert.deepEqual(
    [w1.routine, w1.at, w1.icon],
    [undefined, undefined, undefined],
    'only daily chores are routine steps'
  );

  await ed.post('/api/chores/check', { id: 'f1' });
  assert.equal(await jar(), before + 1, 'a finished chore puts a piece in');
  await ed.post('/api/chores/check', { id: 'f1' });
  assert.equal(await jar(), before + 1, 'ticking a finished one again changes nothing');
  await ed.post('/api/chores/check', { id: 'f1', undo: true });
  assert.equal(await jar(), before, 'undoing it takes the piece out');

  await ed.post('/api/chores/check', { id: 'r1' });
  assert.equal(await jar(), before, 'one step of a routine is not the routine');
  v = await (await ed.post('/api/chores/check', { id: 'r2' })).json();
  assert.equal(await jar(), before + 1, 'the whole routine puts a piece in');
  assert.equal(v.streaks['k1:morning'], 1);
  v = await (await ed.post('/api/chores/check', { id: 'r2', undo: true })).json();
  assert.equal(await jar(), before);
  assert.equal(v.streaks['k1:morning'], undefined);
});

test('a shared chore undone on another kid’s tablet takes the piece from whoever got it', async () => {
  await ed.post('/api/chores/people', {
    people: [
      { id: 'dad', name: 'Dad' },
      { id: 'k1', name: 'Theo', kid: true },
      { id: 'k2', name: 'Nora', kid: true }
    ]
  });
  await ed.post('/api/jars', {
    jars: [
      { id: 'jt', name: 'Theo', pieces: ['star'], count: 0, goal: 10, who: 'k1' },
      { id: 'jn', name: 'Nora', pieces: ['star'], count: 0, goal: 10, who: 'k2' }
    ]
  });
  await ed.post('/api/chores/item', { chore: { id: 's1', title: 'Feed the cat', who: ['k1', 'k2'], every: 'day' } });
  // one tablet, Theo's and then Nora's (changed in the console, as access.test.ts does)
  const r = await fetch(base + '/api/pair/start', { method: 'POST', headers: { 'X-Chalk': '1' } });
  const pairCookie = (r.headers.get('set-cookie') || '').split(';')[0];
  const { code } = await r.json();
  await ed.post('/api/devices/approve', { code, name: 'Kids', role: 'kid:k1' });
  const st = await fetch(base + '/api/pair/status', { headers: { cookie: pairCookie } });
  const tablet = client(base, st.headers.getSetCookie()[0].split(';')[0]);
  const sid = (await (await ed.api('/api/devices')).json()).devices.find(d => d.name === 'Kids').id;
  const counts = async () => Object.fromEntries((await (await ed.api('/api/jars')).json()).map(j => [j.id, j.count]));
  await tablet.post('/api/chores/check', { id: 's1' });
  assert.deepEqual(await counts(), { jt: 1, jn: 0 }, 'Theo ticked it: his piece');
  await ed.post('/api/devices/update', { id: sid, role: 'kid:k2' });
  await tablet.post('/api/chores/check', { id: 's1', undo: true });
  assert.deepEqual(await counts(), { jt: 0, jn: 0 }, 'undone on Nora’s tablet: Theo’s piece comes out, not hers');
  await ed.post('/api/chores/item/delete', { id: 's1' });
});

test('chores that rotate: whose turn it is this period, only they can tick it; colors kept; events take them', async () => {
  await ed.post('/api/chores/people', {
    people: [
      { id: 'k1', name: 'Theo', kid: true, color: '#ABCDEF' },
      { id: 'k2', name: 'Nora', kid: true, color: 'red' }
    ]
  });
  let v = await (
    await ed.post('/api/chores/item', {
      chore: { id: 'r1', title: 'Dishes', who: ['k1', 'k2'], every: 'week', rotate: true, each: true }
    })
  ).json();
  assert.deepEqual(
    v.people.map(p => p.color),
    ['#abcdef', undefined],
    'a picked color is kept; anything else is dropped'
  );
  let r1 = v.chores.find(c => c.id === 'r1');
  assert.equal(r1.each, undefined, 'turns, not each their own');
  assert.equal(r1.rotate, true);
  assert.deepEqual(r1.everyone, ['k1', 'k2']);
  assert.equal(r1.who.length, 1, 'just whose turn it is');
  const turn = r1.who[0];
  // the kid whose turn it isn't can't tick it off
  const r = await fetch(base + '/api/pair/start', { method: 'POST', headers: { 'X-Chalk': '1' } });
  const pairCookie = (r.headers.get('set-cookie') || '').split(';')[0];
  const { code } = await r.json();
  const other = turn === 'k1' ? 'k2' : 'k1';
  await ed.post('/api/devices/approve', { code, name: 'Turns', role: 'kid:' + other });
  const st = await fetch(base + '/api/pair/status', { headers: { cookie: pairCookie } });
  const tablet = client(base, st.headers.getSetCookie()[0].split(';')[0]);
  assert.equal((await tablet.post('/api/chores/check', { id: 'r1' })).status, 403);
  v = await (await ed.post('/api/chores/check', { id: 'r1' })).json();
  r1 = v.chores.find(c => c.id === 'r1');
  assert.equal(r1.done, 1);
  // a person removed: a rotation of one is just theirs
  v = await (await ed.post('/api/chores/people', { people: [{ id: 'k1', name: 'Theo', kid: true }] })).json();
  r1 = v.chores.find(c => c.id === 'r1');
  assert.deepEqual([r1.who, r1.rotate], [['k1'], undefined]);
  // an event with Theo in it takes his color on the month
  await ed.post('/api/chores/people', { people: [{ id: 'k1', name: 'Theo', kid: true, color: '#abcdef' }] });
  const date = new Date().toLocaleDateString('en-CA', { timeZone: 'America/New_York' });
  assert.equal((await ed.post('/api/events', { title: 'Theo swim', date, allDay: true })).status, 200);
  const month = await (await ed.api('/api/month?ym=' + date.slice(0, 7))).json();
  assert.equal(month.events.find(e => e.title === 'Theo swim')?.calColor, '#abcdef');
  await ed.post('/api/chores/item/delete', { id: 'r1' });
});

test('the chore chart: the days this week a daily chore was done, for whose it is', async () => {
  await ed.post('/api/chores/people', { people: [{ id: 'k1', name: 'Theo', kid: true }] });
  await ed.post('/api/chores/item', { chore: { id: 'bed', title: 'Make bed', who: ['k1'], every: 'day' } });
  let v = await (await ed.post('/api/chores/check', { id: 'bed' })).json();
  assert.deepEqual(v.chart['k1:bed'], [v.periods.day], 'done today');
  v = await (await ed.post('/api/chores/check', { id: 'bed', undo: true })).json();
  assert.equal(v.chart['k1:bed'], undefined, 'undone: off the chart');
  await ed.post('/api/chores/item/delete', { id: 'bed' });
});

test('a shared routine step finishes only the people who have completed their own steps', async () => {
  assert.equal(
    (
      await ed.post('/api/chores/people', {
        people: [
          { id: 'k1', name: 'Theo', kid: true },
          { id: 'k2', name: 'Nora', kid: true }
        ]
      })
    ).status,
    200
  );
  const add = async (chore: Record<string, unknown>) => {
    assert.equal((await ed.post('/api/chores/item', { chore })).status, 200);
  };
  // Both kids have the same bedtime routine, with personal and shared work.
  const step = { who: ['k1', 'k2'], every: 'day', routine: 'bedtime' };
  await add({ ...step, id: 'b1', title: 'Pack two things', each: true, times: 2 });
  await add({ ...step, id: 'b2', title: 'Turn out the light' });
  assert.equal(
    (
      await ed.post('/api/jars', {
        jars: [
          { id: 'jt', name: 'Theo', pieces: ['star'], count: 0, who: 'k1' },
          { id: 'jn', name: 'Nora', pieces: ['star'], count: 0, who: 'k2' },
          { id: 'other', name: 'Family', pieces: ['star'], count: 0 }
        ]
      })
    ).status,
    200
  );
  const counts = async () => Object.fromEntries((await (await ed.api('/api/jars')).json()).map(j => [j.id, j.count]));
  const check = async (id: string, options = {}) => {
    const r = await ed.post('/api/chores/check', { id, ...options });
    assert.equal(r.status, 200);
    return (await r.json()).streaks;
  };
  try {
    await check('b1', { person: 'k1' });
    await check('b1', { person: 'k1' });
    await check('b1', { person: 'k2' });
    assert.equal((await check('b2'))['k1:bedtime'], 1);
    assert.deepEqual(await counts(), { jt: 1, jn: 0, other: 0 });

    const finished = await check('b1', { person: 'k2' });
    assert.deepEqual([finished['k1:bedtime'], finished['k2:bedtime']], [1, 1]);
    await check('b2');
    assert.deepEqual(await counts(), { jt: 1, jn: 1, other: 0 });

    const undone = await check('b2', { undo: true });
    assert.deepEqual([undone['k1:bedtime'], undone['k2:bedtime']], [undefined, undefined]);
    assert.deepEqual(await counts(), { jt: 0, jn: 0, other: 0 });
  } finally {
    await ed.post('/api/chores/item/delete', { id: 'b1' });
    await ed.post('/api/chores/item/delete', { id: 'b2' });
  }
});

test('a streak counts days in a row, from today or (today not done yet) from yesterday', async () => {
  const { streak } = await import('../server/chores.ts');
  const days = new Set(['2026-11-25', '2026-11-26', '2026-11-27']);
  assert.equal(streak(days, '2026-11-27'), 3);
  assert.equal(streak(days, '2026-11-28'), 3, 'today isn’t over yet');
  assert.equal(streak(days, '2026-11-29'), 0, 'a day missed');
  assert.equal(streak(new Set(['2026-02-28', '2026-03-01']), '2026-03-01'), 2, 'across the end of a month');
});

test('big days: off unless asked; today’s birthday, its name big; a day starred for a countdown wins', async () => {
  const today = (await (await ed.api('/api/today')).json()).today;
  const bigday = async () => (await (await ed.api('/api/bigday')).json()).day;
  const ev = await (await ed.post('/api/events', { title: 'Theo’s birthday 🎂', date: today, allDay: true })).json();
  assert.equal(await bigday(), null, 'nothing changes until someone turns it on');
  await ed.post('/api/birthdays', { bigday: true });
  assert.deepEqual(await bigday(), { icon: '🎂', name: 'Theo', birthday: true });
  const trip = await (await ed.post('/api/events', { title: 'Beach day', date: today, allDay: true })).json();
  await ed.post('/api/countdowns', { ref: { href: trip.href }, title: 'Beach day', date: today, on: true, icon: '🏖️' });
  assert.deepEqual(await bigday(), { icon: '🏖️', name: 'Beach day', birthday: false });
  await ed.post('/api/events/delete', { ref: { href: trip.href }, origDate: today });
  assert.equal((await bigday()).name, 'Theo', 'a removed event’s countdown goes with it');
  assert.ok(!(await (await ed.api('/api/countdowns')).json()).some(c => c.title === 'Beach day'));
  await ed.post('/api/birthdays', { bigday: false });
  await ed.post('/api/events/delete', { ref: { href: ev.href }, origDate: today });
});

test('the name in a birthday’s title', async () => {
  const { bigName } = await import('../server/calendar/routes.ts');
  assert.equal(bigName('Theo’s Birthday party'), 'Theo');
  assert.equal(bigName('Birthday - Nora 🎂'), 'Nora');
  assert.equal(bigName('BDAY: Sam'), 'Sam');
  assert.equal(bigName('Birthday'), 'Birthday', 'nothing else in it: the title');
});

test('chalk notes: words or a drawing; checked; up to 6; wiped by hand or a day later', async () => {
  const notes = async () => (await (await ed.api('/api/chalknotes')).json()).notes;
  const r = await ed.post('/api/chalknotes', { text: '  Back at 6 <3\n ', color: '#f6b3cb' });
  assert.equal(r.status, 200);
  let n = (await notes())[0];
  assert.deepEqual([n.text, n.color, n.by], ['Back at 6  3', '#F6B3CB', 'Test Admin'], 'no tags or line breaks');
  await ed.post('/api/chalknotes', { strokes: [[0, 0, 500, 300, 2000, -5]], color: 'red' });
  n = (await notes())[0];
  assert.deepEqual(n.strokes, [[0, 0, 500, 300, 1000, 0]], 'kept on the board');
  assert.equal(n.color, '#EDEAE0', 'only the chalk colors');
  assert.equal((await ed.post('/api/chalknotes', { text: ' ', strokes: [[1]] })).status, 400, 'nothing in it');
  assert.equal((await ed.post('/api/chalknotes', { strokes: [[1, 'x']] })).status, 400);
  const big = Array.from({ length: 80 }, () => Array.from({ length: 1200 }, (_, i) => i % 600));
  assert.equal((await ed.post('/api/chalknotes', { strokes: big })).status, 400, 'too big a drawing');
  const long = [Array.from({ length: 1202 }, (_, i) => i % 600)];
  assert.equal(
    (await ed.post('/api/chalknotes', { strokes: long })).status,
    400,
    'a stroke too long: refused, not cut'
  );
  const many = Array.from({ length: 81 }, () => [1, 1, 2, 2]);
  assert.equal((await ed.post('/api/chalknotes', { strokes: many })).status, 400, 'too many strokes: refused');
  for (let i = 0; i < 6; i++) await ed.post('/api/chalknotes', { text: 'note ' + i });
  const six = await notes();
  assert.equal(six.length, 6, 'the oldest go');
  assert.equal(six[0].text, 'note 5', 'newest first');
  await ed.post('/api/chalknotes/delete', { id: six[0].id });
  assert.equal((await notes()).length, 5);
  // one sent more than a day ago is gone
  const db = new DatabaseSync(path.join(data, 'chalkboard.db'));
  db.prepare('UPDATE chalk_notes SET at = ? WHERE text = ?').run(Date.now() - 25 * 3600e3, 'note 4');
  db.close();
  assert.ok(!(await notes()).some(x => x.text === 'note 4'));
});

test('a database from a newer version is refused, with what to do', async () => {
  await board.stop();
  const db = new DatabaseSync(path.join(data, 'chalkboard.db'));
  db.exec('PRAGMA user_version = 99');
  db.close();
  const again = await startServer(PORT, {}, data);
  assert.equal(again.up, false);
  assert.equal(await again.exited, 1);
  assert.match(again.output(), /newer version of the board.*Restore the backup/s);
});
