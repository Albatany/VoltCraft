import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Stylesheets of a page stay in the document after somebody walks on to the next one. A class that two pages
 * draw in their own way therefore breaks whichever page comes second: once it was the confetti of the developer
 * page that pushed the code out of the editor. This follows the imports of every page and looks for such a class.
 */
const SRC = resolve(__dirname, '../src');
const at = (from: string, to: string) => {
  const p = to.startsWith('@/') ? join(SRC, to.slice(2)) : to.startsWith('.') ? resolve(dirname(from), to) : null;
  return p === null ? undefined : ['', '.ts', '.tsx', '/index.ts', '/index.tsx'].map((e) => p + e).find((f) => existsSync(f) && statSync(f).isFile());
};
function reach(...entries: string[]) {
  const seen = new Set<string>(), todo: (string | undefined)[] = [...entries];
  while (todo.length) {
    const f = todo.pop();
    if (!f || seen.has(f)) continue;
    seen.add(f);
    if (/\.tsx?$/.test(f)) for (const m of readFileSync(f, 'utf8').matchAll(/(?:\bfrom\s*|\bimport\s*\(?\s*)['"]([^'"]+)['"]/g)) todo.push(at(f, m[1]));
  }
  return [...seen];
}
/** Cuts at a separator that is not inside brackets. */
function split(s: string, sep: string) {
  const out = ['']; let deep = 0;
  for (const c of s) { if ('(['.includes(c)) deep++; if (')]'.includes(c)) deep--; if (c === sep && !deep) out.push(''); else out[out.length - 1] += c; }
  return out.map((x) => x.trim()).filter(Boolean);
}
function selectors(css: string) {
  const out: string[] = [], open: string[] = []; let buf = '';
  for (const c of css.replace(/\/\*[\s\S]*?\*\//g, '')) {
    if (c === '{') { const head = buf.trim(); buf = ''; if (!head.startsWith('@') && !open.includes('frames')) out.push(...split(head, ',')); open.push(/^@(-\w+-)?keyframes/.test(head) ? 'frames' : 'block'); }
    else if (c === '}') { open.pop(); buf = ''; } else if (c === ';') buf = ''; else buf += c;
  }
  return out;
}
/** Every word a component writes into a class, also those it picks between. */
function classes(f: string) {
  const s = readFileSync(f, 'utf8'), out: string[] = [];
  for (const m of s.matchAll(/\bclass(?:Name)?=(?:"([^"]*)"|\{)/g)) {
    let text = m[1];
    if (text === undefined) { let i = m.index + m[0].length, deep = 1; const from = i; while (deep && i < s.length) { if (s[i] === '{') deep++; if (s[i] === '}') deep--; i++; } text = [...s.slice(from, i - 1).matchAll(/'([^']*)'|"([^"]*)"|`([^`]*)`/g)].map((x) => x[1] ?? x[2] ?? x[3]).join(' '); }
    out.push(...text.split(/[^\w-]+/).filter((w) => /^[a-z][\w-]*$/i.test(w)));
  }
  return out;
}
const names = (s: string) => [...s.matchAll(/\.([A-Za-z][\w-]*)/g)].map((m) => m[1]);
const without = (s: string, ...kinds: string[]) => s.replace(new RegExp(`:(?:${kinds.join('|')})\\((?:[^()]|\\([^()]*\\))*\\)`, 'g'), '');

const routes: [string, string][] = [];
const walk = (dir: string, route: string) => { for (const e of readdirSync(dir, { withFileTypes: true })) { if (e.isDirectory()) walk(join(dir, e.name), `${route}/${e.name}`); else if (/^(page|not-found)\.tsx$/.test(e.name)) routes.push([e.name === 'page.tsx' ? route || '/' : '404', join(dir, e.name)]); } };
walk(join(SRC, 'app'), '');
const pages = routes.map(([route, file]) => {
  const all = reach(file, join(SRC, 'app/layout.tsx'));
  return { route, sheets: new Set(all.filter((f) => f.endsWith('.css'))), words: new Set(all.filter((f) => f.endsWith('.tsx')).flatMap(classes)) };
});
/** Looked at one by one: they mean the same thing on every page, or their rule names an element the other page does not use. */
const SAME = new Set(['wide', 'defs', 'ink', 'quiet', 'row', 'wob', 'swatches', 'trace', 'glow', 'pinned-at', 'iron', 'albatany', 'mini', 'legs', 'grip', 'hole', 'join', 'lost']);

describe('stylesheets of different pages', () => {
  it('finds the pages and what they load', () => {
    expect(pages.length).toBeGreaterThanOrEqual(10);
    expect([...pages.find((p) => p.route === '/')!.sheets].map((f) => basename(f))).toContain('bench.css');
    expect(pages.find((p) => p.route === '/')!.words.has('paper')).toBe(true);
  });
  it('never draw the same class in two ways', () => {
    const clash: string[] = [];
    for (const sheet of new Set(pages.flatMap((p) => [...p.sheets]))) for (const sel of selectors(readFileSync(sheet, 'utf8'))) {
      const bare = without(sel, 'not', 'has'), must = names(without(bare, 'is', 'where'));
      // `:is(.a, .b)` only needs one of its choices.
      const any = [...bare.matchAll(/:(?:is|where)\(((?:[^()]|\([^()]*\))*)\)/g)].map((m) => split(m[1], ',').map(names));
      if (must.some((c) => SAME.has(c)) || !must.length) continue;
      for (const p of pages) if (!p.sheets.has(sheet) && must.every((c) => p.words.has(c)) && any.every((choice) => choice.some((c) => c.every((w) => p.words.has(w))))) clash.push(`${basename(sheet)} ${sel} reaches ${p.route}`);
    }
    expect(clash).toEqual([]);
  });
});
