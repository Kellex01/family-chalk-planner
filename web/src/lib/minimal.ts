/*
===============================================================================
 Family Chalk Planner | Screens | Helpers | minimal.ts
===============================================================================
 Version:   1.6.0
 Author:    Joshua D. Miller, Claude
 Created:   2026-12-15
 Updated:   2026-12-15

 Purpose:
     ▤ Minimal, an idea from Jon Schiavi: this screen's layout (the full
     board, or Minimal: the month and today at a glance, decorations set
     aside) and its look (the board's own chalk, or Plain, light or dark).
     "auto", the default, is Minimal on a phone (under 600 px wide) and
     the full board on anything bigger; a wall (nobody signed in) is
     never auto. Kept on the board per screen or person (kv 'minimal');
     <html data-minimal data-plain> carries it to the CSS.

 Used by:
     web/src/board/Board.tsx
     web/src/pages/Settings.tsx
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
import { post } from './api.ts';
import { tellThisScreen, useLive } from './live.ts';

export interface MinimalPref {
  layout: 'full' | 'minimal' | 'auto';
  look: 'board' | 'plain';
  colors: 'light' | 'dark' | 'system';
  start: 'list' | 'month';
}
export const MINIMAL_DEFAULT: MinimalPref = { layout: 'auto', look: 'board', colors: 'system', start: 'list' };
export const PHONE = '(max-width: 599px)';

// what this screen shows: Minimal or not, Plain's colors (null: the board's chalk), and a phone's List
export function settle(p: MinimalPref, phone: boolean, wall: boolean, dark: boolean) {
  const on = p.layout === 'minimal' || (p.layout === 'auto' && phone && !wall);
  const plain = on && p.look === 'plain' ? (p.colors === 'system' ? (dark ? 'dark' : 'light') : p.colors) : null;
  return { on, plain, phone: on && phone, list: on && phone && p.start === 'list' };
}

const useMedia = (q: string) => {
  const [m, setM] = useState(() => matchMedia(q).matches);
  useEffect(() => {
    const mq = matchMedia(q);
    const on = () => setM(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, [q]);
  return m;
};

export function useMinimalPref(): MinimalPref {
  const mine = useLive<{ mine: Partial<MinimalPref> | null }>('api/minimal', ['minimal']).data?.mine;
  return { ...MINIMAL_DEFAULT, ...(mine || {}) };
}
export async function setMinimal(change: Partial<MinimalPref>, now: MinimalPref) {
  await post('api/minimal', { value: { ...now, ...change } });
  tellThisScreen('minimal');
}

// wall: a screen nobody's signed in on (never Minimal by itself)
export function useMinimal(wall: boolean) {
  const pref = useMinimalPref();
  const phone = useMedia(PHONE);
  const dark = useMedia('(prefers-color-scheme: dark)');
  const s = settle(pref, phone, wall, dark);
  useEffect(() => {
    const h = document.documentElement;
    if (s.on) h.dataset.minimal = s.phone ? 'phone' : 'tablet';
    else delete h.dataset.minimal;
    if (s.plain) h.dataset.plain = s.plain;
    else delete h.dataset.plain;
  }, [s.on, s.phone, s.plain]);
  return { ...s, pref };
}
