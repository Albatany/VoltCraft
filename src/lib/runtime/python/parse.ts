import { Bad, lex, type Report, type Tok } from './lex';
import { WANT, type MsgKey, type Slots } from '../diag';

export type Ex =
  | { e: 'num'; v: number; float: boolean; t: Tok } | { e: 'str'; s: string; t: Tok } | { e: 'fstr'; parts: (string | { x: Ex; spec: string; conv: string; name: string })[]; t: Tok }
  | { e: 'name'; s: string; t: Tok } | { e: 'const'; v: 'null' | 'true' | 'false'; t: Tok }
  | { e: 'list' | 'tuple'; items: Ex[]; t: Tok } | { e: 'dict'; items: [Ex, Ex][]; t: Tok } | { e: 'comp'; x: Ex; loops: { to: Ex; from: Ex; when: Ex[] }[]; t: Tok }
  | { e: 'bin'; op: string; a: Ex; b: Ex; t: Tok } | { e: 'un'; op: string; a: Ex; t: Tok } | { e: 'cmp'; first: Ex; rest: { op: string; b: Ex }[]; t: Tok } | { e: 'and' | 'or'; a: Ex; b: Ex; t: Tok }
  | { e: 'if'; c: Ex; a: Ex; b: Ex; t: Tok } | { e: 'attr'; a: Ex; s: string; t: Tok } | { e: 'call'; f: Ex; args: Ex[]; kw: { k: Tok; v: Ex }[]; t: Tok } | { e: 'item'; a: Ex; i: Ex; t: Tok }
  | { e: 'slice'; from: Ex | null; to: Ex | null; step: Ex | null; t: Tok } | { e: 'lambda'; args: Arg[]; x: Ex; t: Tok };
export interface Arg { name: Tok; init: Ex | null }
export type St =
  | { s: 'expr'; x: Ex; t: Tok } | { s: 'set'; to: Ex[]; x: Ex; t: Tok } | { s: 'aug'; to: Ex; op: string; x: Ex; t: Tok } | { s: 'if'; c: Ex; a: St[]; b: St[] | null; t: Tok }
  | { s: 'while'; c: Ex; body: St[]; other: St[] | null; t: Tok } | { s: 'for'; to: Ex; from: Ex; body: St[]; other: St[] | null; t: Tok } | { s: 'def'; name: Tok; args: Arg[]; body: St[]; t: Tok }
  | { s: 'return'; x: Ex | null; t: Tok } | { s: 'break' | 'continue' | 'pass'; t: Tok } | { s: 'global'; names: Tok[]; t: Tok } | { s: 'import'; module: Tok; path: string; as: Tok | null; t: Tok }
  | { s: 'from'; path: string; names: { name: Tok; as: Tok }[] | null; t: Tok } | { s: 'try'; body: St[]; hands: { kinds: Tok[]; as: Tok | null; body: St[] }[]; end: St[] | null; t: Tok } | { s: 'raise'; x: Ex | null; t: Tok } | { s: 'with'; x: Ex; as: Ex | null; body: St[]; t: Tok };

export const WORDS = new Set(['False', 'None', 'True', 'and', 'as', 'break', 'continue', 'def', 'elif', 'else', 'except', 'finally', 'for', 'from', 'global', 'if', 'import', 'in', 'is', 'lambda', 'not', 'or', 'pass', 'raise', 'return', 'try', 'while', 'with']);
const LATER = new Set(['class', 'async', 'await', 'yield', 'assert', 'del', 'nonlocal', 'match']);
const LEVELS = [['|'], ['^'], ['&'], ['<<', '>>'], ['+', '-'], ['*', '/', '//', '%']];
const AUG = new Set(['+=', '-=', '*=', '/=', '//=', '%=', '**=', '&=', '|=', '^=', '<<=', '>>=']);
const COMPARE = new Set(['==', '!=', '<', '>', '<=', '>=']);
/** Lines that give away an Arduino sketch. */
const SKETCH = /^\s*(void\s+\w+\s*\(|#include|int\s+\w+\s*=|const\s+\w+|pinMode\s*\(|digitalWrite\s*\()/m;

export function parse(src: string, report: Report): St[] {
  if (SKETCH.test(src)) { const line = src.slice(0, src.search(SKETCH)).split('\n').length + (/^\n/.test(src.slice(src.search(SKETCH))) ? 1 : 0); report({ line, col: 1, len: 12 }, 'pySketch'); throw new Bad(); }
  return new Parser(lex(src, report), report).program();
}
/** An expression inside an f-string, moved to where it stands in the file. */
function inside(src: string, at: Tok, col: number, report: Report): Ex {
  const here: Report = (p, key, v, sev) => report({ line: at.line, col: col + p.col - 1, len: p.len }, key, v, sev);
  const toks = lex(src.trim(), here).map((t) => ({ ...t, line: at.line, col: col + t.col - 1 }));
  return new Parser(toks, here).alone();
}

class Parser {
  private p = 0;
  constructor(private toks: Tok[], private report: Report) {}
  private get cur() { return this.toks[this.p]; }
  private get prev() { return this.toks[Math.max(0, this.p - 1)]; }
  /** What the current token is, asked afresh each time. */
  private at(...k: Tok['k'][]) { return k.includes(this.toks[this.p].k); }
  private is(s: string) { const t = this.cur; return t.s === s && (t.k === 'op' || (t.k === 'name' && WORDS.has(s))); }
  private take(s: string) { return this.is(s) ? this.toks[this.p++] : null; }
  private fail(t: Tok, key: MsgKey, v: Slots = {}): never { this.report(t, key, v); throw new Bad(); }
  private show(t: Tok) { return t.k === 'line' || t.k === 'end' || t.k === 'out' ? WANT.line : t.k === 'str' ? `"${t.s.slice(0, 20)}"` : t.k === 'in' ? WANT.space : t.s; }
  private need(s: string): Tok { return this.take(s) ?? this.fail(this.cur, 'expected', { want: s, got: this.show(this.cur) }); }
  private name(): Tok { const t = this.cur; if (t.k === 'name' && !WORDS.has(t.s)) { this.p++; return t; } return this.fail(t, 'expected', { want: WANT.name, got: this.show(t) }); }

  program(): St[] { const out: St[] = []; while (this.cur.k !== 'end') { if (this.cur.k === 'in') this.fail(this.cur, 'pyMore'); if (this.cur.k === 'line' || this.cur.k === 'out') { this.p++; continue; } out.push(...this.line()); } return out; }
  alone(): Ex { const x = this.tuple(); if (this.cur.k !== 'line' && this.cur.k !== 'end') this.fail(this.cur, 'expected', { want: '}', got: this.show(this.cur) }); return x; }

  /** One line: a block, or small statements that `;` keeps together. */
  private line(): St[] {
    const t = this.cur;
    if (t.k === 'name') switch (t.s) {
      case 'if': return [this.branch()];
      case 'while': { this.p++; const c = this.ternary(), body = this.block('while'); return [{ s: 'while', c, body, other: this.take('else') ? this.block('else') : null, t }]; }
      case 'for': { this.p++; const to = this.targets(); this.need('in'); const from = this.tuple(), body = this.block('for'); return [{ s: 'for', to, from, body, other: this.take('else') ? this.block('else') : null, t }]; }
      case 'def': {
        this.p++;
        const name = this.name();
        this.need('(');
        const args = this.params(')');
        this.need(')');
        if (this.take('->')) this.ternary();
        return [{ s: 'def', name, args, body: this.block('def'), t }];
      }
      case 'with': { this.p++; const x = this.ternary(), as = this.take('as') ? this.postfix() : null; if (as) this.target(as); return [{ s: 'with', x, as, body: this.block('with'), t }]; }
      case 'try': {
        this.p++;
        const body = this.block('try'), hands: Extract<St, { s: 'try' }>['hands'] = [];
        while (this.is('except')) { this.p++; const kinds: Tok[] = []; if (this.take('(')) { do kinds.push(this.name()); while (this.take(',')); this.need(')'); } else if (this.cur.k === 'name') kinds.push(this.name()); const as = this.take('as') ? this.name() : null; hands.push({ kinds, as, body: this.block('except') }); }
        const end = this.take('finally') ? this.block('finally') : null;
        if (!hands.length && !end) this.fail(this.cur, 'expected', { want: 'except', got: this.show(this.cur) });
        return [{ s: 'try', body, hands, end, t }];
      }
      case 'elif': case 'else': case 'except': case 'finally': this.fail(t, 'pyAlone', { x: t.s, y: t.s === 'elif' || t.s === 'else' ? 'if' : 'try' });
    }
    const out: St[] = [this.small()];
    while (this.is(';')) { const semi = this.toks[this.p++]; if (this.cur.k === 'line') { this.report(semi, 'pySemi', {}, 'warning'); break; } out.push(this.small()); }
    if (this.cur.k !== 'line' && this.cur.k !== 'end') {
      const c = this.cur;
      if (c.k === 'op' && c.s === ':') this.fail(c, 'pyStray');
      if (out[0].s === 'expr' && out[0].x.e === 'name') { const w = out[0].x.s; if (w === 'print') this.fail(out[0].t, 'pyPrint'); if (['If', 'While', 'For', 'Def', 'Else', 'Elif', 'Import', 'From', 'Return'].includes(w)) this.fail(out[0].t, 'pyDid', { x: w, y: w.toLowerCase() }); }
      this.fail(c, 'pyJoin', { x: this.show(c) });
    }
    if (this.cur.k === 'line') this.p++;
    return out;
  }
  private branch(): St {
    const t = this.toks[this.p++], c = this.ternary(), a = this.block(t.s);
    return { s: 'if', c, a, b: this.is('elif') ? [this.branch()] : this.take('else') ? this.block('else') : null, t };
  }
  private block(of: string): St[] {
    if (!this.is(':')) { const q = this.cur; if (q.k === 'op' && q.s === '=') this.fail(q, 'pyEquals'); if (q.k === 'op' && q.s === '{') this.fail(q, 'pyBrace'); const e = this.prev; this.fail({ ...e, col: e.col + e.len - 1, len: 1 }, 'pyColon', { x: of }); }
    this.p++;
    if (!this.at('line')) { const out = [this.small()]; while (this.take(';')) if (!this.at('line')) out.push(this.small()); if (this.at('line')) this.p++; return out; }
    this.p++;
    if (!this.at('in')) this.fail(this.at('end', 'out') ? this.prev : this.cur, 'pyBlock', { x: of });
    this.p++;
    const out: St[] = [];
    while (!this.at('out', 'end')) { if (this.at('in')) this.fail(this.cur, 'pyMore'); if (this.at('line')) { this.p++; continue; } out.push(...this.line()); }
    if (this.at('out')) this.p++;
    return out;
  }
  private path(): string { let s = this.name().s; while (this.take('.')) s += `.${this.name().s}`; return s; }
  private small(): St {
    const t = this.cur;
    if (t.k === 'name') {
      if (LATER.has(t.s) && !(this.toks[this.p + 1].k === 'op' && /^[=.([]/.test(this.toks[this.p + 1].s))) this.fail(t, 'pyLater', { x: t.s });
      switch (t.s) {
        case 'pass': case 'break': case 'continue': this.p++; return { s: t.s, t };
        case 'return': { this.p++; return { s: 'return', x: this.cur.k === 'line' || this.is(';') ? null : this.tuple(), t }; }
        case 'raise': { this.p++; return { s: 'raise', x: this.cur.k === 'line' ? null : this.ternary(), t }; }
        case 'global': { this.p++; const names = [this.name()]; while (this.take(',')) names.push(this.name()); return { s: 'global', names, t }; }
        case 'import': { this.p++; const first = this.cur, path = this.path(), as = this.take('as') ? this.name() : null; if (this.is(',')) this.fail(this.cur, 'pyImports'); return { s: 'import', module: { ...first, s: path.split('.')[0], len: path.length }, path, as, t }; }
        case 'from': {
          this.p++;
          const path = this.path();
          this.need('import');
          if (this.take('*')) return { s: 'from', path, names: null, t };
          const round = this.take('('), names: { name: Tok; as: Tok }[] = [];
          do { if (round && this.is(')')) break; const name = this.name(); names.push({ name, as: this.take('as') ? this.name() : name }); } while (this.take(','));
          if (round) this.need(')');
          return { s: 'from', path, names, t };
        }
      }
    }
    const x = this.tuple();
    if (this.cur.k === 'op' && AUG.has(this.cur.s)) { const op = this.toks[this.p++].s.slice(0, -1); this.target(x); return { s: 'aug', to: x, op, x: this.tuple(), t }; }
    if (this.is(':') && x.e === 'name') { this.p++; this.ternary(); if (!this.is('=')) this.fail(this.cur, 'expected', { want: '=', got: this.show(this.cur) }); }
    if (this.is('=')) { const to = [x]; let v = x; while (this.take('=')) { this.target(to.at(-1)!); v = this.tuple(); to.push(v); } to.pop(); return { s: 'set', to, x: v, t }; }
    if (this.cur.k === 'op' && this.cur.s === '+' && this.toks[this.p + 1]?.s === '+') this.fail(this.cur, 'pyPlus', { x: x.e === 'name' ? x.s : 'x' });
    return { s: 'expr', x, t };
  }
  private target(x: Ex): void {
    if (x.e === 'name' || x.e === 'attr' || x.e === 'item') return;
    if (x.e === 'tuple' || x.e === 'list') { x.items.forEach((i) => this.target(i)); return; }
    this.fail(x.t, x.e === 'const' ? 'pyWordTaken' : 'notAssignable', x.e === 'const' ? { x: x.t.s } : {});
  }
  private targets(): Ex { const first = this.postfix(), t = first.t; if (!this.is(',')) { this.target(first); return first; } const items = [first]; while (this.take(',')) items.push(this.postfix()); const out: Ex = { e: 'tuple', items, t }; this.target(out); return out; }
  private params(stop: string): Arg[] {
    const out: Arg[] = [];
    while (!this.is(stop)) {
      if (this.is('*') || this.is('**')) this.fail(this.cur, 'pyLater', { x: `${this.cur.s}args` });
      const name = this.name();
      if (stop === ')' && this.take(':')) this.ternary();
      const init = this.take('=') ? this.ternary() : null;
      if (!init && out.some((a) => a.init)) this.fail(name, 'pyOrder');
      out.push({ name, init });
      if (!this.take(',')) break;
    }
    return out;
  }

  // Expressions, the loosest first ---------------------------------------------
  private tuple(): Ex {
    const first = this.ternary(), t = first.t;
    if (!this.is(',')) return first;
    const items = [first];
    while (this.take(',')) { if (['line', 'end'].includes(this.cur.k) || this.is('=') || this.is(')')) break; items.push(this.ternary()); }
    return { e: 'tuple', items, t };
  }
  ternary(): Ex {
    const t = this.cur;
    if (this.take('lambda')) { const args = this.params(':'); this.need(':'); return { e: 'lambda', args, x: this.ternary(), t }; }
    const a = this.or();
    if (!this.is('if')) return a;
    this.p++;
    const c = this.or();
    this.need('else');
    return { e: 'if', c, a, b: this.ternary(), t };
  }
  private or(): Ex { let a = this.and(); while (this.is('or')) { const t = this.toks[this.p++]; a = { e: 'or', a, b: this.and(), t }; } if (this.cur.k === 'op' && this.cur.s === '|' && this.toks[this.p + 1]?.s === '|') this.fail(this.cur, 'pyWord', { x: '||', y: 'or' }); return a; }
  private and(): Ex { let a = this.not(); while (this.is('and')) { const t = this.toks[this.p++]; a = { e: 'and', a, b: this.not(), t }; } return a; }
  private not(): Ex { const t = this.take('not'); return t ? { e: 'un', op: 'not', a: this.not(), t } : this.compare(); }
  private compare(): Ex {
    const first = this.binary(0), t = this.cur, rest: { op: string; b: Ex }[] = [];
    for (;;) {
      let op = '';
      if (this.cur.k === 'op' && COMPARE.has(this.cur.s)) op = this.toks[this.p++].s;
      else if (this.take('in')) op = 'in';
      else if (this.is('not') && this.toks[this.p + 1].s === 'in') { this.p += 2; op = 'not in'; } else if (this.take('is')) op = this.take('not') ? 'is not' : 'is';
      if (!op) break;
      rest.push({ op, b: this.binary(0) });
    }
    return rest.length ? { e: 'cmp', first, rest, t } : first;
  }
  private binary(level: number): Ex {
    if (level === LEVELS.length) return this.unary();
    let a = this.binary(level + 1);
    while (this.cur.k === 'op' && LEVELS[level].includes(this.cur.s)) {
      // `i++` and `a || b` come from other languages, so they get a word of their own.
      const n = this.toks[this.p + 1];
      if ((this.cur.s === '+' || this.cur.s === '-') && n?.s === this.cur.s && (this.toks[this.p + 2]?.k === 'line' || this.toks[this.p + 2]?.s === ')')) this.fail(this.cur, 'pyPlus', { x: a.e === 'name' ? a.s : 'x' });
      if (this.cur.s === '|' && n?.s === '|') return a;
      if (this.cur.s === '&' && n?.s === '&') this.fail(this.cur, 'pyWord', { x: '&&', y: 'and' });
      const t = this.toks[this.p++];
      a = { e: 'bin', op: t.s, a, b: this.binary(level + 1), t };
    }
    return a;
  }
  private unary(): Ex {
    const t = this.cur;
    if (t.k === 'op' && (t.s === '-' || t.s === '+' || t.s === '~')) { this.p++; return { e: 'un', op: t.s, a: this.unary(), t }; }
    const a = this.postfix(), p = this.cur;
    if (this.take('**')) return { e: 'bin', op: '**', a, b: this.unary(), t: p };
    return a;
  }
  private postfix(): Ex {
    let a = this.atom();
    for (;;) {
      const t = this.cur;
      if (this.take('.')) { const n = this.cur; if (n.k !== 'name') this.fail(n, 'expected', { want: WANT.name, got: this.show(n) }); this.p++; a = { e: 'attr', a, s: n.s, t: n }; } else if (this.take('(')) {
        const args: Ex[] = [], kw: { k: Tok; v: Ex }[] = [];
        while (!this.is(')')) {
          if (this.is('*') || this.is('**')) this.fail(this.cur, 'pyLater', { x: `${this.cur.s}args` });
          if (this.cur.k === 'name' && this.toks[this.p + 1].k === 'op' && this.toks[this.p + 1].s === '=') { const k = this.name(); this.p++; kw.push({ k, v: this.ternary() }); } else { const x = this.ternary(); if (kw.length) this.fail(x.t, 'pyOrder'); args.push(this.is('for') ? this.loops(x, x.t) : x); }
          if (!this.take(',')) break;
        }
        this.need(')');
        a = { e: 'call', f: a, args, kw, t: a.t };
      } else if (this.take('[')) { a = { e: 'item', a, i: this.index(), t }; this.need(']'); } else return a;
    }
  }
  private index(): Ex {
    const t = this.cur, one = () => (this.is(':') || this.is(']') ? null : this.ternary()), from = one();
    if (!this.take(':')) return from ?? this.fail(t, 'expected', { want: '0', got: ']' });
    const to = one(), step = this.take(':') ? one() : null;
    return { e: 'slice', from, to, step, t };
  }
  private loops(x: Ex, t: Tok): Ex {
    const all: { to: Ex; from: Ex; when: Ex[] }[] = [];
    while (this.take('for')) { const to = this.targets(); this.need('in'); const from = this.or(), when: Ex[] = []; while (this.take('if')) when.push(this.or()); all.push({ to, from, when }); }
    return { e: 'comp', x, loops: all, t };
  }
  private atom(): Ex {
    const t = this.cur;
    if (t.k === 'num') { this.p++; return { e: 'num', v: t.v, float: !!t.float, t }; }
    if (t.k === 'str' || t.k === 'fstr') {
      // Texts that stand next to each other are one text.
      const parts: Extract<Ex, { e: 'fstr' }>['parts'] = [];
      while (this.cur.k === 'str' || this.cur.k === 'fstr') { const q = this.toks[this.p++]; if (q.k === 'str') parts.push(q.s); else for (const s of q.parts!) parts.push(typeof s === 'string' ? s : { x: inside(s.src, q, s.col, this.report), spec: s.spec, conv: s.conv, name: s.name }); }
      return parts.every((s) => typeof s === 'string') ? { e: 'str', s: parts.join(''), t } : { e: 'fstr', parts, t };
    }
    if (t.k === 'name') {
      if (t.s === 'True' || t.s === 'False' || t.s === 'None') { this.p++; return { e: 'const', v: t.s === 'None' ? 'null' : t.s === 'True' ? 'true' : 'false', t }; }
      if (!WORDS.has(t.s)) { this.p++; return { e: 'name', s: t.s, t }; }
      this.fail(t, 'expected', { want: WANT.value, got: t.s });
    }
    if (this.take('(')) { if (this.take(')')) return { e: 'tuple', items: [], t }; const x = this.tuple(); const y = this.is('for') ? this.loops(x, t) : x; this.need(')'); return y; }
    if (this.take('[')) { if (this.take(']')) return { e: 'list', items: [], t }; const first = this.ternary(); if (this.is('for')) { const c = this.loops(first, t); this.need(']'); return c; } const items = [first]; while (this.take(',')) { if (this.is(']')) break; items.push(this.ternary()); } this.need(']'); return { e: 'list', items, t }; }
    if (this.take('{')) { const items: [Ex, Ex][] = []; while (!this.is('}')) { const k = this.ternary(); this.need(':'); items.push([k, this.ternary()]); if (!this.take(',')) break; } this.need('}'); return { e: 'dict', items, t }; }
    return this.fail(t, 'expected', { want: WANT.value, got: this.show(t) });
  }
}
