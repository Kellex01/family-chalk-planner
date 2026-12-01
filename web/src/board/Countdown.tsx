/*
===============================================================================
 Family Chalk Planner | Screens | Board | Countdown.tsx
===============================================================================
 Version:   1.4.0
 Author:    Joshua D. Miller, Claude
 Created:   2026-11-17
 Updated:   2026-11-28

 Purpose:
     The fun side of countdowns. A big card for the next one: its picture,
     the number of sleeps (or days) in big chalk numbers, and its name; on
     the day it turns into "It's today!" with a short burst of confetti.
     On a kid’s tablet a festive garland hangs under it: one a day, so one
     comes off each morning.

 How it fits:
     The card shows on a kid's tablet (above their chores) and on the
     overnight slideshow; the numbers come from /api/countdowns and the
     screen's own choice of sleeps or days (web/src/lib/countdowns.ts).

 Known limitations:
     The garland shows up to 31 (a month); further out, it says how
     many more. Confetti is skipped when the screen asks for less motion.

 Used by:
     web/src/pages/Chores.tsx
     web/src/board/Slideshow.tsx
===============================================================================
 CHANGELOG
===============================================================================
 Version   Date         Author    Description
 -------   ----------   -------   --------------------------------------------
 1.1.0    2026-11-17   joshua    New file: the big countdown card, the paper
                        claude    chain and "It's today!".

 1.4.0     2026-11-28   joshua    A festive garland that suits the day
                        claude    (lights, eggs, pumpkins, hearts, balloons,
                                  flags) instead of the paper chain.
===============================================================================
*/

import { useMemo } from 'react';
import { howLong } from '../lib/countdowns.ts';
import type { Countdown } from '../lib/countdowns.ts';
import './countdown.css';

// ::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::: //
// ---------------- //
// | The big card | //
// ---------------- //
// size 'big' on a kid's tablet; 'corner' on the slideshow (smaller, calm).  //
export function CountdownCard({
  c,
  sleeps,
  size = 'big',
  chain = false
}: {
  c: Countdown;
  sleeps: boolean;
  size?: 'big' | 'corner';
  chain?: boolean;
}) {
  const today = c.days <= 0;
  const unit = sleeps ? (c.days === 1 ? 'sleep' : 'sleeps') : c.days === 1 ? 'day' : 'days';
  return (
    <section
      className={'cdcard ' + size + (today ? ' today' : '')}
      id={size === 'big' ? 'cdCard' : 'cdCorner'}
      aria-label={today ? `${c.title} is today` : `${c.title}: ${howLong(c.days, sleeps)} to go`}
    >
      {today && size === 'big' && <Confetti />}
      <div className="cdpic emoji" aria-hidden="true">
        {c.icon}
      </div>
      {today ? (
        <div className="cdtext">
          <div className="cdtoday">It’s today!</div>
          <div className="cdtitle">{c.title}</div>
        </div>
      ) : (
        <div className="cdtext">
          <div className="cdnum">
            <b>{c.days}</b> <span>{unit} to go</span>
          </div>
          <div className="cdtitle">until {c.title}</div>
        </div>
      )}
      {chain && !today && <PaperChain days={c.days} c={c} />}
    </section>
  );
}

// ::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::: //
// ----------------------- //
// | The festive garland | //
// ----------------------- //
// One on the string for each day left, and one comes off each morning: what //
// hangs on it suits the day: lights for Christmas, eggs for Easter,         //
// pumpkins for Halloween, hearts for Valentine's, balloons for a birthday,  //
// and flags for anything else. Drawn as shapes, so it's sharp anywhere.     //
const LINK_COLORS = ['#F6B3CB', '#F2D479', '#9CC9E6', '#A9D8A0', '#E8A35C', '#B49CE0'];
type Garland = 'lights' | 'eggs' | 'pumpkins' | 'hearts' | 'balloons' | 'flags';
const COLORS: Record<Garland, string[]> = {
  lights: ['#FF6B6B', '#FFD45E', '#5ED37A', '#5EB8FF', '#FF9F43', '#D17BFF'],
  eggs: ['#F6B3CB', '#BFE3A4', '#B9D8F2', '#F7E08A', '#D9C2F0'],
  pumpkins: ['#F08A2E', '#E8772A', '#F59B3F'],
  hearts: ['#F06A8A', '#F6B3CB', '#E8455F'],
  balloons: LINK_COLORS,
  flags: LINK_COLORS
};
export function garlandOf(c: Pick<Countdown, 'icon' | 'title'>): Garland {
  const t = c.icon + ' ' + c.title;
  if (/🎄|🎅|⛄|christmas|xmas|hanukkah|navidad/i.test(t)) return 'lights';
  if (/🐰|🥚|easter|pascua/i.test(t)) return 'eggs';
  if (/🎃|halloween/i.test(t)) return 'pumpkins';
  if (/💝|❤|valentine/i.test(t)) return 'hearts';
  if (/🎂|🎁|🎈|birthday|bday|party|cumplea/i.test(t)) return 'balloons';
  return 'flags';
}
const MAX_LINKS = 31;
const PER_ROW = 12; // on the string before it carries on below
const STEP = 40; // from one to the next
const H = 62;
// one thing on the string, hanging from (x, y)
function Hung({ kind, x, y, color }: { kind: Garland; x: number; y: number; color: string }) {
  switch (kind) {
    case 'lights':
      return (
        <g className="link">
          <circle cx={x} cy={y + 20} r={13} fill={color} opacity={0.22} />
          <rect x={x - 4} y={y} width={8} height={7} rx={1.5} fill="#8A8F98" />
          <path
            d={`M${x} ${y + 6} C${x + 10} ${y + 12} ${x + 8} ${y + 26} ${x} ${y + 30} C${x - 8} ${y + 26} ${x - 10} ${y + 12} ${x} ${y + 6}Z`}
            fill={color}
          />
          <ellipse cx={x - 3} cy={y + 14} rx={2} ry={4} fill="#fff" opacity={0.55} />
        </g>
      );
    case 'eggs':
      return (
        <g className="link">
          <line x1={x} y1={y} x2={x} y2={y + 5} stroke="#EDEAE0" strokeWidth={2} />
          <ellipse cx={x} cy={y + 19} rx={10} ry={14} fill={color} />
          <path
            d={`M${x - 10} ${y + 18} l4 -4 l4 4 l4 -4 l4 4 l4 -4`}
            fill="none"
            stroke="#fff"
            strokeWidth={2}
            opacity={0.8}
          />
          <circle cx={x - 3} cy={y + 27} r={1.8} fill="#fff" opacity={0.8} />
          <circle cx={x + 4} cy={y + 26} r={1.8} fill="#fff" opacity={0.8} />
        </g>
      );
    case 'pumpkins':
      return (
        <g className="link">
          <line x1={x} y1={y} x2={x} y2={y + 6} stroke="#EDEAE0" strokeWidth={2} />
          <rect x={x - 2} y={y + 5} width={4} height={6} rx={1} fill="#6BA34A" />
          <ellipse cx={x - 6} cy={y + 21} rx={8} ry={10} fill={color} />
          <ellipse cx={x + 6} cy={y + 21} rx={8} ry={10} fill={color} />
          <ellipse cx={x} cy={y + 21} rx={8} ry={11} fill={color} stroke="rgba(0,0,0,0.18)" strokeWidth={1.5} />
        </g>
      );
    case 'hearts':
      return (
        <g className="link">
          <line x1={x} y1={y} x2={x} y2={y + 7} stroke="#EDEAE0" strokeWidth={2} />
          <path
            d={`M${x} ${y + 32} C${x - 22} ${y + 18} ${x - 10} ${y + 2} ${x} ${y + 12} C${x + 10} ${y + 2} ${x + 22} ${y + 18} ${x} ${y + 32}Z`}
            fill={color}
          />
        </g>
      );
    case 'balloons':
      return (
        <g className="link">
          <path d={`M${x} ${y} q3 6 0 10`} fill="none" stroke="#EDEAE0" strokeWidth={1.5} />
          <ellipse cx={x} cy={y + 24} rx={10} ry={13} fill={color} />
          <path d={`M${x - 3} ${y + 38} l3 -3 l3 3z`} fill={color} />
          <ellipse cx={x - 4} cy={y + 19} rx={2.2} ry={4} fill="#fff" opacity={0.5} />
        </g>
      );
    default:
      return <path className="link" d={`M${x - 14} ${y} L${x + 14} ${y} L${x} ${y + 28}Z`} fill={color} />;
  }
}
export function PaperChain({ days, c }: { days: number; c: Pick<Countdown, 'icon' | 'title'> }) {
  const kind = garlandOf(c);
  const colors = COLORS[kind];
  const n = Math.max(0, Math.min(days, MAX_LINKS));
  const rows = Array.from({ length: Math.ceil(n / PER_ROW) }, (_, r) =>
    Array.from({ length: Math.min(PER_ROW, n - r * PER_ROW) }, (_, i) => r * PER_ROW + i)
  );
  // the string sags a little between each one
  const yOf = (i: number) => 8 + (i % 2 ? 4 : 0);
  return (
    <div
      className={'chain ' + kind}
      data-garland={kind}
      role="img"
      aria-label={`A garland with ${days} on it, one for each day`}
    >
      {rows.map((row, r) => {
        const w = row.length * STEP + 24;
        const xs = row.map((_, i) => i * STEP + 30);
        // the string: from the top-left corner, dipping a little between each one, up to the top-right corner
        let wire = `M6 4 Q18 ${yOf(0) + 6} ${xs[0]} ${yOf(0)}`;
        for (let i = 1; i < xs.length; i++) wire += ` Q${xs[i] - STEP / 2} ${yOf(i) + 8} ${xs[i]} ${yOf(i)}`;
        return (
          <svg key={r} width={w} height={H} viewBox={`0 0 ${w} ${H}`}>
            <path className="wire" d={wire + ` Q${w - 10} ${yOf(row.length) + 6} ${w - 2} 4`} />
            {row.map((k, i) => (
              <Hung key={k} kind={kind} x={xs[i]} y={yOf(i)} color={colors[k % colors.length]} />
            ))}
          </svg>
        );
      })}
      {days > MAX_LINKS && <span className="chainmore">+{days - MAX_LINKS} more</span>}
    </div>
  );
}

// ::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::: //
// ------------ //
// | Confetti | //
// ------------ //
// A short burst when the day comes (about 3 seconds, once).                 //
function Confetti() {
  const bits = useMemo(
    () =>
      Array.from({ length: 36 }, (_, i) => ({
        left: Math.round(((i * 37) % 100) + (i % 3)),
        delay: ((i * 53) % 90) / 100,
        color: LINK_COLORS[i % LINK_COLORS.length],
        turn: (i * 47) % 360
      })),
    []
  );
  return (
    <div className="confetti" aria-hidden="true">
      {bits.map((b, i) => (
        <i
          key={i}
          style={{
            left: b.left + '%',
            background: b.color,
            animationDelay: b.delay + 's',
            transform: `rotate(${b.turn}deg)`
          }}
        />
      ))}
    </div>
  );
}

// ::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::: //
