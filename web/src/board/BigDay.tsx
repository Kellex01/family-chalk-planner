/*
===============================================================================
 Family Chalk Planner | Screens | Board | BigDay.tsx
===============================================================================
 Version:   1.4.0
 Author:    Joshua D. Miller, Claude
 Created:   2026-11-28
 Updated:   2026-11-28

 Purpose:
     Big-day mode (⚙️ Settings → Birthdays; off unless asked): on a
     birthday, or a day starred ⭐ for a countdown, the board gets a
     border, the Notes column's heading becomes the name, big, and
     confetti falls once. Confetti stays still with "reduce motion" on,
     and overnight.

 Used by:
     web/src/board/Board.tsx
     web/src/board/Notes.tsx
===============================================================================
 CHANGELOG
===============================================================================
 Version   Date         Author    Description
 -------   ----------   -------   --------------------------------------------
 1.4.0     2026-11-28   joshua    New file.
                        claude
===============================================================================
*/

import { useEffect, useState } from 'react';
import { useLive } from '../lib/live.ts';
import './bigday.css';

// ::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::: //
// ------------------- //
// | Today's big day | //
// ------------------- //
export interface BigDay {
  icon: string;
  name: string;
  birthday: boolean;
}
export function useBigDay(): BigDay | null {
  return useLive<{ day: BigDay | null }>('api/bigday', ['calendar', 'countdowns']).data?.day || null;
}

// ::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::: //
// ------------ //
// | Confetti | //
// ------------ //
// Once per screen per day, for 5 seconds. Pieces of chalk-colored paper     //
// falling, made with CSS (nothing runs once they've landed).                //
const COLORS = ['#F6B3CB', '#F2D479', '#9CC9E6', '#A9D8A0', '#C9B3F0', '#F4A672'];
const seen = (key: string) => {
  try {
    if (sessionStorage.getItem('bigday') === key) return true;
    sessionStorage.setItem('bigday', key);
  } catch {
    /* no storage: once per page load */
  }
  return false;
};
export function Confetti({ day }: { day: BigDay }) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let t: ReturnType<typeof setTimeout>;
    const go = () => {
      const now = new Date();
      // shortcut: overnight is 9pm-6am here, not the screen's own overnight hours; use those if they're ever easy to read
      if (now.getHours() < 6) {
        // (a big day the screen found before 6: its confetti at 6)
        const six = new Date(now);
        six.setHours(6, 0, 0, 0);
        t = setTimeout(go, six.getTime() - now.getTime());
        return;
      }
      if (now.getHours() >= 21 || seen(now.toDateString() + day.name)) return;
      setOn(true);
      t = setTimeout(() => setOn(false), 5000);
    };
    go();
    return () => clearTimeout(t);
  }, [day.name]);
  if (!on) return null;
  return (
    <div className="bigconfetti" aria-hidden="true">
      {Array.from({ length: 40 }, (_, i) => (
        <i
          key={i}
          style={{
            left: `${(i * 37) % 100}%`,
            background: COLORS[i % COLORS.length],
            animationDelay: `${(i % 10) * 0.12}s`,
            animationDuration: `${2.6 + (i % 7) * 0.25}s`,
            ['--spin' as string]: `${(i % 2 ? 1 : -1) * (360 + i * 25)}deg`
          }}
        />
      ))}
    </div>
  );
}

// ::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::: //
