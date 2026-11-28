/*
===============================================================================
 Family Chalk Planner | Screens | UI | TimerRing.tsx
===============================================================================
 Version:   1.4.0
 Author:    Joshua D. Miller, Claude
 Created:   2026-11-28
 Updated:   2026-11-28

 Purpose:
     A timer as a ring of chalk that shrinks as the time runs out ("10
     minutes until we leave"), with the time left in the middle, so a kid
     who can't read a clock can see how long is left. Drawn as a shape
     (sharp on any screen); it only changes when the timers tick.

 Used by:
     web/src/pages/Timers.tsx
     web/src/pages/Chores.tsx, MyDay.tsx (RunningTimers)
===============================================================================
 CHANGELOG
===============================================================================
 Version   Date         Author    Description
 -------   ----------   -------   --------------------------------------------
 1.4.0     2026-11-28   joshua    New file.
                        claude
===============================================================================
*/

import type { Timer } from '../../../shared/lists.ts';
import { fmtLeft, left, useTimers } from '../lib/timers.ts';
import './timerring.css';

const R = 44;
const C = 2 * Math.PI * R;

// ::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::: //
// ------------ //
// | The ring | //
// ------------ //
export function TimerRing({
  t,
  now,
  size = 120,
  label = true
}: {
  t: Timer;
  now: number;
  size?: number;
  label?: boolean;
}) {
  const ms = left(t, now);
  const part = t.state === 'done' ? 0 : Math.min(1, ms / t.duration);
  return (
    <div className={'tring ' + t.state} style={{ width: size, height: size }}>
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <circle className="track" cx="50" cy="50" r={R} />
        {/* from 12 o'clock round: what's left of the time */}
        <circle
          className="left"
          cx="50"
          cy="50"
          r={R}
          style={{ strokeDasharray: `${C * part} ${C}` }}
          transform="rotate(-90 50 50)"
        />
      </svg>
      {label && <span className="tringt chalk">{t.state === 'done' ? 'Done!' : fmtLeft(ms)}</span>}
    </div>
  );
}

// ::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::: //
// -------------------------- //
// | The timers running now | //
// -------------------------- //
// On a kid's tablet, above their chores: what's counting down, big          //
export function RunningTimers() {
  const { timers, now } = useTimers();
  const on = timers.filter(t => t.state !== 'paused');
  if (!on.length) return null;
  return (
    <div className="trings" id="runningTimers">
      {on.map(t => (
        <div className="tringcard" key={t.id}>
          <TimerRing t={t} now={now} size={140} />
          <b translate="no">{t.name}</b>
        </div>
      ))}
    </div>
  );
}

// ::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::: //
