/*
===============================================================================
 Family Chalk Planner | Server | chalknotes.ts
===============================================================================
 Version:   1.4.0
 Author:    Joshua D. Miller, Claude
 Created:   2026-11-28
 Updated:   2026-11-28

 Purpose:
     Chalk notes: a few words, or a drawing, sent from a phone ("Back at
     6 ❤️") and shown on the wall. Each is wiped by itself a day after it
     was sent, or sooner by hand. Up to 6 at once (the oldest goes). A
     drawing is kept as its strokes, so it's sharp on any screen. Saved in
     the chalk_notes table.

 Routes:
     GET    /api/chalknotes
     POST   /api/chalknotes
     POST   /api/chalknotes/delete

 Used by:
     server/main.ts
===============================================================================
 CHANGELOG
===============================================================================
 Version   Date         Author    Description
 -------   ----------   -------   --------------------------------------------
 1.4.0     2026-11-28   joshua    New file.
                        claude
===============================================================================
*/

import crypto from 'node:crypto';
import type { Express, Request } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import type { ChalkNote } from '../shared/lists.ts';

const DAY = 24 * 3600e3;
const MAX = { notes: 6, text: 140, strokes: 80, points: 600, all: 6000 };
export const NOTE_COLORS = ['#EDEAE0', '#F2D479', '#F6B3CB', '#9CC9E6', '#A9D8A0', '#F4A672'];

// ::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::: //
// -------------------------------- //
// | Checking what a screen sends | //
// -------------------------------- //
// The words (no line breaks or tags), and the strokes: each a list of x, y  //
// points on a 1000 × 600 board, whole numbers, within limits. Anything else //
// is refused.                                                               //
export function cleanNote(raw: unknown): Omit<ChalkNote, 'id' | 'at' | 'by'> | string {
  const b = (raw || {}) as Record<string, unknown>;
  const text = String(b.text ?? '')
    .replace(/[\r\n<>]+/g, ' ')
    .trim()
    .slice(0, MAX.text);
  const strokes: number[][] = [];
  let all = 0;
  const sent = Array.isArray(b.strokes) ? b.strokes : [];
  // (too big is refused, never cut short: the phone keeps the drawing to change, rather than lose part of it)
  if (sent.length > MAX.strokes) return 'That drawing is too big';
  for (const s of sent) {
    if (!Array.isArray(s) || s.length < 2 || s.length % 2) continue;
    if (s.length > MAX.points * 2) return 'That drawing is too big';
    const pts = s.map(Number);
    if (!pts.every(n => Number.isFinite(n))) return 'That drawing couldn’t be read';
    const out = pts.map((n, i) => Math.round(Math.max(0, Math.min(i % 2 ? 600 : 1000, n))));
    all += out.length / 2;
    if (all > MAX.all) return 'That drawing is too big';
    strokes.push(out);
  }
  if (!text && !strokes.length) return 'Write or draw something first';
  const asked = String(b.color).toUpperCase();
  const color = NOTE_COLORS.includes(asked) ? asked : NOTE_COLORS[0];
  return { text, strokes, color };
}

// ::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::: //
// -------------- //
// | The routes | //
// -------------- //
export function setup({
  app,
  db,
  broadcast,
  who
}: {
  app: Express;
  db: DatabaseSync;
  broadcast: (event: string, data: unknown) => void;
  who: (req: Request) => string | null; // who sent it: a name
}) {
  const q = {
    all: db.prepare('SELECT id, text, strokes, color, by, at FROM chalk_notes WHERE at > ? ORDER BY at DESC'),
    add: db.prepare('INSERT INTO chalk_notes (id, text, strokes, color, by, at) VALUES (?, ?, ?, ?, ?, ?)'),
    del: db.prepare('DELETE FROM chalk_notes WHERE id = ?'),
    old: db.prepare('DELETE FROM chalk_notes WHERE at <= ?'),
    extra: db.prepare(
      'DELETE FROM chalk_notes WHERE id NOT IN (SELECT id FROM chalk_notes ORDER BY at DESC LIMIT ' + MAX.notes + ')'
    )
  };
  type Row = { id: string; text: string; strokes: string; color: string; by: string | null; at: number };
  // the notes from the last day, newest first (older ones are wiped as they're found)
  const list = (): ChalkNote[] => {
    const since = Date.now() - DAY;
    q.old.run(since);
    return (q.all.all(since) as Row[]).map(r => ({
      id: r.id,
      text: r.text,
      strokes: JSON.parse(r.strokes),
      color: r.color,
      by: r.by,
      at: r.at
    }));
  };
  const changed = () => {
    const notes = list();
    broadcast('chalknotes', {});
    return { notes };
  };

  app.get('/api/chalknotes', (_req, res) => res.json({ notes: list() }));
  app.post('/api/chalknotes', (req, res) => {
    const n = cleanNote(req.body);
    if (typeof n === 'string') return res.status(400).json({ error: n });
    q.add.run(
      'n' + crypto.randomBytes(5).toString('hex'),
      n.text,
      JSON.stringify(n.strokes),
      n.color,
      who(req),
      Date.now()
    );
    q.extra.run();
    res.json(changed());
  });
  app.post('/api/chalknotes/delete', (req, res) => {
    const id = (req.body || {}).id;
    if (typeof id === 'string') q.del.run(id);
    res.json(changed());
  });
}

// ::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::: //
