/*
===============================================================================
 Family Chalk Planner | Screens | Board | HaAlerts.tsx
===============================================================================
 Version:   1.6.0
 Author:    Joshua D. Miller, Claude
 Created:   2026-12-15
 Updated:   2026-12-15

 Purpose:
     The Home Assistant app's alerts (server/haalerts.ts) at the top of
     the Notes column, in chalk: "🚗 The garage is open · 12 min". They
     wait there, never over the board, and go when Home Assistant says
     it's over.

 Used by:
     web/src/board/Notes.tsx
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
import { useLive } from '../lib/live.ts';

interface Alert {
  entity: string;
  text: string;
  since: number;
}

// how long: "just now", "12 min", "2 hr"
const ago = (ms: number) => {
  const m = Math.floor(ms / 60e3);
  return m < 1 ? 'just now' : m < 60 ? `${m} min` : `${Math.floor(m / 60)} hr`;
};

export function HaAlerts() {
  const alerts = useLive<{ alerts: Alert[] }>('api/haalerts', ['haalerts']).data?.alerts || [];
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!alerts.length) return;
    const t = setInterval(() => setNow(Date.now()), 60e3);
    return () => clearInterval(t);
  }, [alerts.length]);
  if (!alerts.length) return null;
  return (
    <ul className="haalerts" id="haAlerts" aria-live="polite">
      {alerts.map(a => (
        <li key={a.entity + a.text} className="chalk">
          <span translate="no">{a.text}</span> <small>· {ago(now - a.since)}</small>
        </li>
      ))}
    </ul>
  );
}
