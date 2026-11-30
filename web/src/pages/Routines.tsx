/*
===============================================================================
 Family Chalk Planner | Screens | Pages | Routines.tsx
===============================================================================
 Version:   1.4.0
 Author:    Joshua D. Miller, Claude
 Created:   2026-11-28
 Updated:   2026-11-28

 Purpose:
     Morning and bedtime routines on the Chores page: each person's steps
     in order (by their time), with their pictures, the next one to do
     marked, and how many days in a row the routine was finished. The
     routine for this time of day comes first. On a kid's tablet: only
     theirs.

 Used by:
     web/src/pages/Chores.tsx
     web/src/pages/MyDay.tsx
===============================================================================
 CHANGELOG
===============================================================================
 Version   Date         Author    Description
 -------   ----------   -------   --------------------------------------------
 1.4.0     2026-11-28   joshua    New file.
                        claude
===============================================================================
*/

import type { ChoreProgress, ChoresView, Routine } from '../../../shared/chores.ts';
import { clipSrc } from '../board/clip.ts';

// ::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::: //
// ---------- //
// | A step | //
// ---------- //
export interface Step {
  c: ChoreProgress;
  who: string[];
  person?: string; // an "each their own" step: whose
  done: number;
}
const NAMES: Record<Routine, [string, string, string]> = {
  // [title, icon, a streak: "5 mornings in a row"]
  morning: ['Morning', '🌅', 'mornings'],
  bedtime: ['Bedtime', '🌙', 'bedtimes']
};

// each person's routines, steps in order of their time (then as listed); the one for now first
export function routinesOf(d: ChoresView, hour = new Date().getHours()) {
  const order: Routine[] = hour < 14 ? ['morning', 'bedtime'] : ['bedtime', 'morning'];
  const out: { person: string; routine: Routine; steps: Step[] }[] = [];
  for (const p of d.people) {
    if (d.mine && p.id !== d.mine) continue;
    for (const routine of order) {
      const steps = d.chores
        .filter(c => c.routine === routine && c.who.includes(p.id))
        .map((c): Step =>
          'doneEach' in c
            ? { c, who: [p.id], person: p.id, done: c.doneEach[p.id] || 0 }
            : { c, who: c.who, done: c.done || 0 }
        )
        .sort((a, b) => (a.c.at || '99').localeCompare(b.c.at || '99'));
      if (steps.length) out.push({ person: p.id, routine, steps });
    }
  }
  return out;
}

// '19:15' as a routine shows it: '7:15' (morning or bedtime already says which half of the day)
const shortTime = (hm: string) => {
  const [h, m] = hm.split(':').map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, '0')}`;
};

// ::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::: //
// ---------------- //
// | The routines | //
// ---------------- //
export function Routines({
  d,
  can,
  tick,
  big
}: {
  d: ChoresView;
  can: (s: Step) => boolean;
  tick: (s: Step) => void;
  big?: boolean; // a kid's tablet: big steps, big pictures
}) {
  const names = Object.fromEntries(d.people.map(p => [p.id, p.name]));
  const list = routinesOf(d);
  if (!list.length) return null;
  return (
    <div id="routines" className={'routines' + (big ? ' big' : '')}>
      {list.map(({ person, routine, steps }) => {
        const [title, icon, days] = NAMES[routine];
        const next = steps.find(s => s.done < s.c.times);
        const streak = d.streaks?.[person + ':' + routine] || 0;
        return (
          <div className="routine section" key={person + routine} data-routine={routine}>
            <h3>
              {d.mine ? (
                `${icon} ${title}`
              ) : (
                <>
                  {icon} <span translate="no">{names[person]}</span> {title}
                </>
              )}
              <small>
                {next ? `${steps.filter(s => s.done >= s.c.times).length} / ${steps.length}` : 'all done ✓'}
              </small>
            </h3>
            {streak > 1 && <div className="streak">{`⭐ ${streak} ${days} in a row`}</div>}
            <ol>
              {steps.map(s => {
                const full = s.done >= s.c.times;
                return (
                  <li key={s.c.id + (s.person || '')}>
                    <button
                      type="button"
                      className={'check step' + (full ? ' done' : '') + (s === next ? ' next' : '')}
                      aria-pressed={full}
                      disabled={!can(s)}
                      onClick={() => tick(s)}
                    >
                      {s.c.icon ? (
                        <img className="pic" alt="" src={clipSrc(s.c.icon)} />
                      ) : (
                        <span className="box" aria-hidden="true">
                          {full ? '✓' : ''}
                        </span>
                      )}
                      <span className="t">
                        <span translate="no">{s.c.title}</span>
                        {s.c.at && <small className="at"> {shortTime(s.c.at)}</small>}
                        {s.c.times > 1 && <small className="cn">{` ${s.done} of ${s.c.times}`}</small>}
                      </span>
                      {s.c.icon && full && <span className="tick">✓</span>}
                    </button>
                  </li>
                );
              })}
            </ol>
          </div>
        );
      })}
    </div>
  );
}

// ::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::: //
