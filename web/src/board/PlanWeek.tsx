/*
===============================================================================
 Family Chalk Planner | Screens | Board | PlanWeek.tsx
===============================================================================
 Version:   1.6.0
 Author:    Joshua D. Miller, Claude
 Created:   2026-12-15
 Updated:   2026-12-15

 Purpose:
     🗓️ Plan next week: the last 7 days' events, offered again for the
     next 7 (each moved a week on), the way a family fills in a paper
     planner on Sunday from the week before. Tick what happens again,
     then one tap adds them all to the calendar. What's already on the
     next week (a repeating event, one added before) isn't offered twice;
     holidays, other people's calendars and days-long events aren't
     offered at all.

 How it fits:
     Its months come from /api/month; each event is added with POST
     /api/events, as ✍️ Write in does.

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

import { useEffect, useState } from 'react';
import { locale } from '../../../shared/i18n.ts';
import { get, post } from '../lib/api.ts';
import { Btn } from '../ui/bits.tsx';
import { Sheet } from '../ui/Sheet.tsx';
import { addDays, evText } from './Month.tsx';
import type { BoardEvent, MonthData } from './Month.tsx';
import { offers } from './plan.ts';
import type { Offer } from './plan.ts';

export function PlanWeek({ today, onClose }: { today: string; onClose: () => void }) {
  const [list, setList] = useState<(Offer & { ev: BoardEvent })[] | null>(null);
  const [off, setOff] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  useEffect(() => {
    const yms = [...new Set([addDays(today, -6), today, addDays(today, 7)].map(d => d.slice(0, 7)))];
    Promise.all(yms.map(ym => get<MonthData>('api/month?ym=' + ym)))
      .then(ms => {
        const seen = new Set<string>();
        const all = ms
          .flatMap(m => m.events)
          .filter(e => {
            const k = e.start + e.title + e.hm; // (a month's edges show in two months)
            if (seen.has(k)) return false;
            seen.add(k);
            return true;
          });
        setList(offers(all, today));
      })
      .catch(e => setErr((e as Error).message));
  }, [today]);
  const picked = (list || []).filter(o => !off.has(o.key));
  async function add() {
    setBusy(true);
    setErr('');
    try {
      for (const { date, ev } of picked)
        await post('api/events', {
          title: ev.title,
          date,
          allDay: ev.allDay,
          ...(ev.allDay || !ev.hm ? {} : { time: ev.hm, minutes: ev.minutes || 60 })
        });
      onClose();
    } catch (e) {
      setErr((e as Error).message);
      setBusy(false);
    }
  }
  const day = (d: string) =>
    new Date(d + 'T12:00:00').toLocaleDateString(locale() || 'en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric'
    });
  return (
    <Sheet title="🗓️ Plan next week" id="planWeek" onClose={onClose}>
      <p className="dim">
        Last week’s events, for the same days next week. Untick anything that isn’t happening again.
      </p>
      {!list && !err && <p className="dim">Looking at last week…</p>}
      {list && !list.length && <p className="dim">Nothing from last week to add: next week already has it all.</p>}
      {list && list.length > 0 && (
        <ul className="planlist">
          {list.map(o => (
            <li key={o.key}>
              <label className="tick">
                <input
                  type="checkbox"
                  checked={!off.has(o.key)}
                  onChange={e =>
                    setOff(s => {
                      const n = new Set(s);
                      if (e.target.checked) n.delete(o.key);
                      else n.add(o.key);
                      return n;
                    })
                  }
                />
                <span className="pday">{day(o.date)}</span>
                <span translate="no">{evText(o.ev)}</span>
              </label>
            </li>
          ))}
        </ul>
      )}
      {err && <p className="err">{err}</p>}
      <div className="actions">
        <Btn onClick={onClose}>Not now</Btn>
        <Btn kind="go" disabled={busy || !picked.length} onClick={add}>
          {busy ? 'Adding…' : picked.length === 1 ? 'Add 1 event' : `Add ${picked.length} events`}
        </Btn>
      </div>
    </Sheet>
  );
}
