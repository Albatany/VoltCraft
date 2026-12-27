import { describe, expect, test } from 'vitest';
import { loadFigure } from '@/lib/curriculum/figures';
import { FIGURE_IDS } from '@/lib/curriculum/ids';
import { META } from '@/lib/curriculum/meta';
import { initial } from '@/lib/curriculum/types';
import { BOX, CAT_NAMES, CLIP_NOTES, RACE } from '@/lib/i18n/box';
import { ROWS } from '@/lib/compare/rows';
import { SETS, SPEC } from '@/lib/compare/specs';
import { COMPARE } from '@/lib/i18n/compare';
import { CONTROLS } from '@/lib/i18n/controls';
import { EASY } from '@/lib/i18n/easy';
import { FAQ } from '@/lib/i18n/faq';
import { GUIDE } from '@/lib/i18n/guide';
import { EGG, JOKES, MILESTONES } from '@/lib/i18n/jokes';
import { FACTS, LABELS } from '@/lib/i18n/labels';
import { LAB } from '@/lib/i18n/labs';
import { LEARN } from '@/lib/i18n/learn';
import { ME, TOPICS } from '@/lib/i18n/maker';
import * as ALBATANY from '@/lib/i18n/owl';
import { UI } from '@/lib/i18n/ui';
import { UKM } from '@/lib/i18n/ukm';
import { KEYS } from '@/lib/keys';
import { QUIZ } from '@/lib/i18n/quiz';
import { BANK } from '@/lib/quiz/bank';
import { daily } from '@/lib/quiz/daily';
import { BUGS, PLANS, RECIPES } from '@/lib/quiz/practice';
import { MSG } from '@/lib/runtime/diag';
import { KINDS } from '@/lib/sandbox/catalog';
import { KITS } from '@/lib/sandbox/kits';
import { ACT, SENSE, TEMPLATES } from '@/lib/sandbox/recipes';
import { NOTES, SKETCHES, STARTERS, WRECKS } from '@/lib/sandbox/starters';
import { NAV } from '@/lib/site';
import { leaves, parity } from './parity';

const figures = (await Promise.all(FIGURE_IDS.filter((id) => id !== 'sandbox').map((id) => loadFigure(id)))).map((f) => ({ id: f.id, parts: f.parts, notes: f.notes, controls: f.controls, sketches: f.sketches, faults: f.faults.map((x) => ({ ...x, evidence: x.evidence(initial(f.controls)) })) }));
/** Two months of questions, with what the generators put into them. */
const asked = Array.from({ length: 60 }, (_, i) => daily(new Date(Date.UTC(2026, 11, 26 + i)).toISOString().slice(0, 10)).map((q) => ({ ask: q.ask, hint: q.hint, why: q.why, ...(q.type === 'choice' ? { options: q.options.flatMap((o) => (o.text ? [o.text] : [])) } : {}) })));
/** Everything the site can put on a screen, apart from generated sketches. */
const ALL = { META, UI, LAB, LABELS, FACTS, CAT_NAMES, BOX, CLIP_NOTES, EASY, RACE, JOKES, MILESTONES, EGG, FAQ, GUIDE, LEARN, UKM, MSG, KINDS, SENSE, ACT, TEMPLATES, KITS, STARTERS, NOTES, WRECKS, SKETCHES, NAV, ME, TOPICS, ALBATANY, CONTROLS, KEYS, QUIZ, BANK, BUGS, PLANS, RECIPES, asked, COMPARE, ROWS, SPEC, SETS, figures };
/** Sentence breaks inside a string. Code in backticks and decimals do not count. */
const breaks = (s: string) => (s.replace(/`[^`]*`/g, 'X').match(/[.!?]["')]*\s+(?=[\p{Lu}\d"'{[])/gu) ?? []).length;
/** Answers, introductions and explanations are read as prose, so even a single sentence ends with a full stop. */
const PROSE = /^\.(FAQ\.groups\.\d+\.items|FAQ\.more|GUIDE\.(start|look|map|breadboard|projects|letters|devices|arena|save)\.(text|quick|more|how|then|owl)|ME\.(about|goal|credit|how|hello)|UKM\.ribbon\.text|CONTROLS\.lead|CONTROLS\.try\.t|LEARN\.(parts|figures)\.text|UKM\.path\.text|figures\.\d+\.notes\.\d+\.body|NOTES\.\d+\.body)/;
const words = [...leaves(ALL)].filter(([, t]) => !/void setup/.test(t.en));
const each = (f: (s: string, at: string) => void) => { for (const [at, t] of words) { f(t.id, `${at}.id`); f(t.en, `${at}.en`); } };

describe('every text on the site', () => {
  test('exists in Indonesian and English', () => {
    expect(parity(ALL, '')).toBeGreaterThan(1200);
  });
  test('uses the same slots in both languages', () => {
    const slots = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join();
    for (const [at, t] of words) expect(slots(t.id), at).toBe(slots(t.en));
  });
  test('has no dashes, middle dots or curly quotes standing in for words', () => {
    each((s, at) => { const p = s.replace(/`[^`]*`/g, 'X'); expect(p, at).not.toMatch(/[—–·“”‘’…]/); expect(p, at).not.toMatch(/[\p{L})] - [\p{L}(]/u); });
  });
  test('ends a lone sentence without a full stop, and closes longer texts properly', () => {
    each((s, at) => {
      if (/^\.(JOKES|MILESTONES)/.test(at)) return void expect(s, at).not.toMatch(/\.$/);
      if (PROSE.test(at) || breaks(s)) expect(s, `${at} is prose or has several sentences`).toMatch(/[.!?}]$/);
      else expect(s, `${at} is one sentence`).not.toMatch(/[^.]\.$/);
    });
  });
});
