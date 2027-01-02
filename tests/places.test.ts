import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

/** Somebody who goes back, reloads or follows the contents of a long page has to end up where they expect to. */
const SRC = resolve(__dirname, '../src'), read = (p: string) => readFileSync(resolve(SRC, p), 'utf8');

describe('a place on a page', () => {
  it('is not built on guessed heights', () => {
    // Topics that were drawn late sent the contents of the reference 23,000 pixels too far and made iPhones jump.
    for (const f of readdirSync(resolve(SRC, 'app')).filter((x) => x.endsWith('.css'))) expect([f, /content-visibility\s*:/.test(read(`app/${f}`))]).toEqual([f, false]);
  });
  it('is not held by the foot of the page, which outlives the page above it', () => {
    expect(read('app/globals.css')).toMatch(/\.foot \{ overflow-anchor: none;/);
  });
  it('is written into the address only when Next.js listens, or Back shows the wrong page', () => {
    const arrive = read('components/bench/Workbench.tsx').split('async function arrive() {')[1];
    expect(arrive.indexOf('await null;')).toBeGreaterThan(0);
    expect(arrive.indexOf('await null;')).toBeLessThan(arrive.indexOf('history.replaceState'));
  });
});
