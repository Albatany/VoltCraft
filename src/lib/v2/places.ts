import { BOARDS, CHIP, chipOf, isMcu } from '../chips';
import { L, type L10n } from '../i18n/types';
import type { FigureId } from '../curriculum/ids';
import type { LedColor } from '../physics/ratings';
import { GRID } from '../sandbox/board';
import { defaults, KIND } from '../sandbox/catalog';
import { wireUp } from '../sandbox/hooks';
import { settled, spare, type Bench } from '../sandbox/table';
import { Trace } from '../sandbox/trace';
import type { SandboxPart } from '../storage/workspace';
import { firstPin, jobOf, rewire, SENSES, walk, type Block, type Job, type Place, type Spot } from './blocks';

/** What a block can talk to on the table: kind of part, and the leg that takes the signal. */
const REACH: Readonly<Record<Exclude<Job, 'motor'>, readonly (readonly [kind: string, leg: string])[]>> = {
  put: [['led', 'A'], ['relaymod', 'IN'], ['buzzer', '+'], ['laser', 'SIG'], ['mosmod', 'SIG'], ['nmos', 'G'], ['npn', 'B']],
  dim: [['led', 'A'], ['mosmod', 'SIG'], ['nmos', 'G'], ['laser', 'SIG']],
  servo: [['servo', 'SIG']], tone: [['buzzer', '+'], ['speaker', '+']],
  dist: [['sonar', 'TRIG']], btn: [['btn', '1'], ['btn', '2']], light: [['ldr', '2'], ['ldr', '1'], ['photo', 'E'], ['photo', 'C']], knob: [['pot', 'W'], ['slide', 'W'], ['trimmer', 'W']], move: [['pir', 'OUT'], ['radar', 'OUT']], temp: [['dht', 'DATA'], ['dht22', 'DATA'], ['dht11', 'DATA']],
};
/** Motors behind a driver: both inputs, the speed pin and the one that wakes the chip. */
const MOTORS: Readonly<Record<string, readonly (readonly [string, string, string | null, string | null])[]>> = { l298: [['IN1', 'IN2', 'ENA', null], ['IN3', 'IN4', 'ENB', null]], tb6612: [['AIN1', 'AIN2', 'PWMA', 'STBY'], ['BIN1', 'BIN2', 'PWMB', 'STBY']], l293d: [['1A', '2A', 'EN12', null], ['3A', '4A', 'EN34', null]] };
/** Pins that are still free, by what a job asks of them. */
const HAND: Readonly<Partial<Record<Job, 'D' | 'P' | 'S' | 'T' | 'A'>>> = { put: 'D', dim: 'P', servo: 'S', tone: 'T', dist: 'D', btn: 'D', light: 'A', knob: 'A', move: 'D', temp: 'D' };
/** What goes on the table for a job that has nothing to work with yet. */
const PARTS: Readonly<Record<Job, readonly string[]>> = { put: ['led'], dim: ['led'], servo: ['servo'], tone: ['buzzer'], motor: ['l298', 'motor', 'motor'], dist: ['sonar'], btn: ['btn'], light: ['ldr'], knob: ['pot'], move: ['pir'], temp: ['dht'] };
const ON_BOARD = L('LED di papan', 'LED on the board');

function nameOf(p: SandboxPart): L10n {
  const k = KIND[p.kind], hue = p.kind === 'led' ? k.set.find((c) => c.id === 'color') : undefined, shade = hue?.kind === 'pick' ? hue.options.find((o) => o.v === p.v.color)?.label : undefined;
  return shade ? { id: `LED ${shade.id.toLowerCase()}`, en: `${shade.en.toLowerCase()} LED` } : k.name;
}
/** The pins of the controller on the table, with what its wires lead to. Without a controller it is the Uno that would come. */
export function tablePlace(parts: readonly SandboxPart[]): Place {
  const t = new Trace(parts), m = t.mcu, kind = m?.kind ?? 'uno', board = BOARDS[kind], chip = CHIP[chipOf(kind)];
  const busy = new Set<number>(), list = (job: Exclude<Job, 'motor'>): Spot[] => {
    const seen = new Set<number>();
    return REACH[job].flatMap(([k, leg]) => parts.filter((p) => p.kind === k).flatMap((p): Spot[] => {
      const g = t.gpio(p, leg, true);
      if (g === null || seen.has(g)) return [];
      seen.add(g); busy.add(g);
      const echo = job === 'dist' ? t.gpio(p, 'ECHO', true) : null;
      if (job === 'dist' && echo === null) return [];
      if (echo !== null) busy.add(echo);
      return [{ pin: g, name: nameOf(p), kind: p.kind, ...(echo === null ? {} : { more: [echo] }), ...(p.kind === 'relaymod' && p.v.level !== 'high' ? { low: true as const } : {}), ...(p.kind === 'led' ? { hue: p.v.color as LedColor } : {}) }];
    }));
  };
  const wired = Object.fromEntries((Object.keys(REACH) as Exclude<Job, 'motor'>[]).map((j) => [j, list(j)])) as Record<Exclude<Job, 'motor'>, Spot[]>;
  const motor = parts.flatMap((p) => (MOTORS[p.kind] ?? []).flatMap(([a, b, e, w], i): Spot[] => {
    const [g, h] = [t.gpio(p, a), t.gpio(p, b)], [speed, wake] = [e, w].map((l) => (l === null ? null : t.gpio(p, l)));
    for (const x of [g, h, speed, wake]) if (x !== null) busy.add(x);
    return g === null || h === null ? [] : [{ pin: g, more: [h, speed, wake], name: L(`motor ${i + 1}`, `motor ${i + 1}`), kind: p.kind }];
  }));
  // Everything else that hangs on a pin keeps it, so a free pin really is free.
  for (const l of m ? KIND[m.kind].legs : []) { const g = t.leg(m!, l); const n = /^(IO|D|A)\d/.test(l) ? t.on(g).some((q) => q.p !== m) : false; if (n) { const [x] = t.pins(g); if (x) { const y = numberOf(m!.kind, x); if (y !== null) busy.add(y); } } }
  const led = board.led ?? -1, own: Spot = { pin: led, name: ON_BOARD, kind: 'led', ...(board.sinks ? { low: true as const } : {}), ...(kind === 'esp32' ? { rgb: true as const } : {}) };
  const spots = Object.fromEntries(([...Object.keys(REACH)] as Exclude<Job, 'motor'>[]).map((j) => {
    const here = wired[j], mine = led >= 0 && (j === 'put' || (j === 'dim' && (own.rgb || chip.pwm?.has(own.pin)))) && !here.some((s) => s.pin === own.pin) && !busy.has(own.pin) ? [own] : [];
    const free = chip.hand[HAND[j]!].filter((g) => !busy.has(g) && g !== own.pin);
    // A distance sensor takes two pins, so it gets a pair of free ones.
    const rest: Spot[] = j === 'dist' ? free.slice(0, -1).map((g, i) => ({ pin: g, name: null, more: [free[i + 1]] })) : free.map((g) => ({ pin: g, name: null }));
    return [j, [...here, ...mine, ...rest]];
  })) as unknown as Record<Job, Spot[]>;
  // Without a driver there are two pairs of free pins to start from, which is what "Build the circuit" wires up.
  const spare = spots.put.filter((s) => !s.name).map((s) => s.pin), pairs: Spot[] = motor.length ? motor : [0, 2].flatMap((i) => (spare[i + 1] === undefined ? [] : [{ pin: spare[i], name: null, more: [spare[i + 1], null, null] }]));
  const oled = parts.find((p) => p.kind === 'oled');
  return { chip: chip.id, spots: { ...spots, motor: pairs }, screen: oled ? Number(oled.v.addr) || 0x3c : 0x3c };
}
const numberOf = (kind: string, leg: string) => { const m = /^(IO|D|A)(\d+)/.exec(leg); return m ? Number(m[2]) + (m[1] === 'A' ? CHIP[chipOf(kind)].adc0 : 0) : null; };

const at = (pin: number, name: L10n, o: Partial<Spot> = {}): Spot => ({ pin, name, ...o });
const NONE: Place['spots'] = { put: [], dim: [], servo: [], tone: [], motor: [], dist: [], btn: [], light: [], knob: [], move: [], temp: [] };
const PAIR = (a: readonly number[], b: readonly number[]): Spot[] => [a, b].map(([pin, ...more], i) => at(pin, L(`motor ${i + 1}`, `motor ${i + 1}`), { more }));
/** Devices whose board answers to plain pins. The others are run through a library of their own, and blocks have nothing to offer there. */
const DEVICES: Partial<Record<FigureId, { chip: 'uno' | 'esp32'; spots?: Partial<Place['spots']>; screen?: number }>> = {
  uno: { chip: 'uno', spots: { put: [at(13, ON_BOARD, { kind: 'led' }), ...[9, 8, 7, 6, 5, 4, 3].map((pin) => ({ pin, name: null }))], dim: [9, 10, 6, 5].map((pin) => ({ pin, name: null })) } },
  led: { chip: 'uno', spots: { put: [at(9, L('LED', 'LED'), { kind: 'led' })], dim: [at(9, L('LED', 'LED'), { kind: 'led' })] } },
  active: { chip: 'uno', spots: { put: [at(9, L('relay', 'relay'), { kind: 'relay' }), at(10, L('motor', 'motor'), { kind: 'motor' })], dim: [at(10, L('motor', 'motor'), { kind: 'motor' })] } },
  esp32: { chip: 'esp32', spots: { put: [at(48, ON_BOARD, { kind: 'led', rgb: true })], dim: [at(48, ON_BOARD, { kind: 'led', rgb: true })], btn: [at(0, L('tombol BOOT', 'BOOT button'))] } },
  node: { chip: 'esp32', spots: { put: [at(5, L('relay', 'relay'), { kind: 'relay' })], tone: [at(6, L('buzzer', 'buzzer'), { kind: 'buzzer' })], light: [at(1, L('LDR', 'LDR'))], temp: [at(4, L('DHT22', 'DHT22'), { kind: 'dht' })] } },
  tb6612: { chip: 'uno', spots: { motor: PAIR([4, 5, 3, 6], [7, 8, 9, 6]) } },
  l298n: { chip: 'uno', spots: { motor: PAIR([4, 3, 5], [7, 8, 6]) } },
  sense: { chip: 'uno', spots: { dist: [at(7, L('HC-SR04', 'HC-SR04'), { more: [8] })] } },
  display: { chip: 'uno', screen: 0x3c },
};
export const figurePlace = (id: FigureId): Place | null => { const d = DEVICES[id]; return d ? { chip: d.chip, spots: { ...NONE, ...d.spots }, screen: d.screen ?? null } : null; };

/** Jobs of a stack whose pin leads to nothing yet, once for every pin. */
export function missing(stack: readonly Block[], p: Place): { job: Job; pin: number }[] {
  const out = new Map<string, { job: Job; pin: number }>();
  for (const { b } of walk(stack)) { const job = jobOf(b); if (job && !p.spots[job].some((s) => s.pin === (b as { pin: number }).pin && s.name)) out.set(`${job} ${(b as { pin: number }).pin}`, { job, pin: (b as { pin: number }).pin }); }
  // A dimmed LED and a switched one on the same pin are one LED.
  return [...out.values()].filter((x) => !(x.job === 'dim' && out.has(`put ${x.pin}`)));
}
/** Puts down and wires what a stack still misses, and points its blocks at the pins that came out of it. Null when the table is full. */
export function gather(stack: readonly Block[], bench: Bench): { bench: Bench; stack: Block[]; added: string[] } | null {
  let b = bench, list = [...stack];
  const added: string[] = [];
  const put = (kind: string): string | null => {
    if (!b.boards.length) { const s = spare(b, GRID.cols); if (s) b = { ...b, boards: [...b.boards, s] }; }
    const to = settled(kind, defaults(KIND[kind]), b);
    if (!to) return null;
    b = { ...b, boards: to.boards, parts: [...b.parts, to.part] };
    added.push(to.part.id);
    return to.part.id;
  };
  const join = (id: string): boolean => { const w = wireUp(id, b); if (typeof w === 'string') return w === 'done'; b = { ...b, parts: w.parts, boards: w.boards }; added.push(...w.added); return true; };
  if (!b.parts.some((p) => isMcu(p.kind)) && !put('uno')) return null;
  const old = tablePlace(bench.parts);
  for (const { job, pin } of missing(list, old)) {
    const before = tablePlace(b.parts), ids: string[] = [];
    for (const k of PARTS[job]) { const id = put(k); if (!id || !join(id)) return null; ids.push(id); }
    const now = tablePlace(b.parts), fresh = now.spots[job].filter((s) => s.name && !before.spots[job].some((x) => x.pin === s.pin && x.name)), to = fresh[0]?.pin ?? firstPin(now, job);
    if (job === 'put') list = rewire(list, 'dim', pin, to);
    list = rewire(list, job, pin, to);
  }
  if ([...walk(list)].some(({ b: x }) => x.t === 'show') && !b.parts.some((p) => p.kind === 'oled')) { const id = put('oled'); if (!id || !join(id)) return null; }
  return { bench: b, stack: list, added };
}
export const sensesOf = (p: Place) => SENSES.filter((s) => p.spots[s].length);
