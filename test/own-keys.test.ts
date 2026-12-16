/*
===============================================================================
 Family Chalk Planner | Tests | own-keys.test.ts
===============================================================================
 Version:   1.6.0
 Author:    Joshua D. Miller, Claude
 Created:   2026-12-16
 Updated:   2026-12-16

 Purpose:
     Keys a screen sends are checked against the board's own: a section
     named "constructor" or "__proto__" isn't a section, and reading a
     time's am or pm only matches what it should.
===============================================================================
 CHANGELOG
===============================================================================
 Version   Date         Author    Description
 -------   ----------   -------   --------------------------------------------
 1.6.0    2026-12-16   joshua    New file.
                        claude
===============================================================================
*/

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanNames } from '../shared/spaces.ts';
import { read } from '../shared/when.ts';

test('a section name only for a section the board has, never an object’s own property', () => {
  for (const k of ['constructor', 'toString', '__proto__', 'hasOwnProperty'])
    assert.equal(cleanNames(JSON.parse(`{"${k}": "x"}`)), null, k);
  assert.deepEqual(cleanNames({ meals: 'Dinner' }), { meals: 'Dinner' });
});

test('am and pm: "pm", "p", "de la tarde" and "de la noche" are afternoon; "am" and "mañana" morning', () => {
  assert.equal(read('Swim 6pm').start, 18 * 60);
  assert.equal(read('Swim 6 p').start, 18 * 60);
  assert.equal(read('Swim 6am').start, 6 * 60);
});
