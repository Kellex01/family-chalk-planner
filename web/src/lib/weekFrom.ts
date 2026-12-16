/*
===============================================================================
 Family Chalk Planner | Screens | Helpers | weekFrom.ts
===============================================================================
 Version:   1.6.0
 Author:    Joshua D. Miller, Colby Way, Jon Schiavi, Claude
 Updated:   2026-12-13

 Purpose:
     Where this screen's 🗓️ Week starts: on the board's first day of the
     week ('board', nothing saved), or on today ('today': today and the
     next 6 days). Kept on the board (kv 'weekfrom'), per screen or per
     person; the admin console sets any screen's.

     And whether it's Split View: the week as a band across the top, and
     the spaces under it (kv 'weekview') — which spaces, how they are
     arranged on the grid (moved and resized), and whether they scroll
     to the rest of a long list instead of trimming it.

 Used by:
     web/src/board/Board.tsx
     web/src/pages/Settings.tsx
===============================================================================
 CHANGELOG
===============================================================================
 Version   Date         Author    Description
 -------   ----------   -------   --------------------------------------------
 1.2.0    2026-11-21   joshua    New file: where the week starts (Colby Way
                        colby     built the same on his board) and Split View
                        claude    (his idea), kept on the board per screen.

 1.6.0    2026-12-04   jon       Split View's spaces arranged on a grid, and
                        joshua    scrolling instead of trimming. The space
                        claude    list moved to shared/spaces.ts.
===============================================================================
*/

import { createContext, useContext } from 'react';
import { post } from './api.ts';
import { tellThisScreen, useLive } from './live.ts';
import { cellsFromSplit } from '../../../shared/spaces.ts';
import type { Cell, Space } from '../../../shared/spaces.ts';

export { CELLS_MAX, CELL_MIN_H, CELL_MIN_W, COLS, ROWS, SPACE_KEYS } from '../../../shared/spaces.ts';
export type { Cell, Space } from '../../../shared/spaces.ts';

export type WeekFrom = 'board' | 'today';

export function useWeekFrom(): WeekFrom {
  return useLive<{ from: string }>('api/weekfrom', ['weekfrom']).data?.from === 'today' ? 'today' : 'board';
}
export async function setWeekFrom(from: WeekFrom) {
  await post('api/weekfrom', { from });
  tellThisScreen('weekfrom');
}

// ::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::: //
// -------------- //
// | Split View | //
// -------------- //
// What can go under the week: photos (one at a time, as they are), room to //
// draw, or one of the Notes column's pages — the list, the names and the    //
// grid they are arranged on all come from shared/spaces.ts.                 //
export interface WeekView {
  split: boolean;
  a: Space;
  b: Space | 'none';
  cells?: Cell[]; // arranged on the grid; absent until someone moves or resizes something
  scroll?: boolean; // the spaces scroll to the rest of a long list instead of trimming it
}
const ALL_WEEK: WeekView = { split: false, a: 'photos', b: 'draw' };
export function useWeekView(): WeekView {
  return useLive<WeekView>('api/weekview', ['weekview']).data || ALL_WEEK;
}
// `cells: null` puts the week back to the two spaces side by side
export async function setWeekView(change: Partial<WeekView> | { cells: null }) {
  await post('api/weekview', change);
  tellThisScreen('weekview');
}
// the spaces a week shows, in the order they are drawn: its own arrangement, else
// the two it has always shown
export const weekCells = (v: WeekView): Cell[] => v.cells || cellsFromSplit(v.a, v.b);

// ::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::: //
// ------------------------- //
// | Scrolling, or trimming | //
// ------------------------- //
// A page inside a space under the week can be told to scroll instead of     //
// trimming what doesn't fit ("+3 more"). The same page in the Notes column  //
// goes on trimming, so a wall nobody touches never shows half a list.      //
export const Scrolling = createContext(false);
export const useScrolling = () => useContext(Scrolling);
