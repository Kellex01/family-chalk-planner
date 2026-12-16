/*
===============================================================================
 Family Chalk Planner | Shared | when.ts
===============================================================================
 Version:   1.6.0
 Author:    Joshua D. Miller, Claude
 Created:   2026-12-13
 Updated:   2026-12-15

 Purpose:
     Reads a line written in a day box, the way a family writes on a paper
     planner ("swim 6", "piano 4-4:30", "party 2pm for 3 hours", "fútbol a
     las 4"), into an event: its title, and its time and length or all day.
     A bare hour with no am or pm ("swim 6") is settled by the first of
     these that knows: a fix the family made before, the family's own
     calendar (that person's events first, when a name from the chore list
     or the reward jars is in the line), and only then a guess (morning
     from 8 unless the board says otherwise). A number that starts the line
     ("3 loads of laundry") is a count, not a time.

 How it fits:
     The screens show what it read before anything is saved, with one tap
     to fix the time; a fix is kept on the board (/api/when) and wins next
     time.

 Known limitations:
     "Sam turns 9" reads as 9 in the morning: a number that ends the line is
     a time. The preview shows it, and one tap makes it all day.

 Used by:
     web/src/board/WriteIn.tsx
     test/when.test.ts
===============================================================================
 CHANGELOG
===============================================================================
 Version   Date         Author    Description
 -------   ----------   -------   --------------------------------------------
 1.6.0    2026-12-13   joshua    New file.
                        claude

 1.6.0    2026-12-15   joshua    Keys a screen sends are checked against the
                        claude    board's own (CodeQL).
===============================================================================
*/

// ::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::: //
// ------------------------- //
// | What it reads, and how | //
// ------------------------- //
// A past event: its title, its start in minutes from midnight, its length.  //
export interface Past {
  title: string;
  start: number;
  minutes: number;
}
export interface WhenOptions {
  history?: Past[]; // the family's recent timed events
  people?: string[]; // names from the chore list and the reward jars
  fixes?: Record<string, number>; // fixKey -> the start the family picked
  morningFrom?: number; // a bare hour from this one to 11 is the morning (8)
  time24?: boolean; // a bare hour is that hour of a 24-hour day
}
// how: what decided the time. whose / what: for "Sam's “practice” is usually am".
export interface Read {
  title: string;
  allDay: boolean;
  start: number | null; // minutes from midnight
  minutes: number | null;
  how: 'typed' | 'fixed' | 'calendar' | 'guess' | 'none';
  whose?: string;
  what?: string;
  both?: true; // the calendar had it both in the morning and the afternoon
  usual?: true; // its length is the usual one from the calendar
}

const AMPM = String.raw`(a\.?m\.?|p\.?m\.?|a|p|de la mañana|de la tarde|de la noche)`;
const T = String.raw`(\d{1,2})(?:[:.h](\d\d))?\s*` + AMPM + '?';
const END = String.raw`(?=\s|$|[,.!])`;
const RANGE = new RegExp(
  String.raw`(?:^|\s|@)(?:from\s+|de\s+|a las\s+|at\s+)?` +
    T +
    String.raw`\s*(?:-|–|—|to|till|until|hasta|a)\s*` +
    T +
    END,
  'i'
);
const WORD = /\b(noon|midday|mediod[ií]a|midnight|medianoche)\b/i;
const ONE = new RegExp(String.raw`(?:^|\s|@)(at\s+|a las\s+|@\s*)?` + T + END, 'gi');
const LEN =
  /\b(?:for\s+|por\s+)?(?:(an?|una?|half an?|media)\s+(hour|hr|hora)|(\d+(?:\.\d+)?)\s*(hours?|hrs?|h|horas?)|(\d+)\s*(minutes?|mins?|m|minutos?))\b/i;

export const key = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9ñ ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
const pmOf = (m: string | undefined) =>
  m ? (/^(?:p|.*tarde|.*noche)/i.test(m) ? true : /^(?:a|.*mañana)/i.test(m) ? false : null) : null;
const tidy = (s: string) => {
  s = s
    .replace(/\s+(at|@|from|for|a las|de|por)\s*$/i, '')
    .replace(/^\s*(at|@|from|a las)\s+/i, '')
    .replace(/\s*@\s*/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^[\s,.\-–]+|[\s,.\-–]+$/g, '');
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : '';
};
const to24 = (h: number, pm: boolean) => (pm ? (h % 12) + 12 : h % 12);
// what decided a bare hour, for the line under the box (without its am or pm)
const info = (d: { pm: boolean } | null) => {
  if (!d) return {};
  const { pm: _pm, ...rest } = d;
  return rest;
};

// ::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::: //
// ------------------------------ //
// | Whose it is, and what it is | //
// ------------------------------ //
// "Sam practice" is Sam's "practice": a word that's a name on the chore     //
// list or a jar is who, the rest is what.                                   //
function split(title: string, o: WhenOptions) {
  const names = (o.people || []).map(key).filter(Boolean);
  const words = key(title).split(' ');
  return {
    who: words.filter(w => names.includes(w)),
    what: words.filter(w => !names.includes(w) && !['and', 'y', '&'].includes(w)).join(' ')
  };
}
// a fix belongs to who + what, in any order: "practice 7 Lily" and "Lily practice 7" are one
export function fixKey(title: string, o: WhenOptions) {
  const t = split(title, o);
  return [...t.who].sort().concat(t.what).join(' ');
}
// the family's past events like this one: that person's own first, else everyone's
function past(title: string, o: WhenOptions) {
  const t = split(title, o);
  const all = (o.history || []).filter(e => split(e.title, o).what === t.what);
  if (!t.who.length) return { list: all, whose: '' };
  const theirs = all.filter(e => t.who.every(w => split(e.title, o).who.includes(w)));
  if (!theirs.length) return { list: all, whose: '' };
  return { list: theirs, whose: t.who.map(w => w[0].toUpperCase() + w.slice(1)).join(' and ') };
}

// An hour (1-12) with no am or pm: which half of the day. The calendar decides only when it's clear (one
// half at least twice as often as the other), so a family split 3 to 2 gets a guess it can see and fix.
function settle(h: number, title: string, o: WhenOptions) {
  const same = (start: number) => Math.floor(start / 60) % 12 === h % 12;
  const fixed = (o.fixes || {})[fixKey(title, o)];
  if (fixed != null && same(fixed)) return { pm: fixed >= 720, how: 'fixed' as const };
  const { list, whose } = past(title, o);
  const seen = list.filter(e => same(e.start));
  const pms = seen.filter(e => e.start >= 720).length,
    ams = seen.length - pms;
  const what = split(title, o).what;
  if (seen.length && (pms >= 2 * ams || ams >= 2 * pms))
    return { pm: pms > ams, how: 'calendar' as const, whose, what };
  const pm = h === 12 || h < (o.morningFrom ?? 8);
  return { pm, how: 'guess' as const, ...(seen.length ? { both: true as const, whose, what } : {}) };
}

function usualLength(title: string, o: WhenOptions) {
  const count = new Map<number, number>();
  for (const e of past(title, o).list) if (e.minutes) count.set(e.minutes, (count.get(e.minutes) || 0) + 1);
  return [...count].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
}

// ::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::: //
// ------------------ //
// | Reading a line | //
// ------------------ //
export function read(text: string, o: WhenOptions = {}): Read {
  let rest = ' ' + text.trim() + ' ';
  let minutes: number | null = null;
  const len = rest.match(LEN);
  if (len) {
    minutes = len[1] ? (/half|media/i.test(len[1]) ? 30 : 60) : len[3] ? Math.round(+len[3] * 60) : +len[5];
    rest = rest.replace(len[0], ' ');
  }
  // a range: "4-5:30", "11-1pm" (11 in the morning), "10 to 11:30am"
  const r = rest.match(RANGE);
  if (r) {
    const [all, h1, m1, a1, h2, m2, a2] = r;
    rest = rest.replace(all, ' ');
    const title = tidy(rest);
    const H1 = +h1,
      H2 = +h2;
    let start: number, end: number;
    let decided: ReturnType<typeof settle> | null = null;
    if (o.time24 || H1 > 12 || H2 > 12) {
      start = H1 * 60 + +(m1 || 0);
      end = H2 * 60 + +(m2 || 0);
    } else {
      const pm2 = pmOf(a2);
      let pm1 = pmOf(a1);
      if (pm1 == null && pm2 == null) pm1 = (decided = settle(H1, title, o)).pm;
      if (pm1 == null) pm1 = !!pm2 && H1 % 12 <= H2 % 12;
      start = to24(H1, pm1) * 60 + +(m1 || 0);
      end = to24(H2, pm2 ?? pm1) * 60 + +(m2 || 0);
      if (end <= start && pm2 == null) end += 720;
    }
    if (end <= start) end += 1440;
    return { title, allDay: false, start, minutes: end - start, how: 'typed', ...info(decided) };
  }
  let start: number | null = null;
  let decided: ReturnType<typeof settle> | null = null;
  const w = rest.match(WORD);
  if (w) {
    rest = rest.replace(w[0], ' ').replace(/\s(at|a las|al)\s*$/i, ' ');
    start = /midnight|medianoche/i.test(w[1]) ? 0 : 720;
  } else {
    // a sure time (am/pm, a colon, "at", over 12) anywhere; a bare number only when it ends the line,
    // names after it aside ("practice 7 Sam"), never one that starts it ("3 loads of laundry")
    const ones = [...rest.matchAll(ONE)];
    const names = (o.people || []).map(key),
      words = rest.trim().split(/\s+/);
    while (words.length && names.includes(key(words[words.length - 1]))) words.pop();
    const core = words.join(' ');
    const sure = (x: RegExpMatchArray) => x[1] || x[3] || x[4] || +x[2] > 12 || +x[2] === 0;
    const one = ones.find(sure) || ones.find(x => core.endsWith(x[0].trim()));
    if (one && +one[2] <= 23 && +(one[3] || 0) < 60) {
      const [all, , h, m, a] = one;
      const H = +h;
      rest = rest.replace(all, ' ');
      let pm = pmOf(a);
      if (o.time24 || H > 12 || H === 0) start = H * 60 + +(m || 0);
      else {
        if (pm == null) pm = (decided = settle(H, tidy(rest), o)).pm;
        start = to24(H, pm) * 60 + +(m || 0);
      }
    }
  }
  if (start == null) return { title: tidy(text), allDay: true, start: null, minutes: null, how: 'none' };
  const title = tidy(rest);
  let usual: true | undefined;
  if (minutes == null) {
    const u = usualLength(title, o);
    minutes = u || 60;
    if (u) usual = true;
  }
  return { title, allDay: false, start, minutes, how: 'typed', ...info(decided), ...(usual ? { usual } : {}) };
}

// ::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::: //
// ---------------- //
// | Showing it | //
// ---------------- //
export const fmt = (min: number, time24?: boolean) => {
  min = ((min % 1440) + 1440) % 1440;
  const h = Math.floor(min / 60),
    m = String(min % 60).padStart(2, '0');
  return time24 ? `${String(h).padStart(2, '0')}:${m}` : `${h % 12 || 12}:${m} ${h < 12 ? 'AM' : 'PM'}`;
};
export const hhmm = (min: number) =>
  `${String(Math.floor(min / 60) % 24).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;
export const show = (r: Read, time24?: boolean) =>
  r.allDay || r.start == null
    ? `${r.title} · all day`
    : `${r.title} · ${fmt(r.start, time24)}–${fmt(r.start + (r.minutes || 60), time24)}`;
