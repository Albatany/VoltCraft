import type { Declarator, Expr, Func, Param, Program, Stmt, TypeRef } from './ast';
import { closest, message, WANT, type Diag, type MsgKey, type Slots } from './diag';
import { G_TYPES } from './gadgets';
import type { Tok } from './lexer';

const PLAIN = new Set(['void', 'bool', 'boolean', 'char', 'byte', 'int', 'short', 'long', 'float', 'double', 'String', 'word', 'size_t', 'auto',
  'uint8_t', 'int8_t', 'uint16_t', 'int16_t', 'uint32_t', 'int32_t']);
export const CLASS_TYPES = new Set(['Servo', 'DHT', 'Adafruit_SSD1306', 'LiquidCrystal_I2C', 'Adafruit_PWMServoDriver', 'Adafruit_NeoPixel',
  'OneWire', 'DallasTemperature', 'Adafruit_BMP280', 'Keypad', 'MFRC522', 'TM1637Display', 'LedControl', 'Stepper', ...G_TYPES]);
const REFUSED = new Set(['struct', 'class', 'template', 'typedef', 'union', 'goto', 'namespace', 'using', 'new', 'delete', 'try', 'throw', 'operator', 'asm']);
/** Library types whose job a ready-made object does here. */
const READY = new Map([['MPU6050', 'imu'], ['Adafruit_MPU6050', 'imu'], ['NewPing', 'ultrasonic'], ['IRrecv', 'IrReceiver']]);
export const KEYWORDS = new Set([...PLAIN, 'unsigned', 'signed', 'const', 'static', 'volatile', 'if', 'else', 'for', 'while', 'do', 'switch', 'case', 'default', 'break', 'continue', 'return', 'enum', 'true', 'false']);

class Abort extends Error {}

const LEVELS = [['||'], ['&&'], ['|'], ['^'], ['&'], ['==', '!='], ['<', '>', '<=', '>='], ['<<', '>>'], ['+', '-'], ['*', '/', '%']];
const SETS = new Set(['=', '+=', '-=', '*=', '/=', '%=', '&=', '|=', '^=', '<<=', '>>=']);

export function parse(toks: Tok[], diags: Diag[]): Program {
  let p = 0;
  /** Names given to an `enum`. They hold plain numbers. */
  const enums = new Set<string>();
  const cur = () => toks[p];
  const peek = (n = 1) => toks[Math.min(p + n, toks.length - 1)];
  const is = (s: string) => cur().s === s && (cur().k === 'op' || cur().k === 'id');
  const prev = () => toks[Math.max(0, p - 1)];

  const report = (t: Tok, key: MsgKey, v: Slots = {}, severity: Diag['severity'] = 'error') =>
    diags.push({ line: t.line, col: t.col, len: Math.max(1, t.len), severity, msg: message(key, v) });
  const fail = (t: Tok, key: MsgKey, v: Slots = {}): never => {
    report(t, key, v);
    throw new Abort();
  };
  const accept = (s: string) => (is(s) ? toks[p++] : null);
  const show = (t: Tok) => (t.k === 'eof' ? WANT.end : t.k === 'str' ? `"${t.s}"` : t.s);
  const need = (s: string, open?: Tok): Tok => {
    if (is(s)) return toks[p++];
    if (s === ';') {
      const e = prev();
      return fail({ ...e, col: e.col + e.len - 1, len: 1 }, 'semicolon');
    }
    if (open && cur().k === 'eof') return fail(open, 'unclosed', { open: open.s, close: s });
    return fail(cur(), 'expected', { want: s, got: show(cur()) });
  };
  const ident = (): Tok => (cur().k === 'id' && !KEYWORDS.has(cur().s) ? toks[p++] : fail(cur(), 'expected', { want: WANT.name, got: show(cur()) }));

  const startsType = (n = 0) => {
    const t = peek(n);
    return t.k === 'id' && (PLAIN.has(t.s) || CLASS_TYPES.has(t.s) || enums.has(t.s) || ['unsigned', 'signed', 'const', 'static', 'volatile', 'PROGMEM'].includes(t.s));
  };
  const type = (): TypeRef => {
    const tok = cur();
    let isConst = false, isStatic = false, unsigned = false, signed = false;
    const words: string[] = [];
    for (;;) {
      if (accept('const')) isConst = true;
      else if (accept('static')) isStatic = true;
      else if (accept('volatile') || accept('PROGMEM')) continue;
      else if (accept('unsigned')) unsigned = true;
      else if (accept('signed')) signed = true;
      else if (cur().k === 'id' && (PLAIN.has(cur().s) || (CLASS_TYPES.has(cur().s) && !words.length))) {
        if (words.length && !(['long', 'short', 'int', 'double'].includes(cur().s))) break;
        words.push(toks[p++].s);
      } else if (!words.length && enums.has(cur().s)) { p++; words.push('int'); } else break;
    }
    let name = words.join(' ');
    if (name === 'long long' || name === 'long long int') return fail(tok, 'unsupported', { x: 'long long' });
    if (name === 'long int') name = 'long';
    if (name === 'short int') name = 'short';
    if (name === 'long double') name = 'double';
    if (!name) name = unsigned || signed ? 'int' : '';
    if (!name) return fail(cur(), 'expected', { want: WANT.type, got: show(cur()) });
    if (unsigned) name = name === 'char' ? 'byte' : `unsigned ${name}`;
    else if (signed && name === 'char') name = 'int8_t';
    if (is('*')) {
      if (name === 'char') { p++; name = 'cstr'; if (accept('const')) isConst = true; } else return fail(cur(), 'unsupported', { x: `${name} *` });
    }
    if (is('&')) return fail(cur(), 'unsupported', { x: `${name} &` });
    if (name === 'auto') return fail(tok, 'unsupported', { x: 'auto' });
    return { name, isConst, isStatic, tok };
  };

  const primary = (): Expr => {
    const t = cur();
    if (t.k === 'num') { p++; return { e: 'num', tok: t }; }
    if (t.k === 'chr') { p++; return { e: 'chr', tok: t }; }
    if (t.k === 'str') { p++; return { e: 'str', tok: t }; }
    if (is('(')) {
      p++;
      const e = expr();
      need(')', t);
      return e;
    }
    if (is('{')) {
      p++;
      const items: Expr[] = [];
      while (!is('}') && cur().k !== 'eof') {
        items.push(is('{') ? primary() : assign());
        if (!accept(',')) break;
      }
      need('}', t);
      return { e: 'list', items, tok: t };
    }
    if (t.k === 'id') {
      if (REFUSED.has(t.s)) fail(t, 'unsupported', { x: t.s });
      // `int(x)` and `String(x)` read as conversions.
      if (PLAIN.has(t.s) || t.s === 'unsigned') {
        const ty = type();
        const open = need('(');
        const a = is(')') ? null : assign();
        const args = a ? [a] : [];
        while (accept(',')) args.push(assign());
        need(')', open);
        if (ty.name === 'String') return { e: 'call', name: ty.tok, args, tok: ty.tok };
        if (!a) return fail(cur(), 'expected', { want: WANT.value, got: ')' });
        return { e: 'cast', type: ty, a, tok: t };
      }
      if (KEYWORDS.has(t.s) && t.s !== 'true' && t.s !== 'false') fail(t, 'expected', { want: WANT.value, got: t.s });
      p++;
      return { e: 'id', tok: t };
    }
    return fail(t, 'expected', { want: WANT.value, got: show(t) });
  };
  const callArgs = (): Expr[] => {
    const open = need('(');
    const args: Expr[] = [];
    if (!is(')')) do args.push(assign()); while (accept(','));
    need(')', open);
    return args;
  };
  const postfix = (): Expr => {
    let e = primary();
    for (;;) {
      const t = cur();
      if (is('(')) {
        if (e.e !== 'id') fail(t, 'notFunction', { x: '(...)' });
        if (e.tok.s === 'sizeof' && startsType(1)) {
          p++;
          const ty = type();
          need(')', t);
          e = { e: 'call', name: e.tok, args: [{ e: 'cast', type: ty, a: { e: 'num', tok: { ...t, k: 'num', s: '0', v: 0 } }, tok: t }], tok: e.tok };
          continue;
        }
        e = { e: 'call', name: (e as { tok: Tok }).tok, args: callArgs(), tok: e.tok };
      } else if (is('[')) {
        p++;
        const i = expr();
        need(']', t);
        e = { e: 'index', a: e, i, tok: e.tok };
      } else if (is('.')) {
        p++;
        const name = cur().k === 'id' ? toks[p++] : fail(cur(), 'expected', { want: WANT.name, got: show(cur()) });
        e = is('(') ? { e: 'method', obj: e, name, args: callArgs(), tok: name } : { e: 'field', obj: e, name, tok: name };
      } else if (is('->') || is('::')) fail(t, 'unsupported', { x: t.s });
      else if (is('++') || is('--')) { p++; e = { e: 'post', op: t.s, a: e, tok: t }; }
      else return e;
    }
  };
  const unary = (): Expr => {
    const t = cur();
    if (t.k === 'op' && ['!', '-', '+', '~', '++', '--'].includes(t.s)) { p++; return { e: 'un', op: t.s, a: unary(), tok: t }; }
    if (is('&') || is('*')) {
      // `&Wire` appears in every SSD1306 example and carries no meaning here.
      if (is('&') && peek().s === 'Wire') { p++; return postfix(); }
      // `DallasTemperature sensors(&oneWire);` hands one object to another.
      if (is('&') && peek().k === 'id' && ['(', ','].includes(prev().s)) { p++; return { e: 'un', op: '&', a: postfix(), tok: t }; }
      fail(t, 'unsupported', { x: `${t.s}x (pointer)` });
    }
    if (is('(') && startsType(1)) {
      const save = p;
      p++;
      const ty = type();
      if (accept(')')) return { e: 'cast', type: ty, a: unary(), tok: t };
      p = save;
    }
    return postfix();
  };
  const binary = (lv: number): Expr => {
    if (lv === LEVELS.length) return unary();
    let a = binary(lv + 1);
    while (cur().k === 'op' && LEVELS[lv].includes(cur().s)) {
      const tok = toks[p++];
      a = { e: 'bin', op: tok.s, a, b: binary(lv + 1), tok };
    }
    return a;
  };
  const assign = (): Expr => {
    const c = binary(0);
    if (is('?')) {
      const tok = toks[p++];
      const a = assign();
      need(':');
      return { e: 'cond', c, a, b: assign(), tok };
    }
    if (cur().k === 'op' && SETS.has(cur().s)) {
      const tok = toks[p++];
      return { e: 'set', op: tok.s, a: c, b: assign(), tok };
    }
    return c;
  };
  const expr = (): Expr => assign();

  const declarators = (ty: TypeRef, first?: Tok): Declarator[] => {
    const vars: Declarator[] = [];
    let name = first ?? ident();
    for (;;) {
      const dims: (Expr | null)[] = [];
      while (is('[')) {
        const o = toks[p++];
        dims.push(is(']') ? null : expr());
        need(']', o);
      }
      accept('PROGMEM');
      let init: Expr | null = null;
      let args: Expr[] | null = null;
      if (accept('=')) {
        init = assign();
        // `Servo s = Servo();` and friends
        if (init.e === 'call' && CLASS_TYPES.has(init.name.s)) { args = init.args; init = null; }
      } else if (is('(')) args = callArgs();
      else if (is('{')) init = primary();
      vars.push({ name, dims, init, args });
      if (!accept(',')) break;
      if (is('*')) fail(cur(), 'unsupported', { x: `${ty.name} *` });
      name = ident();
    }
    return vars;
  };
  const enumeration = (): Stmt => {
    const tok = need('enum');
    if (cur().k === 'id' && !KEYWORDS.has(cur().s)) enums.add(toks[p++].s);
    const open = need('{');
    const items: { name: Tok; value: Expr | null }[] = [];
    while (!is('}') && cur().k !== 'eof') {
      const name = ident();
      items.push({ name, value: accept('=') ? assign() : null });
      if (!accept(',')) break;
    }
    need('}', open);
    need(';');
    return { s: 'enum', items, tok };
  };

  const block = (): Stmt[] => {
    const open = need('{');
    const body: Stmt[] = [];
    while (!is('}')) {
      if (cur().k === 'eof') fail(open, 'unclosed', { open: '{', close: '}' });
      const s = safe();
      if (s) body.push(s);
    }
    p++;
    return body;
  };
  /** A statement, or null after reporting an error and skipping to the next one. */
  const safe = (): Stmt | null => {
    const from = p;
    try {
      return statement();
    } catch (e) {
      if (!(e instanceof Abort)) throw e;
      if (cur().k === 'eof') throw e;
      // Resume at the next line, statement end or block edge.
      const line = prev().line;
      if (p === from) p++;
      while (cur().k !== 'eof' && !is('}') && !is('{') && cur().line === line && prev().s !== ';') p++;
      if (is('{')) block();
      if (diags.length > 12) throw e;
      return null;
    }
  };
  const condition = (): Expr => {
    const o = need('(');
    const c = expr();
    need(')', o);
    if (c.e === 'set' && c.op === '=') report(c.tok, 'assignInIf', {}, 'warning');
    return c;
  };
  const body = (what: string): Stmt => {
    if (is(';') && (peek().s === '{' || what === 'if')) report(cur(), 'emptyBody', { x: what }, 'warning');
    return statement();
  };

  const statement = (): Stmt => {
    const tok = cur();
    if (is('{')) return { s: 'block', body: block(), tok };
    if (is(';')) { p++; return { s: 'empty', tok }; }
    if (tok.k === 'id') {
      if (REFUSED.has(tok.s)) fail(tok, 'unsupported', { x: tok.s });
      switch (tok.s) {
        case 'if': {
          p++;
          const c = condition();
          const a = body('if');
          const b = accept('else') ? statement() : null;
          return { s: 'if', c, a, b, tok };
        }
        case 'else': return fail(tok, 'elseAlone');
        case 'while': { p++; const c = condition(); return { s: 'while', c, body: body('while'), tok }; }
        case 'do': {
          p++;
          const b = statement();
          need('while');
          const c = condition();
          need(';');
          return { s: 'do', c, body: b, tok };
        }
        case 'for': {
          p++;
          const o = need('(');
          let init: Stmt | null = null;
          if (!accept(';')) {
            const t = cur();
            init = startsType() ? { s: 'decl', type: type(), vars: [], tok: t } : { s: 'expr', e: expr(), tok: t };
            if (init.s === 'decl') init.vars = declarators(init.type);
            need(';');
          }
          const c = is(';') ? null : expr();
          need(';');
          const step: Expr[] = [];
          if (!is(')')) do step.push(expr()); while (accept(','));
          need(')', o);
          return { s: 'for', init, c, step, body: body('for'), tok };
        }
        case 'switch': {
          p++;
          const e = condition();
          const o = need('{');
          const cases: { value: Expr | null; body: Stmt[]; tok: Tok }[] = [];
          while (!is('}')) {
            if (cur().k === 'eof') fail(o, 'unclosed', { open: '{', close: '}' });
            const t = cur();
            const value = accept('default') ? null : (need('case'), binary(0));
            need(':');
            const b: Stmt[] = [];
            while (!is('case') && !is('default') && !is('}') && cur().k !== 'eof') { const s = safe(); if (s) b.push(s); }
            cases.push({ value, body: b, tok: t });
          }
          p++;
          return { s: 'switch', e, cases, tok };
        }
        case 'break': case 'continue': p++; need(';'); return { s: tok.s, tok };
        case 'return': { p++; const e = is(';') ? null : expr(); need(';'); return { s: 'return', e, tok }; }
        case 'enum': return enumeration();
      }
      if (startsType() && peek().s !== '(') {
        const ty = type();
        const vars = declarators(ty);
        need(';');
        return { s: 'decl', type: ty, vars, tok };
      }
      // `Int x = 5;` or `intt x;`: two names in a row can only be a misspelt type.
      if (peek().k === 'id' && !KEYWORDS.has(tok.s)) {
        if (READY.has(tok.s)) fail(tok, 'ready', { x: tok.s, y: READY.get(tok.s)! });
        const y = closest(tok.s, [...PLAIN, ...CLASS_TYPES, 'unsigned', 'const', 'return', 'else']);
        if (y) fail(tok, 'unknownType', { x: tok.s, y });
      }
    }
    const e = expr();
    if (e.e === 'bin' && e.op === '==') report(e.tok, 'uselessCompare', {}, 'warning');
    need(';');
    return { s: 'expr', e, tok };
  };

  const prog: Program = { globals: [], funcs: [] };
  const skipTop = () => {
    let depth = 0;
    while (cur().k !== 'eof') {
      if (is('{')) depth++;
      if (is('}')) { depth--; if (depth <= 0) { p++; return; } }
      if (depth === 0 && is(';')) { p++; return; }
      p++;
    }
  };
  while (cur().k !== 'eof' && diags.length < 12) {
    try {
      const tok = cur();
      if (accept(';')) continue;
      if (is('}')) { p++; report(tok, 'extraBrace'); continue; }
      if (is('enum')) { prog.globals.push(enumeration()); continue; }
      if (tok.k === 'id' && REFUSED.has(tok.s)) fail(tok, 'unsupported', { x: tok.s });
      if (!startsType()) {
        if (tok.k === 'id' && peek().k === 'id') {
          if (READY.has(tok.s)) fail(tok, 'ready', { x: tok.s, y: READY.get(tok.s)! });
          const y = closest(tok.s, [...PLAIN, ...CLASS_TYPES, 'unsigned', 'const']);
          fail(tok, y ? 'unknownType' : 'unknown', { x: tok.s, y: y ?? '' });
        }
        fail(tok, 'outsideFunction');
      }
      const ty = type();
      const name = ident();
      // `void setup()` is a function; `DHT dht(2, DHT22);` is an object.
      if (is('(') && !CLASS_TYPES.has(ty.name)) {
        const open = toks[p++];
        const params: Param[] = [];
        if (is('void') && peek().s === ')') p++;
        if (!is(')')) do {
          const pt = type();
          const pn = ident();
          let dims = 0;
          while (accept('[')) { if (!is(']')) expr(); need(']'); dims++; }
          if (is('=')) fail(cur(), 'unsupported', { x: `${pn.s} = ...` });
          params.push({ type: pt, name: pn, dims });
        } while (accept(','));
        need(')', open);
        if (accept(';')) continue;
        if (!is('{')) fail(cur(), 'expected', { want: '{', got: show(cur()) });
        prog.funcs.push({ type: ty, name, params, body: block() } satisfies Func);
      } else {
        const vars = declarators(ty, name);
        need(';');
        prog.globals.push({ s: 'decl', type: ty, vars, tok });
      }
    } catch (e) {
      if (!(e instanceof Abort)) throw e;
      skipTop();
    }
  }
  return prog;
}
