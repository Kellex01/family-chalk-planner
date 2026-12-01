/*
===============================================================================
 Family Chalk Planner | Tests | chalknotes.test.ts
===============================================================================
 Version:   1.4.0
 Author:    Joshua D. Miller, Claude
 Created:   2026-12-01
 Updated:   2026-12-01

 Purpose:
     A chalk note's limits, checked on their own: a drawing at each limit
     is kept whole and one more is refused (never cut short), strokes are
     rounded onto the board, and the words keep to 140.
===============================================================================
 CHANGELOG
===============================================================================
 Version   Date         Author    Description
 -------   ----------   -------   --------------------------------------------
 1.4.0     2026-12-01   joshua    New file (drafted by CodeRabbit).
                        claude
===============================================================================
*/

import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanNote } from '../server/chalknotes.ts';

const stroke = (points: number) => Array.from({ length: points }, () => [1, 2]).flat();

test('a drawing at each limit is accepted whole, and one more is rejected', () => {
  const limits = [
    { name: 'strokes', at: Array.from({ length: 80 }, () => stroke(1)), extra: stroke(1) },
    { name: 'points across strokes', at: Array.from({ length: 10 }, () => stroke(600)), extra: stroke(1) }
  ];
  for (const { name, at, extra } of limits) {
    assert.deepEqual(cleanNote({ strokes: at }), { text: '', strokes: at, color: '#EDEAE0' }, name);
    assert.equal(cleanNote({ strokes: [...at, extra] }), 'That drawing is too big', name);
  }
  assert.equal(cleanNote({ text: 'Keep my drawing', strokes: [stroke(601)] }), 'That drawing is too big');
});

test('a one-point stroke is kept; incomplete strokes are ignored and coordinates round', () => {
  assert.deepEqual(cleanNote({ strokes: [null, [], [1, 2, 3], [999.8, 0.6]], color: '#9cc9e6' }), {
    text: '',
    strokes: [[1000, 1]],
    color: '#9CC9E6'
  });
  assert.equal(
    cleanNote({
      strokes: [
        [1, 2],
        [Infinity, 0]
      ]
    }),
    'That drawing couldn’t be read'
  );
});

test('the text limit applies after stripping surrounding whitespace', () => {
  const text = 'a'.repeat(140);
  assert.deepEqual(cleanNote({ text: '  ' + text + 'b' }), { text, strokes: [], color: '#EDEAE0' });
});
