import { describe, expect, it } from 'vitest';
import { loadFigure } from '@/lib/curriculum/figures';
import { FIGURE_IDS } from '@/lib/curriculum/ids';
import { DEVICES, META } from '@/lib/curriculum/meta';
import { initial, type Ctx, type Figure, type Reading } from '@/lib/curriculum/types';
import { BOX } from '@/lib/i18n/box';
import { FAQ } from '@/lib/i18n/faq';
import { GUIDE } from '@/lib/i18n/guide';
import { LEARN } from '@/lib/i18n/learn';
import { UI } from '@/lib/i18n/ui';
import { UKM } from '@/lib/i18n/ukm';
import { Arena } from '@/lib/physics/arena';
import { GAINS } from '@/lib/physics/robot';
import { compile } from '@/lib/runtime/compile';
import { Machine } from '@/lib/runtime/machine';
import { IDLE } from '@/lib/runtime/hw';
import { Runner } from '@/lib/runtime/runner';
import { leaves, parity } from './parity';

const built = FIGURE_IDS.filter((id) => id !== 'sandbox');
const figures: Figure[] = await Promise.all(built.map((id) => loadFigure(id)));
const ctx = (f: Figure, lab = {}): Ctx => ({ lab: { ...initial(f.controls), ...lab }, hw: IDLE, rate: {}, running: false, fault: null });
/** A number the page could print: no NaN, undefined or stray Infinity. */
const sane = (r: Reading, where: string) => expect(`${where}: ${r.label.en} = ${typeof r.value === 'string' ? r.value : r.value.en}`).not.toMatch(/NaN|undefined|Infinity|null/);

describe('curriculum', () => {
  it('numbers the thirteen devices and leaves the table and the arena without one', () => {
    expect(META.map((m) => m.id)).toEqual([...FIGURE_IDS]);
    expect(DEVICES.map((m) => Number(m.no))).toEqual(DEVICES.map((_, i) => i + 1));
    expect(META.filter((m) => !m.no).map((m) => m.id)).toEqual(['sandbox', 'arena']);
  });
  it('ties no text to a syllabus', () => {
    for (const [at, t] of leaves({ META, GUIDE, FAQ, LEARN, UKM, UI, BOX })) for (const s of [t.id, t.en]) expect(s, at).not.toMatch(/\bmateri\b|modul workshop|\bfig(ur|ure)?\.? ?\d/i);
  });
  it('has both languages for every figure entry', () => { expect(parity(META, 'META')).toBeGreaterThan(40); });

  for (const f of figures) {
    describe(f.id, () => {
      const parts = Object.keys(f.board.parts);
      it('describes exactly the parts on its board', () => {
        expect(Object.keys(f.parts).sort()).toEqual([...parts].sort());
        for (const id of [...f.need, ...f.faults.map((x) => x.part)]) expect(parts).toContain(id);
        expect(new Set(parts).size).toBe(parts.length);
      });
      it('has both languages everywhere', () => {
        expect(parity({ parts: f.parts, notes: f.notes, sketches: f.sketches, controls: f.controls }, f.id)).toBeGreaterThan(parts.length);
        for (const x of f.faults) parity({ ...x, evidence: x.evidence(ctx(f).lab) }, `${f.id}.${x.id}`);
      });
      it('computes readings at both ends of every control', () => {
        const cases: Record<string, string | number | boolean>[] = [{}];
        for (const c of f.controls) {
          const base: Record<string, string | number | boolean> = c.when ? { [c.when[0]]: c.when[1] } : {};
          if (c.kind === 'range') cases.push({ ...base, [c.id]: c.min }, { ...base, [c.id]: c.max });
          if (c.kind === 'pick') for (const o of c.options) cases.push({ ...base, [c.id]: o.v });
          if (c.kind === 'toggle') cases.push({ ...base, [c.id]: !c.init });
        }
        for (const lab of cases) {
          const s = f.sim(ctx(f, lab));
          const where = `${f.id} ${JSON.stringify(lab)}`;
          for (const r of s.read) sane(r, where);
          for (const k of [...Object.keys(s.heat ?? {}), ...Object.keys(s.glow ?? {}), ...Object.keys(s.tag ?? {})]) expect(parts, `${where} ${k}`).toContain(k);
          for (const [k, t] of Object.entries(s.heat ?? {})) { expect(t, `${where} ${k}`).toBeGreaterThanOrEqual(5); expect(t, `${where} ${k}`).toBeLessThan(900); }
          for (const [k, g] of Object.entries(s.glow ?? {})) { expect(g.level, `${where} ${k}`).toBeGreaterThanOrEqual(0); expect(g.level, `${where} ${k}`).toBeLessThanOrEqual(1.5); }
          for (const [k, v] of Object.entries(s.inputs ?? {})) expect(Number.isFinite(v), `${where} input ${k}`).toBe(true);
          for (const t of Object.values(s.tag ?? {})) expect(t).not.toMatch(/NaN|undefined/);
        }
      });
      it('proves every fault with finite measurements', () => {
        expect(f.faults.length).toBeGreaterThanOrEqual(2);
        for (const x of f.faults) {
          const lab = { ...ctx(f).lab, ...x.set };
          const e = x.evidence(lab);
          expect(e.length).toBeGreaterThanOrEqual(3);
          for (const r of e) sane(r, `${f.id}.${x.id}`);
          if (x.fx === 'smoke' || x.fx === 'heat') expect(x.temp?.(lab), `${f.id}.${x.id} temperature`).toBeGreaterThan(80);
          for (const k of Object.keys(x.set ?? {})) if (f.id !== 'arena') expect(f.controls.map((c) => c.id), `${x.id} sets ${k}`).toContain(k);
        }
      });
      for (const s of f.sketches) for (const lang of ['id', 'en'] as const) {
        it(`compiles and runs "${s.name.en}" (${lang})`, () => {
          const c = compile(s.code[lang], f.mcu);
          // The only advice a shipped sketch may carry: GPIO0 is the BOOT button, and that is worth saying.
          expect(c.diags.filter((d) => d.severity === 'error' || !/strapping/.test(d.msg.en)).map((d) => `${d.line}:${d.col} ${d.msg.en}`)).toEqual([]);
          const world = f.id === 'arena' ? new Arena(s.id === 'maze' ? 'maze' : 'scurve', null) : null;
          const m = new Machine(f.mcu, f.wiring, f.sim(ctx(f)).inputs ?? {}, world);
          const r = new Runner(m, c.js);
          r.run(1.6e6, 1e6);
          expect(r.crash).toBeNull();
          expect(m.us).toBeGreaterThan(1.5e6);
          const after = f.sim({ ...ctx(f), hw: { ...m.snapshot(), world: world?.view() ?? null }, running: true });
          for (const q of after.read) sane(q, `${f.id} running ${s.id}`);
        });
      }
    });
  }
});

describe('arena sketches', () => {
  const run = (id: string, track: 'scurve' | 'ukm' | 'maze', s: number) => {
    const f = figures.find((x) => x.id === 'arena')!;
    const a = new Arena(track, null);
    const m = new Machine(f.mcu, f.wiring, {}, a);
    const r = new Runner(m, compile(f.sketches.find((x) => x.id === id)!.code.en, f.mcu).js);
    for (let t = 0; t < s && !a.view().goal; t++) r.run((t + 1) * 1e6, 1e6);
    expect(r.crash).toBeNull();
    return a.view();
  };
  it('the PID sketch laps both line tracks', () => {
    for (const t of ['scurve', 'ukm'] as const) { const v = run('pid', t, 40); expect(v.lost).toBe(false); expect(v.laps.length).toBeGreaterThanOrEqual(1); }
  });
  it('the maze sketch reaches the goal', () => { expect(run('maze', 'maze', 150).goal).toBe(true); });
  it('beats the simple left-right sketch', () => {
    const [pid, bang] = [run('pid', 'scurve', 40), run('bang', 'scurve', 40)];
    expect(Math.min(...pid.laps)).toBeLessThan(bang.laps.length ? Math.min(...bang.laps) : Infinity);
    expect(GAINS.kp).toBeGreaterThan(0);
  });
});
