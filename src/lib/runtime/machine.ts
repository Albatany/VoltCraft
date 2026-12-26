import { CHIP, type Chip } from '../chips';
import type { Hw, Pin, PinMode } from './hw';
import { SketchError, type Board } from './diag';
import { CLASSES, OBJECTS, type ClassName, type SerialPort, type Ty } from './devices';

/** A simulated environment stepped in lock-step with the sketch clock. */
export interface World {
  advance(ms: number): void;
  drive(left: number, right: number): void;
  sensors(): number[];
  line(): number;
  distance(side: number): number;
  heading(): number;
  speed(): number;
  lap(): number;
  view(): unknown;
}
/** Which pins the figure wired to which part. */
export interface Wiring {
  echo?: number;
  servo?: number;
  relay?: number;
  rgb?: number;
  step?: number;
  dir?: number;
  /** IN1 to IN4 of a ULN2003 with a small stepper behind it. */
  coil?: number[];
  /** I2C addresses that answer on the usual pins, and by `SDA.SCL` for boards that may use others. */
  i2c?: number[];
  buses?: Record<string, number[]>;
  /** Shift registers: the pins they listen to. `data` is the name of the chip before it when they are chained. */
  shift?: { id: string; data: number | string; clock: number; latch: number }[];
  /** Step and direction pins of stepper drivers. */
  drivers?: { id: string; step: number; dir: number | null }[];
  /** Pins whose rising edges somebody counts. */
  count?: number[];
  /** Analog pins connected to the robot's line sensors, left to right. */
  sensors?: number[];
}
export interface Edge {
  pin: number;
  /** Microseconds. */
  t: number;
  v: number;
}

/** One step of something that goes on in the background: milliseconds until the next, or null when it is done. */
export type Beat = () => number | null | Generator<undefined, number | null, undefined>;
const DEC = 10;
/** Cost of one pass through a loop or function call, in simulated microseconds. */
const TICK = 8;
const SLICE = 4000;

/** The virtual board: clock, pins, buses and every attached device. Compiled sketches receive it as `$`. */
export class Machine {
  us = 0;
  line = 0;
  pins: Record<number, Pin> = {};
  servo: Record<number, number> = {};
  motor: [number, number] | null = null;
  brake = false;
  relay = false;
  step = { pos: 0, micro: 1, on: true };
  oled: Hw['oled'] = null;
  lcd: Hw['lcd'] = null;
  iot: Record<string, number | string> = {};
  rgb: Record<number, number[]> = {};
  seg: Record<string, number[]> = {};
  dots: Record<string, number[]> = {};
  out: Hw['out'] = {};
  tft: Hw['tft'] = null;
  /** SDA and SCL in use. */
  bus: readonly [number, number];
  wifiAt = Infinity;
  edges: Edge[] = [];
  /** Bits analogRead gives, and the volts at its top. */
  bits: number;
  readonly vcc: number;
  readonly chip: Chip;
  /** Highest number analogWrite takes. */
  private full = 255;
  private count = 0;
  private rested = 0;
  private depth = 0;
  private seed = 1;
  private noiseSeed = 7;
  private worldUs = 0;
  private made = new Map<string, object>();
  private isrs: { pin: number; edge: number; run: () => Generator<undefined, unknown, undefined>; last: number }[] = [];
  private digital: Record<number, number> = {};

  constructor(readonly board: Board, readonly wiring: Wiring = {}, public inputs: Record<string, number> = {}, readonly world: World | null = null) {
    this.chip = CHIP[board];
    this.bits = this.chip.bits;
    this.vcc = this.chip.top;
    this.bus = this.chip.i2c;
  }

  // Cooperative scheduling -------------------------------------------------
  /** Called on every loop pass. True when the sketch must hand control back. */
  tick(): boolean {
    this.us += TICK;
    if ((this.isrs.length && this.pending()) || (this.timers.size && this.due())) return true;
    // Slow calls such as drawing a screen count by their time, so a loop full of them cannot run ahead of the bench.
    if (++this.count < SLICE && this.us - this.rested < 4000) return false;
    this.count = 0;
    this.rested = this.us;
    return true;
  }
  /** Things that go on by themselves, such as a lamp that blinks in the background. Each one says how many milliseconds it waits next. */
  private timers = new Map<unknown, { at: number; next: Beat }>();
  /** Starts one. Without `after` its first step happens right now. */
  every(key: unknown, next: Beat, after?: number) { const ms = after ?? (next() as number | null); if (ms === null) this.timers.delete(key); else this.timers.set(key, { at: this.us + ms * 1000, next }); }
  cancel(key: unknown) { this.timers.delete(key); }
  stopAll() { this.timers.clear(); this.isrs = []; for (const p of Object.keys(this.pins)) this.pinMode(Number(p), 0); this.servo = {}; }
  private due() { for (const t of this.timers.values()) if (t.at <= this.us) return true; return false; }
  *pause(): Generator<undefined, void, undefined> {
    for (const [k, t] of this.timers) while (t.at <= this.us && this.timers.get(k) === t) { const r = t.next(), ms = typeof r === 'object' && r ? yield* r : r; if (ms === null) { if (this.timers.get(k) === t) this.timers.delete(k); break; } t.at += Math.max(1, ms) * 1000; }
    for (const h of this.isrs) {
      const v = this.read(h.pin);
      const fire = v !== h.last && (h.edge === 1 || (h.edge === 3 && v === 1) || (h.edge === 2 && v === 0));
      h.last = v;
      if (fire) yield* h.run();
    }
    yield;
  }
  private pending() { return this.isrs.some((h) => this.read(h.pin) !== h.last); }
  enter() { const py = this.chip.lang === 'py'; if (++this.depth > (py ? 900 : 220)) throw new SketchError(py ? 'pyDeep' : 'stackOverflow', {}, this.line); }
  leave() { this.depth--; }
  attachInterrupt(pin: number, run: () => Generator<undefined, unknown, undefined>, edge: number) {
    if (this.chip.irq && !this.chip.irq.has(pin)) return;
    this.isrs = this.isrs.filter((h) => h.pin !== pin);
    this.isrs.push({ pin, edge, run, last: this.read(pin) });
  }
  detachInterrupt(pin: number) { this.isrs = this.isrs.filter((h) => h.pin !== pin); }

  // Objects ----------------------------------------------------------------
  make(cls: ClassName, args: unknown[]): object {
    const C = CLASSES[cls] as unknown as new (m: Machine, ...a: unknown[]) => object;
    return new C(this, ...args);
  }
  /** Shared instance behind `servo`, `oled`, `Serial` and the other ready-made objects. */
  obj(name: string): object {
    const cls = OBJECTS[name];
    const uart = this.chip.uart?.[name], key = uart ? name : cls;
    let o = this.made.get(key);
    if (!o) this.made.set(key, (o = this.make(cls, uart ? [...uart] : [])));
    return o;
  }
  get serial() { return this.obj('Serial') as SerialPort; }

  // Pins -------------------------------------------------------------------
  private pin(p: number): Pin { return (this.pins[p] ??= { m: 0, v: 0, hz: 0 }); }
  mode(p: number, m: PinMode) { const q = this.pin(p); if (q.m === 3 && m === 1) return; q.m = m; q.v = m === 2 ? 1 : m === 0 ? 0 : q.v; }
  pinMode(p: number, m: number) {
    const q = this.pin(p);
    q.hz = 0;
    q.m = m === 1 ? 1 : m === 2 ? 2 : m === 4 ? 4 : 0;
    q.v = m === 2 ? 1 : 0;
  }
  digitalWrite(p: number, v: number) {
    this.us += 4;
    // The ESP32 core answers a plain write to its RGB pin with dim white.
    if (p === this.wiring.rgb) this.rgb[p] = [v ? 0x404040 : 0];
    const q = this.pin(p);
    const on = v ? 1 : 0;
    // Writing HIGH to an input only switches its pull-up on.
    if (q.m === 0 || q.m === 2) { q.m = on ? 2 : 0; q.v = on; return; }
    const was = q.m === 3 ? 0 : q.v;
    q.m = 1; q.hz = 0;
    if (was === on) { q.v = on; return; }
    if (this.wiring.coil?.includes(p)) { this.pull(); this.rotor.at = this.us; }
    q.v = on;
    this.log(p, on);
    if (on && p === this.wiring.step) this.step.pos += this.pins[this.wiring.dir ?? -1]?.v ? -1 : 1;
    if (on) this.rise(p);
  }
  private regs = new Map<string, number>();
  /** Chips that move on with a rising edge. The bench only looks thirty times a second, so they are followed here. */
  private rise(p: number) {
    const { shift, drivers, count } = this.wiring;
    if (shift) {
      const before = new Map(this.regs);
      for (const c of shift) if (c.clock === p) this.regs.set(c.id, (((before.get(c.id) ?? 0) << 1) | (typeof c.data === 'string' ? ((before.get(c.data) ?? 0) >> 7) & 1 : this.pins[c.data]?.v ? 1 : 0)) & 255);
      for (const c of shift) if (c.latch === p) this.out[`shift:${c.id}`] = this.regs.get(c.id) ?? 0;
    }
    for (const d of drivers ?? []) if (d.step === p) { const k = `turn:${d.id}`; this.out[k] = ((this.out[k] as number) ?? 0) + (d.dir !== null && this.pins[d.dir]?.v ? 1 : -1); }
    if (count?.includes(p)) { const k = `n:${p}`; this.out[k] = ((this.out[k] as number) ?? 0) + 1; }
  }
  /** Eight bits, one after the other, with a pulse on the clock for each. */
  shiftOut(data: number, clock: number, first: number, v: number) { for (let i = 0; i < 8; i++) { this.digitalWrite(data, (v >> (first ? 7 - i : i)) & 1); this.digitalWrite(clock, 1); this.digitalWrite(clock, 0); } }
  shiftIn(data: number, clock: number, first: number) { let v = 0; for (let i = 0; i < 8; i++) { this.digitalWrite(clock, 1); if (this.digitalRead(data)) v |= 1 << (first ? 7 - i : i); this.digitalWrite(clock, 0); } return v; }
  private rotor = { field: NaN, at: 0 };
  /** Four coils a quarter turn apart pull the rotor round. It ignores what lasts under 0.2 ms, opposite coils cancel out, and more than about 590 full steps a second are too quick for it. */
  private pull() {
    const held = this.us - this.rotor.at;
    if (!this.wiring.coil || held < 200) return;
    let x = 0, y = 0;
    this.wiring.coil.forEach((p, k) => { if (this.pins[p]?.v) { x += [1, 0, -1, 0][k]; y += [0, 1, 0, -1][k]; } });
    if (!x && !y) return;
    const to = Math.atan2(y, x) / (Math.PI / 2);
    let d = Number.isNaN(this.rotor.field) ? 0 : to - this.rotor.field;
    d -= Math.round(d / 4) * 4;
    this.rotor.field = to;
    if (Math.abs(d) < 1.5 && held > 1700 * Math.abs(d)) this.step.pos += d;
  }
  private log(pin: number, v: number) {
    this.edges.push({ pin, t: this.us, v });
    if (this.edges.length > 4000) this.edges.splice(0, 2000);
  }
  private read(p: number): number {
    const q = this.pin(p);
    if (q.m === 1) return q.v;
    if (q.m === 3) return q.v > 0 && (this.us * q.hz) / 1e6 % 1 < q.v ? 1 : 0;
    const hz = this.inputs[`hz${p}`];
    if (hz !== undefined) return hz > 0 && ((this.us * hz) / 1e6) % 1 < 0.5 ? 1 : 0;
    const v = this.inputs[`v${p}`];
    if (v === undefined || Number.isNaN(v)) return q.m === 2 ? 1 : q.m === 4 ? 0 : this.float(p) > 0.5 ? 1 : 0;
    // Between the thresholds the input buffer keeps its last answer.
    return (this.digital[p] = v >= this.chip.high ? 1 : v <= this.chip.low ? 0 : (this.digital[p] ?? 0));
  }
  /** An unconnected input wanders with mains hum. */
  private float(p: number) { return 0.5 + 0.35 * Math.sin(this.us / 3183 + p) + 0.15 * Math.sin(this.us / 911 + p * 3); }
  digitalRead(p: number) { this.us += 4; this.settleWorld(); return this.read(p); }
  analogWrite(p: number, v: number) {
    const q = this.pin(p);
    const pwm = !this.chip.pwm || this.chip.pwm.has(p);
    const duty = Math.max(0, Math.min(1, v / this.full));
    this.us += 6;
    if (!pwm || duty === 0 || duty === 1) {
      const on = pwm ? duty : v < (this.full + 1) / 2 ? 0 : 1;
      if (q.v !== on || q.m === 3) this.log(p, on);
      q.m = 1; q.v = on; q.hz = 0;
      return;
    }
    this.wave(p, duty, this.pwmHz || this.chip.hz(p));
  }
  private pwmHz = 0;
  analogWriteResolution(bits: number) { this.full = 2 ** Math.max(1, Math.min(16, bits)) - 1; }
  analogWriteRange(most: number) { this.full = Math.max(1, most); }
  analogWriteFreq(hz: number) { this.pwmHz = Math.max(1, hz); }
  analogReadResolution(bits: number) { this.bits = Math.max(1, Math.min(16, bits)); }
  wave(p: number, duty: number, hz: number) { const q = this.pin(p); q.m = hz ? 3 : 1; q.v = duty; q.hz = hz; }
  analogRead(p: number) {
    this.us += this.chip.readUs;
    this.settleWorld();
    const ch = p < this.chip.short0 ? p + this.chip.adc0 : p;
    const max = 2 ** this.bits - 1;
    const s = this.wiring.sensors?.indexOf(ch) ?? -1;
    if (s >= 0 && this.world) return Math.round((this.world.sensors()[s] ?? 0) * max);
    const v = this.inputs[`v${ch}`];
    if (v === undefined || Number.isNaN(v)) return Math.round(this.float(ch) * max * 0.6);
    return Math.max(0, Math.min(max, Math.round((v / this.vcc) * max + this.noise() * 0.8)));
  }
  analogReadMilliVolts(p: number) { return Math.round((this.analogRead(p) / (2 ** this.bits - 1)) * this.vcc * 1000); }
  touchRead(p: number) { this.us += 500; return Math.round((this.inputs[`t${p}`] ? 90000 : 28000) + this.noise() * 400); }
  tone(p: number, hz: number) { this.wave(p, 0.5, hz); }
  noTone(p: number) { this.wave(p, 0, 0); }
  ledcAttach(p: number, hz: number, bits: number) { this.wave(p, 0, hz); this.ledc[p] = 2 ** bits; return 1; }
  private ledc: Record<number, number> = {};
  ledcWrite(p: number, duty: number) { if (this.ledc[p]) this.wave(p, Math.min(1, duty / this.ledc[p]), this.pin(p).hz || 1000); }
  rgbLedWrite(p: number, r: number, g: number, b: number) { this.rgb[p] = [((r & 255) << 16) | ((g & 255) << 8) | (b & 255)]; }

  *pulse(p: number, timeout = 1e6): Generator<undefined, number, undefined> {
    this.settleWorld();
    const hz = this.inputs[`hz${p}`];
    // Pulses that keep coming: one wait for the start, then half a period.
    if (hz) { const half = 5e5 / hz; this.us += Math.min(half * 2, timeout); yield; return half < timeout ? Math.round(half) : 0; }
    const us = this.inputs[`pulse${p}`];
    // With no reflection the module drops ECHO by itself after 38 ms.
    const seen = us === undefined ? 0 : us > 0 ? us : 38000;
    this.us += seen ? Math.min(seen + 450, timeout) : timeout;
    yield;
    return seen > 0 && seen < timeout ? Math.round(seen) : 0;
  }
  *delay(ms: number): Generator<undefined, void, undefined> {
    // Long sleeps are cut up so interrupts and the robot keep moving.
    let left = Math.max(0, ms) * 1000;
    while (left > 0) {
      const d = this.isrs.length || this.world || this.timers.size ? Math.min(left, 2000) : left;
      this.us += d;
      left -= d;
      yield* this.pause();
    }
  }
  *delayMicroseconds(us: number): Generator<undefined, void, undefined> { this.us += Math.max(0, us); if (us > 500) yield; }
  millis() { return Math.floor(this.us / 1000) >>> 0; }
  /** An Uno counts in steps of 4 µs, the faster chips in single microseconds. Reading the clock takes about one step. */
  micros() { const q = this.chip.tick; this.us += q; return Math.floor(this.us / q) * q >>> 0; }

  // Buses ------------------------------------------------------------------
  ack(address: number) { const { i2c, buses } = this.wiring, [a, b] = this.bus; return this.inputs.i2cDead !== 1 && ((buses ? buses[`${a}.${b}`] : i2c) ?? []).includes(address); }
  /** MPU-6050 register map, the part sketches read: 0x3B to 0x48, and WHO_AM_I. */
  register(address: number, reg: number): number {
    if (address !== 0x68) return 0;
    if (reg === 0x75) return 0x68;
    const words = [
      (this.inputs.ax ?? 0) * 16384, (this.inputs.ay ?? 0) * 16384, (this.inputs.az ?? 1) * 16384, ((this.inputs.temp ?? 27) - 36.53) * 340,
      ((this.inputs.gx ?? 0) + (this.inputs.gbx ?? 0)) * 131, ((this.inputs.gy ?? 0) + (this.inputs.gby ?? 0)) * 131, ((this.inputs.gz ?? 0) + (this.inputs.gbz ?? 0)) * 131,
    ];
    const i = reg - 0x3b;
    if (i < 0 || i > 13) return 0;
    const v = Math.max(-32768, Math.min(32767, Math.round(words[i >> 1]))) & 0xffff;
    return i % 2 ? v & 255 : v >> 8;
  }
  online() { return this.us >= this.wifiAt; }

  // World ------------------------------------------------------------------
  setMotor(v: [number, number], brake: boolean) { this.settleWorld(); this.motor = v; this.brake = brake; this.world?.drive(v[0] / 255, v[1] / 255); }
  settleWorld() {
    if (!this.world) return;
    const d = (this.us - this.worldUs) / 1000;
    if (d < 0.5) return;
    this.worldUs = this.us;
    this.world.advance(d);
  }

  // Values -----------------------------------------------------------------
  noise() {
    this.noiseSeed = (Math.imul(this.noiseSeed, 48271) >>> 0) % 2147483647;
    const a = this.noiseSeed / 2147483647;
    this.noiseSeed = (Math.imul(this.noiseSeed, 48271) >>> 0) % 2147483647;
    return a + this.noiseSeed / 2147483647 - 1;
  }
  random(a: number, b?: number) {
    const [lo, hi] = b === undefined ? [0, a] : [a, b];
    this.seed = (Math.imul(this.seed, 1103515245) + 12345) & 0x7fffffff;
    return hi > lo ? lo + (Math.floor(this.seed / 8) % (hi - lo)) : lo;
  }
  randomSeed(s: number) { this.seed = s >>> 0 || 1; }
  map(x: number, a: number, b: number, c: number, d: number) {
    if (b === a) throw new SketchError('divideZero', {}, this.line);
    return (Math.trunc(((x - a) * (d - c)) / (b - a)) + c) | 0;
  }
  div(a: number, b: number) { if (b === 0) throw new SketchError('divideZero', {}, this.line); return Math.trunc(a / b); }
  mod(a: number, b: number) { if (b === 0) throw new SketchError('divideZero', {}, this.line); return a % b; }
  ix(i: number, n: number) {
    if (i < 0 || i >= n || !Number.isInteger(i)) throw new SketchError('outOfBounds', { x: i, n, last: n - 1 }, this.line);
    return i;
  }
  arr(dims: number[], zero: unknown, init?: unknown): unknown[] {
    const [n, ...rest] = dims;
    const src = Array.isArray(init) ? init : [];
    return Array.from({ length: n }, (_, i) => (rest.length ? this.arr(rest, zero, src[i]) : (src[i] ?? zero)));
  }
  chars(s: string, n: number) { return Array.from({ length: n }, (_, i) => s.charCodeAt(i) || 0); }
  cstr(a: number[]) { const e = a.indexOf(0); return String.fromCharCode(...(e < 0 ? a : a.slice(0, e)).map((c) => c & 255)); }
  copy(to: number[], s: string) { for (let i = 0; i < to.length; i++) to[i] = i < to.length - 1 ? s.charCodeAt(i) || 0 : 0; return s.length; }
  at(s: string, i: number) { return s.charCodeAt(i) || 0; }
  /** `print` and `String()` formatting. */
  str(v: number | string, ty: Ty, fmt?: number): string {
    if (typeof v === 'string') return v;
    if (ty === 'f32') {
      if (Number.isNaN(v)) return 'nan';
      if (!Number.isFinite(v)) return 'inf';
      if (Math.abs(v) > 4294967040) return 'ovf';
      return v.toFixed(Math.min(20, Math.max(0, fmt ?? 2)));
    }
    if (ty === 'i8' && fmt === undefined) return String.fromCharCode(v & 255);
    if (fmt !== undefined && fmt !== DEC && fmt >= 2 && fmt <= 36) return (v < 0 ? v >>> 0 : v).toString(fmt).toUpperCase();
    return String(v);
  }
  format(s: string, args: (number | string)[]): string {
    let i = 0;
    return s.replace(/%([-+ 0]*)(\d*)(?:\.(\d+))?(?:l{0,2}|h{0,2}|z)([diufFeEgGxXcsp%])/g, (_, flags: string, width: string, prec: string | undefined, k: string) => {
      if (k === '%') return '%';
      const v = args[i++] ?? 0;
      let t: string;
      switch (k) {
        case 'd': case 'i': t = String(Math.trunc(Number(v))); break;
        case 'u': t = String(Math.trunc(Number(v)) >>> 0); break;
        case 'x': t = (Number(v) >>> 0).toString(16); break;
        case 'X': t = (Number(v) >>> 0).toString(16).toUpperCase(); break;
        case 'c': t = typeof v === 'number' ? String.fromCharCode(v) : v; break;
        case 's': t = prec ? String(v).slice(0, Number(prec)) : String(v); break;
        case 'e': case 'E': t = Number(v).toExponential(Number(prec ?? 6)); break;
        case 'g': case 'G': t = String(Number(Number(v).toPrecision(Number(prec ?? 6)))); break;
        // On an Uno printf is built without float support and prints a question mark.
        default: t = this.chip.short ? '?' : Number(v).toFixed(Number(prec ?? 6));
      }
      if (flags.includes('+') && Number(v) >= 0 && 'difFeEgG'.includes(k)) t = '+' + t;
      const n = Number(width || 0);
      return flags.includes('-') ? t.padEnd(n) : flags.includes('0') && 'diufFxX'.includes(k) ? (t.startsWith('-') ? '-' + t.slice(1).padStart(n - 1, '0') : t.padStart(n, '0')) : t.padStart(n);
    });
  }

  snapshot(): Hw {
    this.pull();
    const s = this.serial;
    const h: Hw = {
      ms: this.us / 1000, line: this.line, pins: structuredClone(this.pins), servo: { ...this.servo }, motor: this.motor, brake: this.brake, relay: this.relay,
      step: { ...this.step }, oled: this.oled, lcd: this.lcd && { light: this.lcd.light, rows: [...this.lcd.rows] }, iot: { ...this.iot }, online: this.online(),
      rgb: { ...this.rgb }, seg: { ...this.seg }, dots: { ...this.dots }, out: { ...this.out }, tft: this.tft, bus: this.bus, baud: s.baud, tx: s.sent, rx: s.got, world: this.world?.view() ?? null,
    };
    s.sent = s.got = 0;
    return h;
  }
}
