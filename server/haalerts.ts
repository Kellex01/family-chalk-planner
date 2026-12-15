/*
===============================================================================
 Family Chalk Planner | Server | haalerts.ts
===============================================================================
 Version:   1.6.0
 Author:    Joshua D. Miller, Claude
 Created:   2026-12-15
 Updated:   2026-12-15

 Purpose:
     The Home Assistant app: alerts on the board. Each rule picked in the
     admin console (⚙️ Board) is an entity, a state and the words to show
     ("cover.garage_door", "open", "The garage is open"). While the entity
     is in that state, every screen shows the words in a corner of the
     board; when it changes, they go. One kept websocket hears each change
     as it happens; every 5 minutes the states are read again, in case one
     was missed while Home Assistant restarted.

 Routes:
     GET    /api/haalerts
     GET    /api/board-settings/ha-alerts

 Used by:
     server/main.ts
===============================================================================
 CHANGELOG
===============================================================================
 Version   Date         Author    Description
 -------   ----------   -------   --------------------------------------------
 1.6.0    2026-12-15   joshua    New file.
                        claude
===============================================================================
*/

import type { Express } from 'express';
import type { HomeAssistant } from './homeassistant.ts';

export interface AlertRule {
  entity: string;
  state: string;
  text: string;
}
export interface HaAlert {
  entity: string;
  text: string;
  since: number;
}
// the kinds of entity worth an alert, offered in the admin console
const KINDS =
  /^(binary_sensor|cover|lock|person|device_tracker|sensor|input_boolean|switch|alarm_control_panel|event)\./;
const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

export function setup({
  app,
  ha,
  rules,
  broadcast,
  log = console,
  everyMs = 5 * 60e3,
  reconnectMs
}: {
  app: Express;
  ha: Pick<HomeAssistant, 'states' | 'watchOn'> | null;
  rules: AlertRule[];
  broadcast: (event: string, data: unknown) => void;
  log?: Pick<Console, 'log'>;
  everyMs?: number;
  reconnectMs?: number;
}) {
  const now = new Map<string, { state: string; since: number }>(); // entity -> its state, and since when
  const active = (): HaAlert[] =>
    rules.flatMap(r => {
      const s = now.get(r.entity);
      return s && same(s.state, r.state) ? [{ entity: r.entity, text: r.text, since: s.since }] : [];
    });
  const key = () => JSON.stringify(active().map(a => a.text));
  let shown = key();
  const changed = () => {
    const k = key();
    if (k === shown) return;
    shown = k;
    broadcast('haalerts', {});
  };
  const set = (entity: string, state: string) => {
    if (now.get(entity)?.state !== state) now.set(entity, { state, since: Date.now() });
  };

  let stop = () => {};
  const entities = [...new Set(rules.map(r => r.entity))];
  if (ha && entities.length) {
    const read = () =>
      ha
        .states()
        .then(all => {
          for (const s of all) if (entities.includes(s.id)) set(s.id, s.state);
          changed();
        })
        .catch(e => log.log(`Chalk Planner: Home Assistant alerts: ${(e as Error).message}`));
    void read();
    const t = setInterval(read, everyMs);
    t.unref?.();
    const unwatch = ha.watchOn(
      entities,
      (entity, state) => {
        if (state === undefined) return;
        set(entity, state);
        changed();
      },
      reconnectMs,
      null
    );
    stop = () => {
      clearInterval(t);
      unwatch();
    };
  }

  app.get('/api/haalerts', (_req, res) => {
    res.set('Cache-Control', 'no-store').json({ alerts: active() });
  });

  // ⚙️ Board: what Home Assistant has, to pick an alert from (each with its state now)
  app.get('/api/board-settings/ha-alerts', async (_req, res) => {
    if (!ha) return res.status(404).json({ error: 'Only in the Home Assistant app' });
    try {
      const all = await ha.states();
      res.set('Cache-Control', 'no-store').json({
        entities: all.filter(s => KINDS.test(s.id)).sort((a, b) => a.name.localeCompare(b.name))
      });
    } catch (e) {
      res.status(502).json({ error: 'Home Assistant didn’t answer: ' + (e as Error).message });
    }
  });
  return { stop, active };
}
