import { FLOOR, ROBOT, TRACKS, type Track } from '../physics/arena';
import type { Body, TrackId } from '../physics/robot';
import { Iso, type Mark, type Paint, type P2 } from './iso';

/** Drawing units per centimetre. */
export const CM = 4;
/** Room around the floor for the measurements. */
const EDGE = 30;
export const FLOOR_VIEW = [-EDGE, -EDGE, FLOOR.w * CM + EDGE * 2, FLOOR.h * CM + EDGE * 2] as const;
const INK = 'ink';
const at = ([x, y]: readonly [number, number]): P2 => [x * CM, y * CM];
const box = (x: number, y: number, w: number, h: number, r = 0): P2[] => (r ? [[x + r, y], [x + w - r, y], [x + w, y + r], [x + w, y + h - r], [x + w - r, y + h], [x + r, y + h], [x, y + h - r], [x, y + r]] : [[x, y], [x + w, y], [x + w, y + h], [x, y + h]]) as P2[];

/** The tape in one closed piece, or in open pieces between the gaps. */
export function tape({ line, gaps, length }: Pick<Track, 'line' | 'gaps' | 'length'>): { p: P2[]; closed: boolean }[] {
  if (!line.length) return [];
  if (!gaps.length) return [{ p: line.map(at), closed: true }];
  let s = 0;
  const far = line.map((p, i) => { const here = s, q = line[(i + 1) % line.length]; s += Math.hypot(q[0] - p[0], q[1] - p[1]); return here; });
  const point = (d: number): P2 => {
    let i = far.length - 1;
    while (far[i] > d) i--;
    const p = line[i], q = line[(i + 1) % line.length], t = (d - far[i]) / (Math.hypot(q[0] - p[0], q[1] - p[1]) || 1);
    return at([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
  };
  return gaps.map(([, from], i) => {
    const to = i + 1 < gaps.length ? gaps[i + 1][0] : gaps[0][0] + length;
    const between = [...line, ...line].flatMap((p, k) => { const d = far[k % line.length] + (k < line.length ? 0 : length); return d > from && d < to ? [at(p)] : []; });
    return { p: [point(from), ...between, point(to % length)], closed: false };
  });
}

/** The floor as seen from above: paper, tape or walls, start line and finish. */
export function floorMarks(id: TrackId): readonly Mark[] {
  const t = TRACKS[id];
  const g = new Iso(1, 0, 0, 0);
  const [W, H] = [FLOOR.w * CM, FLOOR.h * CM];
  g.poly(box(5, 9, W, H), { fill: 'shadow', o: 0.16 });
  g.poly(box(0, 0, W, H), { fill: 'bread' });
  for (let x = 30; x < FLOOR.w; x += 30) g.line([at([x, 0]), at([x, FLOOR.h])], { stroke: 'groove', w: 1.3 });
  for (let y = 30; y < FLOOR.h; y += 30) g.line([at([0, y]), at([FLOOR.w, y])], { stroke: 'groove', w: 1.3 });
  g.line(box(0, 0, W, H), { stroke: INK, w: 2.4 }, 0.8, true);

  for (const { p, closed } of tape(t)) {
    // Bends follow a curve. Tape with corners is laid in straight strips.
    if (id === 'scurve') g.curve(p.filter((_, i) => i % 3 === 0), { stroke: INK, w: 1.9 * CM }, closed);
    else g.line(p, { stroke: INK, w: 1.9 * CM }, 0, closed);
  }
  const both = (p: P2[], w: number, fill: Paint, seed: number) => [{ stroke: INK, w: w + 4 }, { stroke: fill, w }].map((s): Mark => ({ g: 'line', p, over: 0, closed: false, seed, ...s }));
  const walls = t.walls.map(([x0, y0, x1, y1], i) => both([at([x0, y0]), at([x1, y1])], 6, 'red.t', 400 + i * 13));
  // Edges first, so the walls join without seams.
  for (const k of [0, 1]) for (const w of walls) g.marks.push(w[k]);

  // Start: a chequered strip across the way the robot faces.
  const { x, y, a } = t.start;
  const [c, s] = [Math.cos(a), Math.sin(a)];
  const spot = (u: number, v: number): P2 => at([x + c * u - s * v, y + s * u + c * v]);
  const wide = t.walls.length ? 11 : 9;
  for (let i = 0; i < 2; i++) for (let k = 0; k < 6; k++) {
    const [u, v, d] = [i * 1.6 - 1.6, -wide + (k * wide) / 3, wide / 3];
    g.poly([spot(u, v), spot(u + 1.6, v), spot(u + 1.6, v + d), spot(u, v + d)], { fill: (i + k) % 2 ? INK : 'bread', stroke: INK, w: 0.9 });
  }
  const [lx, ly] = t.walls.length ? at([x + 15, y + 11.5]) : at([x, y + (y > FLOOR.h / 2 ? 14.5 : -11)]);
  const word = (u: number, v: number, str: string, size: number, fill: Paint = INK, turn = 0) => g.marks.push({ g: 'text', m: turn ? [0, -1, 1, 0, u, v] : [1, 0, 0, 1, u, v], s: str, size, fill, anchor: 'middle', weight: 750 });
  word(lx, ly, 'START', 15);
  if (t.goal) {
    const { x: gx, y: gy, r } = t.goal;
    const ring = (q: number) => Array.from({ length: 16 }, (_, i): P2 => [gx * CM + Math.cos((i * Math.PI) / 8) * q * CM, gy * CM + Math.sin((i * Math.PI) / 8) * q * CM]);
    g.curve(ring(r), { fill: 'green.t', stroke: INK, w: 1.8 }); g.curve(ring(r * 0.62), { fill: 'bread', stroke: INK, w: 1.5 }); g.curve(ring(r * 0.27), { fill: 'green.t', stroke: INK, w: 1.3 });
    word(gx * CM, (gy + r) * CM + 15, 'FINISH', 13);
  }
  word(W / 2, H + 22, `${FLOOR.w} cm`, 15, 'dim');
  word(-12, H / 2, `${FLOOR.h} cm`, 15, 'dim', 1);
  return g.marks;
}

/** Half the side of the square the robot is drawn in. */
export const BOT = 90;
/** The robot from above, facing right, with its axle at the origin. */
export function botMarks({ base, ahead }: Body): readonly Mark[] {
  const g = new Iso(1, 0, 0, 0);
  const u = CM;
  const solid = (p: P2[], fill: Paint, w = 1.7) => { g.poly(p, { fill }); g.line(p, { stroke: INK, w }, 0.5, true); };
  const half = (base * u) / 2;
  const [back, front] = [-6.2 * u, 4.4 * u];
  const deck = Math.max(half - 1.7 * u, 2.4 * u);
  g.poly(box(back + 4, -deck + 7, front - back, deck * 2, 7), { fill: 'shadow', o: 0.2 });
  // Sensor bar on two arms.
  for (const v of [-1.6, 1.6]) g.marks.push(...[{ stroke: INK, w: 5 }, { stroke: 'steel.t', w: 2.6 }].map((s): Mark => ({ g: 'line', p: [[0, v * u], [ahead * u, v * u]], over: 0, closed: false, seed: 70, ...s })));
  solid(box(ahead * u - 3.6, -4.4 * u, 7.2, 8.8 * u, 2), 'black.t');
  for (const side of [-1, 1]) {
    // Wheel, gearbox and motor.
    solid(box(-1.1 * u, side > 0 ? 0 : -half + 2, 2.2 * u, half - 2), 'steel.t', 1.4);
    solid(box(-3.2 * u, side * half - 1.1 * u, 6.4 * u, 2.2 * u, 3), 'rubber.t');
    for (let x = -2.4; x < 3; x += 1.2) g.line([[x * u, side * half - 0.8 * u], [x * u + 1.6, side * half + 0.8 * u]], { stroke: 'rubber.e', w: 1.1 });
  }
  solid(box(back, -deck, front - back, deck * 2, 7), 'mask.t');
  const slim = Math.min(deck - 3, 2.5 * u);
  solid(box(back + 3, -slim, 4.6 * u, slim * 2, 3), 'blue.t', 1.4);
  g.line([[back + 3 + 1.1 * u, -slim], [back + 3 + 1.1 * u, slim]], { stroke: INK, w: 1.2 });
  solid(box(-0.4 * u, -1.7 * u, 3.9 * u, 3.4 * u, 2), 'black.t', 1.4);
  solid(box(0.3 * u, -1.3 * u, 2 * u, 2.6 * u, 1), 'steel.t', 1.1);
  // The two eyes of the HC-SR04 look over the front edge.
  for (const v of [-1.35, 1.35]) { const eye = (r: number) => Array.from({ length: 12 }, (_, i): P2 => [front + Math.cos((i * Math.PI) / 6) * r, v * u + Math.sin((i * Math.PI) / 6) * r]); g.curve(eye(3.9), { fill: 'steel.t', stroke: INK, w: 1.3 }); g.curve(eye(2), { fill: 'black.r' }); }
  return g.marks;
}
/** Where the five eyes of the sensor bar sit, in the robot's own drawing. */
export const eyes = (b: Body): readonly P2[] => ROBOT.spread.map((v): P2 => [b.ahead * CM, v * CM]);
