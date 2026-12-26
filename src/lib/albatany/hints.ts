import { FACTS, OWL, THINGS, TRIES } from '../i18n/owl';
import { fill, type L10n } from '../i18n/types';
import { label } from '../sandbox/board';
import { BOARDS, CHIP, gpio, isMcu, pinName } from '../chips';
import { KIND } from '../sandbox/catalog';
import { isSource } from '../sandbox/extra';
import { canWire, needsMcu, openLegs, wantOf, wishOf } from '../sandbox/hooks';
import type { Bench } from '../sandbox/table';
import { Trace } from '../sandbox/trace';
import type { SandboxPart } from '../storage/workspace';

export type Mood = 'hi' | 'bad' | 'think' | 'good' | 'fact';
/** A line and, sometimes, a button that does what it says. */
export interface Hint { id: string; mood: Mood; text: L10n; act?: 'wire' | 'power' | 'upload' | 'run' | 'replace'; part?: string }
/** Everything the guide can see. */
export interface Scene {
  bench: Pick<Bench, 'parts' | 'boards'>;
  usb: boolean;
  running: boolean;
  /** A Python program that ran to its end. */
  over?: boolean;
  awake: boolean;
  tripped: boolean;
  burnt: readonly string[];
  /** Line of the first compiler error, or null. */
  error: number | null;
  /** Pins the running sketch drives. */
  used: readonly string[];
}
const nameOf = (p: SandboxPart) => KIND[p.kind].name;
const POWER = /^(V|5V|3V3)$/;
/** Parts that draw more than a pin can give. */
const HUNGRY = new Set(['motor', 'vibro', 'fan', 'pump', 'lock']);
/** What is most likely being built. */
export function thingOf(kinds: ReadonlySet<string>): L10n | null {
  const fit = THINGS.filter((t) => t.need.every((k) => kinds.has(k)) && (!t.any || t.any.some((k) => kinds.has(k))));
  return fit.sort((a, b) => b.need.length + (b.any ? 1 : 0) - a.need.length - (a.any ? 1 : 0))[0]?.name ?? null;
}
/** Something that would turn a lonely sensor into a project. */
function mate(kinds: ReadonlySet<string>): { part: string; other: string; name: L10n } | null {
  for (const t of THINGS) {
    const left = t.need.filter((k) => !kinds.has(k));
    if (left.length === 0 && t.any && !t.any.some((k) => kinds.has(k))) return { part: t.need[0], other: t.any[0], name: t.name };
    if (left.length === 1 && t.need.length === 2 && !t.any) return { part: t.need.find((k) => k !== left[0])!, other: left[0], name: t.name };
  }
  return null;
}
/** What the guide has to say, the most urgent thing first. It only looks, it never touches the bench. */
export function hintsFor(s: Scene): Hint[] {
  const { parts, boards } = s.bench, out: Hint[] = [], say = (id: string, mood: Mood, text: L10n, o: Pick<Hint, 'act' | 'part'> = {}) => out.push({ id, mood, text, ...o });
  const things = parts.filter((p) => p.kind !== 'wire'), t = new Trace(parts), mcu = t.mcu, chip = CHIP[t.chip], kinds = new Set(things.map((p) => p.kind));
  if (!things.length) {
    if (boards.length) say('boards', 'think', OWL.boardOnly); else say('hello', 'hi', OWL.hello);
    say('ideas', 'think', OWL.ideas);
    return out;
  }
  // Trouble
  for (const id of s.burnt.slice(0, 1)) { const p = parts.find((x) => x.id === id); if (p) say(`burnt.${id}`, 'bad', fill(OWL.burnt, { part: nameOf(p) }), { act: 'replace', part: id }); }
  if (s.tripped) say('short', 'bad', OWL.short);
  else if (s.usb && mcu && !s.awake && !s.burnt.includes(mcu.id)) say('asleep', 'bad', fill(OWL.asleep, { part: nameOf(mcu) }));
  if (s.error !== null && mcu) say(`code.${s.error}`, 'bad', fill(OWL.code, { n: s.error }));
  const at = (p: SandboxPart, l: string) => t.on(t.leg(p, l)).filter((q) => q.p !== p);
  const base = (q: { p: SandboxPart; i: number }) => KIND[q.p.kind].legs[q.i].split('~')[0];
  const is = (p: SandboxPart, l: string, r: RegExp, src: readonly string[]) => at(p, l).some((q) => (isMcu(q.p.kind) || src.includes(q.p.kind)) && r.test(base(q)));
  const high = /^(5V|3V3|D\d+|A\d+|IO\d+|\+)$/, low = /^(GND|-)$/, cells = things.filter((p) => isSource(p.kind)).map((p) => p.kind);
  for (const p of things) {
    if (p.kind === 'led') {
      const res = [...at(p, 'A'), ...at(p, 'K')].some((q) => q.p.kind === 'res' || q.p.kind === 'pot');
      const [a, k] = [is(p, 'A', high, cells), is(p, 'K', low, cells)];
      if (!res && a && k) say(`res.${p.id}`, 'bad', OWL.noRes, { part: p.id });
      if (is(p, 'A', low, cells) && at(p, 'K').some((q) => q.p.kind === 'res' || high.test(base(q)))) say(`flip.${p.id}`, 'bad', OWL.flipped, { part: p.id });
    }
    if (HUNGRY.has(p.kind) && KIND[p.kind].legs.some((l) => is(p, l, /^(D\d+|A\d+|IO\d+)$/, []))) say(`pin.${p.id}`, 'bad', fill(OWL.motorPin, { part: nameOf(p) }), { part: p.id });
    const want = wantOf(p.kind), legs = KIND[p.kind].legs, vcc = want.findIndex((w) => POWER.test(w));
    if (mcu && vcc >= 0) {
      const five = is(p, legs[vcc], /^5V$/, []), three = is(p, legs[vcc], /^3V3$/, []);
      if (want[vcc] === '3V3' && five) say(`only3.${p.id}`, 'bad', fill(OWL.only3, { part: nameOf(p) }), { part: p.id });
      if (want[vcc] === '5V' && three) say(`needs5.${p.id}`, 'bad', fill(OWL.needs5, { part: nameOf(p) }), { part: p.id });
      if (chip.top < 5 && five && want.some((w, i) => { const g = w[0] === '~' ? t.gpio(p, legs[i]) : null; return g !== null && !chip.tolerant?.has(g); })) say(`high.${p.id}`, 'bad', fill(OWL.tooHigh, { part: nameOf(p), board: nameOf(mcu) }), { part: p.id });
    }
  }
  // Loose ends
  const loose: Hint[] = [];
  for (const p of things) {
    if (!canWire(p.kind) || isMcu(p.kind) || (!mcu && needsMcu(p.kind))) continue;
    const want = wantOf(p.kind), legs = KIND[p.kind].legs, free = openLegs(parts, p, t);
    if (!free.length) continue;
    const wished = legs.filter((_, i) => want[i] !== '-').length, hint = (text: L10n, id: string) => loose.push({ id: `${id}.${p.id}`, mood: 'think', text, act: 'wire', part: p.id });
    if (free.length === wished) { hint(fill(OWL.untouched, { part: nameOf(p) }), 'new'); continue; }
    const g = free.find((i) => want[i] === 'GND'), v = free.find((i) => POWER.test(want[i])), i = g ?? v ?? free[0], leg = label(legs[i]), pin = wishOf(p.kind, i, mcu?.kind) ?? '';
    hint(g !== undefined ? fill(OWL.noGnd, { part: nameOf(p) }) : fill(v !== undefined ? OWL.noVcc : OWL.noSig, { part: nameOf(p), leg, pin }), 'leg');
  }
  // The part that was touched last is the one people are thinking about.
  out.push(...loose.reverse());
  if (!mcu && !cells.length) { const p = things.at(-1)!; say('source', 'think', fill(OWL.noPower, { part: nameOf(p) })); return out; }
  // Guesses and the next step
  const thing = thingOf(kinds), done = !loose.length, others = things.filter((p) => !isMcu(p.kind) && !cells.includes(p.kind) && p.kind !== 'res');
  if (mcu && !others.length) { say('alone', 'think', fill(OWL.mcuOnly, { part: nameOf(mcu) })); return [...out, ...facts(things)]; }
  const py = chip.lang === 'py';
  if (s.running) {
    const lone = s.used.find((pin) => !t.on(t.leg(mcu!, KIND[mcu!.kind].legs.find((l) => { const g = gpio(mcu!.kind, l); return g !== null && pinName(mcu!.kind, g) === pin; }) ?? '')).some((q) => q.p !== mcu));
    const own = BOARDS[mcu!.kind].led;
    if (lone && (own === undefined || lone !== pinName(mcu!.kind, own))) say(`lone.${lone}`, 'think', fill(OWL.lonePin, { pin: lone }));
    const play = others.map((p) => p.kind).reverse().find((k) => k in TRIES);
    say(`run.${play ?? ''}`, 'good', play ? fill(OWL.running, { act: TRIES[play] }) : py ? OWL.runsPi : OWL.runs);
  } else if (s.usb) {
    if (mcu && py && s.over) say('over', 'think', OWL.over, { act: 'run' });
    else if (mcu && done && py) say('upload', 'good', thing ? fill(OWL.guessRun, { thing }) : OWL.runPi, { act: 'run' });
    else if (mcu && done) say('upload', 'good', thing ? fill(OWL.guessUpload, { thing }) : OWL.upload, { act: 'upload' }); else if (!mcu) say('live', 'good', OWL.live);
  } else if (done && parts.some((p) => p.kind === 'wire')) say('power', 'good', thing ? fill(OWL.guessPower, { thing }) : OWL.power, { act: 'power' });
  if (thing && !done) say('guess', 'good', fill(OWL.guess, { thing }));
  const pair = thing ? null : mate(kinds);
  if (pair) say('pair', 'think', fill(OWL.pair, { part: KIND[pair.part].name, other: KIND[pair.other].name, thing: pair.name }));
  return [...out, ...facts(things)];
}
const facts = (things: readonly SandboxPart[]): Hint[] => [...new Set(things.map((p) => p.kind))].reverse().flatMap((k): Hint[] => (FACTS[k] ? [{ id: `fact.${k}`, mood: 'fact', text: FACTS[k] }] : [])).slice(0, 4);
