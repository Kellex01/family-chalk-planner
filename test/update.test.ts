/*
===============================================================================
 Family Chalk Planner | Tests | update.test.ts
===============================================================================
 Version:   1.6.0
 Author:    Joshua D. Miller, Claude
 Created:   2026-12-15
 Updated:   2026-12-15

 Purpose:
     Updating from the release before: a board's database as 1.5 left
     it, full (chores ticked, routines' streaks, jars, chalk notes, the
     board's settings and drawings), brought up to date with nothing lost.
===============================================================================
 CHANGELOG
===============================================================================
 Version   Date         Author    Description
 -------   ----------   -------   --------------------------------------------
 1.6.0    2026-12-15   joshua    New file.
                        claude
===============================================================================
*/

import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { migrate, STEPS } from '../server/migrations.ts';

// the steps 1.5 had (everything before the first 1.6.0 one)
const OLD = STEPS.findIndex(s => s.name === 'colors, chores that rotate');

test('a 1.5 database comes up to date with everything in it kept', () => {
  assert.ok(OLD > 0);
  const db = new DatabaseSync(':memory:');
  for (const s of STEPS.slice(0, OLD)) s.run(db);
  db.exec(`PRAGMA user_version = ${OLD}`);
  db.exec(`
    INSERT INTO kv (key, data) VALUES ('art:2026-12', '[{"id":1,"k":"g","x":10,"y":20}]'), ('boardstyle', '{"font":"chalk"}');
    INSERT INTO people (id, name, kid, sort) VALUES ('k1', 'Theo', 1, 0), ('k2', 'Nora', 1, 1);
    INSERT INTO chores (id, title, who, every, times, each, sort, routine, at, icon)
      VALUES ('dish', 'Dishes', '["k1","k2"]', 'week', 1, 0, 0, NULL, NULL, NULL),
             ('teeth', 'Brush teeth', '["k1"]', 'day', 1, 0, 1, 'morning', '07:30', 'clip:tooth');
    INSERT INTO chore_checks (key, period, n, by, at, credit) VALUES ('dish', '2026-12-13', 1, 'Mom', 1, 'k1');
    INSERT INTO routine_days (person, routine, day) VALUES ('k1', 'morning', '2026-12-14');
  `);
  const quiet = { log: () => {} };
  assert.equal(migrate(db, quiet), STEPS.length);
  const all = (q: string) =>
    db
      .prepare(q)
      .all()
      .map(r => ({ ...r }));
  assert.deepEqual(all('SELECT id, name, kid, color FROM people ORDER BY sort'), [
    { id: 'k1', name: 'Theo', kid: 1, color: null },
    { id: 'k2', name: 'Nora', kid: 1, color: null }
  ]);
  assert.deepEqual(all('SELECT id, title, routine, at, icon, rotate FROM chores ORDER BY sort'), [
    { id: 'dish', title: 'Dishes', routine: null, at: null, icon: null, rotate: 0 },
    { id: 'teeth', title: 'Brush teeth', routine: 'morning', at: '07:30', icon: 'clip:tooth', rotate: 0 }
  ]);
  assert.deepEqual(all('SELECT key, n, credit FROM chore_checks'), [{ key: 'dish', n: 1, credit: 'k1' }]);
  assert.equal(all('SELECT * FROM routine_days').length, 1);
  assert.equal(all("SELECT * FROM kv WHERE key IN ('art:2026-12', 'boardstyle')").length, 2);
  assert.deepEqual(all('SELECT * FROM chore_days'), [], 'the chore chart starts empty');
  // and again: nothing to do
  assert.equal(migrate(db, quiet), STEPS.length);
});
