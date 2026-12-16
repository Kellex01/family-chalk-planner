/*
===============================================================================
 Family Chalk Planner | Tests | minimal.test.ts
===============================================================================
 Version:   1.6.0
 Author:    Joshua D. Miller, Claude
 Created:   2026-12-15
 Updated:   2026-12-15

 Purpose:
     ▤ Minimal: when a screen shows it, and in which look.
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
import { MINIMAL_DEFAULT as D, settle } from '../web/src/lib/minimal.ts';

test('Minimal: by itself only on a phone, never on a wall; picked, anywhere; Plain only when picked', () => {
  assert.deepEqual(settle(D, true, false, false), { on: true, plain: null, phone: true, list: true }, 'a phone');
  assert.equal(settle(D, false, false, false).on, false, 'a tablet (744 or 1024 wide) stays the full board');
  assert.equal(settle(D, true, true, false).on, false, 'a wall is never auto');
  assert.equal(settle({ ...D, layout: 'minimal' }, false, true, false).on, true, 'picked: even a wall');
  assert.equal(settle({ ...D, layout: 'full' }, true, false, false).on, false, 'never, on a phone');
  assert.equal(settle({ ...D, layout: 'minimal', look: 'plain' }, false, false, true).plain, 'dark', 'the system’s');
  assert.equal(settle({ ...D, layout: 'minimal', look: 'plain', colors: 'light' }, false, false, true).plain, 'light');
  assert.equal(settle({ ...D, look: 'plain' }, false, false, false).plain, null, 'Plain only in Minimal');
  assert.equal(settle({ ...D, start: 'month' }, true, false, false).list, false);
});
