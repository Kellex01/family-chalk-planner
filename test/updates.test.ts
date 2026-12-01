/*
===============================================================================
 Family Chalk Planner | Tests | updates.test.ts
===============================================================================
 Version:   1.4.0
 Author:    Joshua D. Miller, Claude
 Updated:   2026-11-28

 Purpose:
     The health check update.sh and Docker use, and "Update now" in the
     admin console (which only asks the root update service to run; the
     board never updates itself).
===============================================================================
 CHANGELOG
===============================================================================
 Version   Date         Author    Description
 -------   ----------   -------   --------------------------------------------
 0.13.0    2026-11-07   joshua    Updates: database backup and restore, a real
                        claude    health check, Update now and nightly
                                  updates.

 1.4.0     2026-11-28   joshua    The database's version is whatever the
                        claude    newest migration is.

                                  A status from before this version isn't
                                  shown.
===============================================================================
*/

import test from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { SCHEMA_VERSION } from '../server/migrations.ts';
import { client, makeAdmin, startServer } from './helpers.ts';
import pkg from '../package.json' with { type: 'json' };

const PORT = 3984;
const base = `http://127.0.0.1:${PORT}`;
let board: Awaited<ReturnType<typeof startServer>>;
let ed: ReturnType<typeof client>;

test.before(async () => {
  board = await startServer(PORT, { UPDATER: 'systemd' });
  ed = client(base, (await makeAdmin(base, board.data)).cookie);
});
test.after(async () => {
  await board.stop();
  fs.rmSync(board.data, { recursive: true, force: true });
});

test('the health check: no sign-in needed; says the version and that the database is up to date', async () => {
  const h = await (await fetch(base + '/api/health')).json();
  assert.deepEqual(h, { ok: true, version: 'v' + pkg.version, db: SCHEMA_VERSION });
});

test('Update now: admins only; it leaves a request for the update service and shows how it went', async () => {
  assert.equal((await fetch(base + '/api/updates')).status, 401);
  let u = await (await ed.api('/api/updates')).json();
  assert.deepEqual([u.can, u.requested, u.status], [true, false, null]);
  fs.writeFileSync(
    path.join(board.data, 'update-status.json'),
    JSON.stringify({ state: 'available', message: 'v9.9.9 is available', available: 'v9.9.9' })
  );
  assert.equal((await ed.post('/api/updates/run', {})).status, 200);
  assert.ok(fs.existsSync(path.join(board.data, 'update-request')));
  u = await (await ed.api('/api/updates')).json();
  assert.equal(u.requested, true);
  assert.equal(u.status.available, 'v9.9.9');
  const log = await (await ed.api('/api/security')).json();
  assert.ok(log.log.some(e => e.event === 'update.requested'));
});

test('a status from before this version isn’t shown (the board was updated another way)', async () => {
  const write = (st: Record<string, unknown>) =>
    fs.writeFileSync(path.join(board.data, 'update-status.json'), JSON.stringify(st));
  const shown = async () => (await (await ed.api('/api/updates')).json()).status;
  write({ state: 'available', message: 'v1.2.3 is available', available: 'v1.2.3' });
  assert.equal(await shown(), null, 'no “Update now to v1.2.3” on a newer board');
  write({ state: 'available', message: `v${pkg.version} is available`, available: 'v' + pkg.version });
  assert.equal(await shown(), null, 'nor to the version it’s running');
  write({ state: 'updated', message: 'Updated to v1.2.3', from: 'v1.2.2', to: 'v1.2.3', available: null });
  assert.equal(await shown(), null, 'nor “Updated to v1.2.3”');
  write({
    state: 'rolledback',
    message: 'v99.0.0 didn’t start properly',
    from: 'v' + pkg.version,
    to: 'v99.0.0',
    available: 'v99.0.0'
  });
  assert.equal((await shown()).available, 'v99.0.0', 'a newer one still shows');
  const { older } = await import('../server/updates.ts');
  assert.deepEqual(
    [older('v1.2.3', 'v1.4.0'), older('v1.10.0', 'v1.9.0'), older('v1.4.0', 'v1.4.0'), older('v1.4.0', 'v1.4.0', true)],
    [true, false, false, true]
  );
});

test('without the update service (Docker): says how to update instead', async () => {
  await board.stop();
  board = await startServer(PORT, {}, board.data);
  const u = await (await ed.api('/api/updates')).json();
  assert.equal(u.can, false);
  const r = await ed.post('/api/updates/run', {});
  assert.equal(r.status, 400);
  assert.match((await r.json()).error, /Docker/);
});
