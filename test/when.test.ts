/*
===============================================================================
 Family Chalk Planner | Tests | when.test.ts
===============================================================================
 Version:   1.6.0
 Author:    Joshua D. Miller, Claude
 Created:   2026-12-13
 Updated:   2026-12-13

 Purpose:
     Reading a line written in a day box (shared/when.ts): times in the
     ways families write them, in English and Spanish; numbers that aren't
     times; a bare hour settled by a fix, the family's calendar (each
     kid's own when a name is in the line) or the guess; a 24-hour clock.
===============================================================================
 CHANGELOG
===============================================================================
 Version   Date         Author    Description
 -------   ----------   -------   --------------------------------------------
 1.6.0    2026-12-13   joshua    New file.
                        claude
===============================================================================
*/

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { read, show, hhmm } from '../shared/when.ts';
import type { WhenOptions } from '../shared/when.ts';

const m = (h: number, mm = 0) => h * 60 + mm;
const history = [
  // a family's last few weeks
  ...[1, 2, 3, 4].map(() => ({ title: 'Swim', start: m(6), minutes: 60 })),
  ...[1, 2, 3].map(() => ({ title: 'Book club', start: m(19), minutes: 120 })),
  ...[1, 2, 3, 4].map(() => ({ title: 'Piano', start: m(16), minutes: 30 })),
  { title: 'Practice', start: m(7), minutes: 60 },
  { title: 'Practice', start: m(19), minutes: 60 }, // Sam's and Nora's
  { title: 'Church', start: m(10), minutes: 60 },
  { title: 'Church', start: m(10), minutes: 60 }
];
const people = ['Sam', 'Nora', 'Lily']; // the chore list and jar names
const fam = [
  ...[1, 2, 3].map(() => ({ title: 'Sam practice', start: m(7), minutes: 90 })),
  ...[1, 2].map(() => ({ title: 'Nora practice', start: m(19), minutes: 60 })),
  { title: 'Swim', start: m(6), minutes: 60 }
];
const cases: [string, WhenOptions, string][] = [
  // [what's typed, options, expected]
  ['4pm soccer', {}, 'Soccer · 4:00 PM–5:00 PM'],
  ['soccer at 4:30', {}, 'Soccer · 4:30 PM–5:30 PM'],
  ['dentist 3:30pm', {}, 'Dentist · 3:30 PM–4:30 PM'],
  ['Dentist @ 3:30', {}, 'Dentist · 3:30 PM–4:30 PM'],
  ['lunch with Mom at noon', {}, 'Lunch with Mom · 12:00 PM–1:00 PM'],
  ['piano 4-5:30', {}, 'Piano · 4:00 PM–5:30 PM'],
  ['meeting 11-1pm', {}, 'Meeting · 11:00 AM–1:00 PM'],
  ['meeting 10 to 11:30am', {}, 'Meeting · 10:00 AM–11:30 AM'],
  ['party 2pm for 3 hours', {}, 'Party · 2:00 PM–5:00 PM'],
  ['run 7am 45 min', {}, 'Run · 7:00 AM–7:45 AM'],
  ['nap 1 for half an hour', {}, 'Nap · 1:00 PM–1:30 PM'],
  ['movie 7 for 2.5 hours', {}, 'Movie · 7:00 PM–9:30 PM'],
  ['Pizza night', {}, 'Pizza night · all day'],
  ['Grandma visiting', {}, 'Grandma visiting · all day'],
  ['bus 7:45a', {}, 'Bus · 7:45 AM–8:45 AM'],
  ['yoga 9 a.m.', {}, 'Yoga · 9:00 AM–10:00 AM'],
  ['dinner 18:00', {}, 'Dinner · 6:00 PM–7:00 PM'],
  ['fútbol a las 4', {}, 'Fútbol · 4:00 PM–5:00 PM'],
  ['misa a las 10 de la mañana', {}, 'Misa · 10:00 AM–11:00 AM'],
  ['cena 8 de la noche', {}, 'Cena · 8:00 PM–9:00 PM'],
  ['almuerzo al mediodía', {}, 'Almuerzo · 12:00 PM–1:00 PM'],
  ['6 swim', {}, '6 swim · all day'], // a number first is a count, so not a time
  // the bare-number guess (morning from 8)
  ['piano 4', {}, 'Piano · 4:00 PM–5:00 PM'],
  ['book club 7', {}, 'Book club · 7:00 PM–8:00 PM'],
  ['church 10', {}, 'Church · 10:00 AM–11:00 AM'],
  ['story time 8', {}, 'Story time · 8:00 AM–9:00 AM'],
  // the family's calendar decides
  ['swim 6', { history }, 'Swim · 6:00 AM–7:00 AM'],
  ['Swim 6', { history }, 'Swim · 6:00 AM–7:00 AM'],
  ['book club 7', { history }, 'Book club · 7:00 PM–9:00 PM'], // and its usual 2 hours
  ['piano 4', { history }, 'Piano · 4:00 PM–4:30 PM'], // usual 30 minutes
  ['swim 6pm', { history }, 'Swim · 6:00 PM–7:00 PM'], // typed wins
  ['practice 7', { history }, 'Practice · 7:00 PM–8:00 PM'], // both: falls to the guess
  // names from the chore list and jars: each kid's own history
  ['Sam practice 7', { history: fam, people }, 'Sam practice · 7:00 AM–8:30 AM'],
  ['Nora practice 7', { history: fam, people }, 'Nora practice · 7:00 PM–8:00 PM'],
  ['practice 7 Sam', { history: fam, people }, 'Practice Sam · 7:00 AM–8:30 AM'],
  ['practice 7', { history: fam, people }, 'Practice · 7:00 PM–8:30 PM'], // no name: both, so the guess
  ['Lily practice 7', { history: fam, people }, 'Lily practice · 7:00 PM–8:30 PM'], // Lily has none: everyone's
  ['Samantha practice 7', { history: fam, people }, 'Samantha practice · 7:00 PM–8:00 PM'], // not on the list: a new event
  ['Sam and Nora practice 7', { history: fam, people }, 'Sam and Nora practice · 7:00 PM–8:30 PM'],
  ['swim 6', { history: fam, people }, 'Swim · 6:00 AM–7:00 AM'],
  ['Lily practice 7', { history: fam, people, fixes: { 'lily practice': m(7) } }, 'Lily practice · 7:00 AM–8:30 AM'],
  ['practice 7 Lily', { history: fam, people, fixes: { 'lily practice': m(7) } }, 'Practice Lily · 7:00 AM–8:30 AM'],
  // a correction wins over the calendar
  ['practice 7', { history, fixes: { practice: m(7) } }, 'Practice · 7:00 AM–8:00 AM'],
  // a family whose mornings start at 6
  ['swim 6', { morningFrom: 6 }, 'Swim · 6:00 AM–7:00 AM'],
  ['dinner 6', { morningFrom: 6 }, 'Dinner · 6:00 AM–7:00 AM'], // the setting's cost: shows in the preview
  // 24-hour families
  ['swim 6', { time24: true }, 'Swim · 6:00 AM–7:00 AM'],
  ['dinner 18', { time24: true }, 'Dinner · 6:00 PM–7:00 PM'],
  // numbers that aren't times
  ['3 loads of laundry', {}, '3 loads of laundry · all day'],
  ['Room 12 parent night', {}, 'Room 12 parent night · all day'],
  ['grade 3 play 6:30', {}, 'Grade 3 play · 6:30 PM–7:30 PM'],

  ['bring 2 dozen cookies', {}, 'Bring 2 dozen cookies · all day'],
  ['pick up Nora 3:15', {}, 'Pick up Nora · 3:15 PM–4:15 PM'],
  ['late night 11:30pm-1am', {}, 'Late night · 11:30 PM–1:00 AM']
];

for (const [typed, o, want] of cases)
  test(`“${typed}” ${JSON.stringify(Object.keys(o))}`, () => assert.equal(show(read(typed, o)), want));

test('what decided it, for the line under the box', () => {
  assert.equal(read('swim 6', { history }).how, 'calendar');
  assert.equal(read('swim 6pm', { history }).how, 'typed');
  assert.equal(read('dinner 6').how, 'guess');
  assert.deepEqual(read('practice 7', { history }), {
    title: 'Practice',
    allDay: false,
    start: m(19),
    minutes: 60,
    how: 'guess',
    both: true,
    whose: '',
    what: 'practice',
    usual: true
  });
  const sams = read('Sam practice 7', { history: fam, people });
  assert.equal(sams.how, 'calendar');
  assert.equal(sams.whose, 'Sam');
  assert.equal(sams.usual, true);
  assert.equal(read('Pizza night').how, 'none');
});

test('“Sam turns 9” is the one known miss: 9 in the morning, which the line under the box shows', () => {
  assert.equal(show(read('Sam turns 9')), 'Sam turns · 9:00 AM–10:00 AM');
});

test('the time as the calendar takes it', () => {
  assert.equal(hhmm(m(6, 5)), '06:05');
  assert.equal(hhmm(m(23, 30) + 60), '00:30');
});
