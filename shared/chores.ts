/*
===============================================================================
 Family Chalk Planner | Shared types | chores.ts
===============================================================================
 Version:   1.4.0
 Author:    Joshua D. Miller, Claude
 Updated:   2026-11-28

 Purpose:
     Chores as the server stores them and the screens show them. Shared by
     both, so a change on one side that the other doesn't expect fails the
     build instead of the wall.
===============================================================================
 CHANGELOG
===============================================================================
 Version   Date         Author    Description
 -------   ----------   -------   --------------------------------------------
 0.13.0    2026-11-06   joshua    TypeScript groundwork: type-check, lint and
                        claude    format in CI; chores is the first TypeScript
                                  module.

 1.4.0     2026-11-28   joshua    Routines (morning, bedtime) with a time and
                        claude    a picture for each step; streaks.
===============================================================================
*/

// ::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::: //
// ------------ //
// | The list | //
// ------------ //
export type Every = 'day' | 'week' | 'month';
export type Routine = 'morning' | 'bedtime';
export const ROUTINES: Routine[] = ['morning', 'bedtime'];

export interface Person {
  id: string;
  name: string;
  kid?: boolean;
}

export interface Chore {
  id: string;
  title: string;
  who: string[]; // person ids
  every: Every;
  times: number; // how many times per day / week / month (1-7)
  each?: boolean; // with several people: everyone does their own
  routine?: Routine; // a daily chore: a step of this routine, in order
  at?: string; // 'HH:MM': when (routine steps are in this order)
  icon?: string; // a picture from ⭐ Pictures (its name), for kids who can't read yet
}

export interface ChoreList {
  people: Person[];
  chores: Chore[];
}

// ::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::: //
// --------------- //
// | This period | //
// --------------- //
// The current day / week / month, as keys: '2026-10-28', the date the week  //
// starts, '2026-10'                                                         //
export type Periods = Record<Every, string>;

// ::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::: //
// ------------------------ //
// | What the screens get | //
// ------------------------ //
// What GET /api/chores sends: each chore with how far along it is this      //
// period                                                                    //
export type ChoreProgress = Chore & ({ done: number; by: string | null } | { doneEach: Record<string, number> });

export interface ChoresView {
  people: Person[];
  periods: Periods;
  chores: ChoreProgress[];
  mine: string | null; // on a kid's tablet: whose it is
  streaks: Record<string, number>; // 'person:routine' -> days in a row it was finished (from today or yesterday)
}

// ::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::: //

// the Home Assistant app: its to-do lists on the Chores page (server/ha-todos.ts)
export interface HaTodoView {
  lists: { id: string; name: string; items: { uid: string; title: string; done: boolean }[]; problem?: string }[];
}
