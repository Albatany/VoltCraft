import { L, type L10n } from '../../i18n/types';
import { closest, message, SketchError, type MsgKey, type Slots } from '../diag';
import { SCREEN } from '../hw';
import type { ClassName } from '../devices';
import type { Beat, Machine } from '../machine';
import { clamp, type Wait } from '../sig';
import { BUILTINS, NAMES, TROUBLE } from './names';

/**
 * What a Python program on the Raspberry Pi finds when it runs: numbers and texts that behave like Python's,
 * the built-in functions, and the libraries people use on that board. The compiled code calls it `P`.
 */
/** Python tells 5 from 5.0, JavaScript does not. A whole number stays a plain number, and everything else is one of these. */
export class F { constructor(readonly v: number) {} }
/** A tuple, or a list nobody may change. */
export class Tup extends Array<unknown> {}
const tup = (...v: unknown[]) => { const t = new Tup(); for (const x of v) t.push(x); return t; };
export class Dict {
  readonly m = new Map<string, [unknown, unknown]>();
}
class Range { constructor(readonly a: number, readonly b: number, readonly s: number) {} get n() { return Math.max(0, Math.ceil((this.b - this.a) / this.s)); } *[Symbol.iterator]() { for (let i = 0; i < this.n; i++) yield this.a + i * this.s; } }
class Slice { constructor(readonly from: unknown, readonly to: unknown, readonly step: unknown) {} }
class Module { constructor(readonly name: string, readonly has: Readonly<Record<string, unknown>>) {} }
/** Trouble a program can catch, with the class Python gives it. */
class Trouble extends SketchError { constructor(readonly kind: string, readonly say: string, line: number) { super('pyRaise', { x: say ? `${kind}: ${say}` : kind }, line); } }
const KINDS: Partial<Record<MsgKey, string>> = { pyZero: 'ZeroDivisionError', pyNotFor: 'TypeError', pyDeep: 'RuntimeError', pyType: 'TypeError', pyNumber: 'TypeError', pyKeyword: 'TypeError', argCount: 'TypeError', notFunction: 'TypeError', pyIndex: 'IndexError', pyKey: 'KeyError', pyAttr: 'AttributeError', pyAttrDid: 'AttributeError', pyValue: 'ValueError', pyBetween: 'ValueError', pyUnpack: 'ValueError', pyUnbound: 'NameError', pyJoinText: 'TypeError', pyWhole: 'TypeError', pyMissing: 'TypeError', pyLoop: 'TypeError', pyNoItem: 'TypeError', pyFixed: 'TypeError', pyWith: 'TypeError', pyModuleCall: 'TypeError', pyFormat: 'ValueError', pyReadOnly: 'AttributeError', pyMode: 'RuntimeError', pySetup: 'RuntimeError', pyOutput: 'RuntimeError', pyPin: 'Exception', pyUsed: 'Exception' };
/** The words Python itself uses, for programs that print what they caught. */
const SAID: Partial<Record<MsgKey, string>> = { pyZero: 'division by zero', pyIndex: 'list index out of range' };

interface Param { name: string; init?: unknown; rest?: true }
const KIND_WORDS: Readonly<Record<string, L10n>> = {
  int: L('bilangan bulat', 'a whole number'), float: L('bilangan desimal', 'a decimal number'), str: L('teks', 'text'), bool: L('nilai True atau False', 'True or False'), None: L('None, yaitu tidak ada nilai', 'None, which is no value'),
  list: L('sebuah list', 'a list'), tuple: L('sebuah tuple', 'a tuple'), dict: L('sebuah dictionary', 'a dictionary'), range: L('sebuah range', 'a range'), function: L('sebuah fungsi', 'a function'), module: L('sebuah modul', 'a module'),
};
const literal = (s: string): unknown => (s === 'None' ? null : s === 'True' ? true : s === 'False' ? false : /^'/.test(s) ? s.slice(1, -1) : /[.]/.test(s) ? new F(Number(s)) : s === '()' ? tup() : Number(s));
const specs = new Map<string, readonly Param[]>();
/** `pin, active_high=True` or `*pins`, the way the manuals write it. */
const params = (spec: string): readonly Param[] => { let p = specs.get(spec); if (!p) specs.set(spec, (p = spec ? spec.split(', ').map((x): Param => { const [n, d] = x.split('='); return n[0] === '*' ? { name: n.slice(1), rest: true } : { name: n, ...(d === undefined ? {} : { init: literal(d) }) }; }) : [])); return p; };
type Run = (...a: never[]) => unknown;
/** A function or class of a library. */
class Native { readonly params: readonly Param[]; constructor(readonly name: string, spec: string, readonly run: Run) { this.params = params(spec); } }
/** A function of the program itself. */
class Fn { constructor(readonly name: string, readonly params: readonly Param[], readonly run: (...a: unknown[]) => Wait<unknown>) {} }
/** A device or anything else with a dot. `get`, `set` and functions by name. */
interface Member { get?: () => unknown; set?: (v: unknown) => void }
class Thing { constructor(readonly type: string, readonly has: Record<string, Member | Native>, readonly items?: () => unknown[], readonly put?: (i: number, v: unknown) => void) {} }
const isWait = (r: unknown): r is Wait<unknown> => typeof r === 'object' && r !== null && 'next' in r && 'throw' in r;

/** How to read a value from the class an Arduino sketch would use for the same chip. */
type Look = (o: Record<string, (...x: unknown[]) => unknown>) => number | unknown[];
/** Runs something that waits, all at once. */
const atOnce = (w: unknown): number => { if (!isWait(w)) return w as number; let r = w.next(); while (!r.done) r = w.next(); return r.value as number; };
/** Colour as three bytes, and as light and warmth, from the counts of a TCS34725. */
const counts = (o: Parameters<Look>[0]) => { const v: number[] = []; o.getRawData(...[0, 1, 2, 3].map((i) => (x: number) => { v[i] = x; })); return v; };
/** Sensors on the two wire bus. Their libraries all work alike: one class, an address, and values that are read like variables. */
const ON_BUS: Readonly<Record<string, readonly [name: string, home: number, lib: ClassName, has: Readonly<Record<string, Look>>]>> = {
  adafruit_vl53l0x: ['VL53L0X', 0x29, 'VL53L0X', { range: (o) => atOnce(o.readRangeSingleMillimeters()), distance: (o) => atOnce(o.readRangeSingleMillimeters()) / 10 }],
  adafruit_bmp280: ['Adafruit_BMP280_I2C', 0x77, 'Adafruit_BMP280', { temperature: (o) => o.readTemperature() as number, pressure: (o) => (o.readPressure() as number) / 100, altitude: (o) => o.readAltitude() as number }],
  adafruit_bh1750: ['BH1750', 0x23, 'BH1750', { lux: (o) => o.readLightLevel() as number }],
  adafruit_mlx90614: ['MLX90614', 0x5a, 'Adafruit_MLX90614', { object_temperature: (o) => o.readObjectTempC() as number, ambient_temperature: (o) => o.readAmbientTempC() as number }],
  adafruit_tcs34725: ['TCS34725', 0x29, 'Adafruit_TCS34725', { color_rgb_bytes: (o) => { const [r, g, b, c] = counts(o); return [r, g, b].map((x) => (c ? clamp(Math.floor((x / c) * 255), 0, 255) : 0)); }, color_raw: (o) => counts(o), lux: (o) => o.calculateLux(...counts(o)) as number, color_temperature: (o) => o.calculateColorTemperature(...counts(o)) as number }],
  adafruit_ina219: ['INA219', 0x40, 'Adafruit_INA219', { bus_voltage: (o) => o.getBusVoltage_V() as number, current: (o) => o.getCurrent_mA() as number, power: (o) => (o.getPower_mW() as number) / 1000, shunt_voltage: (o) => (o.getShuntVoltage_mV() as number) / 1000 }],
};
/** Segments a to g of a digit, for every character that can be drawn with seven bars. */
const BARS: Readonly<Record<string, string>> = { ' ': '', '-': 'g', _: 'd', '0': 'abcdef', '1': 'bc', '2': 'abdeg', '3': 'abcdg', '4': 'bcfg', '5': 'acdfg', '6': 'acdefg', '7': 'abc', '8': 'abcdefg', '9': 'abcdfg', A: 'abcefg', B: 'cdefg', C: 'adef', D: 'bcdeg', E: 'adefg', F: 'aefg', G: 'acdef', H: 'bcefg', I: 'bc', J: 'bcde', L: 'def', N: 'ceg', O: 'abcdef', P: 'abefg', R: 'eg', S: 'acdfg', T: 'defg', U: 'bcdef', Y: 'bcdfg' };
const NOTES: Record<string, number> = { C: -9, D: -7, E: -5, F: -4, G: -2, A: 0, B: 2 };
/** GPIO behind every pin of the header, for programs that count pins on the board. */
export const HEADER: Readonly<Record<number, number>> = { 3: 2, 5: 3, 7: 4, 8: 14, 10: 15, 11: 17, 12: 18, 13: 27, 15: 22, 16: 23, 18: 24, 19: 10, 21: 9, 22: 25, 23: 11, 24: 8, 26: 7, 27: 0, 28: 1, 29: 5, 31: 6, 32: 12, 33: 13, 35: 19, 36: 16, 37: 26, 38: 20, 40: 21 };

export class Py {
  private readonly built: Record<string, unknown>;
  private mods = new Map<string, Module>();
  private used = new Set<number>();
  private ears = new Map<number, { edge: number; run: (v: number) => Wait<unknown> }[]>();
  /** Seconds since 1970 when the program began. */
  private readonly began = Date.now() / 1000;
  constructor(private m: Machine) {
    m.serial.begin(SCREEN);
    this.built = this.builtins();
  }

  // Trouble -------------------------------------------------------------------
  fail(key: MsgKey, v: Slots = {}): never { throw new SketchError(key, v, this.m.line); }
  raise(kind: string, say: string): never { throw new Trouble(kind, say, this.m.line); }
  private kindOf(e: unknown): string { return e instanceof Trouble ? e.kind : e instanceof SketchError ? (KINDS[e.key] ?? '') : ''; }
  catches(e: unknown, kinds: readonly string[]): boolean { const k = this.kindOf(e); return k !== '' && (!kinds.length || kinds.some((x) => x === k || x === 'Exception')); }
  told(e: unknown): unknown { return new Thing(this.kindOf(e), { args: { get: () => tup(e instanceof Trouble ? e.say : e instanceof SketchError ? (SAID[e.key] ?? (e.key === 'pyKey' ? String(e.slots.x) : message(e.key, e.slots).en.replace(/`/g, ''))) : '') } }); }
  unbound(x: string): never { return this.fail('pyUnbound', { x }); }
  throws(x: unknown): never { if (x instanceof Thing && TROUBLE.includes(x.type)) { const [say] = (x.has.args as Member).get!() as Tup; throw new Trouble(x.type, this.str(say ?? ''), this.m.line); } if (x instanceof Native) throw new Trouble(x.name, '', this.m.line); return this.fail('pyNotFor', { op: 'raise', a: this.kind(x) }); }

  // Values --------------------------------------------------------------------
  /** Left side of an `and` or `or`, kept until its answer is known. */
  keep: unknown = null;
  real(v: number) { return new F(v); }
  tuple(...v: unknown[]) { return tup(...v); }
  type(x: unknown): string {
    if (x === null || x === undefined) return 'None';
    if (typeof x === 'boolean') return 'bool';
    if (typeof x === 'number') return 'int';
    if (x instanceof F) return 'float';
    if (typeof x === 'string') return 'str';
    if (x instanceof Tup) return 'tuple';
    if (Array.isArray(x)) return 'list';
    if (x instanceof Dict) return 'dict';
    if (x instanceof Range) return 'range';
    if (x instanceof Thing) return x.type;
    if (x instanceof Module) return 'module';
    return 'function';
  }
  /** The type in words, for messages. */
  private kind(x: unknown): string | L10n { const t = this.type(x); return Object.hasOwn(KIND_WORDS, t) ? KIND_WORDS[t] : t; }
  t(x: unknown): boolean {
    if (x === null || x === undefined || x === false || x === 0 || x === '') return false;
    if (x instanceof F) return x.v !== 0;
    if (Array.isArray(x)) return x.length > 0;
    if (x instanceof Dict) return x.m.size > 0;
    if (x instanceof Range) return x.n > 0;
    return true;
  }
  /** The number behind a value, or a clear word about why there is none. */
  n(x: unknown, what = ''): number { if (typeof x === 'number') return x; if (x instanceof F) return x.v; if (typeof x === 'boolean') return x ? 1 : 0; return this.fail('pyNumber', { x: what || '=', t: this.kind(x) }); }
  private whole(x: unknown, what: string): number { if (x instanceof F) this.fail('pyWhole', { x: what }); return this.n(x, what); }
  private digits(x: number): string {
    if (Number.isNaN(x)) return 'nan';
    if (!Number.isFinite(x)) return x > 0 ? 'inf' : '-inf';
    const a = Math.abs(x);
    if (a !== 0 && (a < 1e-4 || a >= 1e16)) return x.toExponential().replace(/e([+-])(\d)$/, 'e$10$2');
    return Number.isInteger(x) ? `${Object.is(x, -0) ? '-0' : x.toFixed(0)}.0` : String(x);
  }
  repr(x: unknown): string {
    if (typeof x === 'string') { const q = x.includes("'") && !x.includes('"') ? '"' : "'"; return q + x.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/\t/g, '\\t').replace(/'/g, q === "'" ? "\\'" : "'") + q; }
    return this.str(x);
  }
  str(x: unknown): string {
    if (typeof x === 'string') return x;
    if (x === null || x === undefined) return 'None';
    if (typeof x === 'boolean') return x ? 'True' : 'False';
    if (typeof x === 'number') return String(x);
    if (x instanceof F) return this.digits(x.v);
    if (x instanceof Tup) return x.length === 1 ? `(${this.repr(x[0])},)` : `(${x.map((q) => this.repr(q)).join(', ')})`;
    if (Array.isArray(x)) return `[${x.map((q) => this.repr(q)).join(', ')}]`;
    if (x instanceof Dict) return `{${[...x.m.values()].map(([k, v]) => `${this.repr(k)}: ${this.repr(v)}`).join(', ')}}`;
    if (x instanceof Range) return `range(${x.a}, ${x.b}${x.s === 1 ? '' : `, ${x.s}`})`;
    if (x instanceof Thing) return TROUBLE.includes(x.type) ? this.str(((x.has.args as Member).get!() as Tup)[0] ?? '') : x.has.isoformat ? String((x.has.isoformat as Native).run()) : `<${x.type}>`;
    if (x instanceof Module) return `<module '${x.name}'>`;
    return `<function ${(x as Fn).name}>`;
  }
  private key(x: unknown): string {
    if (typeof x === 'string') return `s${x}`;
    if (x === null || typeof x === 'number' || typeof x === 'boolean' || x instanceof F) return `n${x === null ? 'N' : this.n(x)}`;
    if (x instanceof Tup) return `t${x.map((q) => this.key(q)).join('|')}`;
    return this.fail('pyNotFor', { op: '{ }', a: this.kind(x) });
  }
  dict(items: readonly (readonly [unknown, unknown])[]): Dict { const d = new Dict(); for (const [k, v] of items) d.m.set(this.key(k), [k, v]); return d; }

  /** Decimals the way Python rounds them: a number that lies exactly in the middle goes to the even side. */
  private fixed(v: number, p: number): string {
    const s = v.toFixed(p), long = v.toFixed(Math.min(100, p + 30)), cut = long.length - (Math.min(100, p + 30) - p);
    if (!/^50*$/.test(long.slice(cut))) return s;
    const down = long.slice(0, p ? cut : cut - 1);
    return Number(down.at(-1)) % 2 ? s : down;
  }
  /** Few digits, and a power of ten once they no longer fit. */
  private short(v: number, digits: number, dot: boolean): string {
    const p = Math.max(1, digits), e = v === 0 ? 0 : Number(v.toExponential(p - 1).split('e')[1]);
    if (e < -4 || e >= p) return v.toExponential(p - 1).replace(/\.?0+(?=e)/, '').replace(/e([+-])(\d)$/, 'e$10$2');
    const s = v.toFixed(Math.max(0, p - 1 - e));
    const t = s.includes('.') ? s.replace(/\.?0+$/, '') : s;
    return dot && !t.includes('.') ? `${t}.0` : t;
  }
  /** `{x:8.2f}` and its relatives. */
  fmt(x: unknown, spec = '', conv = ''): string {
    const s = conv === 'r' ? this.repr(x) : null;
    if (!spec) return s ?? this.str(x);
    const m = /^(?:(.)?([<>^=]))?([+ ]?)(0)?(\d*)([,_]?)(?:\.(\d+))?([bcdeEfFgGosxX%]?)$/.exec(spec);
    if (!m) return this.fail('pyFormat', { x: spec });
    const [, fill0, align0, sign, zero, width, group, prec, k] = m, text = s !== null || typeof x === 'string' || (typeof x !== 'number' && !(x instanceof F) && typeof x !== 'boolean');
    let body: string, lead = '';
    if (text) { if (k && k !== 's') this.fail('pyNumber', { x: `:${spec}`, t: this.kind(x) }); body = s ?? this.str(x); if (prec) body = body.slice(0, Number(prec)); } else {
      const v = this.n(x), a = Math.abs(v), p = prec === undefined ? 6 : Number(prec);
      if (k === 's') this.fail('pyNumber', { x: `:${spec}`, t: this.kind(x) });
      switch (k) {
        case 'b': body = a.toString(2); break; case 'o': body = a.toString(8); break; case 'x': body = a.toString(16); break; case 'X': body = a.toString(16).toUpperCase(); break; case 'c': body = String.fromCharCode(a); break;
        case 'd': if (x instanceof F) this.fail('pyWhole', { x: `:${spec}` }); body = String(a); break;
        case 'f': case 'F': body = this.fixed(a, p); break; case '%': body = `${this.fixed(a * 100, p)}%`; break;
        case 'e': case 'E': body = a.toExponential(p).replace(/e([+-])(\d)$/, 'e$10$2'); if (k === 'E') body = body.toUpperCase(); break;
        default: body = prec !== undefined || k ? this.short(a, p, !k && x instanceof F) : this.str(x instanceof F ? new F(a) : a);
      }
      if (group) { const [i, d] = body.split('.'); body = i.replace(/\B(?=(\d{3})+$)/g, group) + (d === undefined ? '' : `.${d}`); }
      lead = v < 0 || Object.is(v, -0) ? '-' : sign;
    }
    const w = Number(width || 0), pad = w - body.length - lead.length, f = fill0 ?? (zero ? '0' : ' '), align = align0 ?? (text ? '<' : zero ? '=' : '>');
    if (pad <= 0) return lead + body;
    return align === '<' ? lead + body + f.repeat(pad) : align === '^' ? f.repeat(pad >> 1) + lead + body + f.repeat(pad - (pad >> 1)) : align === '=' ? lead + f.repeat(pad) + body : f.repeat(pad) + lead + body;
  }

  // Operators -------------------------------------------------------------------
  op(op: string, a: unknown, b: unknown): unknown {
    const A = typeof a === 'boolean' ? Number(a) : a, B = typeof b === 'boolean' ? Number(b) : b, num = (x: unknown) => typeof x === 'number' || x instanceof F;
    if (num(A) && num(B)) {
      const float = A instanceof F || B instanceof F, x = this.n(A), y = this.n(B), out = (v: number) => (float ? new F(v) : v);
      switch (op) {
        case '+': return out(x + y); case '-': return out(x - y); case '*': return out(x * y);
        case '/': if (y === 0) this.fail('pyZero'); return new F(x / y);
        case '//': if (y === 0) this.fail('pyZero'); return out(Math.floor(x / y));
        case '%': if (y === 0) this.fail('pyZero'); return out(x - Math.floor(x / y) * y);
        case '**': return !float && y >= 0 ? x ** y : new F(x ** y);
        default: if (float) break; switch (op) { case '&': return x & y; case '|': return x | y; case '^': return x ^ y; case '<<': return x * 2 ** y; case '>>': return Math.floor(x / 2 ** y); }
      }
    }
    if (op === '+') { if (typeof A === 'string' && typeof B === 'string') return A + B; if (A instanceof Tup && B instanceof Tup) return tup(...A, ...B); if (Array.isArray(A) && Array.isArray(B) && !(A instanceof Tup) && !(B instanceof Tup)) return [...A, ...B]; }
    if (op === '*' && typeof B === 'number') { if (typeof A === 'string') return A.repeat(clamp(B, 0, 1e5)); if (Array.isArray(A)) { const r = Array.from({ length: clamp(B, 0, 1e4) }, () => A).flat(); return A instanceof Tup ? tup(...r) : r; } }
    if (op === '*' && typeof A === 'number' && (typeof B === 'string' || Array.isArray(B))) return this.op('*', B, A);
    if (op === '%' && typeof A === 'string') { const all = B instanceof Tup ? [...B] : [B]; let i = 0; return A.replace(/%([-+0 ]*\d*(?:\.\d+)?)([dfsxXeEgi%])/g, (_, w: string, k: string) => (k === '%' ? '%' : k === 's' ? this.fmt(this.str(all[i++]), w.replace(/^-/, '<').replace(/^(?=\d)/, '>')) : this.fmt(k === 'd' || k === 'i' ? Math.trunc(this.n(all[i++])) : all[i++], `${w.replace(/^-/, '<')}${k === 'i' ? 'd' : k}`))); }
    // `"Suhu: " + 25` is the mistake everybody makes once.
    if (op === '+' && (typeof A === 'string' || typeof B === 'string')) return this.fail('pyJoinText', { t: this.kind(typeof A === 'string' ? b : a) });
    return this.fail('pyType', { op, a: this.kind(a), b: this.kind(b) });
  }
  un(op: string, a: unknown): unknown { if (op === 'not') return !this.t(a); const v = this.n(a, op); return op === '~' ? ~v : a instanceof F ? new F(op === '-' ? -v : v) : op === '-' ? -v : v; }
  eq(a: unknown, b: unknown): boolean {
    if (a === b) return true;
    const num = (x: unknown) => typeof x === 'number' || typeof x === 'boolean' || x instanceof F;
    if (num(a) && num(b)) return this.n(a) === this.n(b);
    if (Array.isArray(a) && Array.isArray(b)) return a instanceof Tup === b instanceof Tup && a.length === b.length && a.every((x, i) => this.eq(x, b[i]));
    if (a instanceof Dict && b instanceof Dict) return a.m.size === b.m.size && [...a.m].every(([k, [, v]]) => b.m.has(k) && this.eq(v, b.m.get(k)![1]));
    return false;
  }
  private less(a: unknown, b: unknown, op: string): number {
    if (typeof a === 'string' && typeof b === 'string') return a < b ? -1 : a > b ? 1 : 0;
    if (Array.isArray(a) && Array.isArray(b)) { for (let i = 0; i < Math.min(a.length, b.length); i++) if (!this.eq(a[i], b[i])) return this.less(a[i], b[i], op); return a.length - b.length; }
    if ([a, b].every((x) => typeof x === 'number' || typeof x === 'boolean' || x instanceof F)) return this.n(a) - this.n(b);
    return this.fail('pyType', { op, a: this.kind(a), b: this.kind(b) });
  }
  cmp(op: string, a: unknown, b: unknown): boolean {
    switch (op) {
      case '==': return this.eq(a, b); case '!=': return !this.eq(a, b);
      case 'is': return a === b || (a === null && b === undefined); case 'is not': return !this.cmp('is', a, b);
      case 'in': if (typeof b === 'string') return typeof a === 'string' ? b.includes(a) : this.fail('pyType', { op, a: this.kind(a), b: this.kind('') }); if (b instanceof Dict) return b.m.has(this.key(a)); return [...this.iter(b)].some((x) => this.eq(x, a));
      case 'not in': return !this.cmp('in', a, b);
    }
    // Not a number is never less, more or equal.
    if (a instanceof F && Number.isNaN(a.v) || b instanceof F && Number.isNaN(b.v)) return false;
    const d = this.less(a, b, op);
    return op === '<' ? d < 0 : op === '>' ? d > 0 : op === '<=' ? d <= 0 : d >= 0;
  }

  /** `0 < x < 10` asks both questions. */
  chain(v: readonly unknown[], ops: readonly string[]): boolean { return ops.every((op, i) => this.cmp(op, v[i], v[i + 1])); }

  // Containers --------------------------------------------------------------------
  iter(x: unknown): Iterable<unknown> {
    if (typeof x === 'string' || Array.isArray(x)) return x;
    if (x instanceof Range) return x;
    if (x instanceof Dict) return [...x.m.values()].map(([k]) => k);
    if (x instanceof Thing && x.items) return x.items();
    return this.fail('pyLoop', { t: this.kind(x) });
  }
  unpack(x: unknown, n: number): unknown[] { const v = [...this.iter(x)]; return v.length === n ? v : this.fail('pyUnpack', { n, got: v.length }); }
  slice(from: unknown, to: unknown, step: unknown) { return new Slice(from, to, step); }
  private cut(n: number, s: Slice): number[] {
    const step = s.step === null ? 1 : this.whole(s.step, '[ ]'), at = (v: unknown, d: number) => { if (v === null) return d; const i = this.whole(v, '[ ]'); return clamp(i < 0 ? i + n : i, step < 0 ? -1 : 0, step < 0 ? n - 1 : n); }, a = at(s.from, step < 0 ? n - 1 : 0), b = at(s.to, step < 0 ? -1 : n), out: number[] = [];
    if (step === 0) this.raise('ValueError', 'slice step cannot be zero');
    for (let i = a; step > 0 ? i < b : i > b; i += step) out.push(i);
    return out;
  }
  private at(n: number, i: unknown): number { const v = this.whole(i, '[ ]'), k = v < 0 ? v + n : v; return k >= 0 && k < n ? k : this.fail('pyIndex', { i: v, n }); }
  item(o: unknown, i: unknown): unknown {
    if (o instanceof Dict) { const q = o.m.get(this.key(i)); return q ? q[1] : this.fail('pyKey', { x: this.repr(i) }); }
    const v = o instanceof Thing && o.items ? o.items() : o instanceof Range ? [...o] : o;
    if (typeof v === 'string') return i instanceof Slice ? this.cut(v.length, i).map((k) => v[k]).join('') : v[this.at(v.length, i)];
    if (Array.isArray(v)) { if (i instanceof Slice) { const r = this.cut(v.length, i).map((k) => v[k]); return v instanceof Tup ? tup(...r) : r; } return v[this.at(v.length, i)]; }
    return this.fail('pyNoItem', { t: this.kind(o) });
  }
  setitem(o: unknown, i: unknown, v: unknown) {
    if (o instanceof Dict) { o.m.set(this.key(i), [i, v]); return; }
    if (o instanceof Thing && o.put && o.items) { o.put(this.at(o.items().length, i), v); return; }
    if (Array.isArray(o) && !(o instanceof Tup)) { o[this.at(o.length, i)] = v; return; }
    this.fail('pyFixed', { t: this.kind(o) });
  }
  attr(o: unknown, k: string): unknown {
    if (o instanceof Module) return k in o.has ? o.has[k] : this.missing(o.name, k, Object.keys(o.has));
    if (o instanceof Thing) { const q = Object.hasOwn(o.has, k) ? o.has[k] : undefined; if (q instanceof Native) return q; if (q) return q.get ? q.get() : null; return this.missing(o.type, k, Object.keys(o.has)); }
    const table = typeof o === 'string' ? this.words(o) : o instanceof Tup ? this.pairs(o) : Array.isArray(o) ? this.lists(o) : o instanceof Dict ? this.dicts(o) : {};
    return Object.hasOwn(table, k) ? table[k] : this.missing(this.type(o), k, Object.keys(table));
  }
  private missing(o: string, x: string, pool: string[]): never { const y = closest(x, pool); return y ? this.fail('pyAttrDid', { o, x, y }) : this.fail('pyAttr', { o, x }); }
  setattr(o: unknown, k: string, v: unknown) { const q = o instanceof Thing && Object.hasOwn(o.has, k) ? o.has[k] : undefined; if (q && !(q instanceof Native) && q.set) { q.set(v); return; } if (o instanceof Thing) { if (q) this.fail('pyReadOnly', { o: o.type, x: k }); this.missing(o.type, k, Object.keys(o.has).filter((x) => { const m = o.has[x]; return !(m instanceof Native) && m.set; })); } this.fail('pyAttr', { o: this.type(o), x: k }); }

  // Calls ------------------------------------------------------------------------------
  fn(name: string, params: Param[], run: Fn['run']) { return new Fn(name, params, run); }
  private bind(f: Fn | Native, args: readonly unknown[], kw: Readonly<Record<string, unknown>>): unknown[] {
    const ps = f.params, rest = ps.findIndex((p) => p.rest), out: unknown[] = ps.map((p) => p.init);
    if (rest < 0 && args.length > ps.length) this.fail('argCount', { x: f.name, want: ps.length, got: args.length });
    args.forEach((v, i) => { if (rest >= 0 && i >= rest) return; out[i] = v; });
    if (rest >= 0) out[rest] = args.slice(rest);
    for (const [k, v] of Object.entries(kw)) { const i = ps.findIndex((p) => p.name === k && !p.rest); if (i < 0) this.fail('pyKeyword', { f: f.name, x: k }); out[i] = v; }
    ps.forEach((p, i) => { if (out[i] === undefined) this.fail('pyMissing', { f: f.name, x: p.name }); });
    return out;
  }
  *call(f: unknown, args: readonly unknown[], kw: Readonly<Record<string, unknown>> = {}): Wait<unknown> {
    if (f instanceof Fn) return yield* f.run(...this.bind(f, args, kw));
    if (f instanceof Native) { const r = f.run(...(this.bind(f, args, kw) as never[])); const v = isWait(r) ? yield* r : r; return v === undefined ? null : v; }
    if (f instanceof Module) return this.fail('pyModuleCall', { x: f.name });
    return this.fail('notFunction', { x: this.type(f) });
  }
  builtin(k: string): unknown { return this.built[k]; }
  /** What a `with` hands over, and what happens at its end. */
  enter(x: unknown): unknown { return x instanceof Thing && x.has.__enter__ ? (x.has.__enter__ as Native).run() : this.fail('pyWith', { t: this.kind(x) }); }
  leave(x: unknown) { (((x as Thing).has.__exit__) as Native).run(); }
  /** After the last line a program is over, and everything it held is let go. */
  *end(): Wait { this.m.stopAll(); this.m.out.done = 1; for (;;) yield* this.m.delay(50); }

  private words(s: string): Record<string, Native> {
    const f = (name: string, spec: string, run: Run) => new Native(name, spec, run), S = (x: unknown) => this.str(x);
    return {
      upper: f('upper', '', () => s.toUpperCase()), lower: f('lower', '', () => s.toLowerCase()), strip: f('strip', '', () => s.trim()), lstrip: f('lstrip', '', () => s.trimStart()), rstrip: f('rstrip', '', () => s.trimEnd()),
      title: f('title', '', () => s.replace(/\p{L}+/gu, (w) => w[0].toUpperCase() + w.slice(1).toLowerCase())), capitalize: f('capitalize', '', () => s.slice(0, 1).toUpperCase() + s.slice(1).toLowerCase()),
      split: f('split', 'sep=None', (q: unknown) => (q === null ? s.trim().split(/\s+/).filter(Boolean) : s.split(S(q)))), join: f('join', 'items', (v: unknown) => [...this.iter(v)].map((x) => (typeof x === 'string' ? x : this.fail('pyJoinText', { t: this.kind(x) }))).join(s)),
      replace: f('replace', 'old, new', (a: unknown, b: unknown) => s.split(S(a)).join(S(b))), startswith: f('startswith', 'x', (x: unknown) => s.startsWith(S(x))), endswith: f('endswith', 'x', (x: unknown) => s.endsWith(S(x))),
      find: f('find', 'x', (x: unknown) => s.indexOf(S(x))), count: f('count', 'x', (x: unknown) => s.split(S(x)).length - 1), isdigit: f('isdigit', '', () => /^\d+$/.test(s)), isalpha: f('isalpha', '', () => /^\p{L}+$/u.test(s)),
      zfill: f('zfill', 'n', (n: unknown) => s.padStart(this.n(n), '0')), ljust: f('ljust', 'n', (n: unknown) => s.padEnd(this.n(n))), rjust: f('rjust', 'n', (n: unknown) => s.padStart(this.n(n))), center: f('center', 'n', (n: unknown) => this.fmt(s, `^${this.n(n)}`)),
      format: f('format', '*args', (all: unknown[]) => { let i = 0; return s.replace(/\{(\d*)(?::([^}]*))?\}/g, (_, k: string, q: string) => { const n = k === '' ? i++ : Number(k); return n < all.length ? this.fmt(all[n], q) : this.fail('pyIndex', { i: n, n: all.length }); }); }),
    };
  }
  private pairs(l: unknown[]): Record<string, Native> { return { index: new Native('index', 'x', (x: unknown) => { const i = l.findIndex((q) => this.eq(q, x)); return i < 0 ? this.raise('ValueError', `${this.repr(x)} is not in list`) : i; }), count: new Native('count', 'x', (x: unknown) => l.filter((q) => this.eq(q, x)).length) }; }
  private lists(l: unknown[]): Record<string, Native> {
    const f = (name: string, spec: string, run: Run) => new Native(name, spec, run);
    return {
      ...this.pairs(l), append: f('append', 'x', (x: unknown) => { if (l.length > 2e5) this.fail('pyFull'); l.push(x); }), pop: f('pop', 'i=-1', (i: unknown) => (l.length ? l.splice(this.at(l.length, i), 1)[0] : this.fail('pyIndex', { i: -1, n: 0 }))), insert: f('insert', 'i, x', (i: unknown, x: unknown) => { l.splice(this.n(i), 0, x); }),
      remove: f('remove', 'x', (x: unknown) => { const i = l.findIndex((q) => this.eq(q, x)); if (i < 0) this.raise('ValueError', 'list.remove(x): x not in list'); l.splice(i, 1); }), extend: f('extend', 'x', (x: unknown) => { l.push(...this.iter(x)); }), clear: f('clear', '', () => { l.length = 0; }), copy: f('copy', '', () => [...l]), reverse: f('reverse', '', () => { l.reverse(); }),
      sort: f('sort', 'key=None, reverse=False', (key: unknown, back: unknown) => this.order(l, key, back, (r) => { l.splice(0, l.length, ...r); })),
    };
  }
  private *order(l: readonly unknown[], key: unknown, back: unknown, done: (r: unknown[]) => unknown): Wait<unknown> {
    const all: [unknown, unknown][] = [];
    for (const x of l) all.push([key === null ? x : yield* this.call(key, [x]), x]);
    all.sort((a, b) => this.less(a[0], b[0], '<') * (this.t(back) ? -1 : 1));
    return done(all.map(([, x]) => x));
  }
  private dicts(d: Dict): Record<string, Native> {
    const f = (name: string, spec: string, run: Run) => new Native(name, spec, run);
    return {
      get: f('get', 'key, default=None', (k: unknown, v: unknown) => d.m.get(this.key(k))?.[1] ?? v), keys: f('keys', '', () => [...d.m.values()].map(([k]) => k)), values: f('values', '', () => [...d.m.values()].map(([, v]) => v)), items: f('items', '', () => [...d.m.values()].map(([k, v]) => tup(k, v))),
      pop: f('pop', 'key, default=None', (k: unknown, v: unknown) => { const q = d.m.get(this.key(k)); d.m.delete(this.key(k)); return q ? q[1] : v; }), update: f('update', 'other', (o: unknown) => { if (o instanceof Dict) for (const [k, v] of o.m) d.m.set(k, v); }), clear: f('clear', '', () => { d.m.clear(); }),
    };
  }

  private builtins(): Record<string, unknown> {
    const { m } = this, f = (name: string, spec: string, run: Run) => new Native(name, spec, run), S = (x: unknown) => this.str(x), N = (x: unknown, w = '') => this.n(x, w);
    const size = (x: unknown) => (x instanceof Dict ? x.m.size : x instanceof Range ? x.n : typeof x === 'string' || Array.isArray(x) ? x.length : x instanceof Thing && x.items ? x.items().length : this.fail('pyNotFor', { op: 'len()', a: this.kind(x) }));
    const most = (name: string, sign: number) => f(name, '*args', (a: unknown[]) => { const all = a.length === 1 ? [...this.iter(a[0])] : a; return all.length ? all.reduce((x, y) => (this.less(y, x, name) * sign > 0 ? y : x)) : this.raise('ValueError', `${name}() arg is an empty sequence`); });
    const half = (v: number) => { const r = Math.round(v); return Math.abs(v % 1) === 0.5 && r % 2 ? r - 1 : r; };
    const all: Record<string, unknown> = {
      *print(this: void) { /* replaced below */ },
      input: f('input', 'prompt=\'\'', (q: unknown) => this.ask(S(q))),
      len: f('len', 'x', size), type: f('type', 'x', (x: unknown) => `<class '${this.type(x)}'>`),
      range: f('range', 'a, b=None, step=1', (a: unknown, b: unknown, s: unknown) => { const st = this.whole(s, 'range'); if (st === 0) this.raise('ValueError', 'range() arg 3 must not be zero'); return b === null ? new Range(0, this.whole(a, 'range'), 1) : new Range(this.whole(a, 'range'), this.whole(b, 'range'), st); }),
      int: f('int', 'x=0, base=10', (x: unknown, b: unknown) => { if (typeof x !== 'string') return Math.trunc(N(x, 'int')); const t = x.trim().replace(/_/g, ''), v = N(b) === 10 ? (/^[+-]?\d+$/.test(t) ? Number(t) : NaN) : parseInt(t, N(b)); return Number.isNaN(v) ? this.fail('pyValue', { x: x.trim() || ' ', t: this.kind(0) }) : v; }),
      float: f('float', 'x=0', (x: unknown) => { if (typeof x !== 'string') return new F(N(x, 'float')); const t = x.trim(), v = /^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/.test(t) ? Number(t) : NaN; return Number.isNaN(v) ? this.fail('pyValue', { x: t || ' ', t: this.kind(new F(0)) }) : new F(v); }),
      str: f('str', 'x=\'\'', S), repr: f('repr', 'x', (x: unknown) => this.repr(x)), bool: f('bool', 'x=False', (x: unknown) => this.t(x)), list: f('list', 'x=()', (x: unknown) => [...this.iter(x)]), tuple: f('tuple', 'x=()', (x: unknown) => tup(...this.iter(x))), dict: f('dict', 'x=()', (x: unknown) => (x instanceof Dict ? this.dict([...x.m.values()]) : this.dict([...this.iter(x)].map((q) => this.unpack(q, 2) as [unknown, unknown])))),
      abs: f('abs', 'x', (x: unknown) => (x instanceof F ? new F(Math.abs(x.v)) : Math.abs(N(x, 'abs')))), min: most('min', -1), max: most('max', 1), sum: f('sum', 'x, start=0', (x: unknown, s: unknown) => [...this.iter(x)].reduce((a: unknown, b) => this.op('+', a, b), s)),
      round: f('round', 'x, n=None', (x: unknown, n: unknown) => { const v = N(x, 'round'); if (n === null) return half(v); const k = 10 ** N(n), r = Number(this.fixed(Math.abs(v), clamp(N(n), 0, 20))) * (v < 0 ? -1 : 1); return x instanceof F ? new F(N(n) >= 0 ? r : half(v * k) / k) : v; }),
      sorted: f('sorted', 'x, key=None, reverse=False', (x: unknown, key: unknown, back: unknown) => this.order([...this.iter(x)], key, back, (r) => r)), reversed: f('reversed', 'x', (x: unknown) => [...this.iter(x)].reverse()),
      enumerate: f('enumerate', 'x, start=0', (x: unknown, s: unknown) => [...this.iter(x)].map((v, i) => tup(i + N(s), v))), zip: f('zip', '*lists', (l: unknown[]) => { const v = l.map((x) => [...this.iter(x)]); return Array.from({ length: v.length ? Math.min(...v.map((x) => x.length)) : 0 }, (_, i) => tup(...v.map((x) => x[i]))); }),
      any: f('any', 'x', (x: unknown) => [...this.iter(x)].some((q) => this.t(q))), all: f('all', 'x', (x: unknown) => [...this.iter(x)].every((q) => this.t(q))), chr: f('chr', 'x', (x: unknown) => String.fromCodePoint(N(x))), ord: f('ord', 'x', (x: unknown) => S(x).codePointAt(0) ?? 0),
      hex: f('hex', 'x', (x: unknown) => `0x${N(x).toString(16)}`), bin: f('bin', 'x', (x: unknown) => `0b${N(x).toString(2)}`), divmod: f('divmod', 'a, b', (a: unknown, b: unknown) => tup(this.op('//', a, b), this.op('%', a, b))), pow: f('pow', 'a, b', (a: unknown, b: unknown) => this.op('**', a, b)),
      ...Object.fromEntries(TROUBLE.map((k) => [k, f(k, 'text=\'\'', (say: unknown) => new Thing(k, { args: { get: () => tup(say) } }))])),
    };
    all.print = f('print', '*args, sep=\' \', end=None, flush=False', (a: unknown[], sep: unknown, end: unknown) => m.serial.print(a.map(S).join(S(sep)) + (end === null ? '\n' : S(end))));
    return all;
  }
  private *ask(prompt: string): Wait<unknown> { const { serial } = this.m; if (prompt) yield* serial.print(prompt); let s = ''; for (;;) { const c = serial.read(); if (c === 10) { yield* serial.print(`${s}\n`); return s; } if (c >= 0) s += String.fromCharCode(c); else yield* this.m.delay(10); } }

  // Modules -----------------------------------------------------------------------------
  /** Hands out a module, made on first use. `import RPi.GPIO` without a name gives the package. */
  mod(path: string): Module {
    let q = this.mods.get(path);
    if (q) return q;
    const has = path in NAMES ? this.make(path) : Object.fromEntries([...new Set(Object.keys(NAMES).filter((k) => k.startsWith(`${path}.`)).map((k) => k.slice(path.length + 1).split('.')[0]))].map((k) => [k, this.mod(`${path}.${k}`)]));
    this.mods.set(path, (q = new Module(path, has)));
    return q;
  }
  from(path: string, name: string): unknown { return this.attr(this.mod(path), name); }
  private make(path: string): Record<string, unknown> {
    const { m } = this, f = (name: string, spec: string, run: Run) => new Native(name, spec, run), N = (x: unknown, w = '') => this.n(x, w), S = (x: unknown) => this.str(x), fl = (v: number) => new F(v);
    const now = () => new Date((this.began + m.us / 1e6) * 1000), two = (v: number) => String(v).padStart(2, '0');
    const stamp = (d: Date, s: string) => s.replace(/%([YmdHMSyIpBbAajfj%])/g, (_, k: string) => ({ Y: String(d.getFullYear()), y: two(d.getFullYear() % 100), m: two(d.getMonth() + 1), d: two(d.getDate()), H: two(d.getHours()), I: two(d.getHours() % 12 || 12), M: two(d.getMinutes()), S: two(d.getSeconds()), p: d.getHours() < 12 ? 'AM' : 'PM', B: d.toLocaleString('en', { month: 'long' }), b: d.toLocaleString('en', { month: 'short' }), A: d.toLocaleString('en', { weekday: 'long' }), a: d.toLocaleString('en', { weekday: 'short' }), f: String(d.getMilliseconds() * 1000).padStart(6, '0'), j: '001', '%': '%' })[k] ?? k);
    switch (path) {
      case 'time': return {
        sleep: f('sleep', 'seconds', (s: unknown) => { const v = N(s, 'sleep'); if (v < 0) this.raise('ValueError', 'sleep length must be non-negative'); return m.delay(v * 1000); }),
        time: f('time', '', () => fl(this.began + m.us / 1e6)), monotonic: f('monotonic', '', () => fl(m.us / 1e6)), perf_counter: f('perf_counter', '', () => fl(m.us / 1e6)), strftime: f('strftime', 'format', (s: unknown) => stamp(now(), S(s))), ctime: f('ctime', '', () => stamp(now(), '%a %b %d %H:%M:%S %Y')),
      };
      case 'datetime': return { datetime: new Thing('datetime', { now: f('now', '', () => { const d = now(), of = (v: number): Member => ({ get: () => v }); return new Thing('datetime', { year: of(d.getFullYear()), month: of(d.getMonth() + 1), day: of(d.getDate()), hour: of(d.getHours()), minute: of(d.getMinutes()), second: of(d.getSeconds()), weekday: f('weekday', '', () => (d.getDay() + 6) % 7), strftime: f('strftime', 'format', (s: unknown) => stamp(d, S(s))), isoformat: f('isoformat', '', () => stamp(d, '%Y-%m-%d %H:%M:%S')) }); }) }) };
      case 'math': {
        const one = (name: string, g: (x: number) => number) => [name, f(name, 'x', (x: unknown) => { const v = g(N(x, name)); if (Number.isNaN(v) && !Number.isNaN(N(x))) this.raise('ValueError', 'math domain error'); return fl(v); })] as const;
        return { pi: fl(Math.PI), e: fl(Math.E), tau: fl(Math.PI * 2), inf: fl(Infinity), ...Object.fromEntries([one('sin', Math.sin), one('cos', Math.cos), one('tan', Math.tan), one('asin', Math.asin), one('acos', Math.acos), one('atan', Math.atan), one('sqrt', Math.sqrt), one('exp', Math.exp), one('log10', Math.log10), one('log2', Math.log2), one('fabs', Math.abs), one('degrees', (x) => (x * 180) / Math.PI), one('radians', (x) => (x * Math.PI) / 180)]),
          log: f('log', 'x, base=None', (x: unknown, b: unknown) => { const v = N(x, 'log'); if (v <= 0) this.raise('ValueError', 'math domain error'); return fl(Math.log(v) / (b === null ? 1 : Math.log(N(b)))); }), atan2: f('atan2', 'y, x', (y: unknown, x: unknown) => fl(Math.atan2(N(y), N(x)))), hypot: f('hypot', 'x, y', (x: unknown, y: unknown) => fl(Math.hypot(N(x), N(y)))), pow: f('pow', 'x, y', (x: unknown, y: unknown) => fl(N(x) ** N(y))),
          floor: f('floor', 'x', (x: unknown) => Math.floor(N(x))), ceil: f('ceil', 'x', (x: unknown) => Math.ceil(N(x))), trunc: f('trunc', 'x', (x: unknown) => Math.trunc(N(x))), isnan: f('isnan', 'x', (x: unknown) => Number.isNaN(N(x))) };
      }
      case 'random': {
        const roll = () => m.random(0, 1e6) / 1e6, pickOne = (x: unknown) => { const l = [...this.iter(x)]; return l.length ? l[Math.floor(roll() * l.length)] : this.raise('IndexError', 'Cannot choose from an empty sequence'); }, mix = (l: unknown[]) => { for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(roll() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };
        return { random: f('random', '', () => fl(roll())), randint: f('randint', 'a, b', (a: unknown, b: unknown) => N(a) + Math.floor(roll() * (N(b) - N(a) + 1))), randrange: f('randrange', 'a, b=None', (a: unknown, b: unknown) => (b === null ? Math.floor(roll() * N(a)) : N(a) + Math.floor(roll() * (N(b) - N(a))))), uniform: f('uniform', 'a, b', (a: unknown, b: unknown) => fl(N(a) + roll() * (N(b) - N(a)))), choice: f('choice', 'x', pickOne), shuffle: f('shuffle', 'x', (x: unknown) => { mix(x as unknown[]); }), sample: f('sample', 'x, k', (x: unknown, k: unknown) => mix([...this.iter(x)]).slice(0, N(k))), seed: f('seed', 'x=None', (x: unknown) => { m.randomSeed(x === null ? 1 : N(x)); }) };
      }
      case 'signal': return { pause: f('pause', '', () => this.forever()) };
      case 'board': return { ...Object.fromEntries(Array.from({ length: 28 }, (_, i) => [`D${i}`, i])), SDA: 2, SCL: 3, I2C: f('I2C', '', () => new Thing('I2C', {})) };
      case 'busio': return { I2C: f('I2C', 'scl, sda, frequency=100000', () => new Thing('I2C', {})) };
      case 'gpiozero': return this.zero();
      case 'RPi.GPIO': return this.gpio();
      case 'neopixel': return { GRB: 'GRB', RGB: 'RGB', NeoPixel: f('NeoPixel', 'pin, n, brightness=1.0, auto_write=True, pixel_order=None', (p: unknown, n: unknown, b: unknown, auto: unknown) => {
        const pin = this.pin(p), px = Array<number>(clamp(N(n), 1, 300)).fill(0);
        if (![10, 12, 18, 21].includes(pin)) this.fail('pyNeo');
        let level = N(b), live = this.t(auto);
        const show = () => { m.us += 30 * px.length; m.rgb[pin] = px.map((c) => [16, 8, 0].reduce((t, s) => t | (Math.round(((c >> s) & 255) * level) << s), 0)); }, hue = (c: unknown) => { if (!Array.isArray(c)) return N(c, 'NeoPixel'); const [r, g, q] = this.unpack(c, 3).map((x) => clamp(Math.trunc(N(x)), 0, 255)); return (r << 16) | (g << 8) | q; };
        return new Thing('NeoPixel', { show: f('show', '', show), fill: f('fill', 'color', (c: unknown) => { px.fill(hue(c)); if (live) show(); }), brightness: { get: () => fl(level), set: (v) => { level = clamp(N(v), 0, 1); if (live) show(); } }, auto_write: { get: () => live, set: (v) => { live = this.t(v); } }, n: { get: () => px.length } }, () => px.map((c) => tup(c >> 16, (c >> 8) & 255, c & 255)), (i, v) => { px[i] = hue(v); if (live) show(); });
      }) };
      case 'adafruit_dht': return Object.fromEntries([['DHT11', 11], ['DHT22', 22]].map(([name, kind]) => [name, f(name as string, 'pin, use_pulseio=True', (p: unknown) => {
        const pin = this.pin(p), read = (k: string) => { const { inputs: q } = m; if (q[`dk${pin}`] !== kind) this.raise('RuntimeError', 'DHT sensor not found, check wiring'); m.us += 5000; const v = q[`${k}${pin}`]; return kind === 11 ? Math.round(v) : fl(Math.round(v * 10) / 10); };
        return new Thing(name as string, { temperature: { get: () => read('dt') }, humidity: { get: () => read('dh') }, exit: f('exit', '', () => null) });
      })]));
      case 'RPLCD.i2c': return { CharLCD: f('CharLCD', 'i2c_expander=\'PCF8574\', address=39, port=1, cols=20, rows=4, dotsize=8, charmap=\'A02\', auto_linebreaks=True, backlight_enabled=True', (_chip: unknown, address: unknown, _port: unknown, cols: unknown, rows: unknown) => {
        const l = m.make('LiquidCrystal_I2C', [N(address), N(cols), N(rows)]) as { init(): void; backlight(): void; noBacklight(): void; print(s: string): void; clear(): void; home(): void; setCursor(x: number, y: number): void };
        if (!m.ack(N(address))) this.raise('OSError', '[Errno 121] Remote I/O error');
        let at: [number, number] = [0, 0], lit = true;
        l.init(); l.backlight();
        const say = (s: string) => { for (const c of s) { if (c === '\n') at = [Math.min(N(rows) - 1, at[0] + 1), at[1]]; else if (c === '\r') at = [at[0], 0]; else { l.setCursor(at[1], at[0]); l.print(c); at = at[1] + 1 >= N(cols) ? [(at[0] + 1) % N(rows), 0] : [at[0], at[1] + 1]; } } };
        return new Thing('CharLCD', { write_string: f('write_string', 'text', (s: unknown) => { say(S(s)); }), clear: f('clear', '', () => { l.clear(); at = [0, 0]; }), cr: f('cr', '', () => say('\r')), lf: f('lf', '', () => say('\n')), crlf: f('crlf', '', () => say('\r\n')), home: f('home', '', () => { at = [0, 0]; }), close: f('close', 'clear=False', (c: unknown) => { if (this.t(c)) l.clear(); }), cursor_pos: { get: () => tup(...at), set: (v) => { const [r, c] = this.unpack(v, 2).map((x) => N(x)); if (r < 0 || c < 0 || r >= N(rows) || c >= N(cols)) this.raise('ValueError', 'Cursor position outside of the display'); at = [r, c]; } }, backlight_enabled: { get: () => lit, set: (v) => { lit = this.t(v); if (lit) l.backlight(); else l.noBacklight(); } } });
      }) };
      case 'w1thermsensor': return { W1ThermSensor: f('W1ThermSensor', '', () => { const read = () => m.inputs.ow4; if (read() === undefined) this.raise('RuntimeError', 'No W1 thermometer sensor found on GPIO4'); return new Thing('W1ThermSensor', { get_temperature: f('get_temperature', '', () => this.after(750, () => (read() === undefined ? this.raise('RuntimeError', 'Sensor not ready') : fl(Math.round(read() * 16) / 16)))) }); }) };
      case 'mpu6050': return { mpu6050: f('mpu6050', 'address=104', (a: unknown) => { if (!m.ack(N(a))) this.raise('OSError', '[Errno 121] Remote I/O error'); const three = (k: string, d: number[], s: number) => this.dict(['x', 'y', 'z'].map((x, i) => [x, fl(((m.inputs[k + x] ?? d[i]) + m.noise() * 0.004) * s)])); return new Thing('mpu6050', { get_accel_data: f('get_accel_data', 'g=False', (g: unknown) => three('a', [0, 0, 1], this.t(g) ? 1 : 9.80665)), get_gyro_data: f('get_gyro_data', '', () => three('g', [0, 0, 0], 1)), get_temp: f('get_temp', '', () => fl(28.5)) }); }) };
      case 'mfrc522': return { SimpleMFRC522: f('SimpleMFRC522', '', () => {
        const seen = () => (m.inputs.ss === 8 ? (m.inputs.card ?? 0) : 0), id = (c: number) => [0, 635209179675, 197383168390][c];
        const wait = function* (this: Py): Wait<unknown> { while (!seen()) yield* m.delay(100); return tup(id(seen()), ''); }.bind(this);
        return new Thing('SimpleMFRC522', { read: f('read', '', wait), read_id: f('read_id', '', function* () { return ((yield* wait()) as Tup)[0]; }), read_no_block: f('read_no_block', '', () => { m.us += 25000; return seen() ? tup(id(seen()), '') : tup(null, null); }) });
      }) };
      case 'adafruit_vl53l0x': case 'adafruit_bmp280': case 'adafruit_bh1750': case 'adafruit_mlx90614': case 'adafruit_tcs34725': case 'adafruit_ina219': {
        const [name, home, lib, has] = ON_BUS[path], word = path === 'adafruit_ina219' ? 'addr' : 'address';
        return { [name]: f(name, `i2c, ${word}=${home}`, (_bus: unknown, a: unknown) => {
          if (!m.ack(N(a))) this.raise('ValueError', `No I2C device at address: 0x${N(a).toString(16)}`);
          const o = m.make(lib, []) as Record<string, (...x: unknown[]) => unknown>;
          o.begin?.(...(path === 'adafruit_bh1750' ? [0, N(a)] : [N(a)]));
          const ask = (way: Look): unknown => { const v = way(o); return Array.isArray(v) ? tup(...v) : fl(v as number); };
          return new Thing(name, Object.fromEntries(Object.entries(has).map(([k, way]) => [k, { get: () => ask(way) }])));
        }) };
      }
      case 'tm1637': return { TM1637: f('TM1637', 'clk, dio, brightness=7', (c: unknown, d: unknown) => {
        const o = m.make('TM1637Display', [this.pin(c), this.pin(d)]) as { setBrightness(n: number, on?: number): void; showNumberDec(v: number): void; showNumberDecEx(v: number, dots: number, zeros: number): void; setSegments(s: number[]): void };
        o.setBrightness(7);
        return new Thing('TM1637', {
          number: f('number', 'num', (v: unknown) => o.showNumberDec(clamp(this.whole(v, 'number'), -999, 9999))), numbers: f('numbers', 'num1, num2, colon=True', (a: unknown, b: unknown, k: unknown) => o.showNumberDecEx(clamp(this.whole(a, 'numbers'), 0, 99) * 100 + clamp(this.whole(b, 'numbers'), 0, 99), this.t(k) ? 0x40 : 0, 1)),
          show: f('show', 'string, colon=False', (s: unknown) => o.setSegments(S(s).slice(0, 4).padEnd(4).split('').map((x) => [...(BARS[x.toUpperCase()] ?? '')].reduce((t, y) => t | (1 << (y.charCodeAt(0) - 97)), 0)))), brightness: f('brightness', 'val=None', (v: unknown) => { if (v !== null) o.setBrightness(N(v)); return 7; }),
        });
      }) };
      case 'luma.core.interface.serial': return { i2c: f('i2c', 'port=1, address=60', (_p: unknown, a: unknown) => new Thing('i2c', { address: { get: () => N(a) } })) };
      case 'luma.oled.device': return { ssd1306: f('ssd1306', 'serial_interface, width=128, height=64, rotate=0', (s: unknown) => { const a = N((s as Thing).has.address instanceof Native ? 60 : ((s as Thing).has.address as Member).get!()), o = m.make('Adafruit_SSD1306', []) as { begin(v: number, a: number): number; clearDisplay(): void; display(): void }; if (!o.begin(2, a)) this.raise('OSError', '[Errno 121] Remote I/O error'); o.clearDisplay(); return new Thing('ssd1306', { width: { get: () => 128 }, height: { get: () => 64 }, bounding_box: { get: () => tup(0, 0, 127, 63) }, clear: f('clear', '', () => { o.clearDisplay(); o.display(); }), _screen: { get: () => o as unknown } }); }) };
      case 'luma.core.render': return { canvas: f('canvas', 'device', (d: unknown) => this.canvas(d)) };
      default: return {};
    }
  }
  /** Drawing on an OLED between `with` and the end of its block. */
  private canvas(d: unknown): Thing {
    const o = ((d as Thing).has._screen as Member).get!() as Record<'clearDisplay' | 'display', () => void> & Record<string, (...a: (number | string)[]) => void>, f = (name: string, spec: string, run: Run) => new Native(name, spec, run), N = (x: unknown) => this.n(x), on = (c: unknown) => (c === null || c === 'black' || c === 0 ? 0 : 1);
    const box = (v: unknown) => { const l = [...this.iter(v)], q = (Array.isArray(l[0]) ? l.flat() : l).map(N); return q; };
    const draw = new Thing('ImageDraw', {
      text: f('text', 'xy, text, fill=\'white\', font=None', (xy: unknown, t: unknown, c: unknown) => { const [x, y] = box(xy); o.setTextColor(on(c)); o.setTextSize(1); let row = y; for (const s of this.str(t).split('\n')) { o.setCursor(x, row); o.print(s); row += 10; } }),
      rectangle: f('rectangle', 'xy, outline=None, fill=None', (xy: unknown, l: unknown, c: unknown) => { const [a, b, p, q] = box(xy); if (c !== null) o.fillRect(a, b, p - a + 1, q - b + 1, on(c)); if (l !== null) o.drawRect(a, b, p - a + 1, q - b + 1, on(l)); }),
      line: f('line', 'xy, fill=\'white\', width=1', (xy: unknown, c: unknown) => { const v = box(xy); for (let i = 0; i + 3 < v.length; i += 2) o.drawLine(v[i], v[i + 1], v[i + 2], v[i + 3], on(c)); }),
      ellipse: f('ellipse', 'xy, outline=None, fill=None', (xy: unknown, l: unknown, c: unknown) => { const [a, b, p, q] = box(xy), r = Math.min(p - a, q - b) / 2; if (c !== null) o.fillCircle((a + p) / 2, (b + q) / 2, r, on(c)); if (l !== null) o.drawCircle((a + p) / 2, (b + q) / 2, r, on(l)); }),
      point: f('point', 'xy, fill=\'white\'', (xy: unknown, c: unknown) => { const [x, y] = box(xy); o.drawPixel(x, y, on(c)); }),
    });
    return new Thing('canvas', { __enter__: f('__enter__', '', () => { o.clearDisplay(); return draw; }), __exit__: f('__exit__', '', () => { o.display(); }) });
  }
  private *forever(): Wait { for (;;) yield* this.m.delay(1000); }
  private *after<T>(ms: number, get: () => T): Wait<T> { yield* this.m.delay(ms); return get(); }

  // Pins ------------------------------------------------------------------------------------
  /** A pin as gpiozero takes it: 17, "GPIO17" or "BOARD11". */
  private pin(x: unknown, claim = true): number {
    const s = typeof x === 'string' ? /^(GPIO|BCM|BOARD)?(\d+)$/i.exec(x.trim()) : null, n = s ? Number(s[2]) : typeof x === 'string' ? -1 : this.whole(x, 'pin'), g = s?.[1]?.toUpperCase() === 'BOARD' ? (HEADER[n] ?? -1) : n, { chip } = this.m;
    if (!chip.ok(g, true)) this.fail('pyPin', { x: typeof x === 'string' ? x : n });
    if (claim) { if (this.used.has(g)) this.fail('pyUsed', { x: g }); this.used.add(g); }
    return g;
  }
  private drive(p: number, v: number, hz = 100) { const { m } = this; if (v <= 0 || v >= 1) { if (m.pins[p]?.m !== 1) m.pinMode(p, 1); m.digitalWrite(p, v >= 1 ? 1 : 0); } else m.wave(p, v, hz); }
  /** Calls something on every change of a pin. gpiozero does this from a thread of its own, here the clock does it between two steps. */
  private listen(p: number, edge: number, run: (v: number) => Wait<unknown>) {
    const { m } = this, l = this.ears.get(p) ?? [];
    l.push({ edge, run });
    this.ears.set(p, l);
    m.attachInterrupt(p, function* () { const v = m.digitalRead(p); for (const q of l) if (q.edge === 1 || (q.edge === 3) === (v === 1)) yield* q.run(v); }, 1);
  }
  /** `led.on` as a callback takes nothing, a function of your own may ask for the device. */
  private *poke(f: unknown, self: unknown): Wait<unknown> { if (f === null) return; const wants = f instanceof Fn && f.params.some((p) => p.init === undefined); yield* this.call(f, wants ? [self] : []); }

  private zero(): Record<string, unknown> {
    const { m } = this, f = (name: string, spec: string, run: Run) => new Native(name, spec, run), N = (x: unknown, w = '') => this.n(x, w), fl = (v: number) => new F(v);
    const poke = (g: unknown, self: unknown) => this.poke(g, self), truth = (x: unknown) => this.t(x);
    const share = (x: unknown, name: string, lo = 0) => { const v = N(x, name); if (v < lo || v > 1) this.fail('pyBetween', { x: name, a: lo, b: 1 }); return v; };
    /** On for a while, off for a while, with a slide in between when there is time for one. `set` gets 0 to 1. */
    const cycle = (key: unknown, set: (v: number) => void, on: unknown, off: unknown, up: unknown, down: unknown, n: unknown, back: unknown): unknown => {
      m.cancel(key);
      const [a, b, i, o] = [on, off, up, down].map((x) => Math.max(0, N(x)) * 1000), ramp = (from: number, to: number, ms: number): [number, number][] => { const k = Math.max(1, Math.round(ms / 25)); return ms ? Array.from({ length: k }, (_, j) => [from + ((to - from) * (j + 1)) / k, ms / k]) : []; };
      const plan = [...ramp(0, 1, i), [1, a], ...ramp(1, 0, o), [0, b]].filter((q) => q[1] > 0) as [number, number][];
      let step = 0, left = n === null ? Infinity : N(n) * plan.length;
      const next = (): number | null => { if (left-- <= 0 || !plan.length) { set(0); return null; } const [v, ms] = plan[step++ % plan.length]; set(v); return ms; };
      if (this.t(back)) { m.every(key, next); return null; }
      return (function* (): Wait { for (;;) { const ms = next(); if (ms === null) return; yield* m.delay(ms); } })();
    };
    /** Anything that can be on, off, or in between, with the blinking all of them share. */
    const lamp = (type: string, set: (v: number) => void, get: () => number, dim: boolean, more: Record<string, Member | Native> = {}, items?: () => unknown[]): Thing => {
      const put = (v: number) => { m.cancel(set); set(v); };
      const shine = (on: unknown, off: unknown, up: unknown, down: unknown, n: unknown, back: unknown) => cycle(set, set, on, off, up, down, n, back);
      return new Thing(type, {
        on: f('on', '', () => put(1)), off: f('off', '', () => put(0)), toggle: f('toggle', '', () => put(get() > 0 ? 0 : 1)), value: { get: () => (dim ? fl(get()) : get() > 0 ? 1 : 0), set: (v) => put(dim ? share(v, 'value') : this.t(v) ? 1 : 0) }, is_active: { get: () => get() > 0 }, is_lit: { get: () => get() > 0 },
        blink: dim ? f('blink', 'on_time=1, off_time=1, fade_in_time=0, fade_out_time=0, n=None, background=True', shine) : f('blink', 'on_time=1, off_time=1, n=None, background=True', (a: unknown, b: unknown, n: unknown, k: unknown) => shine(a, b, 0, 0, n, k)),
        ...(dim ? { pulse: f('pulse', 'fade_in_time=1, fade_out_time=1, n=None, background=True', (a: unknown, b: unknown, n: unknown, k: unknown) => shine(0, 0, a, b, n, k)) } : {}), close: f('close', '', () => put(0)), ...more,
      }, items);
    };
    const wire = (p: number, high: unknown, first: unknown, hz = 100) => { let v = this.t(first) ? (typeof first === 'boolean' ? 1 : N(first)) : 0; const up = this.t(high), set = (x: number) => { v = x; this.drive(p, up ? x : 1 - x, hz); }; set(v); return { set, get: () => v }; };
    const plain = (type: string, more?: (o: { set: (v: number) => void }) => Record<string, Member | Native>) => f(type, 'pin, active_high=True, initial_value=False', (p: unknown, h: unknown, i: unknown) => { const o = wire(this.pin(p), h, i); return lamp(type, o.set, o.get, false, more?.(o)); });
    const soft = (type: string) => f(type, 'pin, active_high=True, initial_value=0, frequency=100', (p: unknown, h: unknown, i: unknown, hz: unknown) => { const o = wire(this.pin(p), h, i, N(hz)); return lamp(type, o.set, o.get, true); });
    /** Anything that is active or not, with words of its own for the two. */
    const sensor = (type: string, p: number, pull: boolean | null, low: boolean, [yes, up, down, wait, rest]: readonly string[], more: Record<string, Member | Native> = {}, held: { ms: number; beat: Beat } | null = null): Thing => {
      m.pinMode(p, pull === true ? 2 : pull === false ? 4 : 0);
      const on = () => (m.digitalRead(p) === 1) !== low, call: Record<string, unknown> = { up: null, down: null };
      const until = (want: boolean) => function* (this: Py, limit: unknown): Wait<unknown> { const end = limit === null ? Infinity : m.us + N(limit) * 1e6; while (on() !== want) { if (m.us >= end) return false; yield* m.delay(5); } return true; }.bind(this);
      const self: Thing = new Thing(type, { [yes]: { get: on }, is_active: { get: on }, value: { get: () => (on() ? 1 : 0) }, [up]: { get: () => call.up, set: (v) => { call.up = v; } }, [down]: { get: () => call.down, set: (v) => { call.down = v; } }, [wait]: f(wait, 'timeout=None', until(true)), [rest]: f(rest, 'timeout=None', until(false)), close: f('close', '', () => null), ...more });
      this.listen(p, 1, (v) => { const yes = (v === 1) !== low; if (held) { m.cancel(self); if (yes) m.every(self, held.beat, held.ms); } return this.poke(yes ? call.up : call.down, self); });
      return self;
    };
    const horn = (type: string, spec: string, lo: number, hi: number) => f(type, spec, (p: unknown, first: unknown, a: unknown, b: unknown, c: unknown, d: unknown) => {
      const pin = this.pin(p), angular = type === 'AngularServo', [least, most] = angular ? [N(a), N(b)] : [-1, 1], [w0, w1] = angular ? [N(c), N(d)] : [N(a), N(b)];
      let v: number | null = null;
      const put = (x: number | null) => { if (x !== null && (x < least || x > most)) this.fail('pyBetween', { x: angular ? 'angle' : 'value', a: least, b: most }); v = x; if (x === null) { m.wave(pin, 0, 0); delete m.servo[pin]; return; } const us = (w0 + ((x - least) / (most - least)) * (w1 - w0)) * 1e6; m.mode(pin, 1); m.servo[pin] = clamp(((us - 500) / 1900) * 180, 0, 180); m.wave(pin, us / 20000, 50); };
      put(first === null ? null : N(first));
      void lo; void hi;
      return new Thing(type, { min: f('min', '', () => put(least)), mid: f('mid', '', () => put((least + most) / 2)), max: f('max', '', () => put(most)), detach: f('detach', '', () => put(null)), [angular ? 'angle' : 'value']: { get: () => (v === null ? null : fl(v)), set: (x) => put(x === null ? null : N(x)) }, close: f('close', '', () => put(null)) });
    });
    const motor = (a: unknown, b: unknown, e: unknown, pwm: unknown): Thing => {
      const [x, y] = [this.pin(a), this.pin(b)], en = e === null ? null : this.pin(e);
      let v = 0;
      const put = (s: number) => { v = s; const q = Math.abs(s), d = this.t(pwm) ? q : q > 0 ? 1 : 0; this.drive(x, s > 0 ? d : 0); this.drive(y, s < 0 ? d : 0); if (en !== null) this.drive(en, 1); };
      put(0);
      return new Thing('Motor', { forward: f('forward', 'speed=1', (s: unknown) => put(share(s, 'speed'))), backward: f('backward', 'speed=1', (s: unknown) => put(-share(s, 'speed'))), stop: f('stop', '', () => put(0)), reverse: f('reverse', '', () => put(-v)), value: { get: () => fl(v), set: (s) => put(share(s, 'value', -1)) }, is_active: { get: () => v !== 0 } });
    };
    const run = (t: unknown, k: string, s: unknown) => { ((t as Thing).has[k] as Native).run(s as never); }, side = (x: unknown): Thing => (x instanceof Thing ? x : motor(...(this.unpack(x, 2) as [unknown, unknown]), null, true)), led = (p: unknown, dim: boolean) => { const o = wire(this.pin(p), true, false); return lamp(dim ? 'PWMLED' : 'LED', o.set, o.get, dim); };
    const row = (type: string, pins: unknown[], pwm: unknown, more: (l: Thing[]) => Record<string, Member | Native>) => { const l = pins.map((p) => led(p, this.t(pwm))), all = (k: string) => () => l.forEach((x) => run(x, k, undefined)); return new Thing(type, { on: f('on', '', all('on')), off: f('off', '', all('off')), toggle: f('toggle', '', all('toggle')), blink: f('blink', 'on_time=1, off_time=1, n=None, background=True', (...a: never[]) => { l.forEach((x) => { (x.has.blink as Native).run(...a); }); }), leds: { get: () => tup(...l) }, ...more(l) }, () => l); };
    const val = (x: Thing) => (x.has.value as Member), together = (l: Thing[]): Member => ({ get: () => tup(...l.map((x) => val(x).get!())), set: (v) => { this.unpack(v, l.length).forEach((x, i) => val(l[i]).set!(x)); } });
    return {
      LED: plain('LED'), DigitalOutputDevice: plain('DigitalOutputDevice'), OutputDevice: plain('OutputDevice'), PWMLED: soft('PWMLED'), PWMOutputDevice: soft('PWMOutputDevice'),
      Buzzer: f('Buzzer', 'pin, active_high=True, initial_value=False', (p: unknown, h: unknown, i: unknown) => { const o = wire(this.pin(p), h, i), t = lamp('Buzzer', o.set, o.get, false); t.has.beep = t.has.blink; return t; }),
      TonalBuzzer: f('TonalBuzzer', 'pin, initial_value=None, mid_tone=\'A4\', octaves=1', (p: unknown, _first: unknown, mid: unknown, oct: unknown) => { const pin = this.pin(p); let hz = 0; const tone = (x: unknown) => { const q = typeof x === 'string' ? /^([A-G])(#?)(\d)$/.exec(x) : null; return q ? 440 * 2 ** ((NOTES[q[1]] + (q[2] ? 1 : 0)) / 12 + Number(q[3]) - 4) : typeof x === 'string' ? this.fail('pyValue', { x, t: L('nada', 'a tone') }) : N(x); }, middle = tone(mid), play = (x: unknown) => { hz = x === null ? 0 : tone(x); if (hz && Math.abs(Math.log2(hz / middle)) > N(oct) + 1e-6) this.fail('pyBetween', { x: 'tone', a: `${Math.round(middle / 2 ** N(oct))} Hz`, b: `${Math.round(middle * 2 ** N(oct))} Hz` }); if (hz) m.wave(pin, 0.5, hz); else this.drive(pin, 0); }; play(null); return new Thing('TonalBuzzer', { play: f('play', 'tone', play), stop: f('stop', '', () => play(null)), is_active: { get: () => hz > 0 } }); }),
      RGBLED: f('RGBLED', 'red, green, blue, active_high=True, initial_value=(), pwm=True', (r: unknown, g: unknown, b: unknown, h: unknown) => {
        const l = [r, g, b].map((p) => wire(this.pin(p), h, false)), put = (v: unknown) => { m.cancel(l); const q = this.unpack(v, 3).map((x) => share(x, 'color')); q.forEach((x, i) => l[i].set(x)); }, get = () => tup(...l.map((x) => fl(x.get()))), all = (v: number) => () => put(tup(v, v, v)), color: Member = { get, set: put };
        const mix = (x: unknown, y: unknown, ...how: [unknown, unknown, unknown, unknown, unknown, unknown]) => { const [p, q] = [x ?? tup(1, 1, 1), y ?? tup(0, 0, 0)].map((v) => this.unpack(v, 3).map((z) => share(z, 'color'))); return cycle(l, (v) => l.forEach((z, k) => z.set(q[k] + (p[k] - q[k]) * v)), ...how); };
        return new Thing('RGBLED', { on: f('on', '', all(1)), off: f('off', '', all(0)), toggle: f('toggle', '', () => put(tup(...l.map((x) => fl(1 - x.get()))))), color, value: color, is_lit: { get: () => l.some((x) => x.get() > 0) }, blink: f('blink', 'on_time=1, off_time=1, fade_in_time=0, fade_out_time=0, on_color=None, off_color=None, n=None, background=True', (a: unknown, c: unknown, i: unknown, o: unknown, x: unknown, y: unknown, n: unknown, back: unknown) => mix(x, y, a, c, i, o, n, back)), pulse: f('pulse', 'fade_in_time=1, fade_out_time=1, on_color=None, off_color=None, n=None, background=True', (i: unknown, o: unknown, x: unknown, y: unknown, n: unknown, back: unknown) => mix(x, y, 0, 0, i, o, n, back)) });
      }),
      LEDBoard: f('LEDBoard', '*pins, pwm=False', (pins: unknown[], pwm: unknown) => row('LEDBoard', pins, pwm, (l) => ({ value: together(l) }))),
      LEDBarGraph: f('LEDBarGraph', '*pins, pwm=False, initial_value=0', (pins: unknown[], pwm: unknown) => { let v = 0; return row('LEDBarGraph', pins, pwm, (l) => ({ value: { get: () => fl(v), set: (x) => { v = share(x, 'value', -1); const lit = Math.abs(v) * l.length; l.forEach((q, i) => { const k = v < 0 ? l.length - 1 - i : i, a = clamp(lit - k, 0, 1); val(q).set!(this.t(pwm) ? fl(a) : a >= 0.999); }); } }, lit_count: { get: () => Math.round(Math.abs(v) * l.length) } })); }),
      LEDCharDisplay: f('LEDCharDisplay', '*pins, dp=None, font=None, pwm=False, active_high=True, initial_value=\' \'', (pins: unknown[], _dp: unknown, _font: unknown, _pwm: unknown, high: unknown, first: unknown) => {
        const l = pins.map((p) => wire(this.pin(p), high, false));
        let now = ' ';
        const put = (v: unknown) => { const c = this.str(v), bars = BARS[c.toUpperCase()]; if (bars === undefined) this.raise('ValueError', `invalid value ${this.repr(v)}`); now = c; l.forEach((q, i) => q.set(bars.includes('abcdefg'[i]) ? 1 : 0)); };
        put(first);
        return new Thing('LEDCharDisplay', { value: { get: () => now, set: put }, on: f('on', '', () => l.forEach((q) => q.set(1))), off: f('off', '', () => put(' ')) });
      }),
      TrafficLights: f('TrafficLights', 'red, amber, green, pwm=False', (r: unknown, a: unknown, g: unknown, pwm: unknown) => row('TrafficLights', [r, a, g], pwm, (l) => ({ value: together(l), red: { get: () => l[0] }, amber: { get: () => l[1] }, yellow: { get: () => l[1] }, green: { get: () => l[2] } }))),
      Button: f('Button', 'pin, pull_up=True, active_state=None, bounce_time=None, hold_time=1, hold_repeat=False', (p: unknown, u: unknown, _a: unknown, _b: unknown, hold: unknown, again: unknown) => {
        // Kept down for a while, a button calls one more function, which is how a shutdown button works.
        const pin = this.pin(p), low = this.t(u), ms = N(hold) * 1000;
        let run: unknown = null, since = 0;
        const b: Thing = sensor('Button', pin, low, low, ['is_pressed', 'when_pressed', 'when_released', 'wait_for_press', 'wait_for_release'], { when_held: { get: () => run, set: (v) => { run = v; } }, is_held: { get: () => since > 0 && (m.digitalRead(pin) === 1) !== low }, hold_time: { get: () => hold } }, { ms, beat: function* () { since = m.us; yield* poke(run, b); return truth(again) ? ms : null; } });
        return b;
      }),
      RotaryEncoder: f('RotaryEncoder', 'a, b, bounce_time=None, max_steps=16, threshold_steps=(), wrap=False', (a: unknown, b: unknown, _t: unknown, most: unknown, _s: unknown, wrap: unknown) => {
        const [x, y] = [this.pin(a), this.pin(b)], top = N(most), call: Record<string, unknown> = { any: null, right: null, left: null }, hook = (k: string): Member => ({ get: () => call[k], set: (v) => { call[k] = v; } });
        let n = 0;
        m.pinMode(x, 2); m.pinMode(y, 2);
        const self: Thing = new Thing('RotaryEncoder', { steps: { get: () => n, set: (v) => { n = N(v); } }, value: { get: () => (top ? fl(n / top) : 0) }, max_steps: { get: () => top }, when_rotated: hook('any'), when_rotated_clockwise: hook('right'), when_rotated_counter_clockwise: hook('left') });
        this.listen(x, 2, function* () { const d = m.digitalRead(y) ? 1 : -1; n += d; if (top && Math.abs(n) > top) n = truth(wrap) ? -Math.sign(n) * top : Math.sign(n) * top; yield* poke(call.any, self); return yield* poke(d > 0 ? call.right : call.left, self); });
        return self;
      }),
      MotionSensor: f('MotionSensor', 'pin, pull_up=False, active_state=None, queue_len=1, sample_rate=10, threshold=0.5', (p: unknown) => sensor('MotionSensor', this.pin(p), false, false, ['motion_detected', 'when_motion', 'when_no_motion', 'wait_for_motion', 'wait_for_no_motion'])),
      InputDevice: f('InputDevice', 'pin, pull_up=False, active_state=None', (p: unknown, u: unknown, a: unknown) => sensor('InputDevice', this.pin(p), u === null ? null : this.t(u), u === null ? !this.t(a) : this.t(u), ['is_active', 'when_activated', 'when_deactivated', 'wait_for_active', 'wait_for_inactive'])),
      DigitalInputDevice: f('DigitalInputDevice', 'pin, pull_up=False, active_state=None, bounce_time=None', (p: unknown, u: unknown, a: unknown) => sensor('DigitalInputDevice', this.pin(p), u === null ? null : this.t(u), u === null ? !this.t(a) : this.t(u), ['is_active', 'when_activated', 'when_deactivated', 'wait_for_active', 'wait_for_inactive'])),
      DistanceSensor: f('DistanceSensor', 'echo, trigger, queue_len=9, max_distance=1, threshold_distance=0.3', (e: unknown, t: unknown, _q: unknown, far: unknown, near: unknown) => {
        const [echo, trig] = [this.pin(e), this.pin(t)], most = N(far), read = () => { const us = m.inputs[`pulse${echo}`]; m.us += 300; return us ? Math.min(most, us / 5830 + m.noise() * 0.001) : most; }, close = () => read() < N(near);
        m.pinMode(echo, 0); m.pinMode(trig, 1);
        const until = (want: boolean) => function* (limit: unknown): Wait<unknown> { const end = limit === null ? Infinity : m.us + N(limit) * 1e6; while (close() !== want) { if (m.us >= end) return false; yield* m.delay(60); } return true; };
        const call: Record<string, unknown> = { near: null, away: null };
        let was = false;
        const hook = (k: string): Member => ({ get: () => call[k], set: (v) => { call[k] = v; m.every(self, function* () { const on = close(); if (on !== was) { was = on; yield* poke(on ? call.near : call.away, self); } return 60; }, 60); } });
        const self: Thing = new Thing('DistanceSensor', { when_in_range: hook('near'), when_out_of_range: hook('away'), distance: { get: () => fl(read()) }, value: { get: () => fl(read() / most) }, in_range: { get: close }, threshold_distance: { get: () => near }, max_distance: { get: () => far }, wait_for_in_range: f('wait_for_in_range', 'timeout=None', until(true)), wait_for_out_of_range: f('wait_for_out_of_range', 'timeout=None', until(false)) });
        return self;
      }),
      Servo: horn('Servo', 'pin, initial_value=0, min_pulse_width=0.001, max_pulse_width=0.002, frame_width=0.02', -1, 1), AngularServo: horn('AngularServo', 'pin, initial_angle=0, min_angle=-90, max_angle=90, min_pulse_width=0.001, max_pulse_width=0.002', -90, 90),
      Motor: f('Motor', 'forward, backward, enable=None, pwm=True', motor),
      Robot: f('Robot', 'left, right', (l: unknown, r: unknown) => { const [a, b] = [side(l), side(r)], go = (x: string, y: string) => (s: unknown) => { run(a, x, s); run(b, y, s); }; return new Thing('Robot', { forward: f('forward', 'speed=1', go('forward', 'forward')), backward: f('backward', 'speed=1', go('backward', 'backward')), left: f('left', 'speed=1', go('backward', 'forward')), right: f('right', 'speed=1', go('forward', 'backward')), stop: f('stop', '', go('stop', 'stop')), left_motor: { get: () => a }, right_motor: { get: () => b } }); }),
      MCP3008: f('MCP3008', 'channel=0, clock_pin=11, mosi_pin=10, miso_pin=9, select_pin=8, max_voltage=3.3, device=0', (c: unknown, k: unknown, o: unknown, i: unknown, s: unknown, v: unknown, d: unknown) => { const ch = N(c); if (ch < 0 || ch > 7) this.fail('pyBetween', { x: 'channel', a: 0, b: 7 }); const key = `mcp${N(k)}.${N(o)}.${N(i)}.${N(d) === 1 ? 7 : N(s)}.${ch}`, raw = () => { m.us += 30; return clamp(Math.round((m.inputs[key] ?? 0) * 1023 + m.noise() * 0.6), 0, 1023); }; return new Thing('MCP3008', { value: { get: () => fl(raw() / 1023) }, raw_value: { get: raw }, voltage: { get: () => fl((raw() / 1023) * N(v)) } }); }),
    };
  }

  private gpio(): Record<string, unknown> {
    const { m } = this, f = (name: string, spec: string, run: Run) => new Native(name, spec, run), N = (x: unknown) => this.n(x), set = new Map<number, 'in' | 'out'>(), hits = new Set<number>();
    let mode = 0;
    const at = (x: unknown): number => { if (!mode) this.fail('pyMode'); const n = this.whole(x, 'GPIO'), g = mode === 10 ? (HEADER[n] ?? -1) : n; return m.chip.ok(g, true) ? g : this.fail('pyPin', { x: n }); };
    const ready = (x: unknown, way?: 'in' | 'out') => { const g = at(x), q = set.get(g); if (!q) this.fail('pySetup', { x: N(x) }); if (way && q !== way) this.fail('pyOutput', { x: N(x) }); return g; }, each = (x: unknown) => (Array.isArray(x) ? x : [x]);
    return {
      BCM: 11, BOARD: 10, OUT: 0, IN: 1, HIGH: 1, LOW: 0, PUD_UP: 22, PUD_DOWN: 21, PUD_OFF: 20, RISING: 31, FALLING: 32, BOTH: 33,
      setmode: f('setmode', 'mode', (x: unknown) => { mode = N(x); if (mode !== 10 && mode !== 11) this.raise('ValueError', 'An invalid mode was passed to setmode()'); }), setwarnings: f('setwarnings', 'on', () => null),
      setup: f('setup', 'pin, direction, pull_up_down=20, initial=None', (p: unknown, way: unknown, pull: unknown, first: unknown) => { for (const x of each(p)) { const g = at(x), out = N(way) === 0; set.set(g, out ? 'out' : 'in'); m.pinMode(g, out ? 1 : N(pull) === 22 ? 2 : N(pull) === 21 ? 4 : 0); if (out && first !== null) m.digitalWrite(g, this.t(first) ? 1 : 0); } }),
      output: f('output', 'pin, value', (p: unknown, v: unknown) => { const l = each(p); l.forEach((x, i) => m.digitalWrite(ready(x, 'out'), this.t(Array.isArray(v) ? v[i] : v) ? 1 : 0)); }), input: f('input', 'pin', (p: unknown) => m.digitalRead(ready(p))),
      PWM: f('PWM', 'pin, frequency', (p: unknown, hz0: unknown) => { const g = ready(p, 'out'); let hz = N(hz0), duty = 0, on = false; const put = () => { if (!on) this.drive(g, 0); else { this.drive(g, duty / 100, hz); if (hz >= 40 && hz <= 60 && duty > 0) m.servo[g] = clamp((((duty / 100) * (1e6 / hz) - 500) / 1900) * 180, 0, 180); } }, share = (d: unknown) => { const v = N(d); if (v < 0 || v > 100) this.fail('pyBetween', { x: 'dutycycle', a: 0, b: 100 }); return v; }; return new Thing('PWM', { start: f('start', 'dutycycle', (d: unknown) => { duty = share(d); on = true; put(); }), ChangeDutyCycle: f('ChangeDutyCycle', 'dutycycle', (d: unknown) => { duty = share(d); put(); }), ChangeFrequency: f('ChangeFrequency', 'frequency', (h: unknown) => { hz = N(h); put(); }), stop: f('stop', '', () => { on = false; put(); }) }); }),
      cleanup: f('cleanup', 'pin=None', (p: unknown) => { for (const g of p === null ? [...set.keys()] : each(p).map(at)) { m.pinMode(g, 0); set.delete(g); } }),
      add_event_detect: f('add_event_detect', 'pin, edge, callback=None, bouncetime=0', (p: unknown, e: unknown, cb: unknown) => { const g = ready(p, 'in'), k = N(e); this.listen(g, k === 31 ? 3 : k === 32 ? 2 : 1, () => { hits.add(g); return cb === null ? this.nothing() : this.call(cb, [N(p)]); }); }), remove_event_detect: f('remove_event_detect', 'pin', (p: unknown) => { const g = at(p); this.ears.delete(g); m.detachInterrupt(g); }), event_detected: f('event_detected', 'pin', (p: unknown) => hits.delete(at(p))),
      wait_for_edge: f('wait_for_edge', 'pin, edge, timeout=None', (p: unknown, e: unknown, limit: unknown) => { const g = ready(p, 'in'), k = N(e); return (function* (): Wait<unknown> { let was = m.digitalRead(g); const end = limit === null ? Infinity : m.us + N(limit) * 1000; while (m.us < end) { yield* m.delay(2); const v = m.digitalRead(g); if (v !== was && (k === 33 || (k === 31) === (v === 1))) return p; was = v; } return null; })(); }),
    };
  }
  private *nothing(): Wait<unknown> { return null; }
  /** Names every module and the built-ins really have, for the test that compares them with the checker's list. */
  names() { return { built: Object.keys(this.built).filter((k) => !TROUBLE.includes(k)).sort(), wanted: [...BUILTINS].sort(), mods: Object.fromEntries(Object.keys(NAMES).map((k) => [k, Object.keys(this.mod(k).has).sort()])) }; }
}
