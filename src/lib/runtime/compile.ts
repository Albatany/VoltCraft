import type { Expr, Func, Program, Stmt, TypeRef } from './ast';
import { CTOR, FIELDS, METHODS, OBJECTS, type ClassName, type Sig, type Ty } from './devices';
import { CHIP, pinCode, type Chip, type ChipId } from '../chips';
import { closest, message, type Board, type Diag, type MsgKey, type Slots } from './diag';
import { G_CONSTS, TRUTHY } from './gadgets';
import { lex, type Tok } from './lexer';
import { CLASS_TYPES, KEYWORDS, parse } from './parser';

export interface Compiled {
  ok: boolean;
  js: string;
  diags: Diag[];
  /** Pins the sketch touches with fixed numbers. */
  pins: number[];
  usesSerial: boolean;
}

const f = (a: string, r: Ty | 'same' = 'void'): Sig & { r: Ty | 'same' } => ({ a, r }) as Sig & { r: Ty };
const w = (a: string, r: Ty = 'void'): Sig => ({ a, r, wait: true });
type FnSig = Omit<Sig, 'r'> & { r: Ty | 'same'; js?: string; only?: readonly ChipId[] };
const ESP32: readonly ChipId[] = ['esp32', 'esp32c'], WIDE: readonly ChipId[] = ['esp32', 'esp32c', 'rp2040', 'stm32'], TUNED: readonly ChipId[] = ['esp8266', 'rp2040'];

/** Free functions. `js` overrides the default `$.name(...)`. */
const FN: Record<string, FnSig> = {
  pinMode: f('pn'), digitalWrite: f('pn'), digitalRead: f('p', 'i16'), analogWrite: f('wn'), analogRead: f('a', 'i16'), analogReference: { ...f('n'), js: 'void ' },
  analogReadResolution: { ...f('n'), only: WIDE }, analogReadMilliVolts: { ...f('a', 'u32'), only: ESP32 }, analogWriteResolution: { ...f('n'), only: [...WIDE, 'esp8266'] }, analogWriteRange: { ...f('n'), only: TUNED }, analogWriteFreq: { ...f('n'), only: TUNED },
  shiftOut: f('ppnn'), shiftIn: f('ppn', 'u8'),
  tone: { ...f('pn?n'), js: '$.tone' }, noTone: f('p'), pulseIn: { ...w('pn?n', 'u32'), js: '$.pulseIn' }, delay: w('n'), delayMicroseconds: w('n'), millis: f('', 'u32'), micros: f('', 'u32'),
  map: f('nnnnn', 'i32'), constrain: { ...f('nnn', 'same'), js: '$.constrain' }, min: { ...f('nn', 'same'), js: 'Math.min' }, max: { ...f('nn', 'same'), js: 'Math.max' },
  abs: { ...f('n', 'same'), js: 'Math.abs' }, sq: { ...f('n', 'same'), js: '$.sq' }, sqrt: { ...f('n', 'f32'), js: 'Math.sqrt' }, pow: { ...f('nn', 'f32'), js: 'Math.pow' },
  exp: { ...f('n', 'f32'), js: 'Math.exp' }, log: { ...f('n', 'f32'), js: 'Math.log' }, log10: { ...f('n', 'f32'), js: 'Math.log10' }, sin: { ...f('n', 'f32'), js: 'Math.sin' },
  cos: { ...f('n', 'f32'), js: 'Math.cos' }, tan: { ...f('n', 'f32'), js: 'Math.tan' }, asin: { ...f('n', 'f32'), js: 'Math.asin' }, acos: { ...f('n', 'f32'), js: 'Math.acos' },
  atan: { ...f('n', 'f32'), js: 'Math.atan' }, atan2: { ...f('nn', 'f32'), js: 'Math.atan2' }, floor: { ...f('n', 'f32'), js: 'Math.floor' }, ceil: { ...f('n', 'f32'), js: 'Math.ceil' },
  round: { ...f('n', 'i32'), js: '$.round' }, fabs: { ...f('n', 'f32'), js: 'Math.abs' }, fmod: { ...f('nn', 'f32'), js: '$.fmod' }, hypot: { ...f('nn', 'f32'), js: 'Math.hypot' },
  radians: { ...f('n', 'f32'), js: '$.rad' }, degrees: { ...f('n', 'f32'), js: '$.deg' }, random: f('n?n', 'i32'), randomSeed: f('n'),
  bit: { ...f('n', 'u32'), js: '$.bit' }, bitRead: { ...f('nn', 'u8'), js: '$.bitRead' }, highByte: { ...f('n', 'u8'), js: '$.highByte' }, lowByte: { ...f('n', 'u8'), js: '$.lowByte' },
  isnan: { ...f('n', 'bool'), js: '$.isnan' }, isDigit: { ...f('n', 'bool'), js: '$.isDigit' }, isAlpha: { ...f('n', 'bool'), js: '$.isAlpha' }, isSpace: { ...f('n', 'bool'), js: '$.isSpace' },
  strlen: { ...f('s', 'u16'), js: '$.strlen' }, strcmp: { ...f('ss', 'i16'), js: '$.strcmp' }, atoi: { ...f('s', 'i16'), js: '$.atoi' }, atof: { ...f('s', 'f32'), js: 'parseFloat' }, F: { ...f('s', 'str'), js: '' },
  touchRead: { ...f('p', 'u32'), only: ESP32 }, ledcAttach: { ...f('pnn', 'bool'), only: ESP32 }, ledcWrite: { ...f('pn'), only: ESP32 },
  rgbLedWrite: { ...f('pnnn'), only: ESP32 }, neopixelWrite: { ...f('pnnn'), js: '$.rgbLedWrite', only: ESP32 },
  digitalPinToInterrupt: { ...f('p', 'i16'), js: '' }, detachInterrupt: f('n'), noInterrupts: { ...f(''), js: 'void 0;' }, interrupts: { ...f(''), js: 'void 0;' }, yield: { ...f(''), js: 'void 0;' },
};
const SPECIAL = ['String', 'sprintf', 'snprintf', 'sizeof', 'attachInterrupt', 'makeKeymap', 'bitSet', 'bitClear', 'bitWrite'];

const STR: Record<string, { a: string; r: Ty; js: (s: string, a: string[]) => string; mut?: true }> = {
  length: { a: '', r: 'u16', js: (s) => `${s}.length` },
  charAt: { a: 'n', r: 'i8', js: (s, a) => `$.at(${s},${a[0]})` },
  substring: { a: 'n?n', r: 'str', js: (s, a) => `${s}.substring(${a})` },
  indexOf: { a: 'v?n', r: 'i16', js: (s, a) => `$.indexOf(${s},${a})` },
  toInt: { a: '', r: 'i32', js: (s) => `$.atoi(${s})` },
  toFloat: { a: '', r: 'f32', js: (s) => `(parseFloat(${s})||0)` },
  equals: { a: 's', r: 'bool', js: (s, a) => `(${s}===${a[0]}?1:0)` },
  equalsIgnoreCase: { a: 's', r: 'bool', js: (s, a) => `(${s}.toLowerCase()===${a[0]}.toLowerCase()?1:0)` },
  startsWith: { a: 's', r: 'bool', js: (s, a) => `(${s}.startsWith(${a[0]})?1:0)` },
  endsWith: { a: 's', r: 'bool', js: (s, a) => `(${s}.endsWith(${a[0]})?1:0)` },
  trim: { a: '', r: 'void', mut: true, js: (s) => `${s}.trim()` },
  toUpperCase: { a: '', r: 'void', mut: true, js: (s) => `${s}.toUpperCase()` },
  toLowerCase: { a: '', r: 'void', mut: true, js: (s) => `${s}.toLowerCase()` },
  replace: { a: 'ss', r: 'void', mut: true, js: (s, a) => `${s}.split(${a[0]}).join(${a[1]})` },
  concat: { a: 't', r: 'void', mut: true, js: (s, a) => `${s}+${a[0]}` },
};

const CONSTS: Record<string, [number, Ty]> = {
  HIGH: [1, 'i16'], LOW: [0, 'i16'], INPUT: [0, 'i16'], OUTPUT: [1, 'i16'], INPUT_PULLUP: [2, 'i16'], true: [1, 'bool'], false: [0, 'bool'],
  PI: [Math.PI, 'f32'], TWO_PI: [Math.PI * 2, 'f32'], HALF_PI: [Math.PI / 2, 'f32'], DEG_TO_RAD: [Math.PI / 180, 'f32'], RAD_TO_DEG: [180 / Math.PI, 'f32'], NAN: [NaN, 'f32'], INFINITY: [Infinity, 'f32'],
  DEC: [10, 'i16'], HEX: [16, 'i16'], OCT: [8, 'i16'], BIN: [2, 'i16'], CHANGE: [1, 'i16'], FALLING: [2, 'i16'], RISING: [3, 'i16'], DEFAULT: [1, 'i16'], INTERNAL: [3, 'i16'], EXTERNAL: [0, 'i16'],
  LSBFIRST: [0, 'i16'], MSBFIRST: [1, 'i16'], WHITE: [1, 'i16'], BLACK: [0, 'i16'], INVERSE: [2, 'i16'], SSD1306_WHITE: [1, 'i16'], SSD1306_BLACK: [0, 'i16'], SSD1306_INVERSE: [2, 'i16'], SSD1306_SWITCHCAPVCC: [2, 'i16'], SSD1306_EXTERNALVCC: [1, 'i16'],
  DHT11: [11, 'i16'], DHT22: [22, 'i16'], AM2302: [22, 'i16'], WL_CONNECTED: [3, 'i16'], WL_DISCONNECTED: [6, 'i16'], WIFI_STA: [1, 'i16'], NEO_GRB: [82, 'i16'], NEO_KHZ800: [0, 'i16'], NULL: [0, 'i16'],
  NO_KEY: [0, 'i8'], ENABLE_LED_FEEDBACK: [1, 'i16'], DISABLE_LED_FEEDBACK: [0, 'i16'], DEVICE_DISCONNECTED_C: [-127, 'f32'],
  SEG_A: [1, 'u8'], SEG_B: [2, 'u8'], SEG_C: [4, 'u8'], SEG_D: [8, 'u8'], SEG_E: [16, 'u8'], SEG_F: [32, 'u8'], SEG_G: [64, 'u8'], ...G_CONSTS,
};
const CNAME: Record<string, (b: Board) => Ty> = {
  void: () => 'void', bool: () => 'bool', boolean: () => 'bool', char: () => 'i8', int8_t: () => 'i8', byte: () => 'u8', uint8_t: () => 'u8', short: () => 'i16', int16_t: () => 'i16', 'unsigned short': () => 'u16', uint16_t: () => 'u16',
  word: () => 'u16', int: (b) => (CHIP[b].short ? 'i16' : 'i32'), 'unsigned int': (b) => (CHIP[b].short ? 'u16' : 'u32'), size_t: (b) => (CHIP[b].short ? 'u16' : 'u32'), long: () => 'i32', int32_t: () => 'i32',
  'unsigned long': () => 'u32', uint32_t: () => 'u32', float: () => 'f32', double: () => 'f32', String: () => 'str', cstr: () => 'str',
};
const SIZE: Record<Ty, number> = { void: 1, bool: 1, i8: 1, u8: 1, i16: 2, u16: 2, i32: 4, u32: 4, f32: 4, str: 6 };
const HUMAN: Record<Ty, string> = { void: 'void', bool: 'bool', i8: 'char', u8: 'byte', i16: 'int', u16: 'unsigned int', i32: 'long', u32: 'unsigned long', f32: 'float', str: 'String' };
const RANGE: Partial<Record<Ty, [number, number]>> = { i8: [-128, 127], u8: [0, 255], i16: [-32768, 32767], u16: [0, 65535], i32: [-2147483648, 2147483647], u32: [0, 4294967295] };

const wrapJs = (ty: Ty, s: string): string => {
  switch (ty) {
    case 'bool': return `((${s})?1:0)`;
    case 'i8': return `((${s})<<24>>24)`;
    case 'u8': return `((${s})&255)`;
    case 'i16': return `((${s})<<16>>16)`;
    case 'u16': return `((${s})&65535)`;
    case 'i32': return `((${s})|0)`;
    case 'u32': return `((${s})>>>0)`;
    case 'f32': return `Math.fround(${s})`;
    default: return s;
  }
};
const wrapNum = (ty: Ty, v: number): number => {
  switch (ty) {
    case 'bool': return v ? 1 : 0;
    case 'i8': return (v << 24) >> 24;
    case 'u8': return v & 255;
    case 'i16': return (v << 16) >> 16;
    case 'u16': return v & 65535;
    case 'i32': return v | 0;
    case 'u32': return v >>> 0;
    default: return v;
  }
};

/** A checked expression. */
interface R {
  js: string;
  ty: Ty;
  /** Array dimensions left. */
  dims: number;
  obj?: ClassName;
  /** Known value, for pin checks and overflow warnings only. */
  c?: number;
  /** Assignable JavaScript, for variables and array elements. */
  lv?: { get: string; set: (v: string) => string; name: string; ro: boolean };
  literal?: boolean;
}
interface Sym {
  js: string;
  ty: Ty;
  dims: number;
  sizes?: number[];
  obj?: ClassName;
  ro: boolean;
  c?: number;
}
class Stop extends Error {}
/** Table lookup that ignores inherited names such as `constructor`. */
const own = <T>(t: Record<string, T>, k: string): T | undefined => (Object.hasOwn(t, k) ? t[k] : undefined);

export function compile(src: string, board: Board): Compiled {
  const diags: Diag[] = [];
  const toks = lex(src, diags);
  const broken = () => diags.some((d) => d.severity === 'error');
  const gen = new Gen(board, diags);
  let js = '';
  // An unclosed quote makes everything after it look wrong, so each stage only runs on clean input.
  if (!broken()) {
    const prog = parse(toks, diags);
    if (!broken()) js = gen.program(prog);
  }
  diags.sort((a, b) => Number(a.severity === 'warning') - Number(b.severity === 'warning') || a.line - b.line || a.col - b.col);
  const seen = new Set<string>();
  const unique = diags.filter((d) => { const k = `${d.line}:${d.msg.en}`; if (seen.has(k)) return false; seen.add(k); return true; });
  return { ok: !broken(), js: broken() ? '' : js, diags: unique, pins: [...gen.pins].sort((a, b) => a - b), usesSerial: gen.serial };
}

class Gen {
  private scopes: Map<string, Sym>[] = [new Map()];
  private funcs = new Map<string, Func>();
  private assigned = new Set<string>();
  private hoisted: string[] = [];
  private statics: string[] = [];
  private uid = 0;
  private temps = 0;
  private loop = 0;
  private inSwitch = 0;
  private fn: Func | null = null;
  private modes = new Set<number>();
  private openModes = false;
  private writes: { pin: number; tok: Tok }[] = [];
  private adc: { pin: number; tok: Tok }[] = [];
  private wifi = false;
  private serialTok: Tok | null = null;
  private serialBegun = false;
  readonly pins = new Set<number>();
  serial = false;

  private chip: Chip;

  constructor(private board: Board, private diags: Diag[]) { this.chip = CHIP[board]; }

  private report(t: Tok, key: MsgKey, v: Slots = {}, severity: Diag['severity'] = 'error') {
    this.diags.push({ line: t.line, col: t.col, len: Math.max(1, t.len), severity, msg: message(key, v) });
  }
  private fail(t: Tok, key: MsgKey, v: Slots = {}): never {
    this.report(t, key, v);
    throw new Stop();
  }
  private get int(): Ty { return this.chip.short ? 'i16' : 'i32'; }
  private type(t: TypeRef): Ty { return own(CNAME, t.name)?.(this.board) ?? this.fail(t.tok, 'unsupported', { x: t.name }); }

  private find(name: string): Sym | undefined {
    for (let i = this.scopes.length - 1; i >= 0; i--) {
      const s = this.scopes[i].get(name);
      if (s) return s;
    }
  }
  private declare(t: Tok, s: Sym) {
    const top = this.scopes[this.scopes.length - 1];
    if (top.has(t.s)) this.fail(t, 'duplicate', { x: t.s });
    top.set(t.s, s);
  }
  private names(): string[] {
    return [...this.scopes.flatMap((s) => [...s.keys()]), ...this.funcs.keys(), ...Object.keys(FN), ...SPECIAL, ...Object.keys(OBJECTS), ...Object.keys(CONSTS), ...Object.keys(this.chip.consts), ...KEYWORDS];
  }
  private unknown(t: Tok): never {
    const y = closest(t.s, this.names());
    return this.fail(t, y ? 'unknownDid' : 'unknown', { x: t.s, y: y ?? '' });
  }

  // Program ----------------------------------------------------------------
  program(p: Program): string {
    this.scanAssigned(p);
    for (const fn of p.funcs) {
      if (this.funcs.has(fn.name.s)) this.report(fn.name, 'duplicate', { x: fn.name.s });
      this.funcs.set(fn.name.s, fn);
    }
    const end: Tok = { k: 'eof', s: '', v: 0, line: 1, col: 1, len: 1 };
    if (!this.funcs.has('setup')) this.suggest(end, 'setup', 'noSetup');
    if (!this.funcs.has('loop')) this.suggest(end, 'loop', 'noLoop');
    const init: string[] = [];
    for (const g of p.globals) this.guard(() => init.push(this.stmt(g, true)));
    const bodies = p.funcs.map((fn) => { let s = ''; this.guard(() => { s = this.func(fn); }); return s; });
    this.lateChecks();
    return `"use strict";\n${this.hoisted.join('')}\n${bodies.join('\n')}\nreturn function*(){\n${this.statics.join('')}${init.join('\n')}\nyield* f_setup();\nfor(;;){yield* f_loop();if($.tick())yield* $.pause();}\n};`;
  }
  private suggest(end: Tok, want: string, key: MsgKey) {
    const near = [...this.funcs.values()].find((q) => closest(q.name.s, [want]));
    if (near) this.report(near.name, 'unknownDid', { x: near.name.s, y: want });
    else this.report(end, key);
  }
  private guard(run: () => void) {
    try { run(); } catch (e) { if (!(e instanceof Stop)) throw e; }
  }
  private scanAssigned(p: Program) {
    const walk = (n: unknown): void => {
      if (!n || typeof n !== 'object') return;
      if (Array.isArray(n)) { n.forEach(walk); return; }
      const e = n as Expr;
      if ((e.e === 'set' || e.e === 'post' || (e.e === 'un' && (e.op === '++' || e.op === '--'))) && e.a.e === 'id') this.assigned.add(e.a.tok.s);
      for (const [k, v] of Object.entries(n)) if (k !== 'tok' && typeof v === 'object') walk(v);
    };
    walk(p.globals);
    walk(p.funcs);
  }
  private lateChecks() {
    if (this.serialTok && !this.serialBegun) this.report(this.serialTok, 'noSerialBegin', {}, 'warning');
    if (!this.openModes) for (const q of this.writes) if (!this.modes.has(q.pin)) this.report(q.tok, 'noPinMode', { x: q.pin }, 'warning');
    if (this.wifi) for (const q of this.adc) if (this.chip.adc2?.has(q.pin)) this.report(q.tok, 'pinAdc2', { x: q.pin, range: this.chip.adc1! }, 'warning');
  }
  private func(fn: Func): string {
    this.fn = fn;
    this.temps = 0;
    this.scopes.push(new Map());
    const ps = fn.params.map((q) => {
      const js = `v${++this.uid}_${q.name.s}`;
      if (CLASS_TYPES.has(q.type.name)) this.fail(q.type.tok, 'unsupported', { x: `${q.type.name} ${q.name.s}` });
      this.declare(q.name, { js, ty: this.type(q.type), dims: q.dims, ro: q.type.isConst && q.dims === 0 && q.type.name !== 'cstr' });
      return js;
    });
    if (!CLASS_TYPES.has(fn.type.name)) this.type(fn.type);
    const body = fn.body.map((s) => this.tryStmt(s)).join('\n');
    this.scopes.pop();
    const t = this.temps ? `let ${Array.from({ length: this.temps }, (_, i) => `t${i}`).join(',')};` : '';
    const zero = this.type(fn.type) === 'str' ? '""' : '0';
    this.fn = null;
    return `function* f_${fn.name.s}(${ps}){$.enter();try{${t}\n${body}\n}finally{$.leave();}return ${zero};}`;
  }

  // Statements ---------------------------------------------------------------
  private tryStmt(s: Stmt): string {
    let out = '';
    this.guard(() => { out = this.stmt(s, false); });
    return out;
  }
  private block(list: Stmt[]): string {
    this.scopes.push(new Map());
    const s = list.map((q) => this.tryStmt(q)).join('\n');
    this.scopes.pop();
    return `{${s}}`;
  }
  private inner(s: Stmt): string { return s.s === 'block' ? this.block(s.body) : this.block([s]); }
  private cond(e: Expr): string { const r = this.value(e); return r.ty === 'str' ? this.fail(e.tok, 'textToNumber') : r.obj ? this.there(r, e.tok) : r.js; }
  /** `if (file)` and `while (!Serial)`: some objects can say whether they are there. */
  private there(r: R, t: Tok): string { return r.obj && !r.dims && TRUTHY.has(r.obj) ? `(${r.js}.ok?1:0)` : this.fail(t, 'badOperand', { x: 'if', t: r.obj ?? 'array' }); }

  private stmt(s: Stmt, global: boolean): string {
    const at = `$.line=${s.tok.line};`;
    switch (s.s) {
      case 'empty': return '';
      case 'block': return this.block(s.body);
      case 'expr': return `${at}${this.expr(s.e, true).js};`;
      case 'decl': return at + this.decl(s, global);
      case 'enum': {
        let v = 0;
        for (const it of s.items) {
          if (it.value) { const c = this.value(it.value).c; if (c === undefined) this.fail(it.name, 'caseLabel'); else v = c; }
          this.declare(it.name, { js: String(v), ty: this.int, dims: 0, ro: true, c: v });
          v++;
        }
        return '';
      }
      case 'if': return `${at}if(${this.cond(s.c)})${this.inner(s.a)}${s.b ? `else ${this.inner(s.b)}` : ''}`;
      case 'while': return `${at}while(${this.cond(s.c)}){${this.pass()}${this.looped(s.body)}}`;
      case 'do': { const b = this.looped(s.body); return `do{${this.pass()}${b}}while(${this.cond(s.c)});`; }
      case 'for': {
        this.scopes.push(new Map());
        const init = s.init ? this.stmt(s.init, false) : '';
        const c = s.c ? this.cond(s.c) : '1';
        const step = s.step.map((e) => this.expr(e, true).js).join(',');
        const b = this.looped(s.body);
        this.scopes.pop();
        return `${at}{${init}for(;${c};${step}){${this.pass()}${b}}}`;
      }
      case 'switch': {
        const e = this.value(s.e);
        this.inSwitch++;
        this.scopes.push(new Map());
        const cases = s.cases.map((k) => {
          let head = 'default:';
          if (k.value) { const v = this.value(k.value); if (v.c === undefined) this.fail(k.tok, 'caseLabel'); head = `case ${v.c}:`; }
          return head + k.body.map((q) => this.tryStmt(q)).join('\n');
        }).join('\n');
        this.scopes.pop();
        this.inSwitch--;
        return `${at}switch(${e.js}){${cases}}`;
      }
      case 'break': if (!this.loop && !this.inSwitch) this.fail(s.tok, 'outsideLoop', { x: 'break' }); return 'break;';
      case 'continue': if (!this.loop) this.fail(s.tok, 'outsideLoop', { x: 'continue' }); return 'continue;';
      case 'return': {
        const fn = this.fn!;
        const want = this.type(fn.type);
        if (want === 'void') { if (s.e) this.fail(s.tok, 'returnVoid', { x: fn.name.s }); return 'return;'; }
        if (!s.e) return this.fail(s.tok, 'returnValue', { x: fn.name.s });
        return `${at}return ${this.conv(this.value(s.e), want, s.tok).js};`;
      }
    }
  }
  /** Hand control back every few thousand passes, so no loop can lock the tab. */
  private pass() { return 'if($.tick())yield* $.pause();'; }
  private looped(b: Stmt): string {
    const sw = this.inSwitch;
    this.inSwitch = 0;
    this.loop++;
    const s = this.inner(b);
    this.loop--;
    this.inSwitch = sw;
    return s;
  }

  private decl(s: Extract<Stmt, { s: 'decl' }>, global: boolean): string {
    const out: string[] = [];
    for (const d of s.vars) {
      const js = `v${++this.uid}_${d.name.s}`;
      const put = (value: string) => {
        if (global || s.type.isStatic) { this.hoisted.push(`let ${js};`); (global ? out : this.statics).push(`${js}=${value};`); } else out.push(`let ${js}=${value};`);
      };
      if (CLASS_TYPES.has(s.type.name)) {
        const cls = s.type.name as ClassName;
        // `DateTime now = rtc.now();` takes over what a call hands back.
        if (d.init) {
          const v = this.expr(d.init, false);
          if (v.obj !== cls || v.dims) this.fail(d.init.tok, 'badOperand', { x: '=', t: v.obj ?? HUMAN[v.ty] });
          put(v.js);
          this.declare(d.name, { js, ty: 'void', dims: 0, obj: cls, ro: false });
          continue;
        }
        const args = this.args(CTOR[cls] ?? '', d.args ?? [], d.name, d.name.s);
        put(`$.make(${JSON.stringify(cls)},[${args}])`);
        this.declare(d.name, { js, ty: 'void', dims: d.dims.length, obj: cls, ro: true });
        continue;
      }
      const ty = this.type(s.type);
      if (ty === 'void') this.fail(s.type.tok, 'voidValue', { x: 'void' });
      const pointer = s.type.name === 'cstr';
      const ro = s.type.isConst && !pointer;
      if (d.dims.length) {
        const flat = d.init?.e === 'list' ? d.init.items : null;
        if (ty === 'i8' && d.dims.length === 1 && d.init?.e === 'str') {
          const n = d.dims[0] ? this.size(d.dims[0]) : d.init.tok.s.length + 1;
          put(`$.chars(${JSON.stringify(d.init.tok.s)},${n})`);
          this.declare(d.name, { js, ty, dims: 1, sizes: [n], ro });
          continue;
        }
        const sizes = d.dims.map((q, i) => (q ? this.size(q) : i === 0 && flat ? flat.length : this.fail(d.name, 'arraySize')));
        put(`$.arr([${sizes}],${ty === 'str' ? '""' : '0'}${d.init ? `,${this.list(d.init, ty)}` : ''})`);
        this.declare(d.name, { js, ty, dims: sizes.length, sizes, ro });
        continue;
      }
      let v: R = { js: ty === 'str' ? '""' : '0', ty, dims: 0, c: ty === 'str' ? undefined : 0 };
      const from = d.init ?? d.args?.[0];
      if (from) v = this.conv(from.e === 'list' ? this.value(from.items[0] ?? { e: 'num', tok: { ...from.tok, v: 0 } }) : this.value(from), ty, from.tok, true);
      put(v.js);
      this.declare(d.name, { js, ty, dims: 0, ro, c: this.assigned.has(d.name.s) ? undefined : v.c });
    }
    return out.join('');
  }
  private size(e: Expr): number {
    const c = this.value(e).c;
    return c !== undefined && Number.isInteger(c) && c > 0 && c <= 20000 ? c : this.fail(e.tok, 'arraySize');
  }
  private list(e: Expr, ty: Ty): string {
    if (e.e === 'list') return `[${e.items.map((i) => this.list(i, ty))}]`;
    return this.conv(this.value(e), ty, e.tok, true).js;
  }

  // Expressions --------------------------------------------------------------
  private conv(r: R, to: Ty, t: Tok, warn = false): R {
    if (r.obj) this.fail(t, 'badOperand', { x: '=', t: r.obj });
    if (r.dims) { if (to === 'str' && r.ty === 'i8' && r.dims === 1) return { js: `$.cstr(${r.js})`, ty: 'str', dims: 0 }; this.fail(t, 'badOperand', { x: '=', t: 'array' }); }
    if (r.ty === 'void') this.fail(t, 'voidValue', { x: t.s });
    if (r.ty === to) return r;
    if (to === 'str') return r.ty === 'i8' && !warn ? { js: `String.fromCharCode(${r.js})`, ty: 'str', dims: 0 } : this.fail(t, 'numberToText');
    if (r.ty === 'str') return this.fail(t, 'textToNumber');
    if (r.c !== undefined) {
      const v = wrapNum(to, r.c);
      const whole = Math.trunc(r.c);
      const lim = RANGE[to];
      if (warn && lim && (whole < lim[0] || whole > lim[1]) && !(whole < 0 && to.startsWith('u'))) this.report(t, 'narrow', { x: whole, t: HUMAN[to], y: v }, 'warning');
      return { js: to === 'f32' ? r.js : r.literal ? (v < 0 ? `(${v})` : String(v)) : wrapJs(to, r.js), ty: to, dims: 0, c: v, literal: r.literal };
    }
    const [a, b] = [RANGE[r.ty], RANGE[to]];
    const fits = r.ty === 'bool' || (a && b && a[0] >= b[0] && a[1] <= b[1]);
    return { js: fits || (to === 'f32' && r.ty !== 'i32' && r.ty !== 'u32') ? r.js : wrapJs(to, r.js), ty: to, dims: 0 };
  }
  /** An expression used for its value. */
  private value(e: Expr): R {
    const r = this.expr(e, false);
    if (r.ty === 'void' && !r.obj) this.fail(e.tok, 'voidValue', { x: e.e === 'call' ? `${e.name.s}()` : e.e === 'method' ? `${e.name.s}()` : e.tok.s });
    return r;
  }
  private common(a: Ty, b: Ty): Ty {
    if (a === 'f32' || b === 'f32') return 'f32';
    const up = (t: Ty): Ty => (t === 'i32' || t === 'u32' ? t : t === 'u16' && this.chip.short ? 'u16' : this.int);
    const [x, y] = [up(a), up(b)];
    if (x === y) return x;
    if (x === 'u32' || y === 'u32') return 'u32';
    if (x === 'i32' || y === 'i32') return 'i32';
    return 'u16';
  }
  private temp() { return `t${this.temps++}`; }
  /** `(...)` run inside a generator, wherever globals are initialised or a function runs. */
  private call(js: string, wait: boolean) { return wait ? `(yield* ${js})` : js; }

  private expr(e: Expr, statement: boolean): R {
    switch (e.e) {
      case 'num': {
        const { v, float, unsigned, long } = e.tok;
        const hex = /^0[xXbB]|^B/.test(e.tok.s);
        const pool: Ty[] = float ? ['f32'] : unsigned && long ? ['u32'] : unsigned ? ['u16', 'u32'] : long ? ['i32', 'u32'] : hex ? ['i16', 'u16', 'i32', 'u32'] : ['i16', 'i32', 'u32'];
        const ty = float ? 'f32' : (pool.find((q) => (this.chip.short ? true : q.endsWith('32')) && v <= RANGE[q]![1]) ?? 'u32');
        return { js: float ? String(Math.fround(v)) : String(v), ty, dims: 0, c: v, literal: true };
      }
      case 'chr': return { js: String(e.tok.v), ty: 'i8', dims: 0, c: e.tok.v, literal: true };
      case 'str': return { js: JSON.stringify(e.tok.s), ty: 'str', dims: 0, literal: true };
      case 'list': return this.fail(e.tok, 'badOperand', { x: '{ }', t: 'expression' });
      case 'id': return this.name(e.tok);
      case 'cast': {
        const ty = this.type(e.type);
        const r = this.value(e.a);
        if (ty === 'str') return { js: `$.str(${r.js},"${r.ty}")`, ty, dims: 0 };
        const q = this.conv(r, ty, e.tok);
        return { ...q, js: ty === 'f32' ? `Math.fround(${q.js})` : q.js, literal: false };
      }
      case 'index': {
        const a = this.value(e.a);
        const i = this.conv(this.value(e.i), 'i32', e.i.tok);
        if (!a.dims) {
          if (a.ty === 'str') return { js: `$.at(${a.js},${i.js})`, ty: 'i8', dims: 0 };
          return this.fail(e.tok, 'notArray', { x: e.tok.s });
        }
        const el = `${a.js}[$.ix(${i.js},${a.js}.length)]`;
        if (a.obj) return { js: el, ty: 'void', dims: a.dims - 1, obj: a.obj };
        const t = a.dims === 1 ? this.temp() : '';
        return {
          js: el, ty: a.ty, dims: a.dims - 1,
          lv: a.dims === 1 ? { get: `${a.js}[${t}=$.ix(${i.js},${a.js}.length)]`, set: (v) => `(${t}=$.ix(${i.js},${a.js}.length),${a.js}[${t}]=${v})`, name: e.tok.s, ro: !!a.lv?.ro || !!this.find(e.tok.s)?.ro } : undefined,
        };
      }
      case 'cond': {
        const c = this.cond(e.c);
        const a = this.value(e.a), b = this.value(e.b);
        if ((a.ty === 'str') !== (b.ty === 'str')) this.fail(e.tok, 'badOperand', { x: '? :', t: 'String / int' });
        const ty = a.ty === 'str' ? 'str' : a.ty === b.ty ? a.ty : this.common(a.ty, b.ty);
        return { js: `(${c}?${this.conv(a, ty, e.a.tok).js}:${this.conv(b, ty, e.b.tok).js})`, ty, dims: 0 };
      }
      case 'un': return this.unary(e);
      case 'post': {
        const v = this.value(e.a);
        const lv = this.lvalue(v, e.tok);
        const next = (s: string) => wrapJs(v.ty, `${s}${e.op[0]}1`);
        if (statement) return { js: lv.set(next(lv.get === v.js ? lv.get : v.js)), ty: v.ty, dims: 0 };
        const t = this.temp();
        return { js: `(${t}=${v.js},${lv.set(next(t))},${t})`, ty: v.ty, dims: 0 };
      }
      case 'bin': return this.binary(e);
      case 'set': return this.assign(e);
      case 'call': return this.invoke(e);
      case 'method': return this.method(e);
      case 'field': return this.field(e);
    }
  }
  private name(t: Tok): R {
    const s = this.find(t.s);
    if (s) {
      return { js: s.js, ty: s.ty, dims: s.dims, obj: s.obj, c: s.c, lv: s.obj ? (s.dims || s.ro ? undefined : { get: s.js, set: (v) => `${s.js}=${v}`, name: t.s, ro: false }) : s.dims ? { get: s.js, set: () => '', name: t.s, ro: s.ro } : { get: s.js, set: (v) => `${s.js}=${v}`, name: t.s, ro: s.ro } };
    }
    if (t.s === '__DATE__' || t.s === '__TIME__') { const [, month, day, year, time] = new Date().toString().split(' '); return { js: JSON.stringify(t.s === '__TIME__' ? time : `${month} ${day.replace(/^0/, ' ')} ${year}`), ty: 'str', dims: 0, literal: true }; }
    const c = own(CONSTS, t.s);
    if (c) return { js: String(c[0]), ty: c[1] === 'i16' ? this.int : c[1], dims: 0, c: c[0], literal: true };
    const b = own(this.chip.consts, t.s);
    if (b !== undefined) return { js: String(b), ty: 'u8', dims: 0, c: b, literal: true };
    const o = own(OBJECTS, t.s);
    if (o && (o !== 'Uart' || this.chip.uart?.[t.s])) { this.touch(o, t); return { js: `$.obj("${t.s}")`, ty: 'void', dims: 0, obj: o }; }
    if (this.funcs.has(t.s) || own(FN, t.s)) return this.fail(t, 'expected', { want: `${t.s}()`, got: t.s });
    return this.unknown(t);
  }
  private touch(cls: ClassName, t: Tok) {
    if (cls === 'Serial') { this.serial = true; this.serialTok ??= t; }
    if (cls === 'WiFi' || cls === 'Iot') this.wifi = true;
  }
  private lvalue(r: R, t: Tok) {
    if (!r.lv || r.dims) return this.fail(t, 'notAssignable');
    if (r.lv.ro) return this.fail(t, 'constAssign', { x: r.lv.name });
    return r.lv;
  }
  private unary(e: Extract<Expr, { e: 'un' }>): R {
    const a = this.value(e.a);
    if (e.op === '!' && a.obj) return { js: `(${this.there(a, e.tok)}?0:1)`, ty: 'bool', dims: 0 };
    if (e.op === '&') return a.obj && !a.dims ? a : this.fail(e.tok, 'unsupported', { x: '&x (pointer)' });
    if (a.ty === 'str' || a.obj || a.dims) return this.fail(e.tok, 'badOperand', { x: e.op, t: a.ty === 'str' ? 'String' : 'array' });
    if (e.op === '++' || e.op === '--') {
      const lv = this.lvalue(a, e.tok);
      return { js: `(${lv.set(wrapJs(a.ty, `${a.js}${e.op[0]}1`))})`, ty: a.ty, dims: 0 };
    }
    if (e.op === '!') return { js: `(${a.js}?0:1)`, ty: 'bool', dims: 0, c: a.c === undefined ? undefined : a.c ? 0 : 1 };
    const ty = this.common(a.ty, a.ty);
    if (e.op === '+') return { ...a, ty, lv: undefined };
    if (e.op === '~') { if (ty === 'f32') this.fail(e.tok, 'badOperand', { x: '~', t: 'float' }); return { js: wrapJs(ty, `~${a.js}`), ty, dims: 0, c: a.c === undefined ? undefined : wrapNum(ty, ~a.c) }; }
    const c = a.c === undefined ? undefined : ty === 'f32' ? -a.c : wrapNum(ty, -a.c);
    return { js: a.literal && c !== undefined ? `(${c})` : ty === 'f32' ? `(-${a.js})` : wrapJs(ty, `-${a.js}`), ty, dims: 0, c, literal: a.literal };
  }
  private text(r: R): string { return r.ty === 'str' ? r.js : r.dims && r.ty === 'i8' ? `$.cstr(${r.js})` : `$.str(${r.js},"${r.ty}")`; }

  private arith(op: string, a: R, b: R, t: Tok): R {
    if (a.obj || b.obj || (a.dims && a.ty !== 'i8') || (b.dims && b.ty !== 'i8')) return this.fail(t, 'badOperand', { x: op, t: a.obj ?? b.obj ?? 'array' });
    if (a.ty === 'str' || b.ty === 'str' || a.dims || b.dims) {
      if (op === '+') {
        const plain = (q: R) => q.ty !== 'str' || q.literal;
        if (plain(a) && plain(b)) return this.fail(t, 'textMath', { x: a.literal && a.ty === 'str' ? a.js.slice(0, 24) : '"..."' });
        return { js: `(${this.text(a)}+${this.text(b)})`, ty: 'str', dims: 0 };
      }
      if (['==', '!=', '<', '>', '<=', '>='].includes(op)) {
        if ((a.ty !== 'str' && !a.dims) || (b.ty !== 'str' && !b.dims)) return this.fail(t, 'badOperand', { x: op, t: 'String / int' });
        return { js: `(${this.text(a)}${op === '==' ? '===' : op === '!=' ? '!==' : op}${this.text(b)}?1:0)`, ty: 'bool', dims: 0 };
      }
      return this.fail(t, 'badOperand', { x: op, t: 'String' });
    }
    const both = a.c !== undefined && b.c !== undefined;
    if (op === '&&' || op === '||') return { js: `(${a.js}${op}${b.js}?1:0)`, ty: 'bool', dims: 0, c: both ? Number(op === '&&' ? !!(a.c && b.c) : !!(a.c || b.c)) : undefined };
    const ty = this.common(a.ty, b.ty);
    const x = this.conv(a, ty, t), y = this.conv(b, ty, t);
    if (['==', '!=', '<', '>', '<=', '>='].includes(op)) return { js: `(${x.js}${op === '==' ? '===' : op === '!=' ? '!==' : op}${y.js}?1:0)`, ty: 'bool', dims: 0 };
    if (op === '<<' || op === '>>') {
      const l = this.common(a.ty, a.ty);
      if (l === 'f32' || b.ty === 'f32') return this.fail(t, 'badOperand', { x: op, t: 'float' });
      const n = `(${b.js}&31)`;
      return { js: op === '<<' ? wrapJs(l, `${a.js}<<${n}`) : l === 'u32' ? `(${a.js}>>>${n})` : wrapJs(l, `${a.js}>>${n}`), ty: l, dims: 0, c: both ? wrapNum(l, op === '<<' ? a.c! * 2 ** b.c! : Math.floor(a.c! / 2 ** b.c!)) : undefined };
    }
    if (ty === 'f32') {
      if (['%', '&', '|', '^'].includes(op)) return this.fail(t, 'badOperand', { x: op, t: 'float' });
      const c = both ? { '+': a.c! + b.c!, '-': a.c! - b.c!, '*': a.c! * b.c!, '/': a.c! / b.c! }[op] : undefined;
      return { js: `Math.fround(${x.js}${op}${y.js})`, ty, dims: 0, c };
    }
    let js: string;
    let exact: number | undefined;
    switch (op) {
      case '*': js = ty === 'i32' || ty === 'u32' ? wrapJs(ty, `Math.imul(${x.js},${y.js})`) : wrapJs(ty, `${x.js}*${y.js}`); exact = both ? x.c! * y.c! : undefined; break;
      case '/': case '%':
        if (b.c === 0) return this.fail(t, 'divideZero');
        js = wrapJs(ty, op === '/' ? `$.div(${x.js},${y.js})` : `$.mod(${x.js},${y.js})`);
        exact = both ? (op === '/' ? Math.trunc(x.c! / y.c!) : x.c! % y.c!) : undefined;
        break;
      case '&': case '|': case '^': js = wrapJs(ty, `${x.js}${op}${y.js}`); exact = both ? wrapNum(ty, op === '&' ? x.c! & y.c! : op === '|' ? x.c! | y.c! : x.c! ^ y.c!) : undefined; break;
      default: js = wrapJs(ty, `${x.js}${op}${y.js}`); exact = both ? (op === '+' ? x.c! + y.c! : x.c! - y.c!) : undefined;
    }
    const c = exact === undefined ? undefined : wrapNum(ty, exact);
    if (exact !== undefined && c !== exact && ty === 'i16') this.report(t, 'overflow', { x: exact, y: c!, board: this.chip.name }, 'warning');
    return { js, ty, dims: 0, c };
  }
  private binary(e: Extract<Expr, { e: 'bin' }>): R { return this.arith(e.op, this.value(e.a), this.value(e.b), e.tok); }
  private assign(e: Extract<Expr, { e: 'set' }>): R {
    const a = this.value(e.a);
    const b = this.value(e.b);
    const lv = this.lvalue(a, e.a.tok);
    if (a.obj) return a.obj === b.obj && e.op === '=' ? { js: `(${lv.set(b.js)})`, ty: 'void', dims: 0, obj: a.obj } : this.fail(e.tok, 'badOperand', { x: e.op, t: a.obj });
    if (e.op === '=') return { js: `(${lv.set(this.conv(b, a.ty, e.b.tok, true).js)})`, ty: a.ty, dims: 0 };
    const op = e.op.slice(0, -1);
    if (a.ty === 'str') {
      if (op !== '+') this.fail(e.tok, 'badOperand', { x: e.op, t: 'String' });
      return { js: `(${lv.set(`${a.js}+${this.text(b)}`)})`, ty: 'str', dims: 0 };
    }
    // The left side of a compound assignment is a variable, never a known constant.
    return { js: `(${lv.set(this.conv(this.arith(op, { ...a, c: undefined }, b, e.tok), a.ty, e.tok).js)})`, ty: a.ty, dims: 0 };
  }

  /** Checks arguments against a signature and returns their JavaScript. */
  private args(sig: string, list: Expr[], t: Tok, name: string): string[] {
    const opt = sig.indexOf('?');
    const many = sig.endsWith('*');
    const kinds = sig.replace(/[?*]/g, '');
    const lo = opt < 0 ? kinds.length : opt;
    // A printable counts as one argument plus an optional format.
    const hi = many ? 99 : kinds.length + (kinds.includes('t') ? 1 : 0);
    if (list.length < lo || list.length > hi) this.fail(t, 'argCount', { x: name, want: lo === hi ? lo : many ? `${lo}+` : `${lo}-${hi}`, got: list.length });
    const out: string[] = [];
    for (let i = 0; i < list.length; i++) {
      const e = list[i];
      const k = kinds[i] ?? (kinds.includes('t') ? 'n' : '*');
      if (k === 'r') {
        // The library fills a variable of the sketch, so it gets a way to write to it.
        if (e.e !== 'un' || e.op !== '&') return this.fail(e.tok, 'expected', { want: `&${e.tok.s}`, got: e.tok.s });
        const q = this.value(e.a), lv = this.lvalue(q, e.a.tok);
        out.push(`(x)=>${lv.set(wrapJs(q.ty, 'x'))}`);
        continue;
      }
      const r = this.value(e);
      if (k === 't') {
        const fmt = list[i + 1] ? this.conv(this.value(list[i + 1]), 'i16', list[i + 1].tok).js : '';
        out.push(r.ty === 'str' ? r.js : r.dims && r.ty === 'i8' ? `$.cstr(${r.js})` : r.dims || r.obj ? this.fail(e.tok, 'badOperand', { x: name, t: 'array' }) : `$.str(${r.js},"${r.ty}"${fmt ? `,${fmt}` : ''})`);
        break;
      }
      if (k === 's') { out.push(this.conv(r, 'str', e.tok).js); continue; }
      if (k === 'o') { out.push(r.obj && !r.dims ? r.js : this.fail(e.tok, 'badOperand', { x: name, t: r.ty === 'str' ? 'String' : 'int' })); continue; }
      if (k === 'A') { out.push(r.dims ? r.js : this.fail(e.tok, 'notArray', { x: e.tok.s })); continue; }
      if (k === 'v' || k === '*') { out.push(r.obj === 'Wire' ? '0' : r.dims && r.ty === 'i8' ? `$.cstr(${r.js})` : r.dims || r.obj ? this.fail(e.tok, 'badOperand', { x: name, t: 'array' }) : r.js); continue; }
      if (r.ty === 'str' || r.dims || r.obj) this.conv(r, 'f32', e.tok);
      if ((k === 'p' || k === 'w' || k === 'a') && r.c !== undefined) this.pin(k, r.c, e.tok, e.e === 'num');
      out.push(r.js);
    }
    return out;
  }
  /** `bare` is a pin written as a plain number instead of by name. */
  private pin(kind: 'p' | 'w' | 'a', p: number, t: Tok, bare = false) {
    const c = this.chip, board = c.name, ch = kind === 'a' && p < c.short0 ? p + c.adc0 : p, warn = (k: MsgKey, v: Slots = {}) => this.report(t, k, { x: this.say(p), board, ...v }, 'warning');
    if (!c.ok(ch, kind === 'a') || !Number.isInteger(ch)) this.fail(t, 'pinRange', { x: p, board, range: c.range });
    this.pins.add(ch);
    if (c.flash?.has(ch)) this.fail(t, 'pinFlash', { x: p });
    if (kind === 'a') { if (!c.adc.has(ch)) this.fail(t, 'pinAnalog', { x: this.say(p), range: c.analog }); this.adc.push({ pin: ch, tok: t }); }
    if (bare && c.named) warn('pinNames');
    if (kind === 'w' && c.pwm && !c.pwm.has(p)) warn('pinPwm', { v: `${c.top} V`, list: this.many(c.pwm) });
    if (c.strap?.has(ch) && kind !== 'a') warn('pinStrap');
    if (c.usb?.has(ch) && kind !== 'a') warn('pinUsb');
  }
  /** A pin as this board writes it, and several of them. */
  private say(p: number) { return pinCode(this.board, p); }
  private many(l: ReadonlySet<number>) { const all = [...l].map((p) => this.say(p)); return all.length > 12 ? `${all.slice(0, 11).join(', ')}, ...` : all.join(', '); }

  private invoke(e: Extract<Expr, { e: 'call' }>): R {
    const n = e.name.s;
    const mine = this.funcs.get(n);
    if (mine) {
      if (e.args.length !== mine.params.length) this.fail(e.name, 'argCount', { x: n, want: mine.params.length, got: e.args.length });
      const args = e.args.map((a, i) => {
        const p = mine.params[i];
        const r = this.value(a);
        if (p.dims) { if (r.dims !== p.dims || r.ty !== this.type(p.type)) this.fail(a.tok, 'notArray', { x: a.tok.s }); return r.js; }
        return this.conv(r, this.type(p.type), a.tok).js;
      });
      return { js: this.call(`f_${n}(${args})`, true), ty: this.type(mine.type), dims: 0 };
    }
    if (this.find(n)) return this.fail(e.name, 'notFunction', { x: n });
    if (CLASS_TYPES.has(n)) return { js: `$.make(${JSON.stringify(n)},[${this.args(CTOR[n as ClassName] ?? '', e.args, e.name, n)}])`, ty: 'void', dims: 0, obj: n as ClassName };
    if (n === 'String') {
      if (!e.args.length) return { js: '""', ty: 'str', dims: 0 };
      return { js: this.args('t', e.args, e.name, n)[0], ty: 'str', dims: 0 };
    }
    if (n === 'sizeof') {
      if (e.args.length !== 1) this.fail(e.name, 'argCount', { x: n, want: 1, got: e.args.length });
      const a = e.args[0];
      const s = a.e === 'id' ? this.find(a.tok.s) : undefined;
      const r = this.value(a);
      const c = (s?.sizes ? s.sizes.reduce((x, y) => x * y, 1) : 1) * SIZE[r.ty];
      return { js: String(c), ty: this.chip.short ? 'u16' : 'u32', dims: 0, c, literal: true };
    }
    if (n === 'sprintf' || n === 'snprintf') {
      const skip = n === 'snprintf' ? 1 : 0;
      if (e.args.length < 2 + skip) this.fail(e.name, 'argCount', { x: n, want: `${2 + skip}+`, got: e.args.length });
      const buf = this.value(e.args[0]);
      if (buf.dims !== 1 || buf.ty !== 'i8') this.fail(e.args[0].tok, 'notArray', { x: e.args[0].tok.s });
      const rest = this.args('s*', e.args.slice(1 + skip), e.name, n);
      return { js: `$.copy(${buf.js},$.format(${rest[0]},[${rest.slice(1)}]))`, ty: this.int, dims: 0 };
    }
    if (n === 'bitSet' || n === 'bitClear' || n === 'bitWrite') {
      const want = n === 'bitWrite' ? 3 : 2;
      if (e.args.length !== want) this.fail(e.name, 'argCount', { x: n, want, got: e.args.length });
      const a = this.value(e.args[0]), lv = this.lvalue(a, e.args[0].tok), bit = `(1<<${this.conv(this.value(e.args[1]), 'i32', e.args[1].tok).js})`, on = `${a.js}|${bit}`, off = `${a.js}&~${bit}`;
      return { js: `(${lv.set(wrapJs(a.ty, n === 'bitSet' ? on : n === 'bitClear' ? off : `${this.value(e.args[2]).js}?${on}:${off}`))})`, ty: a.ty, dims: 0 };
    }
    if (n === 'makeKeymap') { const a = e.args[0] && this.value(e.args[0]); return a && e.args.length === 1 && a.dims === 2 ? a : this.fail(e.name, 'argCount', { x: n, want: 1, got: e.args.length }); }
    if (n === 'attachInterrupt') {
      if (e.args.length !== 3) this.fail(e.name, 'argCount', { x: n, want: 3, got: e.args.length });
      const h = e.args[1];
      if (h.e !== 'id' || !this.funcs.has(h.tok.s)) return this.unknown(h.tok);
      // A bare number is the old name of an interrupt on an Uno or Mega, not a pin.
      const from = e.args[0], named = from.e === 'call' && from.name.s === 'digitalPinToInterrupt' && from.args.length === 1, at = this.value(named ? from.args[0] : from), { irq, irqOf } = this.chip, pin = at.c !== undefined && !named && irqOf?.[at.c] !== undefined ? irqOf[at.c] : at.c;
      if (pin !== undefined && irq && !irq.has(pin)) this.report(e.args[0].tok, 'pinIrq', { x: this.say(pin), board: this.chip.name, list: this.many(irq) }, 'warning');
      return { js: `$.attachInterrupt(${pin ?? at.js},f_${h.tok.s},${this.value(e.args[2]).js})`, ty: 'void', dims: 0 };
    }
    const s = own(FN, n);
    if (!s || (s.only && !s.only.includes(this.board))) return own(CONSTS, n) || own(OBJECTS, n) ? this.fail(e.name, 'notFunction', { x: n }) : this.unknown(e.name);
    const args = this.args(s.a, e.args, e.name, n);
    this.note(n, e);
    if (s.js === 'void ') return { js: 'void 0', ty: 'void', dims: 0 };
    if (s.js === 'void 0;') return { js: 'void 0', ty: 'void', dims: 0 };
    let ty: Ty;
    if (s.r === 'same') {
      const tys = e.args.map((a) => this.value(a).ty);
      ty = tys.reduce((a, b) => this.common(a, b), tys[0]);
    } else ty = s.r === 'i16' ? this.int : s.r;
    const js = `${s.js ?? `$.${n}`}(${args})`;
    return { js: s.wait ? this.call(js, true) : s.r === 'same' || s.r === 'f32' ? wrapJs(ty, js) : js, ty, dims: 0 };
  }
  /** Remembers pin use for the checks that need the whole sketch. */
  private note(n: string, e: Extract<Expr, { e: 'call' }>) {
    const first = e.args[0] && ['pinMode', 'digitalWrite'].includes(n) ? this.value(e.args[0]).c : undefined;
    if (n === 'pinMode') { if (first === undefined) this.openModes = true; else this.modes.add(first); }
    const mode = n === 'pinMode' ? this.value(e.args[1]).c : undefined;
    if (first !== undefined && this.chip.readOnly?.has(first) && (n === 'digitalWrite' || mode === 1)) this.fail(e.args[0].tok, 'pinRead', { x: this.say(first) });
    if (first !== undefined && mode === 2 && this.chip.noPull?.has(first)) this.report(e.args[0].tok, 'pinPull', { x: this.say(first) }, 'warning');
    if (n === 'digitalWrite' && first !== undefined) this.writes.push({ pin: first, tok: e.args[0].tok });
  }
  private method(e: Extract<Expr, { e: 'method' }>): R {
    const o = this.value2(e.obj);
    const n = e.name.s;
    if (!o.obj) {
      if (o.ty !== 'str' || o.dims) return this.fail(e.name, 'noMembers', { x: e.obj.tok.s });
      const m = own(STR, n);
      if (!m) return this.noMethod(e.name, 'String', Object.keys(STR));
      const args = this.args(m.a, e.args, e.name, n);
      if (m.mut) { const lv = this.lvalue(o, e.obj.tok); return { js: `(${lv.set(m.js(o.js, args))})`, ty: 'void', dims: 0 }; }
      return { js: m.js(o.js, args), ty: m.r === 'i16' ? this.int : m.r, dims: 0 };
    }
    const table: Record<string, Sig> = METHODS[o.obj];
    const m = own(table, n);
    if (!m || o.dims) return this.noMethod(e.name, e.obj.tok.s, Object.keys(table));
    if (o.obj === 'Serial' && n === 'begin') this.serialBegun = true;
    let args = this.args(m.a, e.args, e.name, `${e.obj.tok.s}.${n}`);
    if (n === 'printf') args = [`$.format(${args[0]},[${args.slice(1)}])`];
    const js = `${o.js}.${n}(${args})`;
    return { js: m.wait ? this.call(js, true) : js, ty: m.r === 'i16' ? this.int : m.r, dims: 0, obj: m.o as ClassName | undefined };
  }
  /** `rfid.uid.uidByte[0]` and other values a library keeps in the open. */
  private field(e: Extract<Expr, { e: 'field' }>): R {
    const o = this.value2(e.obj), n = e.name.s;
    if (!o.obj || o.dims) return this.fail(e.name, 'noMembers', { x: e.obj.tok.s });
    const table = FIELDS[o.obj], q = table && own(table, n);
    if (!q) return own(METHODS[o.obj] as Record<string, Sig>, n) ? this.fail(e.name, 'expected', { want: `${n}()`, got: n }) : this.noMethod(e.name, e.obj.tok.s, [...Object.keys(table ?? {}), ...Object.keys(METHODS[o.obj])]);
    return { js: `${o.js}.${n}`, ty: q.ty ?? 'void', dims: q.dims ?? 0, obj: q.obj };
  }
  private value2(e: Expr): R { return this.expr(e, false); }
  private noMethod(t: Tok, o: string, pool: string[]): never {
    const y = closest(t.s, pool);
    if (y) return this.fail(t, 'unknownDid', { x: `${o}.${t.s}`, y: `${o}.${y}` });
    return this.fail(t, 'noMethod', { o, x: t.s, list: pool.slice(0, 12).join(', ') });
  }
}
