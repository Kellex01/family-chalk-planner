/*
===============================================================================
 Family Chalk Planner | Screens | Board | WriteIn.tsx
===============================================================================
 Version:   1.6.0
 Author:    Joshua D. Miller, Claude
 Created:   2026-12-13
 Updated:   2026-12-15

 Purpose:
     ✍️ Writing in a day, like a paper planner: a line opens inside the day
     tapped; "swim 6" and Enter puts Swim on the calendar at 6, and the line
     stays open for the next one; Tab goes on to the next day, Esc closes
     it. Under the line, before anything is saved, what it will be ("→ Swim ·
     6:00–7:00 AM") and why (the time written, the family's calendar, a fix
     made before, or a guess), with one tap to flip AM / PM or make it all
     day. A flip is kept on the board, so the same line reads that way next
     time.

 How it fits:
     Board.tsx opens it over a day while ✍️ Write in is on. The line is read
     by shared/when.ts, with what /api/when knows (the recent timed events,
     the fixes, where the morning starts) and the names on the chore list
     and the reward jars. The event goes to the main calendar (/api/events).

 Used by:
     web/src/board/Board.tsx
===============================================================================
 CHANGELOG
===============================================================================
 Version   Date         Author    Description
 -------   ----------   -------   --------------------------------------------
 1.6.0    2026-12-13   joshua    New file. Written with a pen too: the
                        claude    device's own handwriting (Scribble on an
                                  iPad, an S Pen or Gboard on Android) turns
                                  it into text; tapping another day, or Done
                                  writing, saves the line; ✓ Save.

 1.6.0    2026-12-15   joshua    A line can start with a sticker's name.
                        claude

 1.6.0    2026-12-15   joshua    A line drawn across days: the event runs
                        claude    through the last one.
===============================================================================
*/

import { locale } from '../../../shared/i18n.ts';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { post } from '../lib/api.ts';
import { useLive } from '../lib/live.ts';
import { useToday } from '../lib/today.ts';
import { addDays } from './Month.tsx';
import { fixKey, hhmm, read, show } from '../../../shared/when.ts';
import type { Past, Read } from '../../../shared/when.ts';
import type { ChoresView } from '../../../shared/chores.ts';
import type { Jar } from '../../../shared/lists.ts';

interface WhenInfo {
  history: Past[];
  fixes: Record<string, number>;
  morningFrom: number;
}

// ::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::: //
// --------------------- //
// | Why it reads that | //
// --------------------- //
function why(r: Read) {
  const of = r.whose ? `${r.whose}’s “${r.what}”` : `“${r.what}”`;
  const parts = [
    r.how === 'typed'
      ? 'the time you wrote'
      : r.how === 'fixed'
        ? 'you fixed this before'
        : r.how === 'calendar'
          ? `${of} is usually then on your calendar`
          : r.how === 'guess'
            ? r.both
              ? `a guess: ${of} has been both morning and afternoon`
              : 'a guess'
            : 'no time: all day'
  ];
  if (r.usual && !r.allDay) parts.push('its usual length');
  return parts;
}

// ::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::: //
// ---------------------- //
// | The line in a day | //
// ---------------------- //
export function WriteIn({
  date,
  start = '',
  through = '',
  want,
  onDate,
  onClose,
  onSaved
}: {
  date: string;
  start?: string; // what the line starts with: a sticker's name, put on this day
  through?: string; // a line drawn across days: the event runs from this day to that one
  want: string | null; // another day was tapped, or 'done': this line is saved first, like moving down a paper planner
  onDate: (date: string) => void; // go to this day (this one, if the line couldn't be saved)
  onClose: () => void;
  onSaved: (date: string) => void;
}) {
  const when = useLive<WhenInfo>('api/when', ['when', 'calendar']).data;
  const chores = useLive<ChoresView>('api/chores', ['chores']).data;
  const jars = useLive<Jar[]>('api/jars', ['jars']).data;
  const time24 = !!useToday().data?.time24;
  const people = useMemo(
    () => [...(chores?.people || []).map(p => p.name), ...(jars || []).map(j => j.name)],
    [chores, jars]
  );
  const opts = { history: when?.history, fixes: when?.fixes, morningFrom: when?.morningFrom, people, time24 };
  const [text, setText] = useState('');
  const [fix, setFix] = useState<null | 'flip' | 'allday'>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const [box, setBox] = useState<DOMRect | null>(null);

  // over the day itself: where its box is on the screen now (and again when the board is resized)
  useLayoutEffect(() => {
    const place = () => {
      const el = document.querySelector(`#grid [data-date="${date}"]`);
      setBox(el ? el.getBoundingClientRect() : null);
    };
    place();
    addEventListener('resize', place);
    return () => removeEventListener('resize', place);
  }, [date]);
  useEffect(() => {
    setText(start);
    setFix(null);
    setErr('');
  }, [date, start]);
  // (once the box is over its day: it isn't drawn until then)
  const placed = !!box;
  useEffect(() => {
    if (!placed) return;
    input.current?.focus();
    input.current?.select(); // (a sticker’s name, ready to be changed)
  }, [date, placed]);

  const plain = text.trim() ? read(text, opts) : null;
  const r: Read | null = !plain
    ? null
    : fix === 'allday' || through > date // (days long: all day, as the calendar keeps them)
      ? { ...plain, title: plain.allDay ? plain.title : tidyAll(text), allDay: true, start: null, minutes: null }
      : fix === 'flip' && plain.start != null
        ? { ...plain, start: (plain.start + 720) % 1440 }
        : plain;

  async function save() {
    if (!r || !r.title || busy) return false;
    setBusy(true);
    setErr('');
    try {
      await post('api/events', {
        title: r.title,
        date,
        allDay: r.allDay,
        ...(through > date ? { through } : {}),
        ...(r.allDay || r.start == null ? {} : { time: hhmm(r.start), minutes: r.minutes || 60 })
      });
      // a flip is remembered for this line, so it reads the same way next time
      if (fix === 'flip' && r.start != null)
        post('api/when/fix', { key: fixKey(r.title, opts), start: r.start }).catch(() => {});
      setText('');
      setFix(null);
      onSaved(date);
      return true;
    } catch (x) {
      setErr((x as Error).message);
      return false;
    } finally {
      setBusy(false);
      input.current?.focus();
    }
  }

  // leaving this day: what's written on it is saved first (a pen has no Enter key)
  async function leave(to: string) {
    if (r?.title && !(await save())) return onDate(date); // not saved: stay, with the reason
    if (to === 'done') onClose();
    else onDate(to);
  }
  useEffect(() => {
    if (want) void leave(want);
  }, [want]); // (only when another day is asked for)

  if (!box) return null;
  const am = r && r.start != null ? r.start < 720 : false;
  return createPortal(
    <div
      className="writein"
      id="writeIn"
      style={{ left: box.left, top: box.top, width: Math.max(box.width, 220), minHeight: box.height }}
      onPointerDown={e => e.stopPropagation()}
    >
      <input
        ref={input}
        value={text}
        placeholder="Write here… (swim 6, piano 4-4:30)"
        aria-label={`Write an event on ${date}`}
        disabled={busy}
        onChange={e => {
          setText(e.target.value);
          setFix(null);
        }}
        onKeyDown={e => {
          if (e.key === 'Enter') {
            e.preventDefault();
            save();
          } else if (e.key === 'Tab') {
            e.preventDefault();
            void leave(addDays(date, e.shiftKey ? -1 : 1));
          } else if (e.key === 'Escape') onClose();
        }}
      />
      {r && (
        <div className="wpv" aria-live="polite">
          <span className="wsay" translate="no">
            → {show(r, time24)}
          </span>
          {through > date && (
            <span className="wthrough">
              {' '}
              through{' '}
              {new Date(through + 'T12:00:00').toLocaleDateString(locale() || 'en-US', {
                weekday: 'short',
                month: 'short',
                day: 'numeric'
              })}
            </span>
          )}
          <span className="wbtns">
            {!r.allDay && !time24 && (
              <button type="button" onClick={() => setFix(fix === 'flip' ? null : 'flip')}>
                {am ? 'PM?' : 'AM?'}
              </button>
            )}
            {!r.allDay && (
              <button type="button" onClick={() => setFix('allday')}>
                All day
              </button>
            )}
            <button type="button" className="wsave" onClick={() => void save()}>
              ✓ Save
            </button>
            {fix && (
              <button type="button" onClick={() => setFix(null)}>
                Undo
              </button>
            )}
          </span>
          <span className="wwhy">
            {/* one span a reason, so each is translated on its own */}
            {(fix ? ['Fixed by you: the board will remember'] : why(r)).map((w, i) => (
              <span key={i}>{w}</span>
            ))}
          </span>
        </div>
      )}
      {err && <div className="werr">{err}</div>}
      <div className="wtip">Write with your pen or type · tap the next day to keep going</div>
    </div>,
    document.body
  );
}
// all day after all: the whole line is the title ("Sam turns 9")
const tidyAll = (s: string) => {
  const t = s.trim().replace(/\s+/g, ' ');
  return t.charAt(0).toUpperCase() + t.slice(1);
};
