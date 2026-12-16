/*
===============================================================================
 Family Chalk Planner | Screens | Board | pen.ts
===============================================================================
 Version:   1.6.0
 Author:    Joshua D. Miller, Claude
 Created:   2026-12-15
 Updated:   2026-12-15

 Purpose:
     What a pen line drawn while ✍️ Writing in means, like on a paper
     planner: a line through one event crosses it out (cancel it?), and a
     line from one day to others is an event across those days. Anything
     else means nothing.

 Used by:
     web/src/board/PenMarks.tsx
===============================================================================
 CHANGELOG
===============================================================================
 Version   Date         Author    Description
 -------   ----------   -------   --------------------------------------------
 1.6.0    2026-12-15   joshua    New file.
                        claude
===============================================================================
*/

// a point of the line, on the screen, with the day and the event under it
export interface PenPoint {
  x: number;
  y: number;
  date?: string;
  ev?: string; // the title of the event under it
}
export type PenMark = { k: 'cross'; date: string; title: string } | { k: 'span'; from: string; to: string } | null;

export function penMark(pts: PenPoint[]): PenMark {
  if (pts.length < 3) return null;
  const xs = pts.map(p => p.x);
  const ys = pts.map(p => p.y);
  const dx = Math.max(...xs) - Math.min(...xs);
  const dy = Math.max(...ys) - Math.min(...ys);
  // across, more or less: not a tap, not a scribble down the page
  if (dx < 25 || dy > Math.max(24, dx * 0.5)) return null;
  const dates = [...new Set(pts.map(p => p.date).filter((d): d is string => !!d))].sort();
  if (dates.length > 1) return { k: 'span', from: dates[0], to: dates[dates.length - 1] };
  if (dates.length !== 1) return null;
  // through an event: most of the line is over the same one
  const n = new Map<string, number>();
  for (const p of pts) if (p.ev) n.set(p.ev, (n.get(p.ev) || 0) + 1);
  const [title, count] = [...n].sort((a, b) => b[1] - a[1])[0] || ['', 0];
  return count >= pts.length * 0.4 ? { k: 'cross', date: dates[0], title } : null;
}
