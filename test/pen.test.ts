/*
===============================================================================
 Family Chalk Planner | Tests | pen.test.ts
===============================================================================
 Version:   1.6.0
 Author:    Joshua D. Miller, Claude
 Created:   2026-12-15
 Updated:   2026-12-15

 Purpose:
     What a pen line means while writing in: crossing out, across days.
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
import { penMark } from '../web/src/board/pen.ts';

const line = (n: number, f: (i: number) => object) =>
  Array.from({ length: n }, (_, i) => ({ x: i * 10, y: 100, ...f(i) }));

test('a line through one event crosses it out; across days is a span; anything else means nothing', () => {
  assert.deepEqual(penMark(line(8, i => ({ date: '2026-12-16', ev: i > 0 && i < 7 ? 'Piano' : undefined }))), {
    k: 'cross',
    date: '2026-12-16',
    title: 'Piano'
  });
  assert.deepEqual(penMark(line(20, i => ({ date: i < 10 ? '2026-12-17' : '2026-12-19' }))), {
    k: 'span',
    from: '2026-12-17',
    to: '2026-12-19'
  });
  assert.equal(penMark(line(8, () => ({ date: '2026-12-16' }))), null, 'over no event');
  assert.equal(penMark(line(2, () => ({ date: '2026-12-16', ev: 'Piano' }))), null, 'a tap');
  const down = Array.from({ length: 8 }, (_, i) => ({ x: 100, y: i * 20, date: '2026-12-16', ev: 'Piano' }));
  assert.equal(penMark(down), null, 'down the page');
});
