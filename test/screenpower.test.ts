/*
===============================================================================
 Family Chalk Planner | Tests | screenpower.test.ts
===============================================================================
 Version:   1.4.0
 Author:    Joshua D. Miller, Claude
 Created:   2026-11-30
 Updated:   2026-11-30

 Purpose:
     A screen's overnight "turn the screen off" through FreeKiosk, against
     a stand-in for FreeKiosk's REST API (POST /api/screen/off and on, its
     X-Api-Key, as its docs/rest-api.md describes): only the admin console
     says how, only an address on the home network, the key kept out of
     sight, and the board turns the screen on again by itself when the
     night is over. (Home Assistant's way: test/homeassistant.test.ts.)

 Used by:
     npm test
===============================================================================
 CHANGELOG
===============================================================================
 Version   Date         Author    Description
 -------   ----------   -------   --------------------------------------------
 1.4.0     2026-11-30   joshua    New file.
                        claude

                                  A wake survives the board starting again;
                                  the test's data folder is removed (drafted
                                  by CodeRabbit).
===============================================================================
*/

import test from 'node:test';
import assert from 'node:assert';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { client, makeAdmin, startServer } from './helpers.ts';

const PORT = 3978,
  KIOSK = 3980;
const base = `http://127.0.0.1:${PORT}`;
let board: Awaited<ReturnType<typeof startServer>>;
let admin: ReturnType<typeof client>;
let wall: ReturnType<typeof client>;
let kiosk: http.Server;
const calls: string[] = []; // what the stand-in FreeKiosk was asked: 'off s3cret'
let down = false; // the tablet can't be reached (it answers 503)

test.before(async () => {
  // FreeKiosk's REST API, as far as the board uses it
  kiosk = http.createServer((req, res) => {
    const m = /^\/api\/screen\/(on|off)$/.exec(req.url || '');
    const key = String(req.headers['x-api-key'] || '');
    res.setHeader('Content-Type', 'application/json');
    if (!m || req.method !== 'POST') return res.writeHead(404).end('{"success":false,"error":"Not found"}');
    if (down) return res.writeHead(503).end('{"success":false,"error":"Busy"}');
    if (key !== 's3cret') return res.writeHead(401).end('{"success":false,"error":"Invalid API key"}');
    calls.push(m[1] + ' ' + key);
    res.end('{"success":true,"data":{}}');
  });
  await new Promise<void>(r => kiosk.listen(KIOSK, '127.0.0.1', r));
  board = await startServer(PORT);
  assert.ok(board.up, board.output());
  admin = client(base, (await makeAdmin(base, board.data)).cookie);
  // a wall screen, paired
  const r = await fetch(base + '/api/pair/start', { method: 'POST', headers: { 'X-Chalk': '1' } });
  const pairCookie = (r.headers.get('set-cookie') || '').split(';')[0];
  const { code } = await r.json();
  assert.equal((await admin.post('/api/devices/approve', { code, name: 'Kitchen', role: 'view' })).status, 200);
  const s = await fetch(base + '/api/pair/status', { headers: { cookie: pairCookie } });
  wall = client(base, s.headers.getSetCookie()[0].split(';')[0]);
});
test.after(async () => {
  await board.stop();
  kiosk.close();
  fs.rmSync(board.data, { recursive: true, force: true });
});

const screenId = async () =>
  (await (await admin.api('/api/devices')).json()).devices.find(d => d.name === 'Kitchen').id;
const until = (ms: number) => Date.now() + ms;

test('nothing set up: nothing happens; nobody but a paired screen may ask', async () => {
  assert.equal((await client(base).post('/api/screen/power', { off: true })).status, 401);
  assert.deepEqual(await (await wall.post('/api/screen/power', { off: true })).json(), { how: null });
  assert.equal((await wall.post('/api/screen/power', { off: 'yes' })).status, 400);
});

test('only an admin says how, and only a FreeKiosk address on the home network', async () => {
  const id = await screenId();
  const set = (value: unknown, who = admin) => who.post('/api/devices/screenpower', { id, value });
  assert.equal((await set({ how: 'freekiosk', address: '127.0.0.1:' + KIOSK }, wall)).status, 403, 'not the screen');
  for (const address of ['8.8.8.8', 'example.com', '0.0.0.0', '224.0.0.1', 'http://10.0.0.5', '10.0.0.5:99999'])
    assert.equal((await set({ how: 'freekiosk', address })).status, 400, address);
  const ha = await (await set({ how: 'ha', entity: 'switch.tablet' })).json();
  assert.match(ha.error, /Home Assistant app/, 'Home Assistant only in the Home Assistant app');
  assert.equal((await set({ how: 'freekiosk', address: '192.168.1.40' })).status, 200);
  assert.equal((await (await admin.api('/api/devices/screenpower')).json()).screens[id].address, '192.168.1.40:8080');
  assert.equal((await set({ how: 'freekiosk', address: '127.0.0.1:' + KIOSK, key: 's3cret' })).status, 200);
  const shown = await (await admin.api('/api/devices/screenpower')).text();
  assert.doesNotMatch(shown, /s3cret/, 'the key is never sent back');
  assert.match(shown, /"hasKey":true/);
});

test('the night starts: FreeKiosk turns the screen off; it ends: on again, even if the page never says', async () => {
  calls.length = 0;
  assert.deepEqual(await (await wall.post('/api/screen/power', { off: true, until: until(1200) })).json(), {
    how: 'freekiosk'
  });
  assert.deepEqual(calls, ['off s3cret']);
  // the page is paused with the screen off: the board turns it on by itself when the night is over
  for (let i = 0; i < 40 && calls.length < 2; i++) await new Promise(r => setTimeout(r, 100));
  assert.deepEqual(calls, ['off s3cret', 'on s3cret']);
  // and when the page says so first, then it's on, and nothing more later
  calls.length = 0;
  await wall.post('/api/screen/power', { off: true, until: until(800) });
  await wall.post('/api/screen/power', { off: false });
  await new Promise(r => setTimeout(r, 1300));
  assert.deepEqual(calls, ['off s3cret', 'on s3cret']);
});

// what the board keeps for a screen's wake (kv 'screenwake')
const wakeOf = (id: string) => {
  const db = new DatabaseSync(path.join(board.data, 'chalkboard.db'), { readOnly: true });
  const r = db.prepare("SELECT data FROM kv WHERE key = 'screenwake'").get() as { data: string } | undefined;
  db.close();
  return r ? JSON.parse(r.data)[id] : undefined;
};

test('the way changed overnight: the wake still turns on the screen that went off', async () => {
  const id = await screenId();
  calls.length = 0;
  await wall.post('/api/screen/power', { off: true, until: until(1000) });
  await admin.post('/api/devices/screenpower', { id, value: null }); // (an admin clears it meanwhile)
  for (let i = 0; i < 40 && calls.length < 2; i++) await new Promise(r => setTimeout(r, 100));
  assert.deepEqual(calls, ['off s3cret', 'on s3cret']);
  await admin.post('/api/devices/screenpower', {
    id,
    value: { how: 'freekiosk', address: '127.0.0.1:' + KIOSK, key: 's3cret' }
  });
});

test('the tablet can’t be reached when the night ends: the board keeps the wake and tries again', async () => {
  const id = await screenId();
  await wall.post('/api/screen/power', { off: true, until: until(600) });
  down = true;
  try {
    for (let i = 0; i < 40 && !wakeOf(id)?.tries; i++) await new Promise(r => setTimeout(r, 100));
    const w = wakeOf(id);
    assert.equal(w?.tries, 1, 'still there, to try again');
    assert.ok(w.at > Date.now() + 30e3, 'in a minute or so');
    assert.match(board.output(), /couldn't turn a screen on again \(try 1\)/);
    // an "on" from the page that doesn't get through keeps trying too
    assert.equal((await wall.post('/api/screen/power', { off: false })).status, 502);
    assert.ok(wakeOf(id), 'kept');
  } finally {
    down = false;
  }
  assert.equal((await wall.post('/api/screen/power', { off: false })).status, 200);
  assert.equal(wakeOf(id), undefined, 'on: nothing more to do');
});

test('saving again without the key keeps it; a wrong key says so', async () => {
  const id = await screenId();
  await admin.post('/api/devices/screenpower', { id, value: { how: 'freekiosk', address: '127.0.0.1:' + KIOSK } });
  calls.length = 0;
  await wall.post('/api/screen/power', { off: false });
  assert.deepEqual(calls, ['on s3cret'], 'the key was kept');
  await admin.post('/api/devices/screenpower', {
    id,
    value: { how: 'freekiosk', address: '127.0.0.1:' + KIOSK, key: 'wrong' }
  });
  const r = await wall.post('/api/screen/power', { off: false });
  assert.equal(r.status, 502);
  assert.match((await r.json()).error, /didn’t accept the key/);
  assert.match(board.output(), /couldn't turn Kitchen's screen on/, 'and it’s in the log');
  await admin.post('/api/devices/screenpower', { id, value: null });
  assert.deepEqual(await (await wall.post('/api/screen/power', { off: true })).json(), { how: null });
});

test('an overdue wake survives a board restart and is cleared after turning the screen on', async () => {
  const id = await screenId();
  const data = board.data;
  const address = '127.0.0.1:' + KIOSK;
  assert.equal(
    (await admin.post('/api/devices/screenpower', { id, value: { how: 'freekiosk', address, key: 's3cret' } })).status,
    200
  );
  calls.length = 0;
  assert.equal((await wall.post('/api/screen/power', { off: true, until: until(60e3) })).status, 200);
  assert.deepEqual(calls, ['off s3cret']);
  assert.ok(wakeOf(id)?.at > Date.now());
  await board.stop();

  // Move the stored deadline into the past while the board is offline.
  const db = new DatabaseSync(path.join(data, 'chalkboard.db'));
  try {
    const row = db.prepare("SELECT data FROM kv WHERE key = 'screenwake'").get() as { data: string };
    const queued = JSON.parse(row.data);
    queued[id].at = Date.now() - 1000;
    db.prepare("UPDATE kv SET data = ? WHERE key = 'screenwake'").run(JSON.stringify(queued));
  } finally {
    db.close();
  }
  board = await startServer(PORT, {}, data);
  assert.ok(board.up, board.output());
  for (let i = 0; i < 40 && wakeOf(id); i++) await new Promise(resolve => setTimeout(resolve, 100));
  assert.deepEqual(calls, ['off s3cret', 'on s3cret']);
  assert.equal(wakeOf(id), undefined);
});
