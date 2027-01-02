import { describe, expect, it } from 'vitest';
import { KIND } from '@/lib/sandbox/catalog';
import { BT, NAMES, SAY, SENSE, WANTS } from '../blocktext';
import { entries } from '../find';
import { DEEP } from '../layers';
import { figurePlace } from '../places';
import { PUZZLES } from '../puzzles';
import { samplesFor } from '../samples';
import { V2 } from '../text';
import { TOPICS } from '../topics';
import { leaves, parity } from '../../../../tests/parity';

const commands = entries().filter((e) => e.group === 'command').map(({ name, hint }) => ({ name, hint }));
/** Everything the second version can put on a screen, apart from sketches. */
const ALL = {
  V2, BT, SAY, NAMES, SENSE, WANTS, DEEP, TOPICS, commands, part: { name: KIND.dht22.name, plain: KIND.dht22.plain, text: KIND.dht22.text },
  puzzles: PUZZLES.map(({ name, story, goal, hints, why, badge }) => ({ name, story, goal, hints, why, badge })),
  samples: (['uno', 'esp32', 'node', 'tb6612', 'sense', 'display'] as const).flatMap((f) => samplesFor(figurePlace(f)!).map((s) => s.name)),
};
const words = [...leaves(ALL)];
const each = (f: (s: string, at: string, lang: 'id' | 'en') => void) => { for (const [at, t] of words) { f(t.id, `${at}.id`, 'id'); f(t.en, `${at}.en`, 'en'); } };
/** Sentence breaks inside a string. Decimals do not count. */
const breaks = (s: string) => (s.match(/[.!?]["')]*\s+(?=[\p{Lu}\d"'{[(])/gu) ?? []).length;

describe('every text of the second version', () => {
  it('exists in Indonesian and English, with the same slots', () => {
    expect(parity(ALL, '')).toBeGreaterThan(300);
    const slots = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join();
    for (const [at, t] of words) expect(slots(t.id), at).toBe(slots(t.en));
  });
  it('has no dashes, middle dots or curly quotes standing in for words', () => {
    each((s, at) => { expect(s, at).not.toMatch(/[—–·“”‘’…]/); expect(s, at).not.toMatch(/[\p{L})] - [\p{L}(]/u); });
  });
  it('ends a lone sentence without a full stop, and closes longer texts properly', () => {
    each((s, at) => { if (breaks(s)) expect(s, `${at} has several sentences`).toMatch(/[.!?}]$/); else expect(s, `${at} is one sentence`).not.toMatch(/[^.]\.$/); });
  });
  it('writes decimals the way each language does', () => {
    each((s, at, lang) => { expect(s, at).not.toMatch(lang === 'id' ? /\d\.\d/ : /\d,\d(?!\d\d)/); });
  });
  it('is for everybody, so nothing sounds like a syllabus', () => {
    each((s, at) => expect(s, at).not.toMatch(/\b(materi|modul workshop|kurikulum|silabus|pertemuan|syllabus|curriculum)\b/i));
  });
});
