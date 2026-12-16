/*
===============================================================================
 Family Chalk Planner | Screens | Pages | ChoresEditor.tsx
===============================================================================
 Version:   1.6.0
 Author:    Joshua D. Miller, Colby Way, Claude
 Created:   2026-11-07
 Updated:   2026-12-15

 Purpose:
     Changing the chores (signed-in people): the people, and each chore's
     name, who does it, how often and how many times. Only what changed is
     sent, one chore at a time, so a phone and a tablet changing the list
     at once don't undo each other.

 Used by:
     web/src/pages/Chores.tsx
===============================================================================
 CHANGELOG
===============================================================================
 Version   Date         Author    Description
 -------   ----------   -------   --------------------------------------------
 0.13.0    2026-11-07   joshua    The new screens (React + TypeScript): meal
                        colby     plan, reminders, timers, pantry, jars and
                        claude    chores.

 1.2.0    2026-11-21   joshua    "Discard your changes?" when it's closed
                        claude    with changes.

 1.4.0     2026-11-28   joshua    A daily chore can be part of the morning or
                        claude    bedtime routine, at a time, and any chore
                                  can have a picture.

                                  Pictures in one style (Colorful or Chalk),
                                  so a routine's steps match.

                                  A late answer to an older search is ignored.

 1.6.0    2026-12-15   joshua    Each person's color; 🔄 Take turns for a chore
                        claude    with several people.
===============================================================================
*/

import { useEffect, useState } from 'react';
import type { Chore, ChoreList, ChoresView, Every, Person, Routine } from '../../../shared/chores.ts';
import { PERSON_COLORS } from '../../../shared/chores.ts';
import { get, post } from '../lib/api.ts';
import { clipSrc } from '../board/clip.ts';
import { Btn, Segs } from '../ui/bits.tsx';
import { Sheet, useChanged } from '../ui/Sheet.tsx';

// ::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::: //
// ------------- //
// | How often | //
// ------------- //
const EVERY: [Every, string][] = [
  ['day', 'Every day'],
  ['week', 'Every week'],
  ['month', 'Every month']
];
const ROUTINE: ['' | Routine, string][] = [
  ['', 'Any time'],
  ['morning', '🌅 Morning'],
  ['bedtime', '🌙 Bedtime']
];
const newId = (p: string) => p + Math.random().toString(36).slice(2, 10);
// one style for every chore's picture, so a routine's steps match: colorful (Fluent's flat emoji) or chalk
// drawings in the board's chalk white
const LOOKS: [string, string][] = [
  ['', 'Colorful'],
  ['gi', 'Chalk']
];
let lastLook = ''; // the style picked last, for the next chore

// ::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::: //
// ------------------------- //
// | A picture for a chore | //
// ------------------------- //
// Searches ⭐ Pictures (starting from the chore's own words), for kids who  //
// can't read yet                                                           //
function PicturePick({ title, icon, onPick }: { title: string; icon?: string; onPick: (n?: string) => void }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState(title.split(/\s+/).filter(w => w.length > 2)[0] || '');
  const [look, setLook] = useState(lastLook);
  const [found, setFound] = useState<string[]>([]);
  useEffect(() => {
    if (!open || !q.trim()) return setFound([]);
    let old = false; // (a search typed over: its answer, arriving late, is ignored)
    const t = setTimeout(
      () =>
        get<{ found: { looks: string[]; sets: string[] }[] }>('api/clip/search?q=' + encodeURIComponent(q.trim())).then(
          // each subject in this style only (a subject without one in it isn't shown)
          r =>
            old ||
            setFound(
              r.found
                .map(f => f.looks[f.sets.indexOf(look)])
                .filter(Boolean)
                .slice(0, 24)
            ),
          () => old || setFound([])
        ),
      200
    );
    return () => {
      old = true;
      clearTimeout(t);
    };
  }, [open, q, look]);
  if (!open)
    return (
      <div className="row chedpic">
        {icon && <img alt="" src={clipSrc(icon)} />}
        <Btn className="fixed" onClick={() => setOpen(true)}>
          🖼 {icon ? 'Another picture' : 'A picture'}
        </Btn>
        {icon && (
          <Btn className="fixed" aria-label="No picture" onClick={() => onPick(undefined)}>
            ✕
          </Btn>
        )}
      </div>
    );
  return (
    <div className="chedpics">
      <label className="field">
        <span>Find a picture</span>
        <input value={q} autoFocus onChange={e => setQ(e.target.value)} />
      </label>
      <Segs
        label="Style"
        value={look}
        options={LOOKS}
        onChange={v => {
          setLook(v);
          lastLook = v;
        }}
      />
      {q.trim() && !found.length && (
        <div className="dim">Nothing in this style: try another word, or the other style</div>
      )}
      <div className="tiles">
        {found.map(n => (
          <button
            key={n}
            type="button"
            className={'seg' + (n === icon ? ' on' : '')}
            aria-label={n}
            onClick={() => {
              onPick(n);
              setOpen(false);
            }}
          >
            <img alt="" loading="lazy" src={clipSrc(n)} />
          </button>
        ))}
      </div>
      <Btn onClick={() => setOpen(false)}>Done</Btn>
    </div>
  );
}
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

// ::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::: //
// ---------------------- //
// | Editing the chores | //
// ---------------------- //
// The whole list is edited here and saved at once; an example list can be   //
// loaded to start from.                                                     //
// what 🔄 Take turns means, for each how often
const TURNS: Record<Every, string> = {
  day: 'They take turns, one each day, in the family’s order',
  week: 'They take turns, one each week, in the family’s order',
  month: 'They take turns, one each month, in the family’s order'
};

export function ChoresEditor({
  data,
  onClose,
  onSaved
}: {
  data: ChoreList;
  onClose: () => void;
  onSaved: (v: ChoresView) => void;
}) {
  const strip = (c: Chore & { everyone?: string[] }): Chore => ({
    id: c.id,
    title: c.title,
    who: c.everyone || c.who, // (a chore that rotates: everyone in it, not only whose turn it is)
    every: c.every,
    times: c.times,
    ...(c.each ? { each: true } : {}),
    ...(c.rotate && !c.each ? { rotate: true } : {}),
    ...(c.every === 'day' && c.routine ? { routine: c.routine } : {}),
    ...(c.at ? { at: c.at } : {}),
    ...(c.icon ? { icon: c.icon } : {})
  });
  const [people, setPeople] = useState<Person[]>(data.people);
  const [chores, setChores] = useState<Chore[]>(data.chores.map(strip));
  const [tab, setTab] = useState<Every>('day');
  const [focus, setFocus] = useState<string | null>(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const changed = useChanged({ people, chores }); // (✕ with changes: "Discard your changes?")
  const change = (id: string, f: Partial<Chore>) => setChores(cs => cs.map(c => (c.id === id ? { ...c, ...f } : c)));

  async function save() {
    setErr('');
    setBusy(true);
    try {
      let v: ChoresView | null = null;
      const ppl = people.filter(p => p.name.trim());
      if (!same(ppl, data.people)) v = await post<ChoresView>('api/chores/people', { people: ppl });
      const before = new Map(data.chores.map(c => [c.id, strip(c)]));
      const ids = new Set(ppl.map(p => p.id));
      const keep = chores
        .map(c =>
          strip({
            ...c,
            who: c.who.filter(id => ids.has(id)),
            each: c.each && c.who.filter(id => ids.has(id)).length > 1,
            rotate: c.rotate && c.who.filter(id => ids.has(id)).length > 1
          })
        )
        .filter(c => c.title.trim() && c.who.length);
      for (const c of keep) if (!same(before.get(c.id), c)) v = await post<ChoresView>('api/chores/item', { chore: c });
      for (const id of before.keys())
        if (!keep.some(c => c.id === id)) v = await post<ChoresView>('api/chores/item/delete', { id });
      if (v) onSaved(v);
      onClose();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function example() {
    if (!confirm('Replace the list with an example family schedule? You can rename the people and change anything.'))
      return;
    try {
      onSaved(await post<ChoresView>('api/chores/save', { example: true }));
      onClose();
    } catch (e) {
      setErr((e as Error).message);
    }
  }

  return (
    <Sheet title="Change the chores" onClose={onClose} dirty={changed} id="chedmodal">
      <section>
        <div className="dim small">The family</div>
        <div id="chedPeople" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {people.map((p, i) => (
            <div className="row" key={p.id}>
              <label className="field">
                <span className="sr">Name</span>
                <input
                  value={p.name}
                  maxLength={20}
                  placeholder="Name"
                  onChange={e => setPeople(ps => ps.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))}
                />
              </label>
              <label className="fixed pcolor" title="Their color on the board">
                <span className="sr">{`Color for ${p.name || '?'}`}</span>
                <input
                  type="color"
                  value={p.color || PERSON_COLORS[i % PERSON_COLORS.length]}
                  onChange={e => setPeople(ps => ps.map((x, j) => (j === i ? { ...x, color: e.target.value } : x)))}
                />
              </label>
              <div className="fixed">
                <Segs
                  label={`${p.name} is`}
                  value={p.kid ? 'kid' : 'grown'}
                  options={[
                    ['grown', 'Grown-up'],
                    ['kid', 'Kid']
                  ]}
                  onChange={v =>
                    setPeople(ps =>
                      ps.map((x, j) =>
                        j === i
                          ? {
                              id: x.id,
                              name: x.name,
                              ...(v === 'kid' ? { kid: true } : {}),
                              ...(x.color ? { color: x.color } : {})
                            }
                          : x
                      )
                    )
                  }
                />
              </div>
              <Btn
                className="fixed"
                aria-label={`Remove ${p.name}`}
                onClick={() => setPeople(ps => ps.filter((_, j) => j !== i))}
              >
                ✕
              </Btn>
            </div>
          ))}
        </div>
        {people.length < 8 && (
          <Btn style={{ marginTop: 8 }} onClick={() => setPeople(ps => [...ps, { id: newId('p'), name: '' }])}>
            + Someone
          </Btn>
        )}
      </section>
      <div id="chedTabs">
        <Segs value={tab} options={EVERY} onChange={setTab} label="How often" />
      </div>
      <div id="chedList" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        {chores
          .filter(c => c.every === tab)
          .map(c => (
            <div className="chedc" key={c.id} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div className="row">
                <label className="field">
                  <span>Chore</span>
                  <input
                    value={c.title}
                    maxLength={60}
                    autoFocus={focus === c.id}
                    onChange={e => change(c.id, { title: e.target.value })}
                  />
                </label>
                <label className="field fixed" style={{ width: 120 }}>
                  <span>Times</span>
                  <select value={c.times} onChange={e => change(c.id, { times: +e.target.value })}>
                    {[1, 2, 3, 4, 5, 6, 7].map(n => (
                      <option key={n} value={n}>
                        {n === 1 ? 'Once' : `${n} times`}
                      </option>
                    ))}
                  </select>
                </label>
                <Btn
                  className="fixed"
                  aria-label={`Remove ${c.title || 'this chore'}`}
                  onClick={() => setChores(cs => cs.filter(x => x.id !== c.id))}
                >
                  ✕
                </Btn>
              </div>
              <div className="segs who">
                {people.map(p => {
                  const on = c.who.includes(p.id);
                  return (
                    <button
                      key={p.id}
                      type="button"
                      className={'seg' + (on ? ' on' : '')}
                      aria-pressed={on}
                      onClick={() => change(c.id, { who: on ? c.who.filter(x => x !== p.id) : [...c.who, p.id] })}
                    >
                      {p.name || '?'}
                    </button>
                  );
                })}
                {c.who.length > 1 && (
                  <button
                    type="button"
                    className={'seg' + (c.each ? ' on' : '')}
                    aria-pressed={!!c.each}
                    onClick={() => change(c.id, { each: !c.each, rotate: false })}
                  >
                    Each does their own
                  </button>
                )}
                {c.who.length > 1 && (
                  <button
                    type="button"
                    className={'seg' + (c.rotate ? ' on' : '')}
                    aria-pressed={!!c.rotate}
                    title={TURNS[c.every]}
                    onClick={() => change(c.id, { rotate: !c.rotate, each: false })}
                  >
                    🔄 Take turns
                  </button>
                )}
              </div>
              {tab === 'day' && (
                <div className="row">
                  <Segs
                    label="Part of a routine"
                    value={c.routine || ''}
                    options={ROUTINE}
                    onChange={v => change(c.id, { routine: v || undefined })}
                  />
                  <label className="field fixed" style={{ width: 130 }}>
                    <span>At</span>
                    <input
                      type="time"
                      value={c.at || ''}
                      onChange={e => change(c.id, { at: e.target.value || undefined })}
                    />
                  </label>
                </div>
              )}
              <PicturePick title={c.title} icon={c.icon} onPick={icon => change(c.id, { icon })} />
            </div>
          ))}
      </div>
      <Btn
        id="chedAddC"
        onClick={() => {
          const id = newId('c');
          setChores(cs => [...cs, { id, title: '', who: [], every: tab, times: 1 }]);
          setFocus(id);
        }}
      >
        + Chore
      </Btn>
      <div className="err">{err}</div>
      <div className="actions">
        <Btn className="left" onClick={example}>
          Start from an example
        </Btn>
        <Btn onClick={onClose}>Cancel</Btn>
        <Btn kind="go" id="chedSave" onClick={save} disabled={busy}>
          Save
        </Btn>
      </div>
    </Sheet>
  );
}

// ::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::: //
