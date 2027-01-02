import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';

/**
 * The ribbon of the club and the foot of the page stand under the bench. A phone leaves the ribbon out, and its bench is
 * exactly one screen, so the foot waits below the edge. It jumps into view as soon as one of the things that can stand on
 * the bench is shorter than the others, or when a reload first goes back to where the visitor had scrolled.
 */
const read = (p: string) => readFileSync(resolve(__dirname, '../src', p), 'utf8');

const PHONE = '@media (max-width: 767px), (max-width: 1023px) and (max-height: 500px) {';
/** What the stylesheet of the bench says about exactly this selector on a phone. The last word counts. */
function onPhone(selector: string) {
  const css = read('app/bench.css').replace(/\/\*[\s\S]*?\*\//g, ''), out: Record<string, string> = {};
  for (const part of css.split(PHONE).slice(1)) for (const [, heads, body] of part.split(/\}\s*\}/)[0].matchAll(/([^{}]+)\{([^{}]*)/g)) {
    if (heads.split(',').some((h) => h.trim() === selector)) for (const d of body.split(';')) { const i = d.indexOf(':'); if (i > 0) out[d.slice(0, i).trim()] = d.slice(i + 1).trim(); }
  }
  return out;
}
/** Pixels on a screen of this height, with the header and the bottom row of a phone. */
const px = (rule: string | undefined, screen: number): number => (rule ? runInNewContext(rule.replace(/calc/g, '').replace(/max\(/g, 'Math.max(').replace(/100dvh/g, String(screen)).replace(/var\(--head\)/g, '54').replace(/var\(--dock\)/g, '66').replace(/px/g, '')) : 0);

describe('what stands under the bench of a phone', () => {
  it('is not the ribbon', () => { expect(onPhone('.ribbon').display).toBe('none'); });
  // Portrait, portrait with a small screen, and lying on its side.
  for (const screen of [844, 667, 454, 430, 390, 320]) it(`has the same place under everything on a screen of ${screen} pixels`, () => {
    const loading = px(onPhone('.loading')['min-height'], screen);
    expect(loading).toBeGreaterThan(0);
    for (const kind of ['.stage', '.stage.solid', '.stage.floor', '.stage[data-exploded]']) { const r = onPhone(kind); expect([kind, Math.max(px(r.height, screen), px(r['min-height'], screen))]).toEqual([kind, loading]); }
  });
});

describe('the script before the first paint', () => {
  /** Runs it the way a browser does and returns what it wrote on the page. */
  function early(pathname: string, search: string) {
    const code = runInNewContext(`\`${/const EARLY = `([\s\S]*?)`;/.exec(read('app/layout.tsx'))![1]}\``) as string, dataset: Record<string, string> = {};
    runInNewContext(code, { location: { pathname, search }, navigator: { language: 'id-ID' }, localStorage: { getItem: () => null }, matchMedia: () => ({ matches: false }), document: { documentElement: { dataset, style: { setProperty() {} } } } });
    return dataset;
  }
  it('keeps the ribbon back while a device is on its way', () => {
    for (const search of ['?fig=uno', '?x=1&fig=arena']) expect(early('/', search)).toEqual({ lang: 'id', theme: 'light', wait: '' });
    expect(read('app/bench.css')).toContain('html[data-wait] .wb { position: sticky; top: var(--head); } html[data-wait] :is(.ribbon, .foot) { visibility: hidden; }');
    // The bench takes the mark away again as soon as it runs.
    expect(read('components/bench/Workbench.tsx')).toMatch(/async function arrive\(\) \{\s*delete document\.documentElement\.dataset\.wait;/);
  });
  it('touches nothing at every other address', () => {
    for (const [path, search] of [['/', ''], ['/', '?template=blink'], ['/', '?part=led'], ['/guide', '?fig=uno']]) expect(early(path, search)).toEqual({ lang: 'id', theme: 'light' });
  });
});
