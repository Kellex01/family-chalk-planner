/*
===============================================================================
 Family Chalk Planner | Screens | Pages | Outlook.tsx
===============================================================================
 Purpose:
     📆 6 month outlook: a compact 3x2 grid of the current month and the next
     five months, maximizing space with small fonts and no sidebars, borders,
     or upcoming tasks.
===============================================================================
*/

import { useEffect, useMemo, useState } from 'react';
import type { CSSProperties } from 'react';
import { get } from '../lib/api.ts';
import { subscribe, useLive } from '../lib/live.ts';
import { navigate } from '../lib/nav.ts';
import { surfaceOf } from '../lib/surface.ts';
import type { Who } from '../lib/who.ts';
import { homeHref } from '../routes.ts';
import { MONTHS, addDays, evText } from '../board/Month.tsx';
import type { BoardEvent, MonthData } from '../board/Month.tsx';
import { readable } from '../board/color.ts';
import { TFONTS, themeVals } from '../board/theme.ts';
import type { Theme } from '../board/theme.ts';
import { Menu } from '../ui/Menu.tsx';
import { CloseX } from '../ui/Sheet.tsx';
import { useShell } from '../ui/Shell.tsx';
import './outlook.css';

const SHORT_DAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

function nextMonths(ym: string, count = 6): string[] {
  const [y0, m0] = ym.split('-').map(Number);
  return Array.from({ length: count }, (_, i) => {
    const total = y0 * 12 + (m0 - 1) + i;
    const y = Math.floor(total / 12);
    const m = (total % 12) + 1;
    return `${y}-${String(m).padStart(2, '0')}`;
  });
}

function MiniMonth({
  data,
  bg,
  tv,
  baseYear
}: {
  data: MonthData;
  bg: number;
  tv: Record<string, string>;
  baseYear: number;
}) {
  const g = data.grid;
  const ws = g.weekStart || 0;
  const numColor = readable(tv.numC, bg, 3);
  const wkColor = readable(tv.wkC, bg, 3);
  const evColor = readable(tv.evC, bg, 4.5);
  const alldayColor = readable(tv.alldayC, bg, 4.5);
  const holColor = readable(tv.holC, bg, 4.5);
  const todayColor = readable(tv.todayC, bg, 2.2);
  const headFont = (TFONTS[tv.headF] || TFONTS.script).ff;
  const evFont = (TFONTS[tv.evF] || TFONTS.kalam).ff;
  const numFont = (TFONTS[tv.numF] || TFONTS.kalam).ff;

  const cells: { ds: string; inMonth: boolean; isToday: boolean; evs: BoardEvent[] }[] = [];
  const totalDays = g.weeks * 7;
  for (let i = 0; i < totalDays; i++) {
    const ds = addDays(g.start, i);
    const inMonth = ds.slice(0, 7) === data.ym;
    const isToday = ds === data.today;
    const evs = data.events.filter(e => e.start <= ds && e.end >= ds);
    cells.push({ ds, inMonth, isToday, evs });
  }

  return (
    <section className="mini-cal" aria-label={`${MONTHS[g.m - 1]} ${g.y}`}>
      <div className="mini-head" style={{ fontFamily: headFont, color: numColor }}>
        <span>{MONTHS[g.m - 1]}</span>
        {g.y !== baseYear && <small>{g.y}</small>}
      </div>
      <div className="mini-wks" style={{ color: wkColor }}>
        {Array.from({ length: 7 }, (_, i) => (
          <div key={i}>{SHORT_DAYS[(i + ws) % 7]}</div>
        ))}
      </div>
      <div
        className="mini-grid"
        style={{ gridTemplateRows: `repeat(${g.weeks}, minmax(0, 1fr))` }}
      >
        {cells.map(({ ds, inMonth, isToday, evs }) => (
          <div key={ds} className={'mini-day' + (inMonth ? '' : ' other') + (isToday ? ' today' : '')}>
            <span
              className="mini-num"
              style={{
                fontFamily: numFont,
                color: isToday ? '#141414' : numColor,
                background: isToday ? todayColor : undefined
              }}
            >
              {Number(ds.slice(8))}
            </span>
            <div className="mini-evs" style={{ fontFamily: evFont }}>
              {evs.map((ev, idx) => {
                const multi = ev.start !== ev.end;
                const c =
                  ev.color || ev.calColor
                    ? readable((ev.color || ev.calColor)!, bg)
                    : ev.holiday
                      ? holColor
                      : ev.allDay
                        ? alldayColor
                        : evColor;
                const label = multi ? ev.title : evText(ev, data.cake);
                return (
                  <div
                    key={idx}
                    className={'mini-ev' + (idx === 0 ? ' beside' : '') + (multi ? ' multi' : '')}
                    style={{ color: c }}
                    title={label}
                  >
                    {label}
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

export function Outlook({ who }: { who: Who | null }) {
  const shell = useShell();
  const [menu, setMenu] = useState(false);
  const today = useLive<{ ym: string; today: string }>('api/today', ['calendar']);
  const theme = useLive<Theme>('api/theme', ['theme']);
  const [months, setMonths] = useState<(MonthData | null)[]>([]);

  const yms = useMemo(() => (today.data?.ym ? nextMonths(today.data.ym, 6) : []), [today.data?.ym]);
  const ymsKey = yms.join(',');

  useEffect(() => {
    if (!yms.length) return;
    let dead = false;
    const load = () => {
      Promise.all(yms.map(ym => get<MonthData>('api/month?ym=' + ym).catch(() => null))).then(res => {
        if (!dead) setMonths(res);
      });
    };
    load();
    const offCal = subscribe('calendar', load);
    const offHello = subscribe('hello', load);
    return () => {
      dead = true;
      offCal();
      offHello();
    };
  }, [ymsKey]);

  const tv = useMemo(() => themeVals(theme.data), [theme.data]);
  const sf = surfaceOf(theme.data?.s || 'slate');
  const lineColor = readable(tv.lineC, sf.lum, 1.8);
  const baseYear = today.data?.today ? Number(today.data.today.slice(0, 4)) : new Date().getFullYear();

  return (
    <div
      className="page outlook-page"
      id="outlook"
      style={
        {
          background: `radial-gradient(circle at 50% 40%, ${sf.base[0]}, ${sf.base[1]})`,
          '--mini-line': lineColor
        } as CSSProperties
      }
    >
      {shell.kind === 'none' && (
        <button
          type="button"
          className="btn round outlook-menu"
          aria-label="Menu"
          aria-expanded={menu}
          onClick={() => setMenu(true)}
        >
          ☰
        </button>
      )}
      <div className="outlook-close">
        <CloseX onClose={() => navigate(homeHref(who))} label="Back to the calendar" />
      </div>
      {months.length === 0 ? (
        <div className="outlook-empty">Loading 6 month outlook…</div>
      ) : (
        <div className="outlook-grid">
          {months.map((m, i) =>
            m ? (
              <MiniMonth key={m.ym} data={m} bg={sf.lum} tv={tv} baseYear={baseYear} />
            ) : (
              <div key={yms[i] || i} className="mini-cal" />
            )
          )}
        </div>
      )}
      {menu && <Menu who={who} here="outlook" onClose={() => setMenu(false)} />}
    </div>
  );
}
