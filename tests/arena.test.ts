import { describe, expect, it } from 'vitest';
import { Arena, FLOOR, TRACKS } from '@/lib/physics/arena';
import { BODY, BUILD, GAINS, TUNE, type TrackId } from '@/lib/physics/robot';

const drive = (a: Arena, s: number) => { for (let i = 0; i < s * 50; i++) a.advance(20); return a.view(); };

describe('robot arena', () => {
  it('drives straight at the commanded speed', () => {
    const a = new Arena('scurve');
    a.drive(0.5, 0.5);
    const x0 = a.view().x;
    const v = drive(a, 1);
    expect(Math.abs(v.x - x0)).toBeGreaterThan(38);
    expect(Math.abs(v.x - x0)).toBeLessThan(45.1);
    expect(a.speed()).toBeCloseTo(45, 0);
  });
  it('turns right when the left wheel is faster', () => {
    const a = new Arena('ukm');
    a.drive(0.3, -0.3);
    drive(a, 0.3);
    expect(a.heading()).toBeGreaterThan(5);
    expect(a.heading()).toBeLessThan(180);
  });
  for (const id of ['scurve', 'ukm'] as TrackId[]) {
    it(`the default PID gains lap the ${id} track three times`, () => {
      const v = drive(new Arena(id, GAINS), 60);
      expect(v.lost).toBe(false);
      expect(v.laps.length).toBeGreaterThanOrEqual(3);
      for (const t of v.laps) expect(t).toBeGreaterThan(TRACKS[id].length / 90);
    });
  }
  it('loses the line without a proportional term', () => {
    expect(drive(new Arena('scurve', { ...GAINS, kp: 0, kd: 0 }), 12)).toMatchObject({ lost: true, laps: [] });
  });
  it('loses the line when the sensor bar sits too high', () => {
    expect(drive(new Arena('scurve', GAINS, { height: 22 }), 15).laps).toHaveLength(0);
  });
  it('spins in place when one motor is wired backwards', () => {
    const v = drive(new Arena('scurve', GAINS, { swapped: true }), 6);
    expect(v.laps).toHaveLength(0);
  });
  it('solves the maze and never passes through a wall', () => {
    const a = new Arena('maze', GAINS);
    for (let i = 0; i < 6000 && !a.view().goal; i++) {
      a.advance(20);
      const v = a.view();
      for (const [x0, y0, x1, y1] of TRACKS.maze.walls) {
        const t = Math.max(0, Math.min(1, ((v.x - x0) * (x1 - x0) + (v.y - y0) * (y1 - y0)) / ((x1 - x0) ** 2 + (y1 - y0) ** 2)));
        expect(Math.hypot(v.x - x0 - t * (x1 - x0), v.y - y0 - t * (y1 - y0))).toBeGreaterThan(7.5);
      }
    }
    expect(a.view().goal).toBe(true);
  });
  it('swings without Kd on the competition track, and calms down with it', () => {
    const flips = (kd: number) => {
      const r = new Arena('ukm', { ...GAINS, kd });
      let n = 0, side = 0;
      for (let i = 0; i < 700; i++) { r.advance(20); const e = r.view().error, s = Math.abs(e) > 0.35 ? Math.sign(e) : 0; if (s && s !== side) { n++; side = s; } }
      return n / 14;
    };
    expect(flips(0)).toBeGreaterThan(1.2);
    expect(flips(5)).toBeLessThan(0.9);
  });
  it('fits every robot a visitor can build through the maze', () => {
    for (const base of [BUILD.base[0], BUILD.base[1]]) for (const vmax of [BUILD.vmax[0], BUILD.vmax[1]]) {
      const r = new Arena('maze', GAINS, {}, { ...BODY, base, vmax });
      for (let i = 0; i < 1200 && !r.view().goal; i++) r.advance(100);
      expect(r.view().goal, `${base} cm, ${vmax} cm/s`).toBe(true);
    }
  });
  it('stays on the floor with numbers intact at every limit of the sliders', () => {
    const ends = (k: keyof typeof BUILD) => [BUILD[k][0], BUILD[k][1]];
    for (const base of ends('base')) for (const ahead of ends('ahead')) for (const vmax of ends('vmax')) for (const g of [{ kp: TUNE.kp[1], ki: TUNE.ki[1], kd: TUNE.kd[1], speed: 255 }, { kp: 0, ki: 0, kd: 0, speed: 0 }]) {
      const r = new Arena('ukm', g, {}, { base, ahead, vmax });
      for (let i = 0; i < 40; i++) r.advance(100);
      const v = r.view();
      for (const n of [v.x, v.y, v.a, v.l, v.r, v.error, v.time, ...v.sensors, ...v.dist]) expect(Number.isFinite(n)).toBe(true);
      expect(v.x).toBeGreaterThan(0); expect(v.x).toBeLessThan(FLOOR.w); expect(v.y).toBeGreaterThan(0); expect(v.y).toBeLessThan(FLOOR.h);
    }
  });
  it('lays the missing piece of tape on a straight, away from the corners', () => {
    for (const t of Object.values(TRACKS)) for (const [a, b] of t.gaps) {
      let s = 0;
      const inside = t.line.filter((p, i) => { const q = t.line[(i + t.line.length - 1) % t.line.length]; s += i ? Math.hypot(p[0] - q[0], p[1] - q[1]) : 0; return s > a - 15 && s < b + 15; });
      expect(inside).toHaveLength(0);
    }
  });
  it('keeps every track on the floor', () => {
    for (const t of Object.values(TRACKS)) for (const [x, y] of t.line) { expect(x).toBeGreaterThan(8); expect(y).toBeGreaterThan(8); expect(x).toBeLessThan(FLOOR.w - 8); expect(y).toBeLessThan(FLOOR.h - 8); }
  });
});
