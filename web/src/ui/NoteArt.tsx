/*
===============================================================================
 Family Chalk Planner | Screens | UI | NoteArt.tsx
===============================================================================
 Version:   1.4.0
 Author:    Joshua D. Miller, Claude
 Created:   2026-11-28
 Updated:   2026-11-28

 Purpose:
     A chalk note as the wall shows it: its words in chalk, and its
     drawing as strokes (shapes, so it's sharp on any screen). The newest
     note goes at the top of the Notes column, with how many more there
     are.

 Used by:
     web/src/pages/Note.tsx
     web/src/board/Notes.tsx (ChalkNotes)
===============================================================================
 CHANGELOG
===============================================================================
 Version   Date         Author    Description
 -------   ----------   -------   --------------------------------------------
 1.4.0     2026-11-28   joshua    New file.
                        claude
===============================================================================
*/

import type { ChalkNote } from '../../../shared/lists.ts';
import { useEffect, useState } from 'react';
import { useLive } from '../lib/live.ts';
import './note.css';

const DAY = 24 * 3600e3;

// a stroke's points (x, y, x, y, …) as an SVG path
export function pathOf(s: number[]) {
  const points: string[] = [];
  for (let i = 0; i < s.length; i += 2) points.push(`${s[i]},${s[i + 1]}`);
  return 'M' + points.join(' L');
}

// ::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::: //
// ------------ //
// | One note | //
// ------------ //
export function NoteArt({ n }: { n: Pick<ChalkNote, 'text' | 'strokes' | 'color'> }) {
  return (
    <div className="noteart" style={{ color: n.color }}>
      {n.text && (
        <div className="notetext" translate="no">
          {n.text}
        </div>
      )}
      {n.strokes.length > 0 && (
        <svg viewBox="0 0 1000 600" aria-hidden="true">
          {n.strokes.map((s, i) => (
            <path key={i} d={pathOf(s)} />
          ))}
        </svg>
      )}
    </div>
  );
}

// ::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::: //
// --------------------------- //
// | On the wall: the newest | //
// --------------------------- //
// the notes from the last day: one leaves by itself a day after it was sent, on any screen showing them,
// without anyone touching it
export function useChalkNotes() {
  const live = useLive<{ notes: ChalkNote[] }>('api/chalknotes', ['chalknotes']);
  const [now, setNow] = useState(Date.now());
  const notes = (live.data?.notes || []).filter(n => n.at + DAY > now);
  const next = Math.min(...notes.map(n => n.at + DAY));
  useEffect(() => {
    if (!Number.isFinite(next)) return;
    const t = setTimeout(() => setNow(Date.now()), Math.max(next - Date.now(), 1000)); // (within a day)
    return () => clearTimeout(t);
  }, [next]);
  return { notes, set: live.set };
}
export function ChalkNotes() {
  const { notes } = useChalkNotes();
  if (!notes.length) return null;
  return (
    <div className="chalknote" id="chalkNote">
      <NoteArt n={notes[0]} />
      {notes.length > 1 && <small className="notemore">{`+${notes.length - 1} more`}</small>}
    </div>
  );
}

// ::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::: //
