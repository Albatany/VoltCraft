import { diodeFrom, remember, solve, type Plans, type Element, type Memory, type Solution } from '../physics/mnaSolver';
import { clamp, ldrOhms, settle, sonar, warm } from '../physics/models';
import { BOARDS, CHIP, chipOf, gpio, isMcu, rating, type ChipId } from '../chips';
import { AMBIENT, BATT, BJT, BYJ, DIODE, GAS, L298, LAMP, LED, LED_RTH, LM35, NMOS, NMOS_STD, PIR, PSU, RELAY, RELAY12, RESISTOR_MAX_C, resistorRth, SERVO, SOIL, TT_MOTOR, USB, type LedColor } from '../physics/ratings';
import type { Wiring } from '../runtime/machine';
import { IDLE, type Hw } from '../runtime/hw';
import type { SandboxPart } from '../storage/workspace';
import { net, type Hole } from './board';
import { ends, KEYS, KIND, legAt, REMOTE } from './catalog';
import { EXTRA, isSource } from './extra';
import type { Ageing, Feeling, Making, Thinking } from './extra/types';

/** Why a part gave up. */
export type Why = 'current' | 'heat' | 'reverse' | 'volts' | 'pin';
export interface PartState {
  temp: number;
  burnt: Why | null;
  /** Worst current seen while failing, for the explanation. */
  amps: number;
  /** Power it was turning into heat when it failed. */
  watts: number;
  /** Relay pulled in, capacitor leaking, gate or sensor output high, supply at its current limit. */
  on: boolean;
  /** Volts of a supply on its way up, or seconds a motion sensor still holds its output. */
  level: number;
  rpm: number;
  angle: number;
  /** Seconds spent beyond a limit. */
  stress: number;
}
export interface Sample {
  t: number;
  hz: number;
  /** Fraction of the PWM period at which each interval ends. */
  cuts: number[];
  /** Volts by probe, then by interval. */
  v: number[][];
}
export type MeterMode = 'V' | 'A' | 'R' | 'beep';
export interface Reading { value: number; state: 'ok' | 'open' | 'live' | 'fuse' | 'none' }

/**
 * A bench supply pushes its current limit into the load, and a near-ideal diode
 * carries off whatever the load leaves over once the set voltage is reached.
 */
const CLAMP = { is: 1e-12, n: 0.04, rs: PSU.ohms };
const clampDrop = (amps: number) => PSU.ohms * amps + CLAMP.n * 0.02585 * Math.log(amps / CLAMP.is);
/** Volts on the supply pins that a module survives. */
const MAX_VOLTS: Record<string, number> = {
  sonar: 6.8, dht: 6.8, oled: 6.8, neo: 6.8, servo: 7.6, vib: 6.8, soil: 6.8, gas: 6.8, mic: 6.8, pir: PIR.max * 1.15, and: 7, or: 7, xor: 7, not: 7,
  flame: 6.8, rain: 6.8, water: 6.8, irob: 6.8, line: 6.8, lm35: 35, ds18: 6.2, bmp: 4.25, imu: 6.8, touch: 6.2, ir: 6.2, rfid: 4, lcd: 7, tm1637: 7, matrix: 6.2, relaymod: 7.5, stepper: 16, ic555: 18,
};
/** The most a part takes between its supply pins, where it has a limit. */
export const maxVolts = (kind: string): number | undefined => MAX_VOLTS[kind] ?? EXTRA[kind]?.most;
/** Each output transistor pair of an L298: half of its total drop. */
const HALF = diodeFrom(L298.v0 / 2, 0.05, 1.2, 0.05);
const UNO_RAIL = USB.ohms + 0.35;
const METER_FUSE = 0.5;
const RGB: LedColor[] = ['red', 'green', 'blue'];
/** Output of each gate from its two inputs. */
const LOGIC: Record<string, (a: boolean, b: boolean) => boolean> = { and: (a, b) => a && b, or: (a, b) => a || b, xor: (a, b) => a !== b, not: (a) => !a };
const num = (p: SandboxPart, key: string, d: number) => { const v = Number(p.v[key]); return Number.isFinite(v) ? v : d; };

/** Parts whose state runs on between two frames, so time has to be cut finer. */
const MOVING = new Set(['cap', 'ecap', 'motor', 'ic555']);
const bits = (v: number) => { let n = 0; for (let x = v & 255; x; x &= x - 1) n++; return n; };

/** Colour LEDs that pass their data on, and how many dots each part has. */
const PIXELS = new Set(['neo', 'ring']);
const dotsOn = (p: SandboxPart) => num(p, 'count', p.kind === 'ring' ? 12 : 1);

class Union {
  private up = new Map<string, string>();
  find(a: string): string { const p = this.up.get(a); if (p === undefined || p === a) return a; const r = this.find(p); this.up.set(a, r); return r; }
  join(a: string, b: string) { const [x, y] = [this.find(a), this.find(b)]; if (x !== y) this.up.set(x, y); }
}
export { gpio, pinName } from '../chips';
/** A quarter step of an encoder closes its two contacts in turn. */
const QUAD = [[false, false], [true, false], [true, true], [false, true]] as const;

/** The breadboard as a living circuit. Advance it with `step`, then read voltages, currents and heat. */
export class Circuit {
  private list: readonly SandboxPart[] = [];
  private strips = new Map<string, string[]>();
  /** Pins of the controller and the strips under them. */
  private header: readonly [number, string][] = [];
  private board: SandboxPart | null = null;
  hw: Hw = IDLE;
  usb = false;
  /** Regulators fitted on the power module. */
  module = true;
  soldered = false;
  pressed = new Set<string>();
  /** Ammeter leads while the meter sits in the circuit. */
  ammeter: readonly [Hole, Hole] | null = null;
  fuse = true;
  probes: readonly (Hole | null)[] = [];
  trace: Sample[] = [];
  t = 0;
  /** Milliseconds one call to `step` may take. Heavy circuits then move in fewer, longer strides. */
  budget = Infinity;
  /** What one stride costs on this device, in milliseconds. */
  cost = 0;
  /** Voltages of the stride before, one set per slice of the PWM period, so each slice starts next to its answer. */
  private last: Record<string, number>[] = [];
  private plans: Plans = [];
  sol: Solution = { ok: true, v: {}, i: {}, p: {}, iterations: 0 };
  readonly state = new Map<string, PartState>();
  /** Dead pins of the controller header. */
  readonly dead = new Set<number>();
  /** Failures since the screen last looked. */
  events: { part: string; why: Why }[] = [];
  private mem: Memory = {};
  private trip = new Map<string, number>();
  /** Heat built up in each resettable fuse. A capacitor's inrush is too short to open one. */
  private soak = new Map<string, number>();
  private strain = new Map<number, number>();
  private clamped = new Set<number>();
  private gates = new Map<string, boolean>();
  /** Pulses a sketch had sent when somebody last counted them. */
  private tally = new Map<string, number>();
  private joined = new Union();
  private wired = new Union();
  /** Wires, and the small resistors people put in front of a data pin. */
  private traced = new Union();

  get parts() { return this.list; }
  set parts(v: readonly SandboxPart[]) {
    if (v === this.list) return;
    this.list = v;
    this.strips = new Map(v.map((p) => [p.id, ends(p).map(net)]));
    const m = (this.board = v.find((p) => isMcu(p.kind)) ?? null), at = m && this.at(m);
    this.header = m ? KIND[m.kind].legs.flatMap((l, i): [number, string][] => { const g = gpio(m.kind, l); return g === null ? [] : [[g, at![i]]]; }) : [];
  }
  /** Strip under each leg. */
  at(p: SandboxPart): string[] { return this.strips.get(p.id) ?? ends(p).map(net); }
  of(id: string): PartState {
    let s = this.state.get(id);
    if (!s) this.state.set(id, (s = { temp: AMBIENT, burnt: null, amps: 0, watts: 0, on: false, level: 0, rpm: 0, angle: 90, stress: 0 }));
    return s;
  }
  /** Swaps every burnt part for a new one. */
  mend() {
    this.state.clear(); this.dead.clear(); this.trip.clear(); this.soak.clear(); this.strain.clear(); this.clamped.clear(); this.mem = {}; this.fuse = true; this.events = [];
  }
  /** Swaps one part for a new one. */
  renew(id: string) {
    this.state.delete(id); this.trip.delete(id); this.soak.delete(id);
    if (this.board?.id === id) { this.dead.clear(); this.strain.clear(); this.clamped.clear(); }
  }
  get mcu() { return this.board; }
  leg(p: SandboxPart, name: string): string { return this.at(p)[legAt(p.kind, name)]; }
  /** Both bus legs of a part sit on the two pins the sketch talks on. */
  talks(p: SandboxPart): boolean { const [a, b] = this.hw.bus ?? CHIP[this.chip].i2c; return this.driver(this.leg(p, 'SDA')) === a && this.driver(this.leg(p, 'SCL')) === b; }
  /** Angle a servo is asked for, by a pin of the controller or by a channel of a PCA9685 between them. */
  told(p: SandboxPart): number | null {
    const at = this.leg(p, 'SIG'), g = this.driver(at);
    if (g !== null) return this.hw.servo[g] ?? null;
    for (const q of this.list) if (q.kind === 'pca' && this.supply(q) > 2.3 && this.talks(q)) for (let c = 0; c < 16; c++) if (this.wired.find(this.leg(q, `P${c}`)) === this.wired.find(at)) return this.hw.servo[c] ?? null;
    return null;
  }
  /** Which sketches this controller runs. */
  get chip(): ChipId { return chipOf(this.board?.kind); }
  volts(h: Hole | string) { return this.sol.v[h] ?? this.sol.v[net(h)] ?? 0; }
  /** The point every voltage is measured against. */
  get zero(): string { return this.ground(); }
  between(p: SandboxPart, a: number, b: number) { const n = this.at(p); return this.volts(n[a]) - this.volts(n[b]); }
  /** Supply voltage a chip or module sees. */
  supply(p: SandboxPart): number {
    const hi = isMcu(p.kind) ? BOARDS[p.kind].rail : ['3V3', 'VCC', 'V+', '5V'].find((x) => legAt(p.kind, x) >= 0);
    return hi ? this.volts(this.leg(p, hi)) - this.volts(this.leg(p, 'GND')) : 0;
  }
  /** The controller is running: powered, not burnt, not browned out. */
  get awake(): boolean {
    const m = this.mcu;
    if (!m || this.of(m.id).burnt) return false;
    return this.supply(m) > rating(this.chip).brownout;
  }
  private pins() { return this.header; }

  private build(high: (g: number) => boolean, busy: ReadonlyMap<string, number>): Element[] {
    const e: Element[] = [];
    const R = (id: string, a: string, b: string, ohms: number) => { if (a !== b) e.push({ id, type: 'R', a, b, ohms }); };
    const contact = this.soldered ? 0.008 : 0.04;
    for (const p of this.parts) {
      const n = this.at(p);
      const s = this.of(p.id);
      const id = p.id;
      if (s.burnt) continue;
      // Legs that share one piece of metal inside the part.
      KIND[p.kind].legs.forEach((l, i, all) => { const j = l.includes('~') ? all.indexOf(l.split('~')[0]) : -1; if (j >= 0) R(`${id}.t${i}`, n[i], n[j], 0.01); });
      /** Open-collector output of a comparator with its 10 kΩ pull-up. */
      const flag = (high: boolean, vcc: string, gnd: string, to: string) => { R(`${id}.u`, vcc, to, 1e4); if (!high) R(`${id}.l`, to, gnd, 60); };
      /** Output that sits at a share of its supply. */
      const share = (part: number, vcc: string, gnd: string, to: string) => { const a = clamp(part, 0.01, 0.99); R(`${id}.h`, vcc, to, (GAS.load * (1 - a)) / a); R(`${id}.g`, to, gnd, GAS.load); };
      /** Output that is driven to a voltage through a resistor. */
      const drive = (key: string, volts: number, gnd: string, to: string, ohms: number) => { if (to !== gnd) { e.push({ id: `${id}.${key}`, type: 'V', p: `${id}:${key}`, n: gnd, volts }); R(`${id}.${key}r`, `${id}:${key}`, to, ohms); } };
      const gate = (key: string) => this.gates.get(`${id}.${key}`) === true;
      switch (p.kind) {
        case 'wire': R(id, n[0], n[1], contact); break;
        case 'batt': {
          const b = BATT[String(p.v.type)] ?? BATT['9v'];
          if (this.usb && n[0] !== n[1]) { e.push({ id: `${id}.v`, type: 'V', p: `${id}:o`, n: n[1], volts: b.volts }); R(id, `${id}:o`, n[0], b.ohms); }
          break;
        }
        case 'lamp': { const b = LAMP[String(p.v.type)] ?? LAMP[6]; R(id, n[0], n[1], (b.volts / b.amps) * (0.14 + 0.86 * Math.sqrt(clamp(s.level, 0, 1.6)))); break; }
        case 'fuse': R(id, n[0], n[1], 0.05); break;
        case 'reed': if (p.v.near) R(id, n[0], n[1], 0.1); break;
        case 'tilt': if (!p.v.over) R(id, n[0], n[1], 0.1); break;
        case 'traffic': [1, 2, 3].forEach((k) => { R(`${id}.r${k}`, n[k], `${id}:${k}`, 220); e.push({ id: `${id}.${k}`, type: 'D', a: `${id}:${k}`, k: n[0], model: LED[(['red', 'yellow', 'green'] as const)[k - 1]].model }); }); break;
        case 'seg7': [0, 1, 3, 4, 5, 6, 8, 9].forEach((k) => { if (n[k] !== n[2]) e.push({ id: `${id}.${k}`, type: 'D', a: n[k], k: n[2], model: LED.red.model }); }); break;
        case 'flame': case 'rain': R(id, n[0], n[1], 1500); share(0.97 - (0.92 * num(p, p.kind === 'flame' ? 'fire' : 'wet', 0)) / 100, n[0], n[1], n[3]); flag(!s.on, n[0], n[1], n[2]); break;
        case 'line': R(id, n[0], n[1], 250); share(0.06 + (0.88 * num(p, 'dark', 10)) / 100, n[0], n[1], n[3]); flag(s.on, n[0], n[1], n[2]); break;
        case 'irob': R(id, n[0], n[1], 220); flag(!s.on, n[0], n[1], n[2]); break;
        case 'water': R(id, n[1], n[2], 2e4); share(0.01 + (0.44 * num(p, 'level', 0)) / 100, n[1], n[2], n[0]); break;
        case 'lm35': R(id, n[0], n[2], 8e4); drive('o', this.supply(p) > LM35.min - 0.4 ? num(p, 'temp', 25) * LM35.perDeg : 0, n[2], n[1], 5); break;
        case 'ds18': R(id, n[2], n[0], 5000); R(`${id}.p`, n[2], n[1], 4700); break;
        case 'bmp': case 'imu': R(id, n[0], n[1], p.kind === 'imu' ? 1250 : 4700); R(`${id}.a`, n[0], n[2], 1e4); R(`${id}.b`, n[0], n[3], 1e4); break;
        case 'touch': R(id, n[2], n[0], 1e5); drive('o', s.on ? Math.max(0, this.supply(p) - 0.2) : 0, n[0], n[1], 400); break;
        case 'joy': for (const [k, to] of [['x', 2], ['y', 3]] as const) { const w = clamp((num(p, k, 0) + 100) / 200, 0, 1); R(`${id}.${k}1`, n[1], n[to], 1e4 * (1 - w) + 40); R(`${id}.${k}2`, n[to], n[0], 1e4 * w + 40); } if (p.v.press || this.pressed.has(id)) R(`${id}.s`, n[4], n[0], 0.1); break;
        case 'enc': {
          const q = QUAD[((Math.round(s.level) % 4) + 4) % 4];
          R(`${id}.a`, n[3], n[0], 1e4); R(`${id}.b`, n[3], n[1], 1e4); if (q[0]) R(`${id}.c`, n[0], n[4], 0.1); if (q[1]) R(`${id}.d`, n[1], n[4], 0.1);
          if (p.v.press || this.pressed.has(id)) R(`${id}.s`, n[2], n[4], 0.1);
          break;
        }
        case 'keypad': { const k = this.keyAt(p); if (k >= 0) R(id, n[k >> 2], n[4 + (k & 3)], 60); break; }
        case 'ir': R(id, n[2], n[1], 12500); R(`${id}.u`, n[2], n[0], 3e4); break;
        case 'rfid': R(id, n[7], n[5], 165); break;
        case 'lcd': R(id, n[1], n[0], 200); break;
        case 'tm1637': R(id, n[2], n[3], 5 / (0.002 + 0.0022 * this.digits(p).reduce((t, d) => t + bits(d), 0))); break;
        case 'matrix': R(id, n[0], n[1], 5 / (0.004 + 0.0035 * this.dots(p).reduce((t, d) => t + bits(d), 0))); break;
        case 'stepper': R(id, n[5], n[4], 5e3); [0, 1, 2, 3].forEach((k) => { R(`${id}.b${k}`, n[k], n[4], 1e4); if (gate(`IN${k + 1}`)) R(`${id}.c${k}`, n[5], n[4], BYJ.ohms); }); break;
        case 'l298': {
          const [vs, gnd, five] = [n[2], n[3], n[4]], v = this.volts(vs) - this.volts(gnd);
          if (v > 6.4) drive('5', Math.min(5, v - 1.4), gnd, five, 0.5);
          R(id, vs, gnd, 2e3);
          [7, 8, 9, 10, 11, 12].forEach((k) => R(`${id}.d${k}`, n[k], gnd, 1e4));
          for (const [out, input, en] of [[0, 'IN1', 'ENA'], [1, 'IN2', 'ENA'], [5, 'IN3', 'ENB'], [6, 'IN4', 'ENB']] as const) if (gate(en) && n[out] !== gnd && n[out] !== vs) {
            const [a, k] = gate(input) ? [vs, `${id}:q${out}`] : [n[out], `${id}:q${out}`];
            e.push({ id: `${id}.q${out}`, type: 'D', a, k, model: HALF });
            R(`${id}.o${out}`, k, gate(input) ? n[out] : gnd, L298.ohms / 2);
          }
          break;
        }
        case 'relaymod': R(id, n[0], n[1], s.on ? 67 : 5e3); if (p.v.level === 'high') R(`${id}.i`, n[2], n[1], 4700); else R(`${id}.i`, n[0], n[2], 2200); R(`${id}.c`, n[4], s.on ? n[3] : n[5], 0.05); break;
        case 'ic555': {
          R(`${id}.a`, n[7], n[4], 5e3); R(`${id}.b`, n[4], n[0], 1e4);
          const vcc = this.supply(p);
          if (vcc > 3) { if (gate('q')) drive('o', Math.max(0, vcc - 1.3), n[0], n[2], 12); else { R(`${id}.l`, n[2], n[0], 10); R(`${id}.d`, n[6], n[0], 14); } }
          break;
        }
        case 'supply': {
          if (!this.usb || !this.module || n[0] === n[1]) break;
          const amps = num(p, 'amps', 2);
          e.push(
            { id: `${id}.i`, type: 'I', from: n[1], to: n[0], amps }, { id: `${id}.d`, type: 'D', a: n[0], k: `${id}:o`, model: CLAMP },
            { id: `${id}.v`, type: 'V', p: `${id}:o`, n: n[1], volts: (num(p, 'ramp', 0) > 0 ? s.level : num(p, 'volts', 5)) - clampDrop(amps) },
          );
          break;
        }
        case 'res': R(id, n[0], n[1], Math.max(0.1, num(p, 'ohms', 220))); break;
        case 'pot': { const [o, w] = [num(p, 'ohms', 1e4), clamp(num(p, 'pos', 50) / 100, 0, 1)]; R(id, n[0], n[1], o * (1 - w) + 2); R(`${id}.b`, n[1], n[2], o * w + 2); break; }
        case 'cap': case 'ecap':
          if (n[0] !== n[1]) e.push({ id, type: 'C', a: n[0], b: n[1], farads: num(p, 'farads', 1e-7) });
          // A reversed electrolytic conducts, heats up and vents.
          if (s.on) R(`${id}.leak`, n[0], n[1], 33);
          break;
        case 'diode': if (n[0] !== n[1]) e.push({ id, type: 'D', a: n[0], k: n[1], model: (DIODE[p.v.type as '1N4007'] ?? DIODE['1N4007']).model }); break;
        case 'led': if (n[0] !== n[1]) e.push({ id, type: 'D', a: n[0], k: n[1], model: (LED[p.v.color as LedColor] ?? LED.red).model }); break;
        case 'rgb': [n[0], n[2], n[3]].forEach((a, i) => { if (a !== n[1]) e.push({ id: `${id}.${i}`, type: 'D', a, k: n[1], model: LED[RGB[i]].model }); }); break;
        case 'btn': R(`${id}.1`, n[0], n[1], 0.02); R(`${id}.2`, n[2], n[3], 0.02); if (p.v.hold || this.pressed.has(id)) R(id, n[0], n[2], 0.05); break;
        case 'sw': R(id, n[1], p.v.right ? n[2] : n[0], 0.05); break;
        case 'npn': { const [E, B, C] = p.v.flip ? [n[2], n[1], n[0]] : n; e.push({ id, type: 'Q', c: C, b: B, e: E, beta: num(p, 'beta', BJT.beta) }); break; }
        case 'nmos': { const [G, D, S] = p.v.flip ? [n[2], n[1], n[0]] : n; const m = p.v.type === 'IRFZ44N' ? NMOS_STD : NMOS; e.push({ id, type: 'M', d: D, g: G, s: S, vth: m.vth, k: m.k }); R(`${id}.g`, G, S, 1e7); break; }
        case 'relay': R(id, n[0], n[1], (p.v.coil === 12 ? RELAY12 : RELAY).coil); R(`${id}.c`, n[2], s.on ? n[3] : n[4], 0.05); break;
        case 'ldr': R(id, n[0], n[1], ldrOhms(10 ** num(p, 'sky', 2))); break;
        case 'sonar': R(id, n[0], n[3], 330); R(`${id}.e`, n[2], n[3], 1000); break;
        case 'dht': R(id, n[0], n[2], 3300); R(`${id}.p`, n[0], n[1], 1e4); break;
        case 'vib': R(id, n[0], n[1], 1000); flag(s.on, n[0], n[1], n[2]); break;
        case 'pir': {
          R(id, n[0], n[2], 1e5);
          const high = s.on ? clamp(this.between(p, 0, 2) - 0.8, 0, PIR.out) : 0;
          if (n[1] !== n[2]) { e.push({ id: `${id}.o`, type: 'V', p: `${id}:o`, n: n[2], volts: high }); R(`${id}.s`, `${id}:o`, n[1], 1000); }
          break;
        }
        case 'soil': {
          R(id, n[1], n[0], 5 / SOIL.amps);
          const vcc = this.between(p, 1, 0);
          const out = vcc > 2.8 ? SOIL.dry - (SOIL.dry - SOIL.wet) * clamp(num(p, 'wet', 30) / 100, 0, 1) : 0;
          if (n[2] !== n[0]) { e.push({ id: `${id}.o`, type: 'V', p: `${id}:o`, n: n[0], volts: out }); R(`${id}.s`, `${id}:o`, n[2], 1e4); }
          break;
        }
        case 'gas': R(id, n[0], n[1], GAS.heater); share(0.06 + (0.86 * num(p, 'ppm', 5)) / 100, n[0], n[1], n[3]); flag(!s.on, n[0], n[1], n[2]); break;
        case 'mic': R(id, n[2], n[1], 1000); share(0.04 + (0.9 * num(p, 'loud', 10)) / 100, n[2], n[1], n[0]); flag(s.on, n[2], n[1], n[3]); break;
        case 'oled': R(id, n[1], n[0], 250); break;
        case 'servo': R(id, n[1], n[0], 5 / (s.on ? SERVO.move : SERVO.idle)); break;
        case 'neo': R(id, n[0], n[3], 5 / this.pixels(p).reduce((t, c) => t + 0.001 + (0.02 * (((c >> 16) & 255) + ((c >> 8) & 255) + (c & 255))) / 255, 0)); break;
        case 'buzzer': R(id, n[0], n[1], 160); break;
        case 'motor': if (n[0] !== n[1]) { R(id, n[0], `${id}:m`, TT_MOTOR.ohms); e.push({ id: `${id}.e`, type: 'V', p: `${id}:m`, n: n[1], volts: s.rpm / TT_MOTOR.rpmPerVolt }); } break;
        case 'and': case 'or': case 'xor': case 'not': {
          const [vcc, gnd] = [this.leg(p, 'VCC'), this.leg(p, 'GND')];
          R(id, vcc, gnd, 2e5);
          if (s.on) for (const [y] of this.logic(p)) R(`${id}.${y}`, this.gates.get(`${id}.${y}`) ? vcc : gnd, n[y], 35);
          break;
        }
        default:
          if (isMcu(p.kind)) this.controller(p, e, R, high, busy);
          else EXTRA[p.kind]?.build?.(this.making(p, e, { R, flag, share, drive }));
      }
    }
    if (this.ammeter && this.fuse) R('meter', net(this.ammeter[0]), net(this.ammeter[1]), 0.1);
    return e;
  }
  /** The controller as the circuit sees it: where its power comes from, what it needs for itself, and a few ohms behind every pin. */
  private controller(p: SandboxPart, e: Element[], R: (id: string, a: string, b: string, ohms: number) => void, high: (g: number) => boolean, busy: ReadonlyMap<string, number>) {
    const b = BOARDS[p.kind], r = rating(b.chip), c = CHIP[b.chip], id = p.id, gnd = this.leg(p, 'GND'), five = this.leg(p, '5V'), low = this.leg(p, '3V3'), vcc = b.rail === '5V' ? five : low, big = b.feed > USB.amps * 2;
    const vin = b.vin ? this.volts(this.leg(p, 'VIN')) - this.volts(gnd) : 0, live = this.usb && !this.trip.has(id);
    if (live) { e.push({ id, type: 'V', p: `${id}:u`, n: gnd, volts: USB.volts }); R(`${id}.r`, `${id}:u`, five, big ? 0.1 : UNO_RAIL); }
    // With 7 V or more on VIN the board feeds itself from there, through its own regulator.
    if (vin > 6.6) R(`${id}.w`, this.leg(p, 'VIN'), gnd, vin / Math.max(b.amps, Math.abs(this.sol.i[id] ?? 0)));
    if (live || this.volts(five) - this.volts(gnd) > 4.3) { e.push({ id: `${id}.3`, type: 'V', p: `${id}:3`, n: gnd, volts: 3.3 }); R(`${id}.3r`, `${id}:3`, low, b.low); }
    R(`${id}.q`, big ? five : vcc, gnd, (big ? USB.volts : r.vcc) / b.amps);
    if (b.vin) R(`${id}.rst`, vcc, this.leg(p, 'RESET'), 1e4);
    for (const [g, at] of this.pins()) {
      if ((busy.get(at) ?? 0) < 2 || this.dead.has(g)) continue;
      const q = this.hw.pins[g];
      if (q?.m === 1 || q?.m === 3) R(`${id}.p${g}`, high(g) ? vcc : gnd, at, r.pinOhms);
      else if (q?.m === 2 && !c.noPull?.has(g)) R(`${id}.p${g}`, vcc, at, r.pull);
      else if (q?.m === 4 && !c.noPull?.has(g)) R(`${id}.p${g}`, at, gnd, r.pull);
      if (this.clamped.has(g)) e.push({ id: `${id}.k${g}`, type: 'D', a: at, k: vcc, model: DIODE['1N4148'].model });
    }
  }
  /** Another part of a kind whose leg is wired to one of these legs. */
  private near(p: SandboxPart, kind: string, mine: string, its: string) { const at = this.wired.find(this.leg(p, mine)); return this.list.find((x) => x.kind === kind && x !== p && this.wired.find(this.leg(x, its)) === at) ?? null; }
  /** What every part of the third round can ask about itself. */
  common(p: SandboxPart) {
    return {
      p, n: this.at(p), s: this.of(p.id), num: (k: string, d: number) => num(p, k, d), leg: (l: string) => this.leg(p, l), supply: this.supply(p), hw: this.hw, pin: (strip: string) => this.driver(strip),
      over: (l: string, to = 'GND') => this.volts(this.leg(p, l)) - this.volts(this.leg(p, to)), gate: (k: string) => this.gates.get(`${p.id}.${k}`) === true, talks: () => this.talks(p), told: () => this.told(p),
      peer: (kind: string, mine: string, its: string) => { const q = this.near(p, kind, mine, its); return q ? this.of(q.id) : null; },
      was: (k?: string) => this.sol.i[k ? `${p.id}.${k}` : p.id] ?? 0,
    };
  }
  private making(p: SandboxPart, e: Element[], o: { R: (id: string, a: string, b: string, ohms: number) => void } & Pick<Making, 'flag' | 'share' | 'drive'>): Making {
    const id = (k: string) => (k ? `${p.id}.${k}` : p.id);
    return {
      ...this.common(p), ...o, live: this.usb, inner: (k) => `${p.id}:${k}`,
      R: (k, a, b, ohms) => o.R(id(k), a, b, ohms),
      D: (k, a, c, model) => { if (a !== c) e.push({ id: id(k), type: 'D', a, k: c, model }); },
      Q: (k, c, b, x, beta, pnp) => { e.push({ id: id(k), type: 'Q', c, b, e: x, beta, ...(pnp ? { pnp: true as const } : {}) }); },
      M: (k, d, g, x, vth, beta, up) => { if (d !== x) e.push({ id: id(k), type: 'M', d, g, s: x, vth, k: beta, ...(up ? { p: true as const } : {}) }); },
      C: (k, a, b, farads) => { if (a !== b) e.push({ id: id(k), type: 'C', a, b, farads }); },
      L: (k, a, b, henries) => { if (a !== b) e.push({ id: id(k), type: 'L', a, b, henries }); },
      V: (k, a, b, volts) => { if (a !== b) e.push({ id: id(k), type: 'V', p: a, n: b, volts }); },
      I: (k, from, to, amps) => { if (from !== to) e.push({ id: id(k), type: 'I', from, to, amps }); },
      A: (k, plus, minus, out, gnd, lo, hi) => { if (out !== gnd) e.push({ id: id(k), type: 'A', plus, minus, out, gnd, lo, hi, ohms: 60 }); },
    };
  }
  /** Key held on a keypad or a remote, by finger or by its setting. */
  keyOf(p: SandboxPart): string { for (const k of this.pressed) if (k.startsWith(`${p.id}:`)) return k.slice(p.id.length + 1); return String(p.v.key ?? ''); }
  private keyAt(p: SandboxPart) { const k = this.keyOf(p); return k ? KEYS.indexOf(k) : -1; }
  /** Segments of a number display, bit 0 is the top bar. Dark without power. */
  digits(p: SandboxPart): number[] {
    if (p.kind === 'seg7') return [[6, 5, 3, 1, 0, 8, 9, 4].reduce((t, leg, i) => t | (Math.abs(this.sol.i[`${p.id}.${leg}`] ?? 0) > 4e-4 ? 1 << i : 0), 0)];
    const [c, d] = [this.driver(this.leg(p, 'CLK')), this.driver(this.leg(p, 'DIO'))], q = this.hw.seg[`${c}.${d}`];
    return q && this.supply(p) > 3 && !this.of(p.id).burnt ? q : [0, 0, 0, 0];
  }
  /** Rows of an LED matrix, bit 7 on the left. */
  dots(p: SandboxPart): number[] {
    const key = ['DIN', 'CLK', 'CS'].map((l) => this.driver(this.leg(p, l))).join('.'), q = this.hw.dots[key];
    return q && this.supply(p) > 3.6 && !this.of(p.id).burnt ? q : Array<number>(8).fill(0);
  }
  /** Output leg index and input leg indexes of every gate in a chip. */
  private logic(p: SandboxPart): [number, number, number][] {
    const l = KIND[p.kind].legs;
    return l.flatMap((name, i): [number, number, number][] => (name.endsWith('Y') ? [[i, l.indexOf(p.kind === 'not' ? `${name[0]}A` : `${name[0]}A`), l.indexOf(p.kind === 'not' ? `${name[0]}A` : `${name[0]}B`)]] : []));
  }
  /** Colours sent to a NeoPixel module, following DOUT to DIN chains. */
  pixels(p: SandboxPart): number[] {
    const count = dotsOn(p);
    const dark = Array<number>(count).fill(0);
    if (this.supply(p) < 3.3 || this.of(p.id).burnt) return dark;
    let at = this.leg(p, 'DIN');
    let skip = 0;
    for (let i = 0; i < 24; i++) {
      const g = this.driver(at);
      if (g !== null) return dark.map((_, k) => this.hw.rgb[g]?.[skip + k] ?? 0);
      const before = this.parts.find((q) => PIXELS.has(q.kind) && this.wired.find(this.leg(q, 'DOUT')) === this.wired.find(at));
      if (!before) break;
      skip += dotsOn(before);
      at = this.leg(before, 'DIN');
    }
    return dark;
  }
  /** Everything that wires tie to a strip has the same root. */
  root(strip: string) { return this.wired.find(strip); }
  /** Controller pin wired to a strip. */
  driver(at: string): number | null {
    const m = this.mcu;
    if (!m) return null;
    const by = (u: Union) => this.pins().find(([, n]) => u.find(n) === u.find(at))?.[0];
    return by(this.wired) ?? by(this.traced) ?? null;
  }

  /** Advances the circuit by `ms` of real time. */
  step(ms: number) {
    const busy = new Map<string, number>();
    for (const p of this.parts) for (const n of new Set(this.at(p))) busy.set(n, (busy.get(n) ?? 0) + 1);
    if (this.ammeter) for (const h of this.ammeter) busy.set(net(h), (busy.get(net(h)) ?? 0) + 1);
    this.wired = new Union();
    this.traced = new Union();
    for (const p of this.parts) {
      if (this.of(p.id).burnt) continue;
      const wire = p.kind === 'wire', n = this.at(p);
      if (wire) this.wired.join(n[0], n[1]);
      if (wire || (p.kind === 'res' && num(p, 'ohms', 220) <= 1000)) this.traced.join(n[0], n[1]);
      for (const [a, b] of EXTRA[p.kind]?.pass ?? []) this.traced.join(this.leg(p, a), this.leg(p, b));
    }
    const moving = this.parts.some((p) => MOVING.has(p.kind) || EXTRA[p.kind]?.moving);
    const n = Math.max(1, Math.min(moving ? 16 : 1, Math.round(ms / 2), Math.floor(this.budget / (this.cost || this.parts.length * 0.04 + 0.1))));
    const t0 = performance.now();
    for (let i = 0; i < n; i++) this.advance(ms / n / 1000, busy);
    this.cost = this.cost * 0.7 + ((performance.now() - t0) / n) * 0.3;
  }

  private advance(dt: number, busy: ReadonlyMap<string, number>) {
    this.t += dt;
    const m = this.mcu;
    const pwm = m ? this.pins().filter(([g, at]) => { const q = this.hw.pins[g]; return q?.m === 3 && q.v > 0 && q.v < 1 && (busy.get(at) ?? 0) > 1; }) : [];
    const ends = [...new Set(pwm.map(([g]) => this.hw.pins[g].v))].sort((a, b) => a - b).slice(0, 6);
    ends.push(1);
    const ground = this.ground();
    const avg: Solution = { ok: true, v: {}, i: {}, p: {}, iterations: 0 };
    const peak: Record<string, number> = {};
    const seen: number[][] = this.probes.map(() => []);
    let elements: Element[] = [];
    let from = 0;
    let slot = 0;
    for (const to of ends) {
      const high = (g: number) => { const q = this.hw.pins[g]; return q.m === 3 ? q.v > from : q.v > 0.5; };
      let s: Solution | undefined;
      for (let tries = 0; tries < 8; tries++) {
        elements = this.build(high, busy);
        s = solve(elements, ground, { dt, memory: this.mem, last: s?.v ?? this.last[slot] ?? this.sol.v, plans: this.plans });
        if (!this.think(s)) break;
      }
      if (!s) break;
      this.last[slot++] = s.v;
      const w = to - from;
      for (const p of this.parts) if (p.kind === 'supply' && s.i[`${p.id}.i`] !== undefined) {
        s.i[p.id] = s.i[`${p.id}.i`] - s.i[`${p.id}.d`];
        s.p[p.id] = 0;
      }
      avg.ok &&= s.ok;
      for (const k in s.v) avg.v[k] = (avg.v[k] ?? 0) + s.v[k] * w;
      for (const k in s.i) { avg.i[k] = (avg.i[k] ?? 0) + s.i[k] * w; avg.p[k] = (avg.p[k] ?? 0) + (s.p[k] ?? 0) * w; peak[k] = Math.max(peak[k] ?? 0, Math.abs(s.i[k])); }
      const zero = m ? (s.v[this.leg(m, 'GND')] ?? 0) : 0;
      this.probes.forEach((h, i) => seen[i].push(h ? (s.v[net(h)] ?? 0) - zero : 0));
      from = to;
    }
    if (avg.ok) { this.sol = avg; this.mem = remember(elements, avg); }
    this.joined = new Union();
    for (const e of elements) {
      if (e.type === 'R' && e.ohms < 5e6) this.joined.join(e.a, e.b);
      else if (e.type === 'V') this.joined.join(e.p, e.n);
      else if (e.type === 'D') this.joined.join(e.a, e.k);
      else if (e.type === 'Q') { this.joined.join(e.c, e.e); this.joined.join(e.b, e.e); }
      else if (e.type === 'M') this.joined.join(e.d, e.s);
    }
    if (this.probes.length) {
      this.trace.push({ t: this.t, hz: pwm.length ? this.hw.pins[pwm[0][0]].hz : 0, cuts: ends, v: seen });
      if (this.trace.length > 3000) this.trace.splice(0, 1000);
    }
    this.age(dt, peak);
  }
  private ground(): string {
    const m = this.mcu;
    if (m) return this.leg(m, 'GND');
    const s = this.parts.find((p) => isSource(p.kind));
    return s ? this.at(s)[1] : 'L-';
  }
  /** Updates every logic gate. True when an output flipped and the circuit must be solved again. */
  private think(s: Solution): boolean {
    let changed = false;
    const latch = (key: string, on: boolean) => { if ((this.gates.get(key) === true) !== on) { this.gates.set(key, on); changed = true; } };
    for (const p of this.parts) {
      if (p.kind === 'l298' || p.kind === 'stepper') {
        const n = this.at(p), at = (i: number) => (s.v[n[i]] ?? 0) - (s.v[this.leg(p, 'GND')] ?? 0), alive = p.kind === 'stepper' || at(4) > 4 || at(2) > 5.5;
        for (const [i, l] of KIND[p.kind].legs.entries()) if (/^(IN|EN)/.test(l)) latch(`${p.id}.${l}`, alive && ((l.startsWith('EN') && p.v.jump === true) || at(i) > 2));
        continue;
      }
      if (p.kind === 'ic555') {
        const n = this.at(p), at = (i: number) => (s.v[n[i]] ?? 0) - (s.v[n[0]] ?? 0), was = this.gates.get(`${p.id}.q`) === true, top = at(4);
        latch(`${p.id}.q`, at(7) > 3 && at(3) > 0.7 && (at(1) < top / 2 ? true : at(5) > top ? false : was));
        continue;
      }
      const extra = EXTRA[p.kind]?.think;
      if (extra) {
        const zero = s.v[this.leg(p, 'GND')] ?? 0, at = (l: string) => (s.v[this.leg(p, l)] ?? 0) - zero;
        const ask: Thinking = {
          ...this.common(p), at, latch: (k, on) => latch(`${p.id}.${k}`, on),
          edges: (l, high) => {
            const key = `${p.id}.~${l}`, g = this.driver(this.leg(p, l)), was = this.gates.get(key) === true, now = at(l) > high;
            this.gates.set(key, now);
            this.counted.add(this.leg(p, l));
            if (g === null) return now && !was ? 1 : 0;
            // A sketch can be far quicker than the pictures, so the machine keeps count of its pulses.
            const n = Number(this.hw.out[`n:${g}`] ?? 0), last = this.tally.get(key) ?? n;
            this.tally.set(key, n);
            return Math.max(0, n - last);
          },
        };
        extra(ask);
        continue;
      }
      if (!(p.kind in LOGIC)) continue;
      const v = (i: number) => (s.v[this.at(p)[i]] ?? 0) - (s.v[this.leg(p, 'GND')] ?? 0);
      const vcc = v(KIND[p.kind].legs.indexOf('VCC'));
      const st = this.of(p.id);
      const on = vcc > 1.8 && !st.burnt;
      if (on !== st.on) { st.on = on; changed = true; }
      if (on) for (const [y, a, b] of this.logic(p)) {
        const out = LOGIC[p.kind](v(a) > vcc / 2, v(b) > vcc / 2);
        const key = `${p.id}.${y}`;
        if (this.gates.get(key) !== out) { this.gates.set(key, out); changed = true; }
      }
    }
    return changed;
  }

  private fail(p: SandboxPart, why: Why, amps = 0) { const s = this.of(p.id); if (s.burnt) return; s.burnt = why; s.amps = amps; s.watts = Math.abs(this.sol.p[p.id] ?? 0); this.events.push({ part: p.id, why }); }
  /** Heat, wear, motion and protection. */
  private age(dt: number, peak: Record<string, number>) {
    const { i, p: w } = this.sol;
    for (const [k, left] of this.trip) if (left <= dt) this.trip.delete(k); else this.trip.set(k, left - dt);
    let short = false;
    for (const p of this.parts) {
      if (!isMcu(p.kind)) continue;
      const limit = BOARDS[p.kind].feed;
      const over = Math.abs(i[p.id] ?? 0) / limit;
      const soak = over > 1 ? (this.soak.get(p.id) ?? 0) + over * over * dt : 0;
      this.soak.set(p.id, soak);
      if (soak > 0.05) { this.trip.set(p.id, 1.4); this.soak.set(p.id, 0); short = true; }
    }
    if (this.ammeter && this.fuse && Math.abs(i.meter ?? 0) > METER_FUSE) { this.fuse = false; short = true; }
    // The moment a fuse opens carries currents no real part would see for more than microseconds.
    if (short) return;
    const heat = (p: SandboxPart, rth: number, watts: number, tau: number, max: number, why: Why, amps = 0) => {
      const s = this.of(p.id);
      s.temp = warm(s.temp, settle(Math.max(0, watts), rth), dt, tau);
      if (s.temp > max) this.fail(p, why, amps);
    };
    for (const p of this.parts) {
      const s = this.of(p.id);
      const a = Math.abs(i[p.id] ?? 0);
      if (s.burnt) { s.temp = warm(s.temp, AMBIENT, dt, 4); s.rpm = 0; continue; }
      const most = maxVolts(p.kind);
      if (most) {
        const v = this.supply(p);
        s.stress = v > most || v < -0.8 ? s.stress + dt : 0;
        if (s.stress > 0.3) { this.fail(p, v < 0 ? 'reverse' : 'volts'); continue; }
      }
      switch (p.kind) {
        case 'res': heat(p, resistorRth(num(p, 'watts', 0.25)), w[p.id] ?? 0, 2.5, RESISTOR_MAX_C * 1.7, 'heat', a); break;
        case 'pot': heat(p, 250, (w[p.id] ?? 0) + (w[`${p.id}.b`] ?? 0), 2, 220, 'heat', a); break;
        case 'led': heat(p, LED_RTH, w[p.id] ?? 0, 0.9, 140, 'current', a); break;
        case 'rgb': { const sum = [0, 1, 2].reduce((t, k) => t + (w[`${p.id}.${k}`] ?? 0), 0); heat(p, 200, sum, 0.9, 140, 'current', Math.max(...[0, 1, 2].map((k) => Math.abs(i[`${p.id}.${k}`] ?? 0)))); break; }
        case 'diode': heat(p, (DIODE[p.v.type as '1N4007'] ?? DIODE['1N4007']).rth, w[p.id] ?? 0, 1.6, 200, 'heat', a); break;
        case 'npn': heat(p, BJT.rth, w[p.id] ?? 0, 1.4, 175, 'heat', a); break;
        case 'supply': {
          const want = num(p, 'volts', 5), rise = num(p, 'ramp', 0);
          s.level = !this.usb ? 0 : rise > 0 ? s.level + clamp(want - s.level, -20 * dt, rise * dt) : want;
          s.on = this.usb && (i[p.id] ?? 0) > num(p, 'amps', 2) * 0.98;
          break;
        }
        case 'ldr': heat(p, 400, w[p.id] ?? 0, 2, 150, 'heat', a); break;
        case 'buzzer': heat(p, 120, w[p.id] ?? 0, 2, 150, 'volts', a); break;
        case 'vib': s.on = this.supply(p) > 2.8 && num(p, 'shake', 0) > num(p, 'trim', 50); break;
        case 'gas': s.on = this.supply(p) > 4 && num(p, 'ppm', 0) > num(p, 'trim', 50); break;
        case 'mic': s.on = this.supply(p) > 2.8 && num(p, 'loud', 0) > num(p, 'trim', 50); break;
        case 'pir': s.level = this.supply(p) < PIR.min - 0.3 ? 0 : p.v.move ? num(p, 'secs', 5) : Math.max(0, s.level - dt); s.on = s.level > 0; break;
        case 'batt': { const b = BATT[String(p.v.type)] ?? BATT['9v']; heat(p, b.hot, a * a * b.ohms, 3, 130, 'heat', a); break; }
        case 'lamp': {
          const b = LAMP[String(p.v.type)] ?? LAMP[6], x = Math.abs(this.between(p, 0, 1)) / b.volts;
          s.level += (x - s.level) * Math.min(1, dt / 0.09);
          s.temp = warm(s.temp, AMBIENT + 90 * x * x, dt, 3);
          s.stress = x > 1.45 ? s.stress + dt * x : 0;
          if (s.stress > 0.7) this.fail(p, 'volts', a);
          break;
        }
        case 'fuse': { const over = (a / num(p, 'amps', 0.5)) ** 2; s.stress = over > 1.8 ? s.stress + over * dt : Math.max(0, s.stress - dt); if (s.stress > 2.2) this.fail(p, 'current', a); break; }
        case 'traffic': heat(p, 160, [1, 2, 3].reduce((t, k) => t + (w[`${p.id}.${k}`] ?? 0) + (w[`${p.id}.r${k}`] ?? 0), 0), 1.6, 150, 'volts', Math.max(...[1, 2, 3].map((k) => Math.abs(i[`${p.id}.${k}`] ?? 0)))); break;
        case 'seg7': { const run = [0, 1, 3, 4, 5, 6, 8, 9].map((k) => Math.abs(i[`${p.id}.${k}`] ?? 0)); heat(p, 90, Math.max(...run) * 2.4 * 2 + run.reduce((t, x) => t + x, 0) * 0.6, 1, 140, 'current', Math.max(...run)); break; }
        case 'flame': s.on = this.supply(p) > 2.8 && num(p, 'fire', 0) > num(p, 'trim', 50); break;
        case 'rain': s.on = this.supply(p) > 2.8 && num(p, 'wet', 0) > num(p, 'trim', 50); break;
        case 'line': s.on = this.supply(p) > 2.8 && num(p, 'dark', 10) > num(p, 'trim', 50); break;
        case 'irob': s.on = this.supply(p) > 2.8 && num(p, 'dist', 40) <= num(p, 'reach', 15); break;
        case 'touch': s.on = this.supply(p) > 1.9 && (p.v.on === true || this.pressed.has(p.id)); break;
        case 'enc': { const gap = num(p, 'pos', 0) * 4 - s.level; s.level = Math.abs(gap) > 240 ? num(p, 'pos', 0) * 4 : s.level + clamp(gap, -30 * dt, 30 * dt); break; }
        case 'relaymod': { const vcc = this.supply(p), at = this.volts(this.leg(p, 'IN')) - this.volts(this.leg(p, 'GND')); s.on = vcc > (s.on ? 2.6 : 3.8) && (p.v.level === 'high' ? at > 2 : at < vcc - (s.on ? 2 : 2.6)); break; }
        case 'l298': { const loss = [0, 1, 5, 6].reduce((t, k) => t + (w[`${p.id}.q${k}`] ?? 0) + (w[`${p.id}.o${k}`] ?? 0), 0), most = Math.max(...[0, 1, 5, 6].map((k) => Math.abs(i[`${p.id}.q${k}`] ?? 0))); heat(p, L298.rth, loss, 9, 150, 'heat', most); break; }
        case 'stepper': s.temp = warm(s.temp, AMBIENT + 11 * [0, 1, 2, 3].reduce((t, k) => t + (w[`${p.id}.c${k}`] ?? 0), 0), dt, 12); s.angle = this.hw.step.pos; break;
        case 'nmos': heat(p, NMOS.rth, w[p.id] ?? 0, 3, 175, 'heat', a); break;
        case 'ecap': {
          const v = this.between(p, 0, 1);
          s.on = v < -0.9 || v > num(p, 'rated', 25) * 1.2;
          heat(p, 220, s.on ? (v * v) / 33 : 0, 0.9, 150, v < 0 ? 'reverse' : 'volts', a);
          break;
        }
        case 'relay': { const r = p.v.coil === 12 ? RELAY12 : RELAY; const v = Math.abs(this.between(p, 0, 1)); s.on = v > (s.on ? r.pullIn / 4 : r.pullIn); heat(p, 60, w[p.id] ?? 0, 8, 155, 'heat', a); break; }
        case 'motor': {
          // Torque minus friction and load, with the inertia of a small gear motor.
          const drive = i[p.id] ?? 0;
          const drag = TT_MOTOR.noLoad + (num(p, 'load', 10) / 100) * 0.7;
          const push = drive - Math.sign(s.rpm || drive) * drag;
          const next = s.rpm + push * 1165 * dt;
          // Friction can stop a wheel but never turn it backwards.
          s.rpm = Math.abs(drive) <= drag && (!s.rpm || next * s.rpm <= 0) ? 0 : next;
          s.angle += (s.rpm / 60) * 360 * dt;
          heat(p, 18, drive * drive * TT_MOTOR.ohms, 12, 160, 'heat', a);
          break;
        }
        case 'servo': {
          const want = this.supply(p) < 4.2 ? null : this.told(p);
          const gap = want === null ? 0 : want - s.angle;
          s.on = Math.abs(gap) > 0.6;
          // 60 degrees in 0.12 s, from the SG90 sheet.
          s.angle += clamp(gap, -500 * dt, 500 * dt);
          break;
        }
        default: {
          if (isMcu(p.kind)) { this.wear(p, dt, peak); break; }
          const key = (k?: string) => (k ? `${p.id}.${k}` : p.id);
          const life: Ageing | null = EXTRA[p.kind]?.age ? {
            ...this.common(p), dt, watts: (k) => w[key(k)] ?? 0,
            heat: (rth, watts, tau, max, why, amps) => heat(p, rth, watts, tau, max, why, amps), fail: (why, amps) => this.fail(p, why, amps), held: this.pressed.has(p.id),
          } : null;
          if (life) EXTRA[p.kind].age!(life);
        }
      }
    }
  }
  /** Pins carry a few dozen milliamps at most, and tolerate little above their own supply. */
  private wear(p: SandboxPart, dt: number, peak: Record<string, number>) {
    const vcc = this.supply(p);
    const gnd = this.volts(this.leg(p, 'GND'));
    const b = BOARDS[p.kind], c = CHIP[b.chip], r = rating(b.chip);
    const s = this.of(p.id);
    s.temp = warm(s.temp, AMBIENT + (vcc > 2 ? 12 : 0), dt, 5);
    for (const [g, at] of this.pins()) {
      const v = this.volts(at) - gnd, top = c.tolerant?.has(g) ? 5.5 : (r.pinAbsVolts ?? vcc + 0.5);
      if (v > top) this.clamped.add(g); else if (v < vcc - 0.4) this.clamped.delete(g);
      const amps = Math.max(peak[`${p.id}.p${g}`] ?? 0, 0);
      const inrush = Math.abs(this.sol.i[`${p.id}.k${g}`] ?? 0);
      // An ESP32 pin may push 40 mA out but only take 28 mA in, and three pins of a Blue Pill take next to nothing.
      const most = c.weak?.[g] ?? ((this.hw.pins[g]?.v ?? 0) > 0.5 ? r.pinMax : r.pinSink);
      const over = Math.max(amps / most, inrush / 0.01);
      const t = over > 1 ? (this.strain.get(g) ?? 0) + dt * over : 0;
      this.strain.set(g, t);
      if (t > 1.2 && !this.dead.has(g)) {
        this.dead.add(g);
        this.events.push({ part: p.id, why: inrush > 0.01 ? 'volts' : 'pin' });
      }
    }
    if (vcc > r.vccMax || (b.vin && this.volts(this.leg(p, 'VIN')) - gnd > 20) || (b.five && this.volts(this.leg(p, '5V')) - gnd > b.five * 1.15)) { s.stress += dt; if (s.stress > 0.3) this.fail(p, 'volts'); } else s.stress = 0;
    if (vcc < -0.6) this.fail(p, 'reverse');
  }

  /** No resistive path from a strip to the controller's ground. */
  floating(at: string): boolean { const m = this.mcu; return !m || this.joined.find(at) !== this.joined.find(this.leg(m, 'GND')); }
  linked(a: string, b: string) { return this.joined.find(a) === this.joined.find(b); }
  get tripped() { return this.trip.size > 0; }

  /** Code an infrared LED on the table is sending, or sent a blink of an eye ago. */
  private flashes(): number | undefined {
    for (const q of this.parts) { const g = q.kind === 'irled' ? this.driver(this.leg(q, 'A')) : null, v = g === null ? undefined : this.hw.out[`nec${g}`]; if (Array.isArray(v) && this.hw.ms < v[1] + 150) return v[0]; }
    return undefined;
  }
  /** What the running sketch can feel, and which pins its devices hang on. */
  signals(): { inputs: Record<string, number>; wiring: Wiring } {
    const m = this.mcu;
    if (!m) return { inputs: {}, wiring: {} };
    const inputs: Record<string, number> = {};
    const gnd = this.volts(this.leg(m, 'GND'));
    for (const [g, at] of this.pins()) if (!this.floating(at) && !this.dead.has(g)) inputs[`v${g}`] = Math.round((this.volts(at) - gnd) * 1000) / 1000;
    const buses: Record<string, number[]> = {}, wiring: Wiring = { i2c: [], buses };
    const on = (p: SandboxPart, name: string) => this.driver(this.leg(p, name)), { i2c: [sda, scl], spi } = CHIP[this.chip];
    const bus = (p: SandboxPart, address: number, min: number) => {
      const a = on(p, 'SDA'), b = on(p, 'SCL');
      if (this.supply(p) <= min || a === null || b === null) return;
      (buses[`${a}.${b}`] ??= []).push(address);
      if (a === sda && b === scl) wiring.i2c!.push(address);
    };
    for (const p of this.parts) {
      if (this.of(p.id).burnt) continue;
      switch (p.kind) {
        case 'sonar': if (this.supply(p) > 4) { const [t, e] = [on(p, 'TRIG'), on(p, 'ECHO')]; if (e !== null) { wiring.echo = e; inputs[`pulse${e}`] = t !== null && this.hw.pins[t]?.m === 1 ? sonar(num(p, 'dist', 40), 0).us : 0; } } break;
        case 'dht': case 'dht11': { const g = on(p, 'DATA'), lit = this.supply(p) > 2.9 && g !== null; inputs.temp = num(p, 'temp', 25); inputs.hum = num(p, 'hum', 60); inputs.dht = lit ? 1 : 0; inputs.dhts = 1; if (lit) { inputs[`dk${g}`] = p.kind === 'dht' ? 22 : 11; inputs[`dt${g}`] = inputs.temp; inputs[`dh${g}`] = inputs.hum; } break; }
        case 'ds18': { const g = on(p, 'DATA'); if (g !== null && this.supply(p) > 2.8) inputs[`ow${g}`] = num(p, 'temp', 25); break; }
        case 'oled': bus(p, num(p, 'addr', 0x3c), 2.9); break;
        case 'lcd': bus(p, 0x27, 3.9); break;
        case 'bmp': bus(p, 0x76, 1.7); inputs.bt = num(p, 'temp', 25); inputs.bp = num(p, 'hpa', 1013) * 100; break;
        case 'imu': { bus(p, 0x68, 2.9); const [a, b] = [num(p, 'pitch', 0), num(p, 'roll', 0)].map((d) => (d * Math.PI) / 180); inputs.ax = -Math.sin(a); inputs.ay = Math.cos(a) * Math.sin(b); inputs.az = Math.cos(a) * Math.cos(b); break; }
        case 'servo': { const g = on(p, 'SIG'); if (g !== null) wiring.servo = g; break; }
        case 'neo': { const g = on(p, 'DIN'); if (g !== null) wiring.rgb = g; break; }
        case 'stepper': { const c = [1, 2, 3, 4].map((k) => on(p, `IN${k}`)); if (this.supply(p) > 4 && c.every((g) => g !== null)) wiring.coil = c as number[]; break; }
        case 'keypad': KIND.keypad.legs.forEach((l) => { const g = on(p, l); if (g !== null) inputs[`k${l}`] = g; }); inputs.key = this.keyAt(p); break;
        case 'ir': { const g = on(p, 'OUT'), k = REMOTE.find(([name]) => name === this.keyOf(p)), sent = this.flashes(); if (g !== null && this.supply(p) > 2.6) inputs[`ir${g}`] = k ? k[1] + 1 : sent !== undefined ? Number(sent) + 1 : 0; break; }
        case 'rfid': {
          const ss = on(p, 'SDA');
          if (ss !== null && this.supply(p) > 2.4 && ['SCK', 'MOSI', 'MISO'].every((l, k) => on(p, l) === spi[k])) { inputs.ss = ss; inputs.card = p.v.card === 'white' ? 1 : p.v.card === 'blue' ? 2 : 0; }
          break;
        }
        default: {
          const feel = EXTRA[p.kind]?.signals;
          if (!feel) break;
          const ask: Feeling = { ...this.common(p), on: (l) => on(p, l), lift: (l) => this.lift(this.leg(p, l)), inputs, wiring, before: (kind, mine, its) => this.near(p, kind, mine, its)?.id ?? null, bus: (address, min) => bus(p, address, min), spi: (sck, mosi, miso, ss) => (on(p, sck) === spi[0] && (!mosi || on(p, mosi) === spi[1]) && (!miso || on(p, miso) === spi[2]) ? on(p, ss) : null) };
          feel(ask);
        }
      }
    }
    if (this.counted.size) wiring.count = [...this.counted].flatMap((h) => this.driver(h) ?? []);
    return { inputs, wiring };
  }
  /** The strongest resistor between a strip and something above 2.6 V. */
  private lift(at: string): number | null {
    const gnd = this.volts(this.zero), up = this.list.flatMap((q) => { if (q.kind !== 'res' || this.state.get(q.id)?.burnt) return []; const n = this.at(q), i = n.findIndex((x) => this.wired.find(x) === this.wired.find(at)); return i >= 0 && this.volts(n[1 - i]) - gnd > 2.6 ? [num(q, 'ohms', 220)] : []; });
    return up.length ? Math.min(...up) : null;
  }
  /** Strips whose pulses a chip on the table counts. */
  private counted = new Set<string>();

  /** The multimeter. */
  measure(mode: MeterMode, red: Hole | null, black: Hole | null): Reading {
    if (!red || !black) return { value: 0, state: 'none' };
    const [a, b] = [net(red), net(black)];
    if (mode === 'V') return { value: this.volts(a) - this.volts(b), state: 'ok' };
    if (mode === 'A') return this.fuse ? { value: this.sol.i.meter ?? 0, state: 'ok' } : { value: 0, state: 'fuse' };
    if (this.usb) return { value: 0, state: 'live' };
    if (a === b) return { value: 0.02, state: 'ok' };
    const busy = new Map<string, number>();
    const e = this.build(() => false, busy).filter((x) => x.type !== 'V' && x.id !== 'meter');
    const s = solve([...e, { id: 'probe', type: 'I', from: b, to: a, amps: 1e-4 }], b);
    const ohms = s.ok ? (s.v[a] ?? Infinity) / 1e-4 : Infinity;
    return ohms > 2e7 ? { value: Infinity, state: 'open' } : { value: ohms, state: 'ok' };
  }
}
/** Voltage a probe saw at time `t`, including the PWM edges inside one step. */
export function sampleAt(trace: readonly Sample[], probe: number, t: number): number | null {
  let lo = 0, hi = trace.length - 1;
  if (hi < 0 || t < trace[0].t || t > trace[hi].t) return null;
  while (lo < hi) { const mid = (lo + hi) >> 1; if (trace[mid].t < t) lo = mid + 1; else hi = mid; }
  const s = trace[lo];
  const v = s.v[probe];
  if (!v?.length) return null;
  if (!s.hz || v.length < 2) return v[0];
  const phase = (t * s.hz) % 1;
  return v[Math.max(0, s.cuts.findIndex((c) => phase < c))];
}
