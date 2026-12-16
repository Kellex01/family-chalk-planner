/*
===============================================================================
 Family Chalk Planner | Screens | Board | PenMarks.tsx
===============================================================================
 Version:   1.6.0
 Author:    Joshua D. Miller, Claude
 Created:   2026-12-15
 Updated:   2026-12-15

 Purpose:
     While ✍️ Writing in, a pen (or a mouse) can mark the month like a
     paper planner: a line through an event crosses it out, a line from
     one day to others makes an event across them (pen.ts reads which).
     The line shows in chalk while it's drawn. A finger still swipes and
     taps as before.

 Used by:
     web/src/board/Board.tsx
===============================================================================
 CHANGELOG
===============================================================================
 Version   Date         Author    Description
 -------   ----------   -------   --------------------------------------------
 1.6.0    2026-12-15   joshua    New file.
                        claude
===============================================================================
*/

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { penMark } from './pen.ts';
import type { PenMark, PenPoint } from './pen.ts';

export function PenMarks({ on, onMark }: { on: boolean; onMark: (m: NonNullable<PenMark>) => void }) {
  const [trail, setTrail] = useState<PenPoint[]>([]);
  const mark = useRef(onMark);
  mark.current = onMark;
  useEffect(() => {
    if (!on) return;
    let pts: PenPoint[] | null = null;
    const at = (e: PointerEvent): PenPoint => {
      const el = document.elementFromPoint(e.clientX, e.clientY);
      return {
        x: e.clientX,
        y: e.clientY,
        date: el?.closest('#grid [data-date]')?.getAttribute('data-date') || undefined,
        ev: el?.closest('.ev')?.getAttribute('data-t') || undefined
      };
    };
    const down = (e: PointerEvent) => {
      const t = e.target as Element;
      if (e.pointerType === 'touch' || !t.closest('#grid') || t.closest('#writeIn')) return;
      pts = [at(e)];
    };
    const move = (e: PointerEvent) => {
      if (!pts) return;
      pts.push(at(e));
      if (pts.length > 2) setTrail([...pts]);
    };
    const up = () => {
      const m = pts && penMark(pts);
      pts = null;
      setTrail([]);
      if (!m) return;
      // a line, not a tap: the click it ends with doesn't open a day
      const eat = (e: MouseEvent) => (e.stopPropagation(), e.preventDefault());
      addEventListener('click', eat, { capture: true, once: true });
      setTimeout(() => removeEventListener('click', eat, { capture: true }), 300);
      mark.current(m);
    };
    addEventListener('pointerdown', down, true);
    addEventListener('pointermove', move, true);
    addEventListener('pointerup', up, true);
    addEventListener('pointercancel', up, true);
    return () => {
      removeEventListener('pointerdown', down, true);
      removeEventListener('pointermove', move, true);
      removeEventListener('pointerup', up, true);
      removeEventListener('pointercancel', up, true);
    };
  }, [on]);
  if (!trail.length) return null;
  return createPortal(
    <svg className="pentrail" aria-hidden="true">
      <polyline points={trail.map(p => `${p.x},${p.y}`).join(' ')} />
    </svg>,
    document.body
  );
}
