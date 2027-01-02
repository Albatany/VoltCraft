import { CHIP, pinCode, type ChipId } from '../chips';
import type { Lang } from '../i18n/types';
import type { LedColor } from '../physics/ratings';

/**
 * A sketch as a stack of blocks. Everything here is plain data and plain functions: the stack is saved as it is,
 * and `write` turns it into the same Arduino C++ somebody would type, so the worker runs it like any other sketch.
 */
export const SENSES = ['dist', 'btn', 'light', 'knob', 'move', 'temp'] as const;
export type SenseId = (typeof SENSES)[number];
export type How = 'under' | 'over' | 'yes' | 'no';
interface Base { /** Name of the block inside its stack. */ k: string }
export type Block = Base & (
  | { t: 'when'; sense: SenseId; how: How; at: number; pin: number; then: Block[]; other: Block[] }
  | { t: 'times'; n: number; body: Block[] }
  | { t: 'wait'; ms: number }
  | { t: 'put'; on: boolean; pin: number }
  | { t: 'dim'; level: number; pin: number }
  | { t: 'servo'; angle: number; pin: number }
  | { t: 'tone'; hz: number; ms: number; pin: number }
  | { t: 'motor'; way: 'ahead' | 'back' | 'stop'; level: number; pin: number }
  | { t: 'show'; text: string }
  | { t: 'say'; text: string }
);
export type Kind = Block['t'];
export const KINDS: readonly Kind[] = ['when', 'times', 'wait', 'put', 'dim', 'servo', 'tone', 'motor', 'show', 'say'];
/** What a pin has to be able to do. */
export type Job = 'put' | 'dim' | 'servo' | 'tone' | 'motor' | SenseId;
export const MOST = { blocks: 60, deep: 4, text: 40 } as const;
/** Least, most and where a block starts, for every number in a block. */
export const SPAN = {
  n: [1, 100, 3], ms: [1, 60_000, 500], level: [0, 100, 50], angle: [0, 180, 90], hz: [31, 20_000, 1000],
  dist: [2, 400, 15], btn: [0, 1, 0], light: [0, 100, 40], knob: [0, 100, 50], move: [0, 1, 0], temp: [-40, 80, 30],
} as const satisfies Record<string, readonly [number, number, number]>;
/** Senses that give a number. The others only know yes and no. */
export const measured = (s: SenseId) => s !== 'btn' && s !== 'move';

// Places --------------------------------------------------------------------
/** A pin a block can use, and what hangs on it. */
export interface Spot {
  pin: number;
  /** The other pins that belong to it: ECHO of a distance sensor, the second input, speed and standby of a motor. */
  more?: readonly (number | null)[];
  /** Name of what is wired there, or null while the pin is free. */
  name: { id: string; en: string } | null;
  /** Kind of part, for the name of the constant. */
  kind?: string;
  /** On when the pin is LOW. */
  low?: true;
  /** A colour LED that wants three numbers. */
  rgb?: true;
  hue?: LedColor;
}
export interface Place { chip: ChipId; spots: Readonly<Record<Job, readonly Spot[]>>; /** Address of an OLED that can show text, or null without one. */ screen: number | null }
export const spotOf = (p: Place, job: Job, pin: number): Spot => p.spots[job].find((s) => s.pin === pin) ?? { pin, name: null };
/** The first pin that has something on it, or the first free one. Blocks that came before keep theirs. */
export const firstPin = (p: Place, job: Job, taken: readonly number[] = []): number => { const list = p.spots[job], used = list.filter((s) => s.name); return (used.find((s) => !taken.includes(s.pin)) ?? used[0] ?? list.find((s) => !taken.includes(s.pin)) ?? list[0])?.pin ?? 0; };
export const jobOf = (b: Block): Job | null => (b.t === 'when' ? b.sense : 'pin' in b ? (b.t as Job) : null);

// Stacks --------------------------------------------------------------------
const INNER = { when: ['then', 'other'], times: ['body'] } as const;
export type Slot = 'then' | 'other' | 'body';
export const slotsOf = (b: Block): readonly Slot[] => (b.t === 'when' ? INNER.when : b.t === 'times' ? INNER.times : []);
const inside = (b: Block, s: Slot): Block[] => (b as unknown as Record<Slot, Block[]>)[s];
/** Where a block goes: in which block, in which of its slots, and before which neighbour. */
export interface Where { into: string | null; slot: Slot | null; at: number }
export function* walk(stack: readonly Block[], deep = 1, into: string | null = null, slot: Slot | null = null): Generator<{ b: Block; deep: number; at: number; into: string | null; slot: Slot | null }> {
  for (const [at, b] of stack.entries()) { yield { b, deep, at, into, slot }; for (const s of slotsOf(b)) yield* walk(inside(b, s), deep + 1, b.k, s); }
}
export const find = (stack: readonly Block[], k: string) => [...walk(stack)].find((x) => x.b.k === k) ?? null;
export const size = (stack: readonly Block[]) => [...walk(stack)].length;
const height = (b: Block): number => 1 + Math.max(0, ...slotsOf(b).flatMap((s) => inside(b, s).map(height)));
/** Changes every list of a stack from the inside out. */
const each = (stack: readonly Block[], f: (list: Block[], into: string | null, slot: Slot | null) => Block[], into: string | null = null, slot: Slot | null = null): Block[] =>
  f(stack.map((b) => { const inner = slotsOf(b); return inner.length ? ({ ...b, ...Object.fromEntries(inner.map((s) => [s, each(inside(b, s), f, b.k, s)])) } as Block) : b; }), into, slot);
export const drop = (stack: readonly Block[], k: string) => each(stack, (l) => l.filter((b) => b.k !== k));
export const patch = (stack: readonly Block[], k: string, v: Partial<Block>) => each(stack, (l) => l.map((b) => (b.k === k ? ({ ...b, ...v } as Block) : b)));
const put = (stack: readonly Block[], b: Block, w: Where) => each(stack, (l, into, slot) => (into === w.into && slot === w.slot ? [...l.slice(0, w.at), b, ...l.slice(w.at)] : l));
export const nameFor = (stack: readonly Block[]) => { const all = new Set([...walk(stack)].map((x) => x.b.k)); let n = 1; while (all.has(`b${n}`)) n++; return `b${n}`; };
/** Whether a block may stand there: blocks do not go into themselves, and not endlessly into each other. */
export function fits(stack: readonly Block[], b: Block, w: Where): boolean {
  if (w.into === null) return height(b) <= MOST.deep;
  const host = find(stack, w.into);
  return host !== null && ![...walk([b])].some((x) => x.b.k === w.into) && host.deep + height(b) <= MOST.deep;
}
export function add(stack: readonly Block[], b: Block, w: Where = { into: null, slot: null, at: stack.length }): Block[] | null {
  return size(stack) + size([b]) <= MOST.blocks && fits(stack, b, w) ? put(stack, b, w) : null;
}
/** Takes a block from where it is to somewhere else. Counting starts from the stack as it is now. */
export function move(stack: readonly Block[], k: string, w: Where): Block[] | null {
  const from = find(stack, k);
  if (!from || !fits(stack, from.b, w)) return null;
  const at = from.into === w.into && from.slot === w.slot && from.at < w.at ? w.at - 1 : w.at;
  return put(drop(stack, k), from.b, { ...w, at });
}
/** One step up or down, in and out of the blocks on the way, for everybody who does not drag. */
export function step(stack: readonly Block[], k: string, dir: -1 | 1): Block[] | null {
  const me = find(stack, k);
  if (!me) return null;
  const host = me.into === null ? null : find(stack, me.into)!, list = host ? inside(host.b, me.slot!) : stack, next = list[me.at + dir];
  const inner = next && slotsOf(next);
  if (next && inner!.length) { const s = dir < 0 ? inner![inner!.length - 1] : inner![0], to = move(stack, k, { into: next.k, slot: s, at: dir < 0 ? inside(next, s).length : 0 }); if (to) return to; }
  if (next) return move(stack, k, { into: me.into, slot: me.slot, at: me.at + (dir < 0 ? -1 : 2) });
  if (!host) return null;
  // At the end of a slot it goes on into the next one, and after the last it leaves the block.
  const all = slotsOf(host.b), s = all[all.indexOf(me.slot!) + dir];
  return s ? move(stack, k, { into: host.b.k, slot: s, at: dir < 0 ? inside(host.b, s).length : 0 }) : move(stack, k, { into: host.into, slot: host.slot, at: host.at + (dir < 0 ? 0 : 1) });
}
/** The same block once more, right behind the first, with names of its own all the way down. */
export function copy(stack: readonly Block[], k: string): Block[] | null {
  const me = find(stack, k);
  if (!me) return null;
  const all = new Set([...walk(stack)].map((x) => x.b.k)), rename = (b: Block): Block => { let n = 1; while (all.has(`b${n}`)) n++; all.add(`b${n}`); return { ...b, k: `b${n}`, ...Object.fromEntries(slotsOf(b).map((s) => [s, inside(b, s).map(rename)])) } as Block; };
  return add(stack, rename(me.b), { into: me.into, slot: me.slot, at: me.at + 1 });
}
/** Pins that blocks of one job already use. */
export const taken = (stack: readonly Block[], job: Job) => [...new Set([...walk(stack)].flatMap(({ b }) => (jobOf(b) === job ? [(b as { pin: number }).pin] : [])))];
/** Moves every block of a job from one pin to another. */
export const rewire = (stack: readonly Block[], job: Job, from: number, to: number) => each(stack, (l) => l.map((b) => (jobOf(b) === job && (b as { pin: number }).pin === from ? ({ ...b, pin: to } as Block) : b)));

/** Points blocks at a pin that exists on this bench and can do the job, for when the board was swapped or a part took their pin. */
export const settle = (stack: readonly Block[], p: Place) => each(stack, (l) => l.map((b) => { const job = jobOf(b); return job && p.spots[job].length && !p.spots[job].some((s) => s.pin === (b as { pin: number }).pin) ? ({ ...b, pin: firstPin(p, job) } as Block) : b; }));

/** A new block, ready to run on the bench it is for. */
export function block(t: Kind, stack: readonly Block[], p: Place, lang: Lang, k = nameFor(stack)): Block {
  const pin = (job: Job) => { const had = taken(stack, job); return had.length && p.spots[job].some((s) => s.pin === had[0]) ? had[had.length - 1] : firstPin(p, job); };
  switch (t) {
    case 'when': { const sense = SENSES.find((s) => p.spots[s].some((x) => x.name)) ?? SENSES.find((s) => p.spots[s].length) ?? 'btn'; return { k, t, sense, how: startOf(sense), at: SPAN[sense][2], pin: pin(sense), then: [], other: [] }; }
    case 'times': return { k, t, n: SPAN.n[2], body: [] };
    case 'wait': return { k, t, ms: SPAN.ms[2] };
    case 'put': return { k, t, on: true, pin: pin('put') };
    case 'dim': return { k, t, level: SPAN.level[2], pin: pin('dim') };
    case 'servo': return { k, t, angle: SPAN.angle[2], pin: pin('servo') };
    case 'tone': return { k, t, hz: SPAN.hz[2], ms: 200, pin: pin('tone') };
    case 'motor': return { k, t, way: 'ahead', level: 70, pin: pin('motor') };
    default: return { k, t, text: lang === 'id' ? 'Halo!' : 'Hello!' };
  }
}
export const startOf = (s: SenseId): How => (!measured(s) ? 'yes' : s === 'temp' || s === 'knob' ? 'over' : 'under');
/** Blocks a place has no use for, such as a motor where there is no driver. */
export const useful = (t: Kind, p: Place) => (t === 'when' ? SENSES.some((s) => p.spots[s].length) : t === 'show' ? p.screen !== null : t === 'times' || t === 'wait' || t === 'say' || p.spots[t].length > 0);

// Saving --------------------------------------------------------------------
type Bag = Record<string, unknown>;
const clamp = (v: unknown, [lo, hi, d]: readonly [number, number, number], whole = true) => { const n = typeof v === 'number' && Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : d; return whole ? Math.round(n) : Math.round(n * 10) / 10; };
/** Text that survives inside quotes on a serial port and a small screen. */
export const plain = (s: unknown) => (typeof s === 'string' ? s.normalize('NFC').replace(/[\u0000-\u001f\u007f]/g, ' ').slice(0, MOST.text) : '');
export const pack = (stack: readonly Block[]) => JSON.stringify(stack);
/** Reads a saved stack. Anything that is not a block is left out, and what is too big is cut. Null when there is nothing to read. */
export function unpack(json: string | undefined): Block[] | null {
  if (json === undefined) return null;
  let raw: unknown, left: number = MOST.blocks;
  try { raw = JSON.parse(json); } catch { return null; }
  if (!Array.isArray(raw)) return null;
  const names = new Set<string>();
  const list = (v: unknown, deep: number): Block[] => (Array.isArray(v) && deep <= MOST.deep ? v.flatMap((x) => one(x, deep)) : []);
  const one = (x: unknown, deep: number): Block[] => {
    const b = (x && typeof x === 'object' ? x : {}) as Bag, t = b.t as Kind;
    if (!KINDS.includes(t) || left <= 0) return [];
    left--;
    let k = typeof b.k === 'string' && /^b\d{1,4}$/.test(b.k) ? b.k : '';
    for (let n = 1; !k || names.has(k); n++) k = `b${1000 + n}`;
    names.add(k);
    const pin = clamp(b.pin, [0, 99, 0]), ms = clamp(b.ms, SPAN.ms), level = clamp(b.level, SPAN.level);
    switch (t) {
      case 'when': { const sense = SENSES.find((s) => s === b.sense) ?? 'btn', hows: How[] = measured(sense) ? ['under', 'over'] : ['yes', 'no']; return [{ k, t, sense, how: hows.find((h) => h === b.how) ?? startOf(sense), at: clamp(b.at, SPAN[sense], false), pin, then: list(b.then, deep + 1), other: list(b.other, deep + 1) }]; }
      case 'times': return [{ k, t, n: clamp(b.n, SPAN.n), body: list(b.body, deep + 1) }];
      case 'wait': return [{ k, t, ms }];
      case 'put': return [{ k, t, on: b.on !== false, pin }];
      case 'dim': return [{ k, t, level, pin }];
      case 'servo': return [{ k, t, angle: clamp(b.angle, SPAN.angle), pin }];
      case 'tone': return [{ k, t, hz: clamp(b.hz, SPAN.hz), ms, pin }];
      case 'motor': return [{ k, t, way: b.way === 'back' || b.way === 'stop' ? b.way : 'ahead', level, pin }];
      default: return [{ k, t, text: plain(b.text) }];
    }
  };
  return list(raw, 1);
}

// Writing -------------------------------------------------------------------
const NAMES: Readonly<Record<string, string>> = { led: 'LED', relaymod: 'RELAY', relay: 'RELAY', buzzer: 'BUZZER', speaker: 'SPEAKER', motor: 'MOTOR', mosmod: 'MOSFET', nmos: 'MOSFET', npn: 'TRANSISTOR', laser: 'LASER' };
const quote = (s: string) => `"${s.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
export interface Written { code: string; /** Block behind each line of the sketch, counted from one. */ lines: ReadonlyMap<number, string> }
/** The sketch a stack stands for. */
export function write(stack: readonly Block[], p: Place, lang: Lang): Written {
  const t = (id: string, en: string) => (lang === 'id' ? id : en), chip = CHIP[p.chip], full = 2 ** chip.bits - 1;
  const inc = new Set<string>(), top: string[] = [], things: string[] = [], setup: string[] = [], helpers: { s: string; k: string }[] = [], names = new Set<string>(), made = new Map<string, string>();
  const fresh = (want: string) => { let n = want, i = 2; while (names.has(n)) n = `${want}${i++}`; names.add(n); return n; };
  /** Declares something the first time it is needed, and gives back its name after that. */
  const once = (key: string, f: () => string) => { let n = made.get(key); if (n === undefined) made.set(key, (n = f())); return n; };
  const pinOf = (want: string, pin: number, mode?: string) => once(`pin ${pin} ${mode ?? ''}`, () => { const n = fresh(want); top.push(`const int ${n} = ${pinCode(p.chip, pin)};`); if (mode) setup.push(`pinMode(${n}, ${mode});`); return n; });
  const outOf = (job: 'put' | 'dim' | 'tone', pin: number) => { const s = spotOf(p, job, pin), same = spotOf(p, 'put', pin), kind = s.kind ?? same.kind; return { n: pinOf(NAMES[kind ?? ''] ?? (job === 'tone' ? 'BUZZER' : 'LED'), pin, 'OUTPUT'), low: s.low ?? same.low, rgb: s.rgb ?? same.rgb }; };
  const serial = () => once('serial', () => { setup.unshift('Serial.begin(9600);'); return ''; });
  const ask = (b: Extract<Block, { t: 'when' }>): string => {
    const num = `${b.how === 'under' ? '<' : '>'} ${b.at}`, yes = b.how === 'yes';
    switch (b.sense) {
      case 'dist': {
        const f = once(`dist ${b.pin}`, () => {
          const echo = spotOf(p, 'dist', b.pin).more?.[0] ?? b.pin + 1, T = pinOf('TRIG', b.pin, 'OUTPUT'), E = pinOf('ECHO', echo, 'INPUT'), name = fresh('readDistance');
          helpers.push({ k: b.k, s: [`// ${t('Mengirim bunyi, lalu menghitung jarak dari waktu pantulnya', 'Sends a ping and works out the distance from its echo')}`, `float ${name}() {`, `  digitalWrite(${T}, LOW);`, '  delayMicroseconds(2);', `  digitalWrite(${T}, HIGH);`, '  delayMicroseconds(10);', `  digitalWrite(${T}, LOW);`, `  float cm = pulseIn(${E}, HIGH, 25000) / 58.3;`, `  return cm > 0 ? cm : 400;   // ${t('tanpa pantulan berarti jauh', 'no echo means far away')}`, '}'].join('\n') });
          return name;
        });
        return `${f}() ${num}`;
      }
      // The button connects its pin to GND, so pressed reads LOW.
      case 'btn': return `digitalRead(${pinOf('BUTTON', b.pin, 'INPUT_PULLUP')}) == ${yes ? 'LOW' : 'HIGH'}`;
      case 'move': return `digitalRead(${pinOf('PIR', b.pin, 'INPUT')}) == ${yes ? 'HIGH' : 'LOW'}`;
      case 'light': case 'knob': return `map(analogRead(${pinOf(b.sense === 'light' ? 'LDR' : 'KNOB', b.pin)}), 0, ${full}, 0, 100) ${num}`;
      default: {
        const s = spotOf(p, 'temp', b.pin), d = once(`dht ${b.pin}`, () => { inc.add('#include <DHT.h>'); const N = pinOf('DHTPIN', b.pin), o = fresh('dht'); things.push(`DHT ${o}(${N}, ${s.kind === 'dht11' ? 'DHT11' : 'DHT22'});`); setup.push(`${o}.begin();`); return o; });
        return `${d}.readTemperature() ${num}`;
      }
    }
  };
  const loop: { s: string; k: string }[] = [], counters = ['i', 'j', 'k', 'm'];
  const run = (list: readonly Block[], pad: string, loops: number) => {
    for (const b of list) {
      const say = (s: string) => loop.push({ s: pad + s, k: b.k });
      switch (b.t) {
        case 'when': {
          say(`if (${ask(b)}) {`);
          run(b.then, `${pad}  `, loops);
          if (b.other.length) { say('} else {'); run(b.other, `${pad}  `, loops); }
          say('}');
          break;
        }
        case 'times': { const i = counters[loops % counters.length]; say(`for (int ${i} = 0; ${i} < ${b.n}; ${i}++) {`); run(b.body, `${pad}  `, loops + 1); say('}'); break; }
        case 'wait': say(`delay(${b.ms});`); break;
        case 'put': {
          const o = outOf('put', b.pin);
          if (o.rgb) say(`rgbLedWrite(${o.n}, ${b.on ? '40, 40, 40' : '0, 0, 0'});`);
          else say(`digitalWrite(${o.n}, ${b.on !== !!o.low ? 'HIGH' : 'LOW'});${o.low ? `   // ${t('yang ini menyala saat LOW', 'this one switches on at LOW')}` : ''}`);
          break;
        }
        case 'dim': { const o = outOf('dim', b.pin), v = Math.round((o.rgb ? 80 : 255) * (b.level / 100)); say(o.rgb ? `rgbLedWrite(${o.n}, ${v}, ${v}, ${v});   // ${b.level}%` : `analogWrite(${o.n}, ${o.low ? 255 - v : v});   // ${b.level}%`); break; }
        case 'servo': { const o = once(`servo ${b.pin}`, () => { inc.add('#include <Servo.h>'); const n = fresh('myServo'); things.push(`Servo ${n};`); setup.push(`${n}.attach(${pinCode(p.chip, b.pin)});`); return n; }); say(`${o}.write(${b.angle});`); break; }
        case 'tone': { const o = outOf('tone', b.pin); say(`tone(${o.n}, ${b.hz}, ${b.ms});`); say(`delay(${b.ms});`); break; }
        case 'motor': {
          const f = once(`motor ${b.pin}`, () => {
            const [second = b.pin + 1, speed = null, wake = null] = spotOf(p, 'motor', b.pin).more ?? [], A = pinOf('IN1', b.pin, 'OUTPUT'), B = pinOf('IN2', second ?? b.pin + 1, 'OUTPUT'), E = speed === null ? null : pinOf('ENA', speed, 'OUTPUT'), name = fresh('drive');
            if (wake !== null) { const W = pinOf('STBY', wake, 'OUTPUT'); once(`wake ${wake}`, () => { setup.push(`digitalWrite(${W}, HIGH);   // ${t('membangunkan driver', 'wakes the driver')}`); return ''; }); }
            helpers.push({ k: b.k, s: [`// ${t('Plus berarti maju, minus berarti mundur, nol berarti berhenti', 'Plus is ahead, minus is back, zero is stop')}`, `void ${name}(int speed) {`, `  digitalWrite(${A}, speed > 0 ? HIGH : LOW);`, `  digitalWrite(${B}, speed < 0 ? HIGH : LOW);`, ...(E ? [`  analogWrite(${E}, abs(speed));`] : []), '}'].join('\n') });
            return name;
          });
          const v = Math.round(255 * (b.level / 100));
          say(`${f}(${b.way === 'stop' ? 0 : b.way === 'back' ? -v : v});`);
          break;
        }
        case 'show': {
          once('screen', () => { ['#include <Wire.h>', '#include <Adafruit_GFX.h>', '#include <Adafruit_SSD1306.h>'].forEach((x) => inc.add(x)); names.add('display'); things.push('Adafruit_SSD1306 display(128, 64, &Wire, -1);'); setup.push(`display.begin(SSD1306_SWITCHCAPVCC, 0x${(p.screen ?? 0x3c).toString(16).toUpperCase()});`, 'display.setTextColor(SSD1306_WHITE);', 'display.setTextSize(2);'); return ''; });
          ['display.clearDisplay();', 'display.setCursor(0, 20);', `display.println(${quote(b.text)});`, 'display.display();'].forEach(say);
          break;
        }
        default: serial(); say(`Serial.println(${quote(b.text)});`);
      }
    }
  };
  run(stack, '  ', 0);
  const open = [`// ${t('Ditulis dari blok di Robotics: VoltCraft', 'Written from blocks in Robotics: VoltCraft')}`, ...(inc.size ? [...inc] : []), '', ...top, ...(things.length ? [...(top.length ? [''] : []), ...things] : []), ...(top.length || things.length ? [''] : [])];
  const lines = new Map<number, string>(), own = helpers.flatMap((h) => [...h.s.split('\n').map((x) => ({ s: x, k: h.k })), { s: '', k: '' }]);
  own.forEach((l, i) => { if (l.k) lines.set(open.length + i + 1, l.k); });
  const head = [...open, ...own.map((l) => l.s), 'void setup() {', ...setup.map((x) => `  ${x}`), '}', '', 'void loop() {'];
  loop.forEach((l, i) => lines.set(head.length + i + 1, l.k));
  return { code: [...head, ...(loop.length ? loop.map((l) => l.s) : [`  // ${t('Belum ada blok', 'No blocks yet')}`]), '}', ''].join('\n'), lines };
}
