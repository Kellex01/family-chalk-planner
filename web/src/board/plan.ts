/*
===============================================================================
 Family Chalk Planner | Screens | Board | plan.ts
===============================================================================
 Version:   1.6.0
 Author:    Joshua D. Miller, Claude
 Created:   2026-12-15
 Updated:   2026-12-15

 Purpose:
     🗓️ Plan next week's choice of what to offer: the last 7 days' events
     (ending today), each a week on, less what next week already has.
     Only the family's own one-day events: no holidays, nothing from a
     calendar it only reads or someone else's, no school lunch.

 Used by:
     web/src/board/PlanWeek.tsx
     test/plan.test.ts
===============================================================================
 CHANGELOG
===============================================================================
 Version   Date         Author    Description
 -------   ----------   -------   --------------------------------------------
 1.6.0    2026-12-15   joshua    New file.
                        claude
===============================================================================
*/

// (the parts of a board event this needs: web/src/board/Month.tsx's BoardEvent)
export interface PlanEvent {
  title: string;
  start: string;
  end: string;
  allDay: boolean;
  hm?: string | null;
  holiday?: boolean;
  readOnly?: boolean;
  cal?: string;
  lunch?: unknown;
}

const addDays = (d: string, n: number) => new Date(Date.parse(d + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);

export interface Offer {
  key: string;
  date: string; // next week's
  ev: PlanEvent;
}

// last week's events that could happen again next week (from tomorrow), less what's already there
export function offers<E extends PlanEvent>(events: E[], today: string): (Offer & { ev: E })[] {
  const from = addDays(today, -6);
  const next = new Set(events.map(e => e.start + '|' + e.title.trim().toLowerCase()));
  const out: (Offer & { ev: E })[] = [];
  for (const ev of events) {
    if (ev.start < from || ev.start > today || ev.start !== ev.end) continue;
    if (ev.holiday || ev.readOnly || ev.cal || ev.lunch) continue; // (only what the family put on its own calendar)
    const date = addDays(ev.start, 7);
    const key = date + '|' + ev.title.trim().toLowerCase();
    if (next.has(key) || out.some(o => o.key === key)) continue;
    out.push({ key, date, ev });
  }
  return out.sort((a, b) =>
    a.date === b.date ? ((a.ev.hm || '') < (b.ev.hm || '') ? -1 : 1) : a.date < b.date ? -1 : 1
  );
}
