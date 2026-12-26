import type { Compiled } from '../compile';
import { closest, type Diag, type MsgKey, type Slots } from '../diag';
import { Bad, reporter, type Report, type Tok } from './lex';
import { BUILTINS, NAMES, TROUBLE } from './names';
import { parse, type Arg, type Ex, type St } from './parse';

/** Turns a Python program into the same kind of generator an Arduino sketch becomes, so clock, pins and the stop button work alike. */
export function compilePython(src: string): Compiled {
  const diags: Diag[] = [], report = reporter(diags);
  let js = '';
  const gen = new Gen(report);
  try {
    const all = parse(src, report);
    js = gen.program(all);
  } catch (e) { if (!(e instanceof Bad)) throw e; }
  const ok = !diags.some((d) => d.severity === 'error');
  diags.sort((a, b) => Number(a.severity === 'warning') - Number(b.severity === 'warning') || a.line - b.line || a.col - b.col);
  return { ok, js: ok ? js : '', diags, pins: [], usesSerial: true };
}

const FROM = new Map(Object.entries(NAMES).flatMap(([m, l]) => l.map((n) => [n, m] as const)).reverse());
interface Scope { names: Map<string, string>; globals: Set<string>; fn: boolean }
const text = (s: string) => JSON.stringify(s).replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');

class Gen {
  private scopes: Scope[] = [];
  private n = 0;
  private loops = 0;
  private fns = 0;
  constructor(private report: Report) {}
  private fail(t: Tok, key: MsgKey, v: Slots = {}): never { this.report(t, key, v); throw new Bad(); }
  private temp() { return `t${this.n++}`; }

  program(body: St[]): string {
    const top: Scope = { names: new Map(), globals: new Set(), fn: false };
    this.gather(body, top);
    this.scopes = [top];
    const code = this.body(body), vars = [...top.names.values()];
    return `"use strict";const P=$.py;\nreturn function*(){${vars.length ? `let ${vars.join(',')};` : ''}\n${code}\nyield* P.end();\n};`;
  }
  /** Every name a block fills in belongs to it, wherever in the block that happens. */
  private gather(list: readonly St[], s: Scope) {
    const add = (n: string) => { if (!s.globals.has(n) && !s.names.has(n)) s.names.set(n, `${s.fn ? 'l' : 'g'}${this.n++}_${n.replace(/[^\w]/g, '_')}`); };
    const to = (x: Ex): void => { if (x.e === 'name') add(x.s); else if (x.e === 'tuple' || x.e === 'list') x.items.forEach(to); };
    for (const st of list) switch (st.s) {
      case 'global': for (const n of st.names) { s.globals.add(n.s); const root = this.scopes[0] ?? s; if (!root.names.has(n.s)) root.names.set(n.s, `g${this.n++}_${n.s.replace(/[^\w]/g, '_')}`); } break;
      case 'set': st.to.forEach(to); break;
      case 'aug': to(st.to); break;
      case 'def': add(st.name.s); break;
      case 'import': add((st.as ?? st.module).s); break;
      case 'from': if (st.names) st.names.forEach((q) => add(q.as.s)); else (NAMES[st.path] ?? []).forEach(add); break;
      case 'if': this.gather(st.a, s); if (st.b) this.gather(st.b, s); break;
      case 'while': this.gather(st.body, s); if (st.other) this.gather(st.other, s); break;
      case 'for': to(st.to); this.gather(st.body, s); if (st.other) this.gather(st.other, s); break;
      case 'with': if (st.as) to(st.as); this.gather(st.body, s); break;
      case 'try': this.gather(st.body, s); st.hands.forEach((h) => { if (h.as) add(h.as.s); this.gather(h.body, s); }); if (st.end) this.gather(st.end, s); break;
      default:
    }
  }
  private find(n: string): string | null { for (let i = this.scopes.length - 1; i >= 0; i--) { const s = this.scopes[i]; if (s.globals.has(n)) return this.scopes[0].names.get(n)!; const q = s.names.get(n); if (q) return q; } return null; }
  private name(t: Tok): string {
    const q = this.find(t.s);
    if (q) return `(${q}===undefined?P.unbound(${text(t.s)}):${q})`;
    if (t.s === '__name__') return '"__main__"';
    if (BUILTINS.includes(t.s) || TROUBLE.includes(t.s)) return `P.builtin(${text(t.s)})`;
    const home = FROM.get(t.s) ?? (Object.hasOwn(NAMES, t.s) ? t.s : null);
    if (home) return this.fail(t, 'pyImport', { x: t.s, y: home === t.s ? `import ${t.s}` : `from ${home} import ${t.s}` });
    if (t.s === 'GPIO') return this.fail(t, 'pyImport', { x: 'GPIO', y: 'import RPi.GPIO as GPIO' });
    if (['true', 'false', 'none', 'null'].includes(t.s)) return this.fail(t, 'pyDid', { x: t.s, y: { true: 'True', false: 'False' }[t.s] ?? 'None' });
    const y = closest(t.s, [...this.scopes.flatMap((s) => [...s.names.keys()]), ...BUILTINS]);
    return this.fail(t, y ? 'pyDid' : 'pyUnknown', { x: t.s, y: y ?? '' });
  }

  // Statements ------------------------------------------------------------------
  /** Goes on after a mistake, so one look shows all of them. */
  private body(list: readonly St[]): string { return list.map((s) => { try { return `$.line=${s.t.line};${this.st(s)}`; } catch (e) { if (!(e instanceof Bad)) throw e; return ''; } }).join('\n'); }
  /** Python takes its time, so a pass costs more of it than in a compiled sketch. */
  private pass() { return '$.us+=32;if($.tick())yield* $.pause();'; }
  private st(s: St): string {
    switch (s.s) {
      case 'expr':
        if (s.x.e === 'attr' && !(s.x.a.e === 'name' && Object.hasOwn(NAMES, s.x.a.s))) this.report(s.x.t, 'pyCall', { x: s.x.a.e === 'name' ? `${s.x.a.s}.${s.x.s}` : s.x.s }, 'warning');
        else if (s.x.e === 'cmp' && s.x.rest[0].op === '==') this.report(s.x.t, 'uselessCompare', {}, 'warning');
        return `${this.ex(s.x)};`;
      case 'set': { const v = this.temp(); return `{const ${v}=${this.ex(s.x)};${s.to.map((x) => this.put(x, v)).join('')}}`; }
      case 'aug': {
        const v = this.ex(s.x);
        if (s.to.e === 'name') return this.put(s.to, `P.op(${text(s.op)},${this.ex(s.to)},${v})`);
        const o = this.temp(), k = this.temp();
        if (s.to.e === 'attr') return `{const ${o}=${this.ex(s.to.a)};P.setattr(${o},${text(s.to.s)},P.op(${text(s.op)},P.attr(${o},${text(s.to.s)}),${v}));}`;
        if (s.to.e === 'item') return `{const ${o}=${this.ex(s.to.a)},${k}=${this.ex(s.to.i)};P.setitem(${o},${k},P.op(${text(s.op)},P.item(${o},${k}),${v}));}`;
        return this.fail(s.t, 'notAssignable');
      }
      case 'if': return `if(P.t(${this.ex(s.c)})){${this.body(s.a)}}${s.b ? `else{${this.body(s.b)}}` : ''}`;
      case 'while': {
        // `while True:` without a pause is what a first program often looks like. It works, but it deserves a word.
        if (s.c.e === 'const' && s.c.v === 'true' && !waits(s.body)) this.report(s.t, 'pyNoWait', {}, 'warning');
        const done = s.other ? this.temp() : '';
        this.loops++;
        const body = `while($.line=${s.t.line},P.t(${this.ex(s.c)})){${this.pass()}${this.within(s.body, done)}}`;
        this.loops--;
        return s.other ? `{let ${done}=true;${body}if(${done}){${this.body(s.other)}}}` : body;
      }
      case 'for': {
        const v = this.temp(), done = s.other ? this.temp() : '', from = this.ex(s.from);
        this.loops++;
        const body = `for(const ${v} of P.iter(${from})){${this.pass()}${this.put(s.to, v)}${this.within(s.body, done)}}`;
        this.loops--;
        return s.other ? `{let ${done}=true;${body}if(${done}){${this.body(s.other)}}}` : body;
      }
      case 'break': case 'continue': if (!this.loops) this.fail(s.t, 'outsideLoop', { x: s.s }); return s.s === 'break' && this.breaks ? `${this.breaks}=false;break;` : `${s.s};`;
      case 'pass': case 'global': return '';
      case 'def': return `${this.find(s.name.s)}=${this.fn(s.name.s, s.args, () => `${this.body(s.body)}\nreturn null;`, s.body)};`;
      case 'return': if (!this.fns) this.fail(s.t, 'pyReturn'); return `return ${s.x ? this.ex(s.x) : 'null'};`;
      case 'import': {
        const known = Object.keys(NAMES).some((k) => k === s.path || k.startsWith(`${s.path}.`));
        if (!known) this.noModule(s.t, s.module, s.path);
        return `${this.find((s.as ?? s.module).s)}=P.mod(${text(s.as ? s.path : s.path.split('.')[0])});`;
      }
      case 'from': {
        const l = NAMES[s.path];
        if (!l) { const sub = s.names?.length === 1 && NAMES[`${s.path}.${s.names[0].name.s}`]; if (sub) return `${this.find(s.names![0].as.s)}=P.mod(${text(`${s.path}.${s.names![0].name.s}`)});`; this.noModule(s.t, s.t, s.path); }
        return (s.names ?? l.map((n) => ({ name: { ...s.t, s: n }, as: { ...s.t, s: n } }))).map(({ name, as }) => { if (!l.includes(name.s)) { const y = closest(name.s, l); this.fail(name, y ? 'pyNoNameDid' : 'pyNoName', { m: s.path, x: name.s, y: y ?? '' }); } return `${this.find(as.s)}=P.from(${text(s.path)},${text(name.s)});`; }).join('');
      }
      case 'raise': return `P.throws(${s.x ? this.ex(s.x) : 'null'});`;
      case 'with': { const o = this.temp(), v = this.temp(); return `{const ${o}=${this.ex(s.x)},${v}=P.enter(${o});${s.as ? this.put(s.as, v) : ''}try{${this.body(s.body)}}finally{P.leave(${o});}}`; }
      case 'try': {
        const e = this.temp();
        const hands = s.hands.map((h) => { for (const k of h.kinds) if (!TROUBLE.includes(k.s)) { const y = closest(k.s, TROUBLE); this.fail(k, y ? 'pyDid' : 'pyUnknown', { x: k.s, y: y ?? '' }); } return `if(P.catches(${e},${JSON.stringify(h.kinds.map((k) => k.s))})){${h.as ? `${this.find(h.as.s)}=P.told(${e});` : ''}${this.body(h.body)}}`; });
        return `try{${this.body(s.body)}}${hands.length ? `catch(${e}){${hands.join('else ')}else throw ${e};}` : ''}${s.end ? `finally{${this.body(s.end)}}` : ''}`;
      }
    }
  }
  /** Flag that a loop with an `else` clears when it is left early. */
  private breaks = '';
  private within(body: readonly St[], done: string) { const was = this.breaks; this.breaks = done; const s = this.body(body); this.breaks = was; return s; }
  private noModule(at: Tok, t: Tok, path: string): never { const all = Object.keys(NAMES), y = closest(path, all); return this.fail({ ...t, line: at.line }, y ? 'pyDid' : 'pyNoModule', y ? { x: path, y } : { x: path, list: all.slice(0, 5).map((k) => `\`${k}\``).join(', ') }); }
  private put(x: Ex, v: string): string {
    switch (x.e) {
      case 'name': return `${this.find(x.s)}=${v};`;
      case 'attr': return `P.setattr(${this.ex(x.a)},${text(x.s)},${v});`;
      case 'item': return `P.setitem(${this.ex(x.a)},${this.ex(x.i)},${v});`;
      case 'tuple': case 'list': { const l = this.temp(); return `{const ${l}=P.unpack(${v},${x.items.length});${x.items.map((q, i) => this.put(q, `${l}[${i}]`)).join('')}}`; }
      default: return this.fail(x.t, 'notAssignable');
    }
  }
  private fn(name: string, args: readonly Arg[], body: () => string, list: readonly St[] = []): string {
    const s: Scope = { names: new Map(), globals: new Set(), fn: true }, ps = args.map((a) => { const js = `p${this.n++}_${a.name.s.replace(/[^\w]/g, '_')}`; s.names.set(a.name.s, js); return js; }), init = args.map((a) => (a.init ? this.ex(a.init) : ''));
    const own = new Set(ps);
    this.gather(list, s);
    this.scopes.push(s); this.fns++;
    const [loops, breaks] = [this.loops, this.breaks];
    this.loops = 0; this.breaks = '';
    const code = body(), vars = [...s.names.values()].filter((v) => !own.has(v));
    this.loops = loops; this.breaks = breaks;
    this.scopes.pop(); this.fns--;
    return `P.fn(${text(name)},[${args.map((a, i) => `{name:${text(a.name.s)}${init[i] ? `,init:${init[i]}` : ''}}`)}],function*(${ps}){$.enter();try{${vars.length ? `let ${vars.join(',')};` : ''}${code}}finally{$.leave();}})`;
  }

  // Expressions --------------------------------------------------------------------
  private ex(x: Ex): string {
    switch (x.e) {
      case 'num': return x.float ? `P.real(${x.v})` : String(x.v);
      case 'str': return text(x.s);
      case 'fstr': return `(${x.parts.map((p) => (typeof p === 'string' ? text(p) : `${p.name ? `${text(p.name)}+` : ''}P.fmt(${this.ex(p.x)},${text(p.spec)},${text(p.conv || (p.name && !p.spec ? 'r' : ''))})`)).join('+') || '""'})`;
      case 'const': return x.v;
      case 'name': return this.name(x.t);
      case 'list': return `[${x.items.map((i) => this.ex(i))}]`;
      case 'tuple': return `P.tuple(${x.items.map((i) => this.ex(i))})`;
      case 'dict': return `P.dict([${x.items.map(([k, v]) => `[${this.ex(k)},${this.ex(v)}]`)}])`;
      case 'bin': return `P.op(${text(x.op)},${this.ex(x.a)},${this.ex(x.b)})`;
      case 'un': return x.op === '-' && x.a.e === 'num' && !x.a.float ? `(-${x.a.v})` : `P.un(${text(x.op)},${this.ex(x.a)})`;
      // `a and b` gives one of the two values, and only looks at the second when it has to.
      case 'and': return `(P.t(P.keep=${this.ex(x.a)})?${this.ex(x.b)}:P.keep)`;
      case 'or': return `(P.t(P.keep=${this.ex(x.a)})?P.keep:${this.ex(x.b)})`;
      case 'cmp': {
        if (x.rest.length === 1) return `P.cmp(${text(x.rest[0].op)},${this.ex(x.first)},${this.ex(x.rest[0].b)})`;
        // `0 < x < 10` asks both questions and looks at x once.
        const v = [this.ex(x.first), ...x.rest.map((r) => this.ex(r.b))];
        return `P.chain([${v}],${JSON.stringify(x.rest.map((r) => r.op))})`;
      }
      case 'if': return `(P.t(${this.ex(x.c)})?${this.ex(x.a)}:${this.ex(x.b)})`;
      case 'attr': return `P.attr(${this.ex(x.a)},${text(x.s)})`;
      case 'item': return `P.item(${this.ex(x.a)},${this.ex(x.i)})`;
      case 'slice': return `P.slice(${[x.from, x.to, x.step].map((q) => (q ? this.ex(q) : 'null'))})`;
      case 'call': return `(yield* P.call(${this.ex(x.f)},[${x.args.map((a) => this.ex(a))}]${x.kw.length ? `,{${x.kw.map((k) => `${text(k.k.s)}:${this.ex(k.v)}`)}}` : ''}))`;
      case 'lambda': return this.fn('lambda', x.args, () => `return ${this.ex(x.x)};`);
      case 'comp': {
        const s: Scope = { names: new Map(), globals: new Set(), fn: true }, out = this.temp();
        const from0 = this.ex(x.loops[0].from);
        for (const l of x.loops) this.gather([{ s: 'set', to: [l.to], x: x.x, t: x.t }], s);
        this.scopes.push(s);
        const inner = x.loops.reduceRight((body, l, i) => { const v = this.temp(); return `for(const ${v} of P.iter(${i ? this.ex(l.from) : from0})){${this.pass()}${this.put(l.to, v)}${l.when.map((w) => `if(!P.t(${this.ex(w)}))continue;`).join('')}${body}}`; }, `${out}.push(${this.ex(x.x)});`);
        this.scopes.pop();
        return `(yield* (function*(){const ${out}=[];${s.names.size ? `let ${[...s.names.values()]};` : ''}${inner}return ${out};})())`;
      }
    }
  }
}
/** Whether anything in a loop may let time pass or end it. A function of your own gets the benefit of the doubt. */
function waits(list: readonly St[]): boolean {
  let yes = false;
  JSON.stringify(list, (k, v: { s?: string; e?: string; f?: { e: string; s?: string } } | null) => {
    if (k === 't') return undefined;
    if (v && typeof v === 'object') {
      if (!v.e && ['break', 'return', 'raise'].includes(v.s ?? '')) yes = true;
      const f = v.e === 'call' ? v.f : null;
      if (f && (f.e === 'name' ? f.s === 'input' || !BUILTINS.includes(f.s ?? '') : /^(sleep|pause|wait|read|get_temp)/.test(f.s ?? ''))) yes = true;
    }
    return v;
  });
  return yes;
}
