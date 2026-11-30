/*
===============================================================================
 Family Chalk Planner | Screens | Pages | Note.tsx
===============================================================================
 Version:   1.4.0
 Author:    Joshua D. Miller, Claude
 Created:   2026-11-28
 Updated:   2026-11-28

 Purpose:
     ✏️ Chalk note: write a few words or draw with a finger on a phone,
     pick a chalk color, and send it to the wall (the top of the Notes
     column). Each is wiped by itself a day later; the ones on the wall
     now are listed below, with ✕ to wipe one sooner.

 Used by:
     web/src/App.tsx
===============================================================================
 CHANGELOG
===============================================================================
 Version   Date         Author    Description
 -------   ----------   -------   --------------------------------------------
 1.4.0     2026-11-28   joshua    New file.
                        claude

                                  Drawing works in Firefox, which can refuse
                                  to hold on to the finger.
===============================================================================
*/

import { useRef, useState } from 'react';
import type { PointerEvent } from 'react';
import type { ChalkNote } from '../../../shared/lists.ts';
import { post } from '../lib/api.ts';
import type { Who } from '../lib/who.ts';
import { Btn } from '../ui/bits.tsx';
import { NoteArt, pathOf, useChalkNotes } from '../ui/NoteArt.tsx';
import { Page } from '../ui/Page.tsx';

// the chalk colors (server/chalknotes.ts NOTE_COLORS)
const COLORS: [string, string][] = [
  ['#EDEAE0', 'White'],
  ['#F2D479', 'Yellow'],
  ['#F6B3CB', 'Pink'],
  ['#9CC9E6', 'Blue'],
  ['#A9D8A0', 'Green'],
  ['#F4A672', 'Orange']
];

// ::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::: //
// ------------------ //
// | Drawing a note | //
// ------------------ //
// A finger's strokes, as points on a 1000 × 600 board (the wall draws them  //
// at its own size)                                                          //
function Pad({
  strokes,
  setStrokes,
  color,
  off
}: {
  strokes: number[][];
  setStrokes: (s: number[][]) => void;
  color: string;
  off?: boolean; // (while it's being sent)
}) {
  const ref = useRef<SVGSVGElement>(null);
  const cur = useRef<number[] | null>(null);
  const at = (e: PointerEvent) => {
    const r = ref.current!.getBoundingClientRect();
    return [Math.round(((e.clientX - r.left) / r.width) * 1000), Math.round(((e.clientY - r.top) / r.height) * 600)];
  };
  return (
    <svg
      ref={ref}
      className="notepad"
      id="notePad"
      viewBox="0 0 1000 600"
      style={{ color }}
      role="img"
      aria-label="Draw here"
      onPointerDown={e => {
        if (off) return;
        cur.current = at(e);
        setStrokes([...strokes, cur.current]);
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          /* (Firefox can refuse it: the pad still gets the moves while the finger is on it) */
        }
      }}
      onPointerMove={e => {
        if (!cur.current) return;
        cur.current = [...cur.current, ...at(e)];
        setStrokes([...strokes.slice(0, -1), cur.current]);
      }}
      onPointerUp={() => {
        // a tap: a dot
        if (cur.current?.length === 2) setStrokes([...strokes.slice(0, -1), [...cur.current, ...cur.current]]);
        cur.current = null;
      }}
    >
      {strokes.map((s, i) => (
        <path key={i} d={pathOf(s.length === 2 ? [...s, ...s] : s)} />
      ))}
    </svg>
  );
}

// ::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::: //
// ------------ //
// | The page | //
// ------------ //
export function Note({ who }: { who: Who | null }) {
  const live = useChalkNotes();
  const [text, setText] = useState('');
  const [strokes, setStrokes] = useState<number[][]>([]);
  const [color, setColor] = useState(COLORS[0][0]);
  const [err, setErr] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false); // sending: the note can't change until it's on the wall
  const act = (p: Promise<{ notes: ChalkNote[] }>) =>
    p.then(
      v => (live.set(v), setErr(''), true),
      e => (setErr((e as Error).message), false)
    );
  async function send() {
    setSent(false);
    setBusy(true);
    const ok = await act(post('api/chalknotes', { text, strokes, color }));
    setBusy(false);
    if (!ok) return;
    setText('');
    setStrokes([]);
    setSent(true);
  }
  const notes = live.notes;
  return (
    <Page id="note" title="Chalk note" who={who}>
      <label className="field">
        <span>Write a few words</span>
        <input
          id="noteText"
          value={text}
          maxLength={140}
          placeholder="Back at 6"
          readOnly={busy}
          onChange={e => setText(e.target.value)}
        />
      </label>
      <div className="sublbl">Or draw</div>
      <Pad strokes={strokes} setStrokes={setStrokes} color={color} off={busy} />
      <div className="segs" role="radiogroup" aria-label="Color">
        {COLORS.map(([c, name]) => (
          <button
            key={c}
            type="button"
            role="radio"
            aria-checked={c === color}
            aria-label={name}
            className={'seg' + (c === color ? ' on' : '')}
            onClick={() => setColor(c)}
          >
            <span className="notedot" style={{ background: c }} />
          </button>
        ))}
      </div>
      <div className="err">{err}</div>
      {sent && <div className="dim">On the wall now. It’s wiped by itself in a day.</div>}
      <div className="actions">
        <Btn disabled={busy || !strokes.length} onClick={() => setStrokes(strokes.slice(0, -1))}>
          Undo
        </Btn>
        <Btn kind="go" id="noteSend" disabled={busy || (!text.trim() && !strokes.length)} onClick={send}>
          Send to the wall
        </Btn>
      </div>
      {notes.length > 0 && (
        <div className="notelist" id="noteList">
          {notes.map(n => (
            <section className="section" key={n.id}>
              <NoteArt n={n} />
              <div className="row">
                <small className="dim" translate="no">
                  {n.by || ''}
                </small>
                <Btn
                  className="fixed"
                  aria-label="Wipe it"
                  onClick={() => act(post('api/chalknotes/delete', { id: n.id }))}
                >
                  ✕
                </Btn>
              </div>
            </section>
          ))}
        </div>
      )}
    </Page>
  );
}

// ::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::: //
