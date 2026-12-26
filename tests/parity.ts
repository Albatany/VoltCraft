import { expect } from 'vitest';

/** Every bilingual leaf below a value, with the path that leads to it. */
export function* leaves(v: unknown, path = ''): Generator<[string, { id: string; en: string }]> {
  if (!v || typeof v !== 'object') return;
  const k = Object.keys(v);
  if (k.length === 2 && 'id' in v && 'en' in v) { yield [path, v as { id: string; en: string }]; return; }
  for (const x of k) yield* leaves((v as Record<string, unknown>)[x], `${path}.${x}`);
}
/** Fails on a missing, untranslated or half-filled string. Returns how many it checked. */
export function parity(v: unknown, path: string): number {
  let n = 0;
  for (const [at, t] of leaves(v, path)) {
    n++;
    expect(t.id?.trim(), `${at} has Indonesian`).toBeTruthy();
    expect(t.en?.trim(), `${at} has English`).toBeTruthy();
    expect(`${t.id}${t.en}`, `${at} has no leftover slot`).not.toMatch(/[«»]/);
    if (t.en.length > 34 && !/void loop/.test(t.en)) expect(t.id, `${at} is translated`).not.toBe(t.en);
  }
  return n;
}
