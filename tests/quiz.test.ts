import { describe, expect, it } from 'vitest';
import { isMcu } from '@/lib/chips';
import { BANK } from '@/lib/quiz/bank';
import { daily } from '@/lib/quiz/daily';
import { LEVELS } from '@/lib/quiz/types';
import { dayNo, dayOf, dealt, Dice, untilNext } from '@/lib/quiz/dice';
import { known, part, printed, reading, reads, sum, sums } from '@/lib/quiz/make';
import { below, broken, bug, BUGS, design, divider, fits, judge, legsOf, loop, order, PLANS, RECIPES, ring, trace, WIRED, wires } from '@/lib/quiz/practice';
import { begin, QUIZ_KEY, readSave, streak, total, worth } from '@/lib/quiz/score';
import type { Choice, Level, Placed, Question, Slots } from '@/lib/quiz/types';
import { KIND } from '@/lib/sandbox/catalog';
import { KEY } from '@/lib/storage/workspace';

const days = (n: number, from = '2026-12-26') => Array.from({ length: n }, (_, i) => new Date(Date.parse(from) + i * 864e5).toISOString().slice(0, 10));
const LINK = /^(\/learn#[a-z]+|\/guide|\/\?(fig|part)=\w+)$/;
/** What every question owes its reader. */
function sound(q: Question) {
  for (const t of [q.topic, q.ask, q.hint, q.why]) for (const l of ['id', 'en'] as const) { expect(t[l].length, `${q.id} ${l}`).toBeGreaterThan(1); expect(t[l], q.id).not.toMatch(/undefined|NaN|\{\w+\}|\[object/); }
  expect(q.ask.id, q.id).not.toBe(q.ask.en);
  if (q.more) { expect(q.more, q.id).toMatch(LINK); const p = /part=(\w+)/.exec(q.more); if (p) expect(KIND[p[1]], q.id).toBeDefined(); }
  if (q.type !== 'choice') return;
  expect(q.options, q.id).toHaveLength(4);
  expect(q.right, q.id).toBeGreaterThanOrEqual(0);
  for (const l of ['id', 'en'] as const) { const s = q.options.map((o) => o.part ?? o.text![l]); expect(new Set(s).size, `${q.id}: ${s.join(' | ')}`).toBe(4); expect(s.join(), q.id).not.toMatch(/undefined|NaN|\{\w+\}/); }
}

describe('the day', () => {
  it('turns over at midnight in Jambi, whatever clock the visitor has', () => {
    expect(dayOf(Date.parse('2026-12-26T16:59:59Z'))).toBe('2026-12-26');
    expect(dayOf(Date.parse('2026-12-26T17:00:00Z'))).toBe('2026-12-27');
    // The same moment on clocks from UTC-11 to UTC+14 is one and the same quiz.
    for (let h = -11; h <= 14; h++) { const sign = h < 0 ? '-' : '+', at = new Date(Date.parse('2026-12-26T12:00:00Z') + h * 36e5).toISOString().slice(0, 19); expect(dayOf(Date.parse(`${at}${sign}${String(Math.abs(h)).padStart(2, '0')}:00`))).toBe('2026-12-26'); }
    expect(untilNext(Date.parse('2026-12-26T16:00:00Z'))).toBe(36e5);
    expect(untilNext(Date.parse('2026-12-26T17:00:00Z'))).toBe(864e5);
  });
  it('deals every card of a deck once before one comes back', () => {
    for (const size of [2, 5, 16]) for (let r = 0; r < 6; r++) expect(new Set(Array.from({ length: size }, (_, i) => dealt('x', size, r * size + i))).size).toBe(size);
    for (let i = 1; i < 400; i++) expect(dealt('y', 7, i)).not.toBe(dealt('y', 7, i - 1));
    expect(new Dice('a').mix([1, 2, 3, 4, 5, 6])).toEqual(new Dice('a').mix([1, 2, 3, 4, 5, 6]));
  });
  it('gives ten questions a day for over a year, easy to advanced, never the same day twice', () => {
    const seen = new Set<string>(), kinds = new Set<string>();
    for (const day of days(400)) {
      const q = daily(day);
      expect(q.map((x) => x.level), day).toEqual(LEVELS);
      expect(q.filter((x) => x.type !== 'choice'), day).toHaveLength(4);
      expect(new Set(q.map((x) => x.id)).size, day).toBe(10);
      q.forEach((x) => { sound(x); kinds.add(x.type === 'slots' ? x.goal.is : x.type); });
      seen.add(q.map((x) => x.id).join());
    }
    expect(seen.size).toBe(400);
    expect([...kinds].sort()).toEqual(['choice', 'divider', 'lines', 'loop', 'order', 'plan', 'wires']);
    expect(daily('2027-02-03')).toEqual(daily('2027-02-03'));
  });
});

describe('questions to answer', () => {
  it('has a bank without doubles', () => {
    for (const l of [1, 2, 3, 4] as Level[]) { expect(BANK[l].length).toBeGreaterThan(12); expect(new Set(BANK[l].map((c) => c.id)).size).toBe(BANK[l].length); }
    const asks = Object.values(BANK).flat().map((c) => c.ask.en);
    expect(new Set(asks).size).toBe(asks.length);
  });
  it('can ask about every part it knows', () => { for (const l of [1, 2] as const) for (const k of known(l)) for (let i = 0; i < 3; i++) sound(part(new Dice(`${k.id}${i}`), l, k)); });
  it('works out every sum with four different answers', () => {
    for (const l of [1, 2, 4] as Level[]) for (let n = 0; n < sums(l); n++) for (let i = 0; i < 40; i++) sound(sum(new Dice(`${l}${n}${i}`), l, n));
  });
  it('gets the sums right', () => {
    const find = (l: Level, start: string) => { for (let n = 0; n < sums(l); n++) for (let i = 0; i < 400; i++) { const q = sum(new Dice(`s${i}`), l, n); if (q.id === start) return q; } throw new Error(start); }, right = (q: Choice) => q.options[q.right].text!.en.replace(/\u00a0/g, ' ');
    expect(right(find(1, 'ohm.5.1000'))).toBe('5 mA');
    expect(right(find(1, 'bands.4700'))).toBe('4.7 kΩ');
    expect(right(find(1, 'cap.10.4'))).toBe('100 nF');
    expect(right(find(2, 'led.5.20.2.red'))).toBe('150 Ω');
    expect(right(find(2, 'led.9.10.2.red'))).toBe('820 Ω');
    expect(right(find(2, 'side.4.1000'))).toBe('250 Ω');
    expect(right(find(2, 'hours.2000.100'))).toBe('20 hours');
    expect(right(find(4, 'rc.10000.0.0001'))).toBe('1 s');
    expect(right(find(4, 'fet.5.20'))).toBe('500 mW');
    expect(right(find(4, 'reg.12.500'))).toBe('3.5 W');
    expect(right(find(4, 'step.60.16'))).toBe('3200');
  });
  it('lets the simulator say what a program prints', () => {
    for (let n = 0; n < reads; n++) for (let i = 0; i < 12; i++) { const q = reading(new Dice(`r${n}${i}`), n), pic = q.pic as { code: string; py?: boolean }; sound(q); expect(q.options[q.right].text!.en).toBe(printed(pic.code, pic.py ? 'rpi' : 'uno').at(-1)!.replace(/^-/, '−')); }
  });
});

describe('things to do', () => {
  it('has a machine to design that works as intended, and turns down anything else', () => {
    for (const p of PLANS) for (let i = 0; i < 6; i++) {
      const q = design(new Dice(`${p.id}${i}`), 1, p);
      sound(q);
      expect(judge(q, q.solve).ok, q.id).toBe(true);
      expect(new Set(q.tray.map((x) => x.id)).size, q.id).toBe(q.tray.length);
      q.tray.forEach((x) => expect(KIND[x.kind], x.kind).toBeDefined());
      // Every part that does not belong anywhere is refused in every place.
      const goal = q.goal as Extract<Slots['goal'], { is: 'plan' }>, stray = q.tray.filter((x) => !goal.accept.some((l) => l.includes(x.kind)));
      expect(stray.length, q.id).toBeGreaterThan(2);
      for (const x of stray) q.slots.forEach((_, s) => { const v = judge(q, q.solve.map((y, j) => (j === s ? { id: x.id } : y))); expect(v.ok, `${q.id} with ${x.id} in ${s}`).toBe(false); expect(v.at).toBe(s); });
      expect(judge(q, q.solve.map((y, j) => (j ? y : null)))).toMatchObject({ ok: false, at: 0 });
    }
  });
  it('knows which wires work on every board, and says what a wrong one does', () => {
    for (const pair of [...WIRED.simple, ...WIRED.tricky]) {
      expect(isMcu(pair[1])).toBe(true);
      const q = wires(new Dice(pair.join()), 2, pair);
      sound(q);
      expect(judge(q, q.solve), q.id).toMatchObject({ ok: true });
      expect(Object.keys(q.solve), q.id).toEqual(legsOf(q.part));
      expect(new Set(q.pins).size, q.id).toBe(q.pins.length);
      expect(q.pins.length, q.id).toBeLessThanOrEqual(10);
      for (const p of Object.values(q.solve)) expect(q.pins, q.id).toContain(p);
      const [a, b] = legsOf(q.part), less: Record<string, string> = { ...q.solve }; delete less[b];
      expect(judge(q, less), q.id).toMatchObject({ ok: false, at: b });
      void a;
    }
  });
  it('breaks a table so that exactly the broken wires are wrong', () => {
    const kinds = new Set<string>();
    for (const pair of WIRED.tricky) for (let i = 0; i < 5; i++) {
      const q = broken(new Dice(`${pair.join()}${i}`), 3, pair), bad = legsOf(q.part).filter((l) => q.start[l] !== q.solve[l]);
      sound(q);
      expect(judge(q, q.start).ok, q.id).toBe(false);
      expect(judge(q, q.solve).ok, q.id).toBe(true);
      expect(bad.length, q.id).toBeGreaterThan(0);
      expect(bad.length, q.id).toBeLessThan(3);
      expect(bad.some((l) => !fits(q.part, l, q.mcu, q.start[l])), q.id).toBe(true);
      kinds.add(q.hint.en);
    }
    expect(kinds.size).toBeGreaterThan(5);
  });
  it('runs a ring of parts for real', () => {
    const tried = new Set<string>();
    for (let i = 0; i < 40; i++) {
      const q = loop(new Dice(`l${i}`), 2);
      if (tried.has(q.id)) continue;
      tried.add(q.id);
      sound(q);
      const v = judge(q, q.solve);
      expect(v.ok, `${q.id} ${v.say.en}`).toBe(true);
      // Any order works in a ring, as long as everything still faces the right way.
      const turned: Placed = [q.solve[2], q.solve[0], q.solve[1]].map((p, s) => { const x = q.tray.find((t) => t.id === p!.id)!; return { id: p!.id, ...(x.polar && below(s) ? { flip: true } : {}) }; });
      expect(judge(q, turned).ok, `${q.id} turned`).toBe(true);
      const back = q.solve.map((p) => { const x = q.tray.find((t) => t.id === p!.id)!; return x.polar && x.kind === 'led' ? { ...p!, flip: !p!.flip } : p; });
      if (q.solve.some((p) => p!.id.startsWith('led'))) expect(judge(q, back).ok, `${q.id} backwards`).toBe(false);
    }
    expect(tried.size).toBeGreaterThan(8);
    // Without its resistor the LED burns, and with a huge one it stays dark.
    let q = loop(new Dice('l0'), 2, 0);
    for (let i = 0; !q.tray.some((x) => x.id === 'r10' || x.id === 'r4.7'); i++) q = loop(new Dice(`l${i}`), 2, 0);
    const swap = (id: string) => q.solve.map((p) => (p!.id.startsWith('r') ? { id } : p)), small = q.tray.find((x) => x.kind === 'res' && Number(x.v!.ohms) < 50)!, large = q.tray.find((x) => x.kind === 'res' && Number(x.v!.ohms) > 9000)!;
    expect(judge(q, swap(small.id)).say.en).toMatch(/breaks/);
    expect(judge(q, swap(large.id)).say.en).toMatch(/almost dark/);
    expect(ring(q, q.solve, false).amps('led')).toBeGreaterThan(0.004);
  });
  it('finds one or two pairs of resistors for every divider', () => {
    for (let i = 0; i < 60; i++) {
      const q = divider(new Dice(`d${i}`), 4);
      sound(q);
      expect(judge(q, q.solve).ok, q.id).toBe(true);
      const good = q.tray.flatMap((a) => q.tray.filter((b) => b !== a && judge(q, [{ id: a.id }, { id: b.id }]).ok));
      expect(good.length, q.id).toBeGreaterThan(0);
      expect(good.length, q.id).toBeLessThan(3);
    }
  });
  it('hides one bug in each program, and the right line repairs it', () => {
    BUGS.forEach((b, n) => {
      const q = bug(new Dice(b.id), 3, n), fixed = b.code(...(q.id.split('.').slice(2).map(Number) as [number, number])).split('\n');
      sound(q);
      expect(q.right, b.id).toBeGreaterThanOrEqual(0);
      expect(q.code.filter((l, i) => l !== fixed[i]).length, b.id).toBe(b.id === 'fast' ? 0 : 1);
      if (b.id !== 'fast') expect(q.code[q.right], b.id).not.toBe(fixed[q.right]);
      expect(judge(q, q.right).ok).toBe(true);
      expect(judge(q, q.right - 1)).toMatchObject({ ok: false });
      // The broken program really behaves differently, or does not run at all.
      if (!['fast', 'range'].includes(b.id)) expect(trace(q.code, q.py), b.id).not.toBe(trace(fixed, q.py));
      expect(trace(fixed, q.py), b.id).not.toBeNull();
    });
  });
  it('accepts every order of lines that does the job, and no other', () => {
    RECIPES.forEach((r, n) => {
      for (let i = 0; i < 3; i++) {
        const q = order(new Dice(`${r.id}${i}`), 4, n), right = q.code.map((_, k) => k);
        sound(q);
        expect(trace(q.code, q.py), r.id).not.toBeNull();
        expect(judge(q, right).ok, r.id).toBe(true);
        expect([...q.start].sort((a, b) => a - b), r.id).toEqual(right);
        expect(judge(q, q.start).ok, r.id).toBe(false);
      }
    });
    const py = order(new Dice('x'), 4, RECIPES.findIndex((r) => r.id === 'pyblink'));
    expect(judge(py, [1, 0, 2, 3, 4, 5, 6, 7]).ok).toBe(true);
    const blink = order(new Dice('x'), 4, 0);
    expect(judge(blink, [0, 1, 2, 3, 6, 7, 4, 5, 8]).ok).toBe(false);
  });
});

describe('the score', () => {
  it('keeps something for whoever gets there in the end', () => {
    expect([worth(0, 0), worth(1, 0), worth(2, 0), worth(0, 1), worth(2, 5)]).toEqual([10, 7, 4, 8, 2]);
    expect(total([{ ok: true, points: 10, hints: 0 }, { ok: false, points: 0, hints: 1 }, { ok: true, points: 7, hints: 1 }])).toBe(17);
  });
  it('counts days in a row, and forgives today until it is over', () => {
    const past = { '2026-12-24': 80, '2026-12-25': 60, '2026-12-22': 90 };
    expect(streak(past, '2026-12-26')).toBe(2);
    expect(streak({ ...past, '2026-12-26': 10 }, '2026-12-26')).toBe(3);
    expect(streak(past, '2026-12-27')).toBe(0);
    expect(streak({}, '2026-12-26')).toBe(0);
    expect(dayNo('2027-01-01') - dayNo('2026-12-31')).toBe(1);
  });
  it('lives apart from the workbench and survives nonsense', () => {
    expect(QUIZ_KEY).not.toBe(KEY);
    const day = '2026-12-26', save = { ...begin(day, { '2026-12-25': 70 }), done: [{ ok: true, points: 7, hints: 1 }], hints: 1, tries: 2 };
    expect(readSave(JSON.stringify(save), day)).toEqual(save);
    expect(readSave(JSON.stringify(save), '2026-12-27')).toEqual(begin('2026-12-27', { '2026-12-25': 70 }));
    for (const raw of [null, '', '{', '[]', '{"version":2}', '{"version":1,"past":{"x":1,"2026-13-45":5},"done":[null,5]}']) { const s = readSave(raw, day); expect(s.day).toBe(day); expect(Object.keys(s.past)).toEqual([]); expect(s.done.every((d) => d.points === 0)).toBe(true); }
  });
});
