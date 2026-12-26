import type { LabValue, SandboxPart } from '../storage/workspace';
import { BATT, LAMP } from '../physics/ratings';
import { DEEP, GRID, isTerm, join, label, mates, net, split, term, unterm, valid, wide, type Hole, type Slab } from './board';
import { BOARDS, CHIP, chipOf, isMcu, pinName, type Chip } from '../chips';
import { defaults, ends, KIND, legAt, legOfPin, WIRES } from './catalog';
import { EXTRA } from './extra';
import { bodyOf, clash, clearSeat, covered, extent, gripOf, isFull, obstacles, roomFor, sizeOn, spare, type Bench } from './table';
import { Trace, twins } from './trace';

/**
 * How every part likes to be connected, one word per leg.
 * `5V`, `3V3` and `GND` are power, and `V` is whatever voltage the pins of the board run on.
 * `D` is any digital pin, `P` one that can dim, `A` one that can read a voltage, `T` one for tones, `S` one for a servo.
 * `NEO`, `OW` and `RST` are digital pins too, for jobs a Raspberry Pi has fixed pins for.
 * `RX` and `TX` are the pins the board listens and talks on. `R` puts a resistor in front of a dimming pin. `~` keeps 5 V away from a board that takes 3.3 V. `-` is left alone.
 */
const WANT: Readonly<Record<string, string>> = {
  led: 'R GND', rgb: 'R GND R R', neo: '5V NEO - GND', traffic: 'GND D D D', buzzer: 'T GND',
  sonar: '5V D ~D GND', ldr: 'V A', dht: 'V D GND', pir: '5V D GND', irob: 'V GND D', line: 'V GND D -', soil: 'GND V A', rain: 'V GND - A', water: 'A V GND', gas: '5V GND - ~A',
  flame: 'V GND - A', vib: 'V GND D', mic: '- GND V D', lm35: '5V A GND', ds18: 'GND OW V', bmp: '3V3 GND SCL SDA - -', imu: 'V GND SCL SDA - - - -', reed: 'D GND', tilt: 'D GND',
  btn: 'D - GND -', sw: '- D GND', pot: 'V A GND', touch: 'GND D V', joy: 'GND V A A D', enc: 'D D D V GND', keypad: 'D D D D D D D D', ir: 'D GND V', rfid: 'SS SCK MOSI MISO - GND RST 3V3',
  servo: 'GND 5V S', stepper: 'D D D D GND 5V', relaymod: '5V GND D - - -', l298: '- - - GND - - - - D D D D -', motor: '* *', lamp: '* *', batt: '* *', supply: '* *',
  oled: 'GND V SCL SDA', lcd: 'GND 5V SDA SCL', tm1637: 'D D V GND', seg7: 'R R GND R R R R - R R', matrix: '5V GND D D D',
  ic555: 'GND - - V - - - V', and: '- - - - - - GND - - - - - - V', or: '- - - - - - GND - - - - - - V', xor: '- - - - - - GND - - - - - - V', not: '- - - - - - GND - - - - - - V',
};
/** Works without a controller. */
const ALONE = new Set(['lamp', 'batt', 'supply']);
const wants = new Map<string, readonly string[]>();
export const canWire = (kind: string) => kind in WANT || EXTRA[kind]?.wish !== undefined;
export function wantOf(kind: string): readonly string[] { let w = wants.get(kind); if (!w) wants.set(kind, (w = (WANT[kind] ?? EXTRA[kind]?.wish)?.split(' ') ?? [])); return w; }
export const needsMcu = (kind: string) => !ALONE.has(kind) && !EXTRA[kind]?.alone;
/** Legs of a part that still go nowhere, leaving out the ones it can do without. */
export function openLegs(parts: readonly SandboxPart[], p: SandboxPart, t = new Trace(parts)): number[] {
  const at = ends(p), want = wantOf(p.kind), on = (i: number) => t.on(at[i]).some((q) => q.p !== p || !twins(p.kind, i).includes(q.i));
  return at.map((_, i) => i).filter((i) => want[i] !== '-' && !twins(p.kind, i).some(on));
}

/** Pins every module on a bus shares, by the word in the wish. */
const busPin = ({ i2c, spi }: Chip, want: string): number | undefined => ({ SDA: i2c[0], SCL: i2c[1], SCK: spi[0], MOSI: spi[1], MISO: spi[2] } as Record<string, number>)[want];
/** Jobs a Raspberry Pi keeps on pins of their own: colour pixels, thermometers on one wire, and the reset of a card reader. Elsewhere any pin will do. */
const ONLY: Readonly<Record<string, readonly number[]>> = { NEO: [18, 12, 21, 10], OW: [4], RST: [25] };
/** Pins a wish may be met with, the best one first. */
const offers = (c: Chip, want: string): readonly number[] => { const b = busPin(c, want); if (b !== undefined) return [b]; if (Object.hasOwn(ONLY, want)) return c.id === 'rpi' ? ONLY[want] : c.hand.D; if (want === 'RX' || want === 'TX') return c.id === 'mega' ? Object.values(c.uart!).map((q) => q[want === 'RX' ? 0 : 1]) : c.hand.D; const own = c.hand[want as 'D'] ?? []; return 'PST'.includes(want) ? [...own, ...c.hand.D] : own; };

/** Why the wires could not be run. */
export type Stuck = 'mcu' | 'pins' | 'room' | 'done';
export interface Wired { parts: SandboxPart[]; boards: Slab[]; /** Parts and boards that were not there before. */ added: string[] }

class Loom {
  parts: SandboxPart[];
  boards: Slab[];
  added: string[] = [];
  readonly mcu: SandboxPart | undefined;
  readonly chip: Chip;
  /** The pins run on 3.3 V. */
  readonly low: boolean;
  constructor(b: Bench) { this.parts = [...b.parts]; this.boards = [...b.boards]; this.mcu = b.parts.find((p) => isMcu(p.kind)); this.chip = CHIP[chipOf(this.mcu?.kind)]; this.low = this.chip.top < 5; }
  private spot(h: Hole) { return gripOf(h, this)?.at ?? [0, 0, 0]; }
  private far(a: Hole, b: Hole) { const [p, q] = [this.spot(a), this.spot(b)]; return Math.hypot(p[0] - q[0], p[1] - q[1]) + this.under(a) + this.under(b); }
  /** Holes under a module count as far away, so wires go around it. */
  private under(h: Hole) { return covered(h, this) ? 80 : 0; }
  private name(kind: string) { let n = 1; while (this.parts.some((p) => p.id === `${kind}${n}`)) n++; return `${kind}${n}`; }
  /** Points on the same metal as `h` that still take a wire. */
  open(h: Hole): Hole[] {
    const n = net(h);
    const all = isTerm(h) ? KIND[this.parts.find((p) => p.id === unterm(h)[0])!.kind].legs.map((l) => term(unterm(h)[0], l)).filter((x) => net(x) === n) : mates(h, this.boards);
    return all.filter((x) => !isFull(x, this.parts));
  }
  /** Whether anything else already sits on this metal. */
  busy(h: Hole, but?: string) { const n = net(h); return this.parts.some((p) => p.id !== but && ends(p).some((x) => net(x) === n)); }
  add(kind: string, at: Hole[], v: Record<string, LabValue> = {}, on?: [number, number, number]): SandboxPart {
    const p: SandboxPart = { id: this.name(kind), kind, at, v: { ...defaults(KIND[kind]), ...v }, ...(on ? { on } : {}) };
    this.parts.push(p); this.added.push(p.id);
    return p;
  }
  private hue(): string { const used = this.parts.filter((p) => p.kind === 'wire').map((p) => p.v.color), free = WIRES.filter((c) => c !== 'red' && c !== 'black'); return [...free].sort((a, b) => used.filter((c) => c === a).length - used.filter((c) => c === b).length)[0]; }
  /** The same, or a strip that a wire already leads to when the leg itself is taken. */
  private grab(h: Hole): Hole[] { const o = this.open(h); return o.length ? o : [...this.reach(h)].flatMap((n) => { const s = n !== net(h) && this.sample(n); return s ? this.open(s) : []; }); }
  /** Runs the shortest wire between two pieces of metal. */
  tie(a: Hole, b: Hole, color?: string) {
    if (net(a) === net(b)) return;
    let best: [Hole, Hole] | null = null, d = Infinity;
    for (const x of this.grab(a)) for (const y of this.grab(b)) { const e = this.far(x, y); if (e < d) { d = e; best = [x, y]; } }
    if (!best) throw new Error('room');
    this.add('wire', best, { color: color ?? this.hue() });
  }
  /** Everything wires tie to a point. */
  private reach(from: Hole): Set<string> {
    const got = new Set([net(from)]);
    for (let grew = true; grew;) { grew = false; for (const p of this.parts) if (p.kind === 'wire') { const [a, b] = p.at.map(net); if (got.has(a) !== got.has(b)) { got.add(a); got.add(b); grew = true; } } }
    return got;
  }
  /** Somewhere to take power or ground from, close to `to`. Rails are connected on the way when nobody uses them yet. */
  power(kind: '5V' | '3V3' | 'GND', to: Hole): Hole {
    const src = term(this.mcu!.id, kind), here = this.mcu!.on ? src : this.mcu!.at[legAt(this.mcu!.kind, kind)], got = this.reach(here);
    const direct = () => this.open(here).sort((a, b) => this.far(a, to) - this.far(b, to))[0];
    const taps = () => [...got].flatMap((n) => { const h = this.sample(n); return h ? this.open(h) : []; });
    if (!this.boards.length) {
      const d = direct();
      if (d) return d;
      this.board();
    }
    const n = isTerm(to) ? [...this.boards].sort((a, b) => this.off(a, to) - this.off(b, to))[0].n : split(to)[2], pre = n > 1 ? n : '';
    const front = isTerm(to) || split(to)[0] <= 'e' || split(to)[0].startsWith('L');
    const rails = (front ? ['L', 'R'] : ['R', 'L']).map((s) => `${pre}${s}${kind === 'GND' ? '-' : '+'}`);
    const close = (list: Hole[]) => list.sort((a, b) => this.far(a, to) - this.far(b, to))[0];
    for (const r of rails) if (got.has(r)) { const h = close(this.open(`${r}1`)); if (h) return h; }
    if (kind === '3V3' && !this.low) { const d = direct(); if (d) return d; }
    for (const r of rails) if (!this.busy(`${r}1`)) {
      const from = direct() ?? close(taps());
      if (!from) { if (!this.free(here)) break; return this.power(kind, to); }
      const at = this.open(`${r}1`).sort((a, b) => this.far(a, from) - this.far(b, from))[0];
      this.add('wire', [from, at], { color: kind === 'GND' ? 'black' : 'red' });
      return close(this.open(`${r}1`));
    }
    const rest = direct() ?? close(taps());
    if (!rest) throw new Error('room');
    return rest;
  }
  /** A hole or terminal on a net, given its name. */
  private sample(n: string): Hole | null {
    if (n.includes('.')) return n;
    const m = /^(\d?)([ef]\d+|[LR][+-])$/.exec(n);
    return m ? `${n}${m[2].length === 2 && /[+-]$/.test(m[2]) ? 1 : ''}` : null;
  }
  private off(s: Slab, h: Hole) { const [x, y] = this.spot(h); return Math.hypot(x - s.x - wide(s.cols) / 2, y - s.y - DEEP / 2); }
  /** Makes room on a power pin by moving the wire that sits there over to a rail. */
  private free(h: Hole): boolean {
    const w = this.parts.find((p) => p.kind === 'wire' && p.at.some((x) => net(x) === net(h)));
    if (!w) return false;
    const i = net(w.at[0]) === net(h) ? 0 : 1, plus = !/GND/.test(h), s = this.boards.find((b) => !this.busy(`${b.n > 1 ? b.n : ''}L${plus ? '+' : '-'}1`));
    if (!s) return false;
    const at = this.open(`${s.n > 1 ? s.n : ''}L${plus ? '+' : '-'}1`)[0], from = w.at[i];
    this.parts = this.parts.map((p) => (p === w ? { ...p, at: i ? [p.at[0], at] : [at, p.at[1]] } : p));
    this.add('wire', [from, this.open(at)[0]], { color: plus ? 'red' : 'black' });
    return true;
  }
  /** A breadboard next to everything else, for power that several things share. */
  board() {
    if (this.boards.length) return;
    const w = wide(30), { lo, hi } = extent(this), to = roomFor(w, DEEP, [(lo[0] + hi[0]) / 2, hi[1]], obstacles(this), 8);
    if (!to) throw new Error('room');
    this.boards = [{ n: 1, cols: 30, x: to[0] - w / 2, y: to[1] - DEEP / 2, turn: 0 }];
    this.added.push('bb1');
  }
  /** Hands out a pin and runs a wire to it. */
  signal(want: string, h: Hole) {
    const m = this.mcu!, at = (g: number) => ends(m)[legOfPin(m.kind, g)];
    if (want === 'A' && !this.chip.adc.size) { this.convert(h); return; }
    const list = offers(this.chip, want).filter((g) => legOfPin(m.kind, g) >= 0);
    if (busPin(this.chip, want) !== undefined) {
      if (!list.length) throw new Error('pins');
      // A bus is shared, so the next module joins the wire that is already there.
      const src = at(list[0]);
      if (!this.open(src).length || this.busy(src, m.id)) { const taps = [...this.reach(src)].flatMap((n) => { const s = this.sample(n); return s && n !== net(src) ? this.open(s) : []; }).sort((a, b) => this.far(a, h) - this.far(b, h))[0] ?? this.open(src)[0]; if (!taps) throw new Error('pins'); this.tie(h, taps); return; }
      this.tie(h, src);
      return;
    }
    const pin = list.find((l) => !this.busy(at(l), m.id));
    if (pin === undefined) throw new Error('pins');
    this.tie(h, at(pin));
  }
  /** A board without analog pins reads voltages through a converter, which is put down and wired when there is none yet. */
  private convert(h: Hole) {
    const open = (p: SandboxPart) => ends(p).find((x, i) => /^CH\d$/.test(KIND.mcp3008.legs[i]) && !this.busy(x, p.id));
    let adc = this.parts.find((p) => p.kind === 'mcp3008' && open(p));
    if (!adc) { adc = this.stand('mcp3008'); this.fit(adc); }
    this.tie(h, open(adc)!);
  }
  /** Whether a part would lie on top of something that is already there. */
  private bumps(p: Pick<SandboxPart, 'kind' | 'at' | 'v'>): boolean {
    const r = bodyOf(p, this.boards)!;
    return this.parts.some((q) => { const o = q.kind === 'wire' ? null : bodyOf(q, this.boards); return o !== null && clash(r, o, -0.4); });
  }
  /** Puts a small part with one leg on the same strip as `h`. Returns the point behind it. */
  chain(h: Hole, kind: string, v: Record<string, LabValue>, flip = false): Hole {
    const span = KIND[kind].span ?? 4;
    if (!isTerm(h)) {
      const [r, c, b] = split(h), rows = (r <= 'e' && r.length === 1 ? 'bcade' : 'ihjgf').split('');
      const taken = (n: number) => this.busy(join(rows[0], n, b));
      // First a row where the part lies free of every module, then any row whose holes are free.
      for (const roomy of [true, false]) for (const w of [span, span + 1, span - 1, span + 2, span + 3, span + 4]) for (const d of [1, -1]) {
        const to = c + w * d;
        if (!valid(join(rows[0], to, b), this.boards) || taken(to)) continue;
        // The body must not lie across legs that stand in the same row.
        const row = rows.find((x) => { for (let n = Math.min(c, to); n <= Math.max(c, to); n++) if (isFull(join(x, n, b), this.parts)) return false; return !roomy || !this.bumps({ kind, at: [join(x, c, b), join(x, to, b)], v: { ...defaults(KIND[kind]), ...v } }); });
        if (!row) continue;
        const at = [join(row, c, b), join(row, to, b)];
        this.add(kind, flip ? at.reverse() : at, v);
        return join(row, to, b);
      }
    }
    // A leg on the table holds one wire, so the rest has to meet on a breadboard.
    this.board();
    const p = this.stand(kind, v), [a, z] = ends(p);
    this.tie(h, flip ? z : a);
    return flip ? a : z;
  }
  /** Puts a part wherever there is room for it. */
  stand(kind: string, v: Record<string, LabValue> = {}): SandboxPart {
    const all = { ...defaults(KIND[kind]), ...v };
    let at = clearSeat(kind, all, this);
    // A full breadboard gets a neighbour. Sharing a strip with something else would be a short circuit.
    if (!at && KIND[kind].fit !== 'table') { const s = spare(this, GRID.cols); if (s) { this.boards = [...this.boards, s]; at = clearSeat(kind, all, this); if (at) this.added.push(`bb${s.n}`); else this.boards = this.boards.filter((x) => x !== s); } }
    if (at) return this.add(kind, at, v);
    const [w, d] = sizeOn({ kind, v: all }, 0), { lo, hi } = extent(this), on = roomFor(w, d, [(lo[0] + hi[0]) / 2, lo[1]], obstacles(this), 6);
    if (!on) throw new Error('room');
    return this.add(kind, [], v, [on[0], on[1], 0]);
  }
  /** Something that gives power and has nothing attached yet, or a new battery. */
  source(type: string): SandboxPart { return this.parts.find((p) => (p.kind === 'batt' || p.kind === 'supply') && ends(p).every((h) => !this.busy(h, p.id))) ?? this.stand('batt', { type }); }
  /** Ends of a part, in the order of its legs. */
  ends(p: SandboxPart) { return ends(p); }
  /** Follows a resistor that somebody already put in front of a leg. */
  tail(h: Hole): { h: Hole; res: boolean } {
    const n = net(h), r = this.parts.find((p) => p.kind === 'res' && ends(p).some((x) => net(x) === n));
    if (!r) return { h, res: false };
    const [a, b] = ends(r);
    return { h: net(a) === n ? b : a, res: true };
  }
  /** Every wire a part asks for and does not have yet. False when there is nothing left to do. */
  fit(p: SandboxPart): boolean {
    const want = wantOf(p.kind), at = ends(p);
    const todo = want.map((w, i) => w !== '-' && !twins(p.kind, i).some((k) => this.busy(at[k], p.id)) ? i : w === 'R' && this.tail(at[i]).res ? i : -1).filter((i) => i >= 0);
    if (!todo.length) return false;
    // Dividers and drivers first, so their strips are still free, then power, then the pins.
    const own = EXTRA[p.kind]?.weave, weave = SPECIAL[p.kind] ?? (typeof own === 'string' ? SPECIAL[own] : own);
    if (weave && (!want.includes('*') || want.every((w, i) => w !== '*' || todo.includes(i)))) weave(this, p);
    const power = (i: number) => (/^(V|5V|3V3|GND)$/.test(want[i]) ? 0 : 1);
    for (const i of todo.sort((x, y) => power(x) - power(y))) if (want[i] !== '*') this.leg(p, want[i], at[i]);
    return true;
  }
  leg(p: SandboxPart, want: string, h: Hole) {
    const { low } = this;
    if (want === 'V') want = low ? '3V3' : '5V';
    if (want === '5V' || want === '3V3' || want === 'GND') { this.tie(h, this.power(want, h), want === 'GND' ? 'black' : 'red'); return; }
    if (want === 'R') {
      const t = this.tail(h);
      if (t.res && this.busy(t.h, this.parts.find((q) => q.kind === 'res' && ends(q).includes(t.h))?.id)) return;
      this.signal('P', t.res ? t.h : this.chain(h, 'res', { ohms: low ? 100 : 220 }));
      return;
    }
    if (want[0] === '~') {
      if (!low) { this.signal(want[1], h); return; }
      // Two resistors bring 5 V down to 3.3 V.
      const mid = this.chain(h, 'res', { ohms: 1000 }), end = this.chain(mid, 'res', { ohms: 2000 });
      this.tie(end, this.power('GND', end), 'black');
      this.signal(want[1], mid);
      return;
    }
    this.signal(want, h);
  }
}
export type { Loom };
/** Outputs of motor drivers, one pair for each motor. */
const DRIVERS: Readonly<Record<string, readonly (readonly string[])[]>> = { l298: [['OUT1', 'OUT2'], ['OUT3', 'OUT4']], tb6612: [['AO1', 'AO2'], ['BO1', 'BO2']], l293d: [['1Y', '2Y'], ['3Y', '4Y']] };
export type Weaver = (l: Loom, p: SandboxPart) => void;
const SPECIAL: Record<string, Weaver> = {
  motor(l, p) {
    const [a, b] = ends(p), pair = l.parts.flatMap((q) => (DRIVERS[q.kind] ?? []).map((x) => x.map((o) => ends(q)[legAt(q.kind, o)])).filter((x) => x.every((h) => !l.busy(h, q.id))))[0];
    if (pair) { l.tie(a, pair[0]); l.tie(b, pair[1]); return; }
    // A transistor carries the current, and a diode catches the kick when the motor stops.
    l.board();
    const [g, d, s] = ends(l.stand('nmos'));
    l.tie(b, d, 'blue');
    l.signal('P', g);
    l.tie(s, l.power('GND', s), 'black');
    const k = l.chain(d, 'diode', {});
    l.tie(k, l.power('5V', k), 'red');
    l.tie(a, k, 'red');
  },
  lamp(l, p) { const [a, b] = ends(p), v = (LAMP[String(p.v.type)] ?? LAMP[6]).volts, s = l.source(v < 4 ? 'aa2' : v > 8 ? '9v' : 'aa4'), [plus, minus] = ends(s); l.tie(a, plus, 'red'); l.tie(b, minus, 'black'); },
  batt(l, p) {
    const [plus, minus] = ends(p), volts = (BATT[String(p.v.type)] ?? BATT['9v']).volts, m = l.mcu;
    const vin = m && BOARDS[m.kind].vin && volts > 6.9 ? ends(m)[legAt(m.kind, 'VIN')] : null;
    if (m && vin && !l.busy(vin, m.id)) { l.tie(plus, vin, 'red'); l.tie(minus, l.power('GND', minus), 'black'); return; }
    SPECIAL.supply(l, p);
  },
  supply(l, p) {
    const [plus, minus] = ends(p);
    if (!isTerm(plus) && net(plus).endsWith('+')) return;
    l.board();
    const rail = l.boards.flatMap((b) => ['L', 'R'].map((s) => `${b.n > 1 ? b.n : ''}${s}`)).find((r) => !l.busy(`${r}+1`) && (!l.busy(`${r}-1`) || l.mcu));
    if (!rail) throw new Error('room');
    l.tie(plus, `${rail}+1`, 'red');
    if (l.mcu) l.tie(minus, l.power('GND', `${rail}-1`), 'black'); else l.tie(minus, `${rail}-1`, 'black');
  },
  l298(l, p) {
    const [vin, gnd] = [term(p.id, 'VIN'), term(p.id, 'GND')];
    if (!l.busy(vin, p.id)) { const [plus, minus] = ends(l.source('li2')); l.tie(vin, plus, 'red'); l.tie(gnd, minus, 'black'); }
  },
  lock(l, p) {
    // Twelve volts for the coil, and a transistor that a pin can open.
    l.board();
    const [a, b] = ends(p), [g, d, s] = ends(l.stand('nmos')), [plus, minus] = ends(l.source('9v'));
    l.tie(b, d, 'blue');
    l.signal('P', g);
    l.tie(s, l.power('GND', s), 'black');
    l.tie(minus, l.power('GND', minus), 'black');
    const k = l.chain(d, 'diode', {});
    l.tie(k, plus, 'red');
    l.tie(a, plus, 'red');
  },
  a4988(l, p) {
    const at = (x: string) => ends(p)[legAt(p.kind, x)];
    l.tie(at('RST'), at('SLP'), 'white');
    if (!l.busy(at('VMOT'), p.id)) { const [plus, minus] = ends(l.source('9v')); l.tie(at('VMOT'), plus, 'red'); l.tie(at('GND~2'), minus, 'black'); }
  },
  nema(l, p) {
    const free = (q: SandboxPart) => ['1A', '1B', '2A', '2B'].every((x) => !l.busy(ends(q)[legAt(q.kind, x)], q.id));
    let drv = l.parts.find((q) => q.kind === 'a4988' && free(q));
    if (!drv) { l.board(); drv = l.stand('a4988'); l.fit(drv); }
    (['1B', '1A', '2A', '2B'] as const).forEach((x, i) => l.tie(ends(p)[i], ends(drv)[legAt('a4988', x)], ['orange', 'green', 'blue', 'yellow'][i]));
  },
  tb6612(l, p) { driver(l, p, 'VM'); },
  l293d(l, p) { driver(l, p, 'VS'); },
  ldr(l, p) { const low = ends(p)[1], end = l.chain(low, 'res', { ohms: 10000 }); l.tie(end, l.power('GND', end), 'black'); },
};
/** A motor supply of its own for a driver, with the grounds joined. */
function driver(l: Loom, p: SandboxPart, vm: string) {
  const at = ends(p)[legAt(p.kind, vm)];
  if (l.busy(at, p.id)) return;
  const [plus, minus] = ends(l.source('aa4'));
  l.tie(at, plus, 'red');
  l.tie(minus, l.power('GND', minus), 'black');
}
/** Runs the wires a part still needs. Nothing on the bench is moved, apart from a wire that has to share its power pin. */
export function wireUp(id: string, b: Bench): Wired | Stuck {
  const p = b.parts.find((x) => x.id === id);
  if (!p || !canWire(p.kind)) return 'done';
  const l = new Loom(b);
  if (!l.mcu && needsMcu(p.kind)) return 'mcu';
  try { if (!l.fit(p)) return 'done'; } catch (e) {
    if (e instanceof Error && (e.message === 'pins' || e.message === 'room')) return e.message;
    throw e;
  }
  return l.added.length ? { parts: l.parts, boards: l.boards, added: l.added } : 'done';
}
/** Pin a leg would get right now, as it is printed on the board, for the table in the panel. `null` when it has no wish. */
export function wishOf(kind: string, i: number, mcu = 'uno'): string | null {
  const w = wantOf(kind)[i], c = CHIP[chipOf(mcu)];
  if (!w || w === '-' || w === '*') return null;
  const power = w === 'V' ? (c.top < 5 ? '3V3' : '5V') : w;
  if (/^(5V|3V3|GND)$/.test(power)) return label(KIND[mcu].legs[legAt(mcu, power)]);
  const g = offers(c, w === 'R' ? 'P' : w.replace('~', '')).find((q) => legOfPin(mcu, q) >= 0);
  return g === undefined ? null : pinName(mcu, g);
}
