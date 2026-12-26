import type { World } from '../runtime/machine';
import { clamp, irReading } from './models';
import { BODY, type Body, type Gains, type TrackId } from './robot';

/** Everything is in centimetres and seconds. The floor is 240 by 150. */
export const FLOOR = { w: 240, h: 150 } as const;
export const ROBOT = {
  length: 16,
  /** Seconds the wheels need to follow a new speed, and to stop once the TB6612 shorts the motors. */
  tau: 0.12, brake: 0.035,
  /** Milliseconds between two readings of the built-in controller. */
  period: 10,
  spread: [-3, -1.5, 0, 1.5, 3],
} as const;
type P = readonly [number, number];

export interface Track {
  id: TrackId;
  /** Closed line, for the line followers. */
  line: P[];
  /** Arc length intervals where the tape is missing. */
  gaps: readonly (readonly [number, number])[];
  walls: readonly (readonly [number, number, number, number])[];
  start: { x: number; y: number; a: number };
  goal: { x: number; y: number; r: number } | null;
  length: number;
}
const TAPE = 1.9;

function spline(c: readonly P[], per: number): P[] {
  const n = c.length;
  const out: P[] = [];
  for (let i = 0; i < n; i++) {
    const [a, b, d, e] = [c[(i + n - 1) % n], c[i], c[(i + 1) % n], c[(i + 2) % n]];
    for (let k = 0; k < per; k++) {
      const t = k / per, t2 = t * t, t3 = t2 * t;
      const q = (j: 0 | 1) => 0.5 * (2 * b[j] + (d[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * d[j] - e[j]) * t2 + (3 * b[j] - a[j] - 3 * d[j] + e[j]) * t3);
      out.push([q(0), q(1)]);
    }
  }
  return out;
}
/** Polygon with small rounded corners, the way tape is laid on a competition floor. */
function rounded(c: readonly P[], r: number): P[] {
  const n = c.length;
  const out: P[] = [];
  for (let i = 0; i < n; i++) {
    const [a, b, d] = [c[(i + n - 1) % n], c[i], c[(i + 1) % n]];
    const u = Math.hypot(a[0] - b[0], a[1] - b[1]), v = Math.hypot(d[0] - b[0], d[1] - b[1]);
    const k = Math.min(r, u / 2.2, v / 2.2);
    const s: P = [b[0] + ((a[0] - b[0]) / u) * k, b[1] + ((a[1] - b[1]) / u) * k];
    const e: P = [b[0] + ((d[0] - b[0]) / v) * k, b[1] + ((d[1] - b[1]) / v) * k];
    for (let j = 0; j <= 5; j++) {
      const t = j / 5;
      out.push([(1 - t) ** 2 * s[0] + 2 * (1 - t) * t * b[0] + t * t * e[0], (1 - t) ** 2 * s[1] + 2 * (1 - t) * t * b[1] + t * t * e[1]]);
    }
  }
  return out;
}
const lengthOf = (l: readonly P[]) => l.reduce((s, p, i) => s + Math.hypot(p[0] - l[(i + 1) % l.length][0], p[1] - l[(i + 1) % l.length][1]), 0);

const MAZE = [
  '+--+--+--+--+--+--+--+--+',
  '|        |        |    G|',
  '+  +--+  +  +--+  +  +--+',
  '|  |     |  |     |     |',
  '+  +  +--+  +  +--+--+  +',
  '|  |        |           |',
  '+  +--+--+--+--+--+--+  +',
  '|           |           |',
  '+--+--+--+  +  +--+--+--+',
  '|S          |           |',
  '+--+--+--+--+--+--+--+--+',
];
const CELL = 30;
function mazeWalls(): [number, number, number, number][] {
  const w: [number, number, number, number][] = [];
  for (let r = 0; r < MAZE.length; r++) for (let c = 0; c < 9; c++) {
    const y = (r / 2) * CELL;
    if (r % 2 === 0 && MAZE[r][c * 3 + 1] === '-') w.push([c * CELL, y, (c + 1) * CELL, y]);
    if (r % 2 === 1 && MAZE[r][c * 3] === '|') w.push([c * CELL, y - CELL / 2, c * CELL, y + CELL / 2]);
  }
  return w;
}

const S_LINE = spline([[34, 118], [26, 78], [38, 34], [72, 24], [92, 56], [104, 96], [136, 104], [150, 66], [164, 30], [198, 26], [216, 62], [208, 108], [178, 130], [120, 132], [72, 134]], 12);
const U_LINE = rounded([[28, 130], [84, 130], [98, 113], [112, 130], [126, 113], [140, 130], [204, 130], [218, 114], [218, 74], [172, 74], [172, 28], [84, 28], [58, 58], [28, 74]], 6);

export const TRACKS: Record<TrackId, Track> = {
  scurve: { id: 'scurve', line: S_LINE, gaps: [], walls: [], start: { x: 146, y: 132, a: Math.PI }, goal: null, length: lengthOf(S_LINE) },
  ukm: { id: 'ukm', line: U_LINE, gaps: [[388, 397]], walls: [], start: { x: 44, y: 130, a: 0 }, goal: null, length: lengthOf(U_LINE) },
  maze: { id: 'maze', line: [], gaps: [], walls: mazeWalls(), start: { x: 15, y: 135, a: 0 }, goal: { x: 225, y: 15, r: 9 }, length: 0 },
};

export interface ArenaView {
  x: number;
  y: number;
  a: number;
  /** Wheel speeds as a share of top speed. */
  l: number;
  r: number;
  /** cm/s */
  speed: number;
  sensors: number[];
  dist: [number, number, number];
  /** Seconds since the start of this lap. */
  time: number;
  /** The newest eight, oldest first. */
  laps: number[];
  lap: number;
  best: number | null;
  /** Line position, -2 (left) to 2 (right). */
  error: number;
  lost: boolean;
  goal: boolean;
}
export interface Trouble {
  /** Motor wires swapped on one side. */
  swapped?: boolean;
  /** Sensor bar height, mm. */
  height?: number;
  /** Battery level as a share of full speed. */
  battery?: number;
}

/** Differential-drive robot on a floor, stepped at 2 ms. */
export class Arena implements World {
  readonly track: Track;
  private x: number;
  private y: number;
  private a: number;
  private vl = 0;
  private vr = 0;
  private cl = 0;
  private cr = 0;
  private t = 0;
  private lapAt = 0;
  private laps: number[] = [];
  private progress = 0;
  private last: number;
  private off = 0;
  private done = false;
  private cum: number[] = [];
  private pid = { i: 0, e: 0, out: 0 };
  private maze = { heading: 0, turning: false, from: [0, 0] as P };
  /** Time left until the built-in controller looks again. */
  private next = 0;

  constructor(id: TrackId, private gains: Gains | null = null, private bad: Trouble = {}, private body: Body = BODY) {
    this.track = TRACKS[id];
    ({ x: this.x, y: this.y, a: this.a } = this.track.start);
    let s = 0;
    this.track.line.forEach((p, i, l) => { this.cum.push(s); const q = l[(i + 1) % l.length]; s += Math.hypot(q[0] - p[0], q[1] - p[1]); });
    this.last = this.near(this.x, this.y).s;
    this.maze.heading = this.a;
    this.maze.from = [this.x, this.y];
  }
  /** New settings while it drives. Without gains of its own the sketch keeps steering. */
  tune(g: Gains, b: Body = this.body) { if (this.gains) this.gains = g; this.body = b; }

  /** Closest point of the tape: distance and arc length. */
  private near(px: number, py: number): { d: number; s: number } {
    let d = Infinity, s = 0;
    const l = this.track.line;
    for (let i = 0; i < l.length; i++) {
      const p = l[i], q = l[(i + 1) % l.length];
      const dx = q[0] - p[0], dy = q[1] - p[1];
      const len2 = dx * dx + dy * dy || 1e-9;
      const t = clamp(((px - p[0]) * dx + (py - p[1]) * dy) / len2, 0, 1);
      const e = Math.hypot(px - p[0] - t * dx, py - p[1] - t * dy);
      if (e < d) { d = e; s = this.cum[i] + t * Math.sqrt(len2); }
    }
    return { d, s };
  }
  private point(ahead: number, side: number): P {
    const c = Math.cos(this.a), s = Math.sin(this.a);
    return [this.x + c * ahead - s * side, this.y + s * ahead + c * side];
  }
  /** Five reflectance readings, 1 over black. `side` grows to the robot's right. */
  sensors(): number[] {
    if (!this.track.line.length) return [0, 0, 0, 0, 0];
    return ROBOT.spread.map((o) => {
      const [px, py] = this.point(this.body.ahead, o);
      const { d, s } = this.near(px, py);
      const gap = this.track.gaps.some(([a, b]) => s > a && s < b);
      const cover = gap ? 0 : clamp((TAPE / 2 + 0.45 - d) / 0.9, 0, 1);
      return irReading(cover, this.bad.height ?? 2.5);
    });
  }
  /** Weighted line position. Holds the last side when no sensor sees tape. */
  line(): number {
    const s = this.sensors();
    // Contrast against the lightest sensor, so a raised bar really does go blind.
    const lo = Math.min(...s);
    const w = s.map((v) => Math.max(0, v - lo - 0.12));
    const sum = w.reduce((a, b) => a + b, 0);
    if (sum < 0.08) return Math.abs(this.pid.e) > 0.9 ? Math.sign(this.pid.e) * 2.4 : 0;
    return (this.pid.e = w.reduce((a, v, i) => a + v * (i - 2), 0) / sum);
  }
  /** Ultrasonic range: 0 front, 1 left, 2 right. */
  distance(side = 0): number {
    const a = this.a + (side === 1 ? -Math.PI / 2 : side === 2 ? Math.PI / 2 : 0);
    const [ox, oy] = [this.x, this.y];
    const dx = Math.cos(a), dy = Math.sin(a);
    let best = 400;
    const walls = this.track.walls.length ? this.track.walls : [[0, 0, FLOOR.w, 0], [FLOOR.w, 0, FLOOR.w, FLOOR.h], [0, FLOOR.h, FLOOR.w, FLOOR.h], [0, 0, 0, FLOOR.h]] as const;
    for (const [x0, y0, x1, y1] of walls) {
      const ex = x1 - x0, ey = y1 - y0;
      const det = dx * -ey + dy * ex;
      if (Math.abs(det) < 1e-9) continue;
      const t = ((x0 - ox) * -ey + (y0 - oy) * ex) / det;
      const u = (dx * (y0 - oy) - dy * (x0 - ox)) / det;
      if (t > 0 && u >= -1e-6 && u <= 1 + 1e-6) best = Math.min(best, t);
    }
    return best;
  }
  /** Degrees, clockwise from the start direction, 0 to 360. */
  heading() { const d = ((this.a - this.track.start.a) * 180) / Math.PI; return ((d % 360) + 360) % 360; }
  speed() { return (this.vl + this.vr) / 2; }
  lap() { return this.laps.length; }

  drive(l: number, r: number) { this.cl = clamp(l, -1, 1); this.cr = clamp(r, -1, 1); }

  private autopilot() {
    const g = this.gains!;
    const dt = ROBOT.period / 1000;
    if (this.track.line.length) {
      const before = this.pid.out;
      const e = this.line();
      this.pid.i = clamp(this.pid.i + e * dt, -2, 2);
      this.pid.out = e;
      const u = g.kp * e + g.ki * this.pid.i + g.kd * clamp((e - before) / dt, -60, 60);
      this.drive((g.speed + u) / 255, (g.speed - u) / 255);
      return;
    }
    // Left-hand rule, one cell at a time.
    const m = this.maze;
    const err = Math.atan2(Math.sin(m.heading - this.a), Math.cos(m.heading - this.a));
    if (m.turning) {
      // What is still missing once the brakes have done their work.
      const left = err - ((this.vl - this.vr) / this.body.base) * ROBOT.brake;
      if (Math.abs(left) > 0.03) { const u = Math.sign(left) * clamp((Math.abs(left) * this.body.base * 3) / this.body.vmax, 0.08, 0.32); this.drive(u, -u); return; }
      this.drive(0, 0);
      if (Math.abs(this.vl - this.vr) > 1) return;
      m.turning = false;
      m.from = [this.x, this.y];
    }
    const [f, l, r] = [this.distance(0), this.distance(1), this.distance(2)];
    const gone = Math.hypot(this.x - m.from[0], this.y - m.from[1]);
    const coast = this.speed() * ROBOT.brake;
    if (gone >= CELL - coast || f < 15 + coast) {
      const turn = l > 24 ? -1 : f > 24 ? 0 : r > 24 ? 1 : 2;
      if (turn) { m.heading += (turn * Math.PI) / 2; m.turning = true; this.drive(0, 0); return; }
      m.from = [this.x, this.y];
    }
    const side = l < 24 && r < 24 ? (r - l) / 2 : l < 24 ? 15 - l : r < 24 ? r - 15 : 0;
    // Steering counts in cm/s, so a wide or a fast robot corrects just as firmly.
    const u = clamp((err * 3.5 * this.body.base + (g.kp / 60) * side * 1.6) / this.body.vmax, -0.2, 0.2);
    const v = Math.min(g.speed / 255, 90 / this.body.vmax) * (f < 24 ? 0.55 : 1);
    this.drive(v + u, v - u);
  }

  advance(ms: number) {
    let left = Math.min(ms, 4000) / 1000;
    while (left > 1e-6 && !this.done) {
      const dt = Math.min(0.002, left);
      left -= dt;
      this.t += dt;
      if (this.gains && (this.next -= dt * 1000) <= 0) { this.next += ROBOT.period; this.autopilot(); }
      const power = this.body.vmax * (this.bad.battery ?? 1);
      // A geared motor needs a push before it moves at all.
      const live = (c: number) => (Math.abs(c) < 0.06 ? 0 : c) * power;
      const lag = (c: number) => 1 - Math.exp(-dt / (c ? ROBOT.tau : ROBOT.brake));
      const [tl, tr] = [live(this.bad.swapped ? -this.cl : this.cl), live(this.cr)];
      this.vl += (tl - this.vl) * lag(tl);
      this.vr += (tr - this.vr) * lag(tr);
      const v = (this.vl + this.vr) / 2;
      this.a += ((this.vl - this.vr) / this.body.base) * dt;
      this.x += Math.cos(this.a) * v * dt;
      this.y += Math.sin(this.a) * v * dt;
      this.collide();
      this.score(dt);
    }
  }
  private collide() {
    const R = this.body.base / 2 + 1.5;
    this.x = clamp(this.x, R, FLOOR.w - R);
    this.y = clamp(this.y, R, FLOOR.h - R);
    for (const [x0, y0, x1, y1] of this.track.walls) {
      const dx = x1 - x0, dy = y1 - y0;
      const t = clamp(((this.x - x0) * dx + (this.y - y0) * dy) / (dx * dx + dy * dy), 0, 1);
      const [cx, cy] = [x0 + t * dx, y0 + t * dy];
      const d = Math.hypot(this.x - cx, this.y - cy);
      if (d < R && d > 1e-6) { this.x = cx + ((this.x - cx) / d) * R; this.y = cy + ((this.y - cy) / d) * R; }
    }
  }
  private score(dt: number) {
    const g = this.track.goal;
    if (g) {
      if (Math.hypot(this.x - g.x, this.y - g.y) < g.r) { this.laps.push(this.t); this.done = true; this.vl = this.vr = 0; }
      return;
    }
    const n = this.near(this.x, this.y);
    this.off = n.d > 14 ? this.off + dt : 0;
    const L = this.track.length;
    let step = n.s - this.last;
    if (step > L / 2) step -= L;
    if (step < -L / 2) step += L;
    // Jumping to another part of the track does not count as progress.
    if (Math.abs(step) < 6) this.progress += step;
    this.last = n.s;
    if (Math.abs(this.progress) >= L) { this.laps.push(this.t - this.lapAt); this.lapAt = this.t; this.progress = 0; }
  }
  view(): ArenaView {
    return {
      x: this.x, y: this.y, a: this.a, l: this.vl / this.body.vmax, r: this.vr / this.body.vmax, speed: this.speed(), sensors: this.sensors(),
      dist: [this.distance(0), this.distance(1), this.distance(2)], time: this.done ? (this.laps.at(-1) ?? 0) : this.t - this.lapAt, laps: this.laps.slice(-8), lap: this.laps.length, best: this.laps.length ? Math.min(...this.laps) : null, error: this.line(), lost: this.off > 1.2, goal: this.done,
    };
  }
}
