import { message, WANT, type Diag, type MsgKey, type Slots } from '../diag';

export interface Tok {
  k: 'num' | 'str' | 'fstr' | 'name' | 'op' | 'line' | 'in' | 'out' | 'end';
  s: string;
  v: number;
  float?: boolean;
  /** Pieces of an f-string: text, or the source of an expression with its format. */
  parts?: readonly (string | { src: string; col: number; spec: string; conv: string; name: string })[];
  line: number;
  col: number;
  len: number;
}
export class Bad extends Error {}
/** Collects messages with the place they belong to. */
export type Report = (at: { line: number; col: number; len: number }, key: MsgKey, v?: Slots, severity?: Diag['severity']) => void;
export const reporter = (diags: Diag[]): Report => (at, key, v = {}, severity = 'error') => { diags.push({ line: at.line, col: at.col, len: Math.max(1, at.len), severity, msg: message(key, v) }); };

const OPS = ['**=', '//=', '>>=', '<<=', '...', '**', '//', '>>', '<<', '<=', '>=', '==', '!=', '->', '+=', '-=', '*=', '/=', '%=', '&=', '|=', '^=', ':=', '+', '-', '*', '/', '%', '&', '|', '^', '~', '<', '>', '(', ')', '[', ']', '{', '}', ',', ':', '.', ';', '=', '@'];
const ESC: Record<string, string> = { n: '\n', t: '\t', r: '\r', '0': '\0', '\\': '\\', "'": "'", '"': '"', a: '', b: '\b', '\n': '' };
const CLOSE: Record<string, string> = { '(': ')', '[': ']', '{': '}' };

/** Text to tokens. Python tells blocks apart by the space in front of a line, so `in` and `out` stand for the braces other languages have. */
export function lex(src: string, report: Report): Tok[] {
  const out: Tok[] = [], deep: number[] = [0], open: Tok[] = [];
  let i = 0, line = 1, start = 0;
  const fail = (key: MsgKey, at: number, len: number, v: Slots = {}, ln = line): never => { report({ line: ln, col: at - start + 1, len }, key, v); throw new Bad(); };
  const put = (k: Tok['k'], s: string, at: number, v = 0, more: Partial<Tok> = {}): Tok => { const t = { k, s, v, line, col: at - start + 1, len: Math.max(1, i - at), ...more }; out.push(t); return t; };
  const text = (at: number, prefix: string) => {
    const f = /f/i.test(prefix), raw = /r/i.test(prefix), q = src[i], from = line, long = src.startsWith(q.repeat(3), i), stop = long ? q.repeat(3) : q, startCol = at - start + 1;
    i += stop.length;
    const parts: Exclude<Tok['parts'], undefined>[number][] = [];
    let s = '';
    for (;;) {
      if (i >= src.length || (!long && src[i] === '\n')) { report({ line: from, col: startCol, len: Math.max(1, i - at) }, 'openString'); throw new Bad(); }
      if (src.startsWith(stop, i)) { i += stop.length; break; }
      const c = src[i];
      if (c === '\\' && !raw) { const x = /^\\x([0-9a-fA-F]{2})|^\\u([0-9a-fA-F]{4})/.exec(src.slice(i, i + 6)); if (x) { s += String.fromCharCode(parseInt(x[1] ?? x[2], 16)); i += x[0].length; continue; } s += ESC[src[i + 1]] ?? `\\${src[i + 1]}`; if (src[i + 1] === '\n') { line++; start = i + 2; } i += 2; continue; }
      if (f && c === '{') {
        if (src[i + 1] === '{') { s += '{'; i += 2; continue; }
        // The expression runs to the `:` or `}` that is not inside brackets or quotes of its own.
        let j = i + 1, d = 0, quote = '';
        for (; j < src.length; j++) { const x = src[j]; if (quote) { if (x === quote) quote = ''; continue; } if (x === '"' || x === "'") { if (x === q && !long) break; quote = x; } else if ('([{'.includes(x)) d++; else if (d && ')]}'.includes(x)) d--; else if (!d && (x === '}' || (x === ':' && src[j + 1] !== ':') || (x === '!' && src[j + 1] !== '='))) break; else if (x === '\n' && !long) break; }
        let body = src.slice(i + 1, j), conv = '', spec = '', name = '';
        if (src[j] === '!') { conv = src[j + 1]; j += 2; }
        if (src[j] === ':') { const e = src.indexOf('}', j); spec = src.slice(j + 1, e < 0 ? src.length : e); j = e < 0 ? src.length : e; }
        if (src[j] !== '}') fail('unclosed', i, 1, { open: '{', close: '}' });
        if (/[^=!<>]=\s*$/.test(body)) { name = body; body = body.replace(/=\s*$/, ''); }
        if (!body.trim()) fail('expected', i, 2, { want: WANT.name, got: '}' });
        if (s) { parts.push(s); s = ''; }
        parts.push({ src: body, col: i + 1 - start + 1, spec, conv, name });
        i = j + 1;
        continue;
      }
      if (f && c === '}' && src[i + 1] === '}') { s += '}'; i += 2; continue; }
      if (c === '\n') { line++; start = i + 1; }
      s += c; i++;
    }
    if (f) { if (s || !parts.length) parts.push(s); const t = put('fstr', '', at, 0, { parts }); t.line = from; t.col = startCol; } else { const t = put('str', s, at); t.line = from; t.col = startCol; }
  };
  let fresh = true;
  while (i < src.length) {
    if (fresh && !open.length) {
      // Space in front of the line. Empty lines and comments do not count.
      let w = 0, j = i;
      for (; src[j] === ' ' || src[j] === '\t'; j++) w += src[j] === '\t' ? 8 - (w % 8) : 1;
      if (src[j] === '\n' || src[j] === '#' || src[j] === '\r' || j >= src.length) { while (j < src.length && src[j] !== '\n') j++; i = j + 1; line++; start = i; continue; }
      i = j; fresh = false;
      if (w > deep.at(-1)!) { deep.push(w); put('in', '', i); } else while (w < deep.at(-1)!) { deep.pop(); if (w > deep.at(-1)!) fail('pyIndent', i, 1); put('out', '', i); }
      continue;
    }
    const c = src[i], at = i;
    if (c === '\n') { i++; if (!open.length) { if (out.length && out.at(-1)!.k !== 'line') put('line', '', at); fresh = true; } line++; start = i; continue; }
    if (c === ' ' || c === '\t' || c === '\r') { i++; continue; }
    if (c === '#') { while (i < src.length && src[i] !== '\n') i++; continue; }
    if (c === '\\' && src[i + 1] === '\n') { i += 2; line++; start = i; continue; }
    if (/[0-9]/.test(c) || (c === '.' && /[0-9]/.test(src[i + 1] ?? ''))) {
      const m = /^(0[xX][0-9a-fA-F_]+|0[bB][01_]+|0[oO][0-7_]+|(?:[0-9][0-9_]*\.?[0-9_]*|\.[0-9][0-9_]*)(?:[eE][+-]?[0-9]+)?)/.exec(src.slice(i, i + 64))!, n = m[0].replace(/_/g, '');
      i += m[0].length;
      if (/[A-Za-z_]/.test(src[i] ?? '')) fail('pyName', at, i - at + 1, { x: src.slice(at).match(/^\w+/)![0] });
      put('num', m[0], at, Number(n), { float: !/^0[xXbBoO]/.test(n) && /[.eE]/.test(n) });
      continue;
    }
    const pre = /^(?:[fFrRbBuU]{1,2})(?=["'])/.exec(src.slice(i, i + 3));
    if (pre) { i += pre[0].length; text(at, pre[0]); continue; }
    if (c === '"' || c === "'") { text(at, ''); continue; }
    if (/[\p{L}_]/u.test(c)) { while (i < src.length && /[\p{L}\p{N}_]/u.test(src[i])) i++; put('name', src.slice(at, i), at); continue; }
    if ('“”‘’„«»'.includes(c)) fail('smartQuote', i, 1);
    const op = OPS.find((o) => src.startsWith(o, i));
    if (!op) { if (src.startsWith('&&', i) || c === '!') fail('pyWord', i, c === '!' ? 1 : 2, { x: c === '!' ? '!' : '&&', y: c === '!' ? 'not' : 'and' }); fail('pyChar', i, 1, { x: c }); }
    i += op!.length;
    const t = put('op', op!, at);
    if (CLOSE[op!]) open.push(t);
    else if (')]}'.includes(op!)) { const o = open.pop(); if (!o) fail('pyExtra', at, 1, { x: op! }); if (CLOSE[o!.s] !== op) { report(o!, 'unclosed', { open: o!.s, close: CLOSE[o!.s] }); throw new Bad(); } }
  }
  if (open.length) { const o = open.at(-1)!; report(o, 'unclosed', { open: o.s, close: CLOSE[o.s] }); throw new Bad(); }
  if (out.length && out.at(-1)!.k !== 'line') put('line', '', i);
  while (deep.length > 1) { deep.pop(); put('out', '', i); }
  put('end', '', i);
  return out;
}
