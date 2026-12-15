/*
===============================================================================
 Family Chalk Planner | Screens | Helpers | sectionNames.ts
===============================================================================
 Version:   1.6.0
 Author:    Jon Schiavi, Joshua D. Miller, Claude
 Created:   2026-12-04
 Updated:   2026-12-13

 Purpose:
     What this family calls each section: "School lunch" in place of
     "Meal Plan", "Will's day" in place of "Up Next". The names are the
     board's (kv 'sectionnames', /api/extras), so a section reads the
     same on the wall, in the Notes column, under the week and in the
     lists that pick it.

     A name a family typed is never translated (it is their words, like
     an event's title), so it is shown inside translate="no"; a section
     nobody renamed keeps its built-in name, which still follows the
     board's language.

 How it fits:
     The names ride along on /api/extras, which every screen already
     watches for the weather and the Notes column, so showing them costs
     no extra request.

 Used by:
     web/src/board/Notes.tsx
     web/src/board/Split.tsx
     web/src/pages/Settings.tsx
===============================================================================
 CHANGELOG
===============================================================================
 Version   Date         Author    Description
 -------   ----------   -------   --------------------------------------------
 1.6.0    2026-12-04   jon       New file: a family's own name for each
                        joshua    section.
                        claude
===============================================================================
*/

import { post } from './api.ts';
import { useLive } from './live.ts';
import { sectionName } from '../../../shared/spaces.ts';
import type { SectionNames } from '../../../shared/spaces.ts';

export { NAME_MAX, SECTIONS } from '../../../shared/spaces.ts';
export type { SectionNames } from '../../../shared/spaces.ts';

// ::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::: //
// ---------------------- //
// | Reading and saving | //
// ---------------------- //
export function useSectionNames(): SectionNames {
  return useLive<{ names?: SectionNames }>('api/extras', ['extras']).data?.names || {};
}
// Save one name, or several. An empty one puts the built-in name back.
export async function setSectionNames(names: SectionNames) {
  await post('api/section-names', names);
}

// ::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::: //
// -------------------- //
// | Showing one name | //
// -------------------- //
// The heading a section writes on the board, and the name the lists here    //
// show. A family's own name goes inside translate="no"; a built-in one is   //
// left to the translator.                                                   //
export function SectionHeading({ k, names, className = 'mh' }: { k: string; names: SectionNames; className?: string }) {
  const { text, own } = sectionName(names, k, 'heading');
  return <h3 className={className}>{own ? <span translate="no">{text}</span> : text}</h3>;
}
// for a list of choices: [key, what to show]
export function sectionLabels<T extends string>(keys: readonly T[], names: SectionNames): [T, string][] {
  return keys.map(k => [k, sectionName(names, k, 'label').text]);
}
