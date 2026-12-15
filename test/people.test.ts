/*
===============================================================================
 Family Chalk Planner | Tests | people.test.ts
===============================================================================
 Version:   1.6.0
 Author:    Joshua D. Miller, Claude
 Created:   2026-12-15
 Updated:   2026-12-15

 Purpose:
     The family on the board: each person's color (picked, or one in
     order), an event taking the color of the person named in it, and
     whose turn a chore that rotates is, each day, week or month.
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
import { PERSON_COLORS, colorOf, whoseTurn } from '../shared/chores.ts';
import type { Chore, Person } from '../shared/chores.ts';
import { personColor } from '../server/calendar/routes.ts';

const people: Person[] = [
  { id: 'sam', name: 'Sam', kid: true },
  { id: 'nora', name: 'Nora', kid: true, color: '#123456' },
  { id: 'mom', name: 'Mom' }
];

test('a person’s color: the one picked, else the next chalk color in order', () => {
  assert.equal(colorOf(people, 'sam'), PERSON_COLORS[0]);
  assert.equal(colorOf(people, 'nora'), '#123456');
  assert.equal(colorOf(people, 'mom'), PERSON_COLORS[2]);
  assert.equal(colorOf(people, 'nobody'), undefined);
});

test('an event takes the color of the first person named in it, as a whole word', () => {
  assert.equal(personColor('Sam practice', people), PERSON_COLORS[0]);
  assert.equal(personColor('practice with nora', people), '#123456');
  assert.equal(personColor('Nora and Sam: dentist', people), '#123456');
  assert.equal(personColor('Samantha’s party', people), undefined);
  assert.equal(personColor('Soccer', people), undefined);
  assert.equal(personColor('Mom’s book club', people), PERSON_COLORS[2]);
});

test('a chore that rotates: one person a period, in order, the same on every screen', () => {
  const week: Chore = { id: 'c1', title: 'Dishes', who: ['sam', 'nora'], every: 'week', times: 1, rotate: true };
  const a = whoseTurn(week, '2026-12-13');
  const b = whoseTurn(week, '2026-12-20');
  assert.notEqual(a, b);
  assert.equal(whoseTurn(week, '2026-12-27'), a);
  const day: Chore = { ...week, every: 'day', who: ['sam', 'nora', 'mom'] };
  assert.deepEqual(
    ['2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18'].map(d => whoseTurn(day, d)),
    (() => {
      const first = day.who.indexOf(whoseTurn(day, '2026-12-15'));
      return [0, 1, 2, 3].map(i => day.who[(first + i) % 3]);
    })()
  );
  const month: Chore = { ...week, every: 'month' };
  assert.notEqual(whoseTurn(month, '2026-12'), whoseTurn(month, '2027-01'));
});
