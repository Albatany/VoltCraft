import { hull, type P2 } from './ink';
import type { Mat, P3 } from './iso';
import type { Pen, Stuff } from './pen';

/**
 * Component library. Coordinates are board millimetres, sizes follow the real
 * packages, and `z` is the surface the part sits on.
 */
type XY = readonly [number, number];
export const P = 2.54;

/** Gold ring with a drilled hole. */
export function pad(g: Pen, x: number, y: number, r = 0.95, z = 0) {
  g.disc(x, y, z, r, { fill: 'pad', stroke: 'ink', w: 0.7 }, 10);
  g.disc(x, y, z, r * 0.48, { fill: 'hole' }, 8);
}
/** Solder fillet: a small bright cone around a lead. */
export const fillet = (g: Pen, x: number, y: number, z = 0, r = 0.85) => g.cone(x, y, z, r, r * 1.05, 'tin');

const legs = (g: Pen, pts: readonly XY[], w: number, d: number, z: number, h: number) => pts.forEach(([x, y]) => g.box(x - w / 2, y - d / 2, z, w, d, h, 'tin', { hatch: 0, w: 0.7 }));

/** Leads first where they sit behind the body, after where they sit in front. */
function withLegs(g: Pen, all: readonly XY[], cx: number, cy: number, bw: number, bd: number, w: number, d: number, z: number, h: number, body: () => void) {
  const isFront = ([x, y]: XY) => g.before(x, y, cx - bw / 2, cy - bd / 2, bw, bd);
  const back = all.filter((q) => !isFront(q));
  const front = all.filter(isFront);
  const near = (a: XY, b: XY) => g.depth(a[0], a[1]) - g.depth(b[0], b[1]);
  legs(g, back.sort(near), w, d, z, h);
  body();
  legs(g, front.sort(near), w, d, z, h);
}

/** Dual in-line chip along x. `x`,`y` is the centre. */
export function dip(g: Pen, x: number, y: number, pins: number, row: number, z: number, label: string, o: { notch?: 'l' | 'r'; mat?: Mat; lift?: number } = {}) {
  const n = pins / 2;
  const len = n * P;
  const x0 = x - len / 2;
  const lift = o.lift ?? 0.7;
  const pts: XY[] = [];
  for (let i = 0; i < n; i++) pts.push([x0 + P / 2 + i * P, y - row / 2], [x0 + P / 2 + i * P, y + row / 2]);
  const bw = row - 1.1;
  withLegs(g, pts, x, y, len + 0.4, bw, 0.9, 0.5, z, lift + 1.7, () => {
    g.box(x0 - 0.2, y - bw / 2, z + lift, len + 0.4, bw, 3.2, o.mat ?? 'black', { hatch: 6 });
    const nx = o.notch === 'r' ? x0 + len : x0;
    g.disc(nx + (o.notch === 'r' ? -0.5 : 0.5), y, z + lift + 3.2, 0.95, { fill: 'black.r', stroke: 'black.e', w: 0.8 }, 10);
    g.text(x, y + 0.85, z + lift + 3.2, label, 2, { fill: 'laser', weight: 500 });
  });
}
export function dipSocket(g: Pen, x: number, y: number, pins: number, row: number, z = 0) {
  const n = pins / 2;
  const len = n * P;
  const x0 = x - len / 2;
  g.box(x0, y - row / 2 - 1.2, z, len, row + 2.4, 2.6, 'black', { hatch: 6 });
  g.flat([[x0 + 2, y - row / 2 + 1.5], [x0 + len - 2, y - row / 2 + 1.5], [x0 + len - 2, y + row / 2 - 1.5], [x0 + 2, y + row / 2 - 1.5]], z + 2.6, { fill: 'black.r', stroke: 'black.e', w: 0.8 });
  for (let i = 0; i < n; i++) for (const s of [-1, 1]) g.disc(x0 + P / 2 + i * P, y + (s * row) / 2, z + 2.6, 0.5, { fill: 'gold.r' }, 8);
}
/** SOIC, SSOP, TSSOP and MSOP: leads on both long sides (along x). */
export function soic(g: Pen, x: number, y: number, n: number, pitch: number, w: number, d: number, label: string, o: { h?: number; z?: number; size?: number; mat?: Mat } = {}) {
  const z = o.z ?? 0;
  const pts: XY[] = [];
  const x0 = x - ((n / 2 - 1) * pitch) / 2;
  for (let i = 0; i < n / 2; i++) pts.push([x0 + i * pitch, y - d / 2 - 0.35], [x0 + i * pitch, y + d / 2 + 0.35]);
  withLegs(g, pts, x, y, w, d, pitch * 0.42, 1, z, 0.45, () => {
    g.box(x - w / 2, y - d / 2, z + 0.15, w, d, o.h ?? 1.3, o.mat ?? 'black', { w: 1.2 });
    g.disc(x - w / 2 + Math.min(0.8, w * 0.16), y + d / 2 - Math.min(0.8, d * 0.22), z + 0.15 + (o.h ?? 1.3), 0.28, { fill: 'black.e' }, 8);
    if (label) g.text(x, y + (o.size ?? 1) * 0.36, z + 0.15 + (o.h ?? 1.3), label, o.size ?? 1, { fill: 'laser', weight: 500 });
  });
}
/** QFN and QFP: leads on four sides. */
export function qfn(g: Pen, x: number, y: number, s: number, n: number, label: string[], o: { h?: number; z?: number; size?: number; gull?: number } = {}) {
  const z = o.z ?? 0;
  const pitch = (s - 0.9) / (n - 1);
  const out = o.gull ?? 0.12;
  const pts: XY[] = [];
  for (let i = 0; i < n; i++) {
    const t = -(s - 0.9) / 2 + i * pitch;
    pts.push([x + t, y - s / 2 - out], [x + t, y + s / 2 + out], [x - s / 2 - out, y + t], [x + s / 2 + out, y + t]);
  }
  const lw = pitch * 0.5;
  const draw = (q: XY[]) => q.sort((a, b) => g.depth(...a) - g.depth(...b)).forEach(([px, py]) => {
    const alongX = Math.abs(py - y) > s / 2;
    const [w, d] = alongX ? [lw, out * 2 + 0.35] : [out * 2 + 0.35, lw];
    g.box(px - w / 2, py - d / 2, z, w, d, 0.3, 'tin', { hatch: 0, w: 0.5 });
  });
  const front = (q: XY) => g.before(q[0], q[1], x - s / 2, y - s / 2, s, s);
  draw(pts.filter((q) => !front(q)));
  const h = o.h ?? 0.95;
  g.box(x - s / 2, y - s / 2, z + 0.05, s, s, h, 'black', { w: 1.3 });
  g.disc(x - s / 2 + s * 0.14, y + s / 2 - s * 0.14, z + 0.05 + h, s * 0.045, { fill: 'black.e' }, 8);
  const size = o.size ?? s * 0.17;
  label.forEach((t, i) => g.text(x, y + (i - (label.length - 1) / 2) * size * 1.25 + size * 0.36, z + 0.05 + h, t, size, { fill: 'laser', weight: 500 }));
  draw(pts.filter(front));
}

/** Two-terminal chip parts. */
export function chip(g: Pen, x: number, y: number, along: 'x' | 'y', kind: 'r' | 'c' | 'led' | 'ptc', o: { l?: number; w?: number; text?: string; led?: string; z?: number } = {}) {
  const l = o.l ?? 2;
  const w = o.w ?? 1.25;
  const h = kind === 'c' ? w * 0.75 : kind === 'ptc' ? 0.9 : 0.55;
  const z = o.z ?? 0;
  const [bx, by] = along === 'x' ? [l, w] : [w, l];
  const cap = l * 0.22;
  const mat: Mat = kind === 'r' ? 'black' : kind === 'c' ? 'brown' : kind === 'led' ? 'white' : 'green';
  const x0 = x - bx / 2;
  const y0 = y - by / 2;
  g.box(x0, y0, z, bx, by, h, 'tin', { hatch: 0, w: 1 });
  const [mx, my, mw, md] = along === 'x' ? [x0 + cap, y0, bx - cap * 2, by] : [x0, y0 + cap, bx, by - cap * 2];
  g.box(mx, my, z, mw, md, h + 0.06, mat, { hatch: 0, w: 0.8, cls: o.led });
  if (o.text) g.text(x, y + w * 0.2, z + h + 0.06, o.text, w * 0.62, { fill: 'laser', turn: along === 'x' ? 0 : 3 });
}
/** Four-resistor array. */
export function rnet(g: Pen, x: number, y: number) {
  for (const s of [-1.05, 1.05]) for (let i = 0; i < 4; i++) g.box(x - 1.4 + i * 0.8, y + s - 0.2, 0, 0.45, 0.4, 0.45, 'tin', { hatch: 0, w: 0.6 });
  g.box(x - 1.6, y - 0.9, 0.05, 3.2, 1.8, 0.55, 'black', { hatch: 0, w: 1 });
  g.text(x, y + 0.42, 0.6, '102', 1.1, { fill: 'laser' });
}
export function sot23(g: Pen, x: number, y: number, o: { five?: boolean; text?: string } = {}) {
  const pts: XY[] = o.five ? [[x - 0.95, y + 1.25], [x, y + 1.25], [x + 0.95, y + 1.25], [x - 0.95, y - 1.25], [x + 0.95, y - 1.25]] : [[x - 0.95, y + 1.2], [x + 0.95, y + 1.2], [x, y - 1.2]];
  withLegs(g, pts, x, y, 2.9, 1.6, 0.45, 0.9, 0, 0.35, () => {
    g.box(x - 1.45, y - 0.8, 0.1, 2.9, 1.6, 1.05, 'black', { hatch: 0, w: 1.1 });
    if (o.text) g.text(x, y + 0.32, 1.15, o.text, 0.95, { fill: 'laser' });
  });
}
/** SOT-223 with its cooling tab facing -y. */
export function sot223(g: Pen, x: number, y: number, label: string, z = 0) {
  withLegs(g, [[x - 2.3, y + 2.6], [x, y + 2.6], [x + 2.3, y + 2.6]], x, y, 6.5, 3.5, 0.8, 1.7, z, 0.4, () => {
    g.box(x - 1.6, y - 3.5, z, 3.2, 1.9, 0.5, 'tin', { hatch: 0, w: 1 });
    g.box(x - 3.25, y - 1.75, z + 0.1, 6.5, 3.5, 1.6, 'black', { w: 1.3 });
    g.text(x, y + 0.45, z + 1.7, label, 1.25, { fill: 'laser', weight: 500 });
  });
}
/** SMA diode, cathode band toward -x or, with `flip`, +x. */
export function sma(g: Pen, x: number, y: number, along: 'x' | 'y' = 'x', flip = false, text = 'M7') {
  const [w, d] = along === 'x' ? [4.5, 2.7] : [2.7, 4.5];
  if (along === 'x') { g.box(x - 2.7, y - 0.75, 0, 5.4, 1.5, 0.4, 'tin', { hatch: 0, w: 0.9 }); } else g.box(x - 0.75, y - 2.7, 0, 1.5, 5.4, 0.4, 'tin', { hatch: 0, w: 0.9 });
  g.box(x - w / 2, y - d / 2, 0.15, w, d, 2, 'black', { w: 1.2 });
  const b = flip ? 1 : -1;
  if (along === 'x') g.flat([[x + b * 1.45, y - d / 2], [x + b * 1.95, y - d / 2], [x + b * 1.95, y + d / 2], [x + b * 1.45, y + d / 2]], 2.15, { fill: 'white.l' });
  else g.flat([[x - w / 2, y + b * 1.45], [x + w / 2, y + b * 1.45], [x + w / 2, y + b * 1.95], [x - w / 2, y + b * 1.95]], 2.15, { fill: 'white.l' });
  g.text(x, y + 0.42, 2.15, text, 1.2, { fill: 'laser', turn: along === 'x' ? 0 : 3 });
}
/** Aluminium can on a plastic base. The dark segment marks the negative side. */
export function canCap(g: Pen, x: number, y: number, r: number, h: number, text: string[], z = 0) {
  g.box(x - r - 0.25, y - r - 0.25, z, r * 2 + 0.5, r * 2 + 0.5, 0.9, 'black', { hatch: 0, w: 1.1 });
  g.cyl(x, y, z + 0.9, r, h, 'steel');
  const top = z + 0.9 + h;
  const seg: XY[] = [];
  for (let i = 0; i <= 8; i++) {
    const a = Math.PI * 0.72 + (i / 8) * Math.PI * 0.56;
    seg.push([x + Math.cos(a) * r * 0.94, y + Math.sin(a) * r * 0.94]);
  }
  g.flat(seg, top, { fill: 'black.l' });
  text.forEach((t, i) => g.text(x + r * 0.2, y + (i - (text.length - 1) / 2) * r * 0.62 + r * 0.2, top, t, r * 0.56, { fill: 'ink' }));
}
/** Radial electrolytic in a sleeve. */
export function radialCap(g: Pen, x: number, y: number, r: number, h: number, mat: Mat, text: string, z = 0, minus: XY = [-1, 0]) {
  g.cyl(x, y, z + 0.4, r, h, mat);
  const from = Math.atan2(minus[1], minus[0]);
  const skin = (a: number, h1: number) => g.p(x + Math.cos(from + a) * r * 1.015, y + Math.sin(from + a) * r * 1.015, z + 0.4 + h1);
  for (const a of [-0.36, -0.12, 0.12]) g.poly([skin(a, h * 0.04), skin(a + 0.24, h * 0.04), skin(a + 0.24, h * 0.94), skin(a, h * 0.94)], { fill: 'white.l' });
  for (let i = 0; i < 3; i++) g.line([skin(-0.16, h * (0.25 + i * 0.25)), skin(0.16, h * (0.25 + i * 0.25))], { stroke: 'black.r', w: 1.6 });
  const t = z + 0.4 + h;
  g.disc(x, y, t, r * 0.78, { fill: 'steel.t', stroke: 'ink', w: 0.7 });
  for (const a of [0, 1]) g.line([g.p(x + (a ? r * 0.6 : 0), y + (a ? 0 : r * 0.6), t), g.p(x - (a ? r * 0.6 : 0), y - (a ? 0 : r * 0.6), t)], { stroke: 'steel.e', w: 0.8 });
  if (text) g.text(x + r * 1.5, y + r * 1.1, z + 0.05, text, Math.min(1.7, r * 0.6), { anchor: 'start' });
}
export function discCap(g: Pen, x: number, y: number, along: 'x' | 'y', r = 2.6, text = '104', z = 0) {
  const [dx, dy] = along === 'x' ? [1.27, 0] : [0, 1.27];
  g.wire([[x - dx, y - dy, z], [x - dx, y - dy, z + 2]], 1.6, 'tin.t', { smooth: false });
  g.wire([[x + dx, y + dy, z], [x + dx, y + dy, z + 2]], 1.6, 'tin.t', { smooth: false });
  const face = (o: number): P2[] => Array.from({ length: 18 }, (_, i) => {
    const a = (i / 18) * Math.PI * 2;
    return along === 'x' ? g.p(x + Math.cos(a) * r, y + o, z + r + 1.4 + Math.sin(a) * r) : g.p(x + o, y + Math.cos(a) * r, z + r + 1.4 + Math.sin(a) * r);
  });
  const front = g.depth(along === 'x' ? x : x + 1, along === 'x' ? y + 1 : y) > g.depth(x, y) ? 0.8 : -0.8;
  if (g.solid) g.rod(along === 'x' ? x : x - 0.8, along === 'x' ? y - 0.8 : y, z + r + 1.4, 1.6, r, along === 'x' ? 'y' : 'x', 'orange', { w: 1.3 });
  else {
    g.poly(hull([...face(-front), ...face(front)]), { fill: 'orange.r', stroke: 'ink', w: 1.3 });
    g.curve(face(front), { fill: 'orange.t', stroke: 'ink', w: 1 });
  }
  const [tx, ty] = along === 'x' ? [x, y + front] : [x + front, y];
  g.text(tx, ty, z + r + 0.8, text, r * 0.72, { fill: 'ink', face: 'f', turn: g.reads(along) });
}

/** Quartz can (HC-49). */
export function crystal(g: Pen, x: number, y: number, along: 'x' | 'y', label: string, h = 3.6, l = 11, w = 4.6) {
  const [a, b] = along === 'x' ? [l, w] : [w, l];
  g.slab(x - a / 2 - 0.4, y - b / 2 - 0.4, 0, a + 0.8, b + 0.8, 0.5, w / 2, 'steel', { hatch: 0, w: 1.1 });
  g.slab(x - a / 2, y - b / 2, 0.5, a, b, h, w / 2 - 0.05, 'steel', { hatch: 4.5 });
  g.text(x, y + 0.6, h + 0.5, label, 1.7, { fill: 'ink', weight: 600, turn: along === 'x' ? 0 : 3 });
}
export function resonator(g: Pen, x: number, y: number) {
  g.box(x - 1.6, y - 0.65, 0, 3.2, 1.3, 0.7, 'beige', { hatch: 0, w: 1 });
  for (const i of [-1.2, 0, 1.2]) g.box(x + i - 0.22, y - 0.75, 0, 0.44, 1.5, 0.74, 'gold', { hatch: 0, w: 0.5 });
}

/** Female socket strip. */
export function socket(g: Pen, x: number, y: number, n: number, along: 'x' | 'y', o: { h?: number; mat?: Mat; rows?: number } = {}) {
  const h = o.h ?? 8.5;
  const rows = o.rows ?? 1;
  const [w, d] = along === 'x' ? [n * P, rows * P] : [rows * P, n * P];
  g.box(x - P / 2, y - P / 2, 0, w, d, h, o.mat ?? 'black', { hatch: 5 });
  for (let r = 0; r < rows; r++) for (let i = 0; i < n; i++) {
    const [px, py] = along === 'x' ? [x + i * P, y + r * P] : [x + r * P, y + i * P];
    const s = 0.62;
    g.flat([[px - s, py - s], [px + s, py - s], [px + s, py + s], [px - s, py + s]], h, { fill: 'black.r', stroke: 'black.e', w: 0.7 });
  }
}
/** Male pin strip. */
export function pins(g: Pen, x: number, y: number, n: number, along: 'x' | 'y', o: { rows?: number; h?: number; mat?: Mat; z?: number; body?: number } = {}) {
  const rows = o.rows ?? 1;
  const z = o.z ?? 0;
  const body = o.body ?? 2.5;
  const [w, d] = along === 'x' ? [n * P, rows * P] : [rows * P, n * P];
  g.box(x - P / 2, y - P / 2, z, w, d, body, o.mat ?? 'black', { hatch: 5, w: 1.2 });
  const all: XY[] = [];
  for (let r = 0; r < rows; r++) for (let i = 0; i < n; i++) all.push(along === 'x' ? [x + i * P, y + r * P] : [x + r * P, y + i * P]);
  all.sort((a, b) => g.depth(...a) - g.depth(...b)).forEach(([px, py]) => g.box(px - 0.32, py - 0.32, z + body, 0.64, 0.64, (o.h ?? 8.5) - body, 'gold', { hatch: 0, w: 0.8 }));
}
export function jumperCap(g: Pen, x: number, y: number, along: 'x' | 'y', z = 2.5, mat: Mat = 'black') {
  const [w, d] = along === 'x' ? [P * 2 - 0.2, P - 0.2] : [P - 0.2, P * 2 - 0.2];
  g.box(x - P / 2 + 0.1, y - P / 2 + 0.1, z, w, d, 6, mat, { hatch: 5, w: 1.2 });
}

export function usbB(g: Pen, x: number, y: number) {
  // Mouth faces -x.
  g.slab(x, y - 6, 0, 16.3, 12, 10.8, 0.5, 'steel', { hatch: 5 });
  const f = (a: number, b: number): P2 => g.p(x, y + a, b);
  g.poly([f(-4.2, 1.6), f(4.2, 1.6), f(4.2, 7.4), f(2.9, 9.2), f(-2.9, 9.2), f(-4.2, 7.4)], { fill: 'black.r', stroke: 'ink', w: 1.4 });
  g.poly([f(-2.8, 3.4), f(2.8, 3.4), f(2.8, 6.8), f(-2.8, 6.8)], { fill: 'white.l', stroke: 'ink', w: 1 });
  for (const a of [-1.3, 1.3]) for (const b of [3.4, 6.8]) g.line([f(a - 0.6, b), f(a + 0.6, b)], { stroke: 'gold.t', w: 2.2 });
  for (const s of [3.6, 9.5]) g.line([g.p(x + s, y - 2.5, 10.8), g.p(x + s + 3.4, y - 2.5, 10.8), g.p(x + s + 3.4, y + 2.5, 10.8), g.p(x + s, y + 2.5, 10.8)], { stroke: 'steel.e', w: 0.9 }, 0, true);
}
/** Micro-USB or USB-C receptacle, mouth toward -x (or +x when `flip`). */
export function usbSmall(g: Pen, x: number, y: number, o: { w?: number; d?: number; h?: number; flip?: boolean; along?: 'x' | 'y' } = {}) {
  const w = o.w ?? 7.3;
  const d = o.d ?? 8.9;
  const h = o.h ?? 3.2;
  if (o.along === 'y') {
    g.slab(x - d / 2, y, 0, d, w, h, 0.6, 'steel', { hatch: 4 });
    const s = o.flip ? y + w : y;
    const f = (a: number, b: number): P2 => g.p(x + a, s, b);
    g.poly([f(-d * 0.38, h * 0.25), f(d * 0.38, h * 0.25), f(d * 0.38, h * 0.75), f(-d * 0.38, h * 0.75)], { fill: 'black.r', stroke: 'ink', w: 1 });
    return;
  }
  g.slab(x, y - d / 2, 0, w, d, h, 0.6, 'steel', { hatch: 4 });
  const s = o.flip ? x + w : x;
  const f = (a: number, b: number): P2 => g.p(s, y + a, b);
  g.poly([f(-d * 0.38, h * 0.25), f(d * 0.38, h * 0.25), f(d * 0.38, h * 0.75), f(-d * 0.38, h * 0.75)], { fill: 'black.r', stroke: 'ink', w: 1 });
}
export function dcJack(g: Pen, x: number, y: number) {
  g.box(x + 3.4, y - 4.5, 0, 10.6, 9, 6.2, 'black', { hatch: 6 });
  g.rod(x + 3.4, y, 6.4, 10.6, 4.5, 'x', 'black');
  g.box(x, y - 4.5, 0, 3.4, 9, 11, 'black', { hatch: 5 });
  const ring = (r: number): P2[] => Array.from({ length: 18 }, (_, i) => g.p(x, y + Math.cos((i / 18) * 6.2832) * r, 6.4 + Math.sin((i / 18) * 6.2832) * r));
  g.curve(ring(3.2), { fill: 'black.r', stroke: 'black.e', w: 1.1 });
  g.curve(ring(1), { fill: 'steel.t', stroke: 'ink', w: 0.9 });
}
export function tact(g: Pen, x: number, y: number, o: { s?: number; cap?: Mat; h?: number } = {}) {
  const s = o.s ?? 6;
  g.box(x - s / 2, y - s / 2, 0, s, s, s * 0.55, 'black', { w: 1.3 });
  g.box(x - s / 2, y - s / 2, s * 0.55, s, s, 0.35, 'steel', { hatch: 0, w: 1.1 });
  const d = s * 0.36;
  for (const [a, b] of [[-d, -d], [d, -d], [d, d], [-d, d]] as const) g.disc(x + a, y + b, s * 0.55 + 0.35, s * 0.07, { fill: 'black.l' }, 8);
  g.cyl(x, y, s * 0.55 + 0.35, s * 0.29, o.h ?? s * 0.24, o.cap ?? 'black', { w: 1.2 });
}
export function slideSwitch(g: Pen, x: number, y: number, on: boolean, along: 'x' | 'y' = 'x') {
  const [w, d] = along === 'x' ? [8.6, 4.2] : [4.2, 8.6];
  g.box(x - w / 2, y - d / 2, 0, w, d, 3.6, 'steel', { hatch: 4 });
  const off = on ? 1.4 : -1.4;
  if (along === 'x') g.box(x + off - 1.1, y - 1, 3.6, 2.2, 2, 3, 'black', { w: 1.1 });
  else g.box(x - 1, y + off - 1.1, 3.6, 2, 2.2, 3, 'black', { w: 1.1 });
}
/** Square trimmer with a cross slot. */
export function trimpot(g: Pen, x: number, y: number, s = 6.5, h = 4.8, mat: Mat = 'blue', angle = 0.6) {
  g.box(x - s / 2, y - s / 2, 0, s, s, h, mat);
  g.disc(x, y, h, s * 0.34, { fill: 'white.t', stroke: 'ink', w: 1 });
  const l = s * 0.26;
  g.line([g.p(x - Math.cos(angle) * l, y - Math.sin(angle) * l, h), g.p(x + Math.cos(angle) * l, y + Math.sin(angle) * l, h)], { stroke: 'ink', w: 2 });
}
/** Screw terminal, wire entries toward -y (or +y when `flip`). `n` ways along x or y. */
export function terminal(g: Pen, x: number, y: number, n: number, along: 'x' | 'y', o: { mat?: Mat; flip?: boolean; pitch?: number } = {}) {
  const pt = o.pitch ?? 5.08;
  const mat = o.mat ?? 'green';
  const [w, d] = along === 'x' ? [n * pt, 7.8] : [7.8, n * pt];
  g.box(x, y, 0, w, d, 10, mat, { hatch: 5 });
  for (let i = 0; i < n; i++) {
    const c = (i + 0.5) * pt;
    const [sx, sy] = along === 'x' ? [x + c, y + 3.9] : [x + 3.9, y + c];
    g.disc(sx, sy, 10, 1.75, { fill: 'steel.l', stroke: 'ink', w: 1 });
    g.line([g.p(sx - 1.1, sy - 1.1, 10), g.p(sx + 1.1, sy + 1.1, 10)], { stroke: 'ink', w: 1.8 });
    const e = along === 'x' ? (o.flip ? y + d : y) : o.flip ? x + w : x;
    const f = (a: number, b: number): P2 => (along === 'x' ? g.p(x + c + a, e, b) : g.p(e, y + c + a, b));
    if (g.depth(along === 'x' ? 0 : e, along === 'x' ? e : 0) > g.depth(along === 'x' ? 0 : x + w / 2, along === 'x' ? y + d / 2 : 0)) {
      g.poly([f(-1.5, 1.2), f(1.5, 1.2), f(1.5, 4.8), f(-1.5, 4.8)], { fill: 'black.r', stroke: 'ink', w: 1 });
    }
  }
}

const bend = (x: number, y: number, along: 'x' | 'y', s: number, z: number): P3 => (along === 'x' ? [x + s, y, z] : [x, y + s, z]);
/** Axial resistor with live colour bands. */
export function axialR(g: Pen, x: number, y: number, along: 'x' | 'y', bands: readonly string[], o: { span?: number; r?: number; len?: number; mat?: Mat; z?: number } = {}) {
  const span = o.span ?? 10.16;
  const len = o.len ?? 6.3;
  const r = o.r ?? 1.25;
  const z = (o.z ?? 0) + r + 0.3;
  const lead = (s: number) => g.wire([bend(x, y, along, (s * span) / 2, 0), bend(x, y, along, (s * span) / 2, z - 0.4), bend(x, y, along, s * (span / 2 - 0.5), z), bend(x, y, along, (s * len) / 2, z)], 1.9, 'tin.t', { smooth: false });
  const far = g.depth(...(bend(x, y, along, -1, 0).slice(0, 2) as [number, number])) < g.depth(x, y) ? -1 : 1;
  lead(far);
  const [sx, sy] = along === 'x' ? [x - len / 2, y] : [x, y - len / 2];
  g.rod(sx, sy, z, len, r, along, o.mat ?? 'beige');
  bands.forEach((c, i) => {
    const last = i === bands.length - 1;
    const t = last ? 0.84 : 0.13 + i * (bands.length === 5 ? 0.145 : 0.175);
    const w = 0.075 * len;
    const a = t * len;
    if (g.solid) { g.rod(along === 'x' ? sx + a : sx, along === 'x' ? sy : sy + a, z, w, r * 1.03, along, c as Stuff, { w: 0.6 }); return; }
    const ring = (s: number): P2[] => Array.from({ length: 13 }, (_, j) => {
      const q = Math.PI * (-0.28 + (j / 12) * 1.12);
      const flip = g.depth(...(along === 'x' ? ([x, y + 1] as const) : ([x + 1, y] as const))) > g.depth(x, y) ? 1 : -1;
      const u = Math.cos(q) * r * 1.02 * flip;
      const v = Math.sin(q) * r * 1.02;
      return along === 'x' ? g.p(sx + s, sy + u, z + v) : g.p(sx + u, sy + s, z + v);
    });
    g.poly([...ring(a), ...ring(a + w).reverse()], { fill: c, stroke: 'ink', w: 0.6 });
  });
  lead(-far);
}
/** Glass or epoxy axial diode with a cathode ring at +s. */
export function axialD(g: Pen, x: number, y: number, along: 'x' | 'y', o: { span?: number; len?: number; r?: number; mat?: Mat; flip?: boolean } = {}) {
  const span = o.span ?? 10.16;
  const len = o.len ?? 5.2;
  const r = o.r ?? 1.35;
  const z = r + 0.3;
  const lead = (s: number) => g.wire([bend(x, y, along, (s * span) / 2, 0), bend(x, y, along, (s * span) / 2, z - 0.4), bend(x, y, along, s * (span / 2 - 0.5), z), bend(x, y, along, (s * len) / 2, z)], 1.9, 'tin.t', { smooth: false });
  const far = g.depth(...(bend(x, y, along, -1, 0).slice(0, 2) as [number, number])) < g.depth(x, y) ? -1 : 1;
  lead(far);
  const [sx, sy] = along === 'x' ? [x - len / 2, y] : [x, y - len / 2];
  g.rod(sx, sy, z, len, r, along, o.mat ?? 'black');
  const a = o.flip ? len * 0.08 : len * 0.76;
  const [bx, by] = along === 'x' ? [sx + a, sy] : [sx, sy + a];
  g.rod(bx, by, z, len * 0.15, r * 1.03, along, 'steel', { w: 0.8 });
  lead(-far);
}
export function led5(g: Pen, x: number, y: number, mat: Mat, o: { cls?: string; z?: number; lift?: number } = {}) {
  const z = (o.z ?? 0) + (o.lift ?? 2.5);
  for (const s of [-1.27, 1.27]) g.wire([[x + s, y, o.z ?? 0], [x + s, y, z]], 1.8, 'tin.t', { smooth: false });
  g.cyl(x, y, z, 2.9, 1, mat, { w: 1.2, hatch: false, cls: o.cls });
  g.cyl(x, y, z + 1, 2.5, 5.2, mat, { dome: true, cls: o.cls });
  if (g.solid) return;
  const [cx, cy] = g.p(x, y, z + 6.8);
  const k = g.scale;
  g.line([[cx - 1.6 * k, cy + 3.6 * k], [cx - 1.7 * k, cy + 0.6 * k], [cx - 1.1 * k, cy - 0.7 * k]], { stroke: 'white.t', w: 1.8, o: 0.75 });
}
export function to92(g: Pen, x: number, y: number, label: string, o: { along?: 'x' | 'y'; flip?: boolean } = {}) {
  const along = o.along ?? 'x';
  for (const s of [-1.27, 0, 1.27]) {
    const [a, b] = along === 'x' ? [x + s, y] : [x, y + s];
    g.wire([[a, b, 0], [a, b, 3.2]], 1.7, 'tin.t', { smooth: false });
  }
  const pts: XY[] = [];
  const s = o.flip ? -1 : 1;
  for (let i = 0; i <= 8; i++) {
    const a = Math.PI * (1.17 + (i / 8) * 0.66);
    const u = Math.cos(a) * 2.35;
    const v = Math.sin(a) * 2.35 * s;
    pts.push(along === 'x' ? [x + u, y + v] : [x + v, y + u]);
  }
  for (const u of [2.1, -2.1]) pts.push(along === 'x' ? [x + u, y + 1.25 * s] : [x + 1.25 * s, y + u]);
  g.prism(pts, 3.2, 4.6, 'black', { edges: false, hatch: 5 });
  const [tx, ty] = along === 'x' ? [x, y + 1.27 * s] : [x + 1.27 * s, y];
  if (g.depth(tx, ty) > g.depth(x, y)) g.text(tx, ty, 5.1, label, 1.25, { fill: 'laser', face: 'f', turn: g.reads(along) });
}
/** TO-220 standing upright, plastic toward +y (or -y when `flip`). */
export function to220(g: Pen, x: number, y: number, label: string, o: { along?: 'x' | 'y'; flip?: boolean; z?: number } = {}) {
  const along = o.along ?? 'x';
  const s = o.flip ? -1 : 1;
  const bx = (a: number, b: number, z: number, w: number, d: number, h: number, m: Mat, k: { hatch?: number; w?: number } = {}) => {
    const lo = Math.min(b * s, (b + d) * s);
    if (along === 'x') g.box(x + a, y + lo, z, w, d, h, m, k);
    else g.box(x + lo, y + a, z, d, w, h, m, k);
  };
  for (const l of [-2.54, 0, 2.54]) bx(l - 0.4, 0, 0, 0.8, 0.5, 4, 'tin', { hatch: 0, w: 0.8 });
  const tab = () => bx(-5, -1.3, 4, 10, 1.3, 15.2, 'steel', { hatch: 5 });
  const body = () => bx(-5, 0, 4, 10, 3.2, 9, 'black', { hatch: 5 });
  const frontIsBody = g.depth(...(along === 'x' ? ([x, y + s] as const) : ([x + s, y] as const))) > g.depth(x, y);
  if (frontIsBody) { tab(); body(); } else { body(); tab(); }
  const hole = (r: number): P2[] => Array.from({ length: 14 }, (_, i) => {
    const a = (i / 14) * 6.2832;
    const f = frontIsBody ? 0 : -1.3 * s;
    return along === 'x' ? g.p(x + Math.cos(a) * r, y + f, 16.2 + Math.sin(a) * r) : g.p(x + f, y + Math.cos(a) * r, 16.2 + Math.sin(a) * r);
  });
  g.curve(hole(1.8), { fill: 'steel.r', stroke: 'ink', w: 1 });
  if (frontIsBody) g.text(along === 'x' ? x : x + 3.2 * s, along === 'x' ? y + 3.2 * s : y, 7.6, label, 2, { fill: 'laser', face: 'f', turn: g.reads(along) });
}
/** Extruded heatsink, fins along `along`. */
export function heatsink(g: Pen, x: number, y: number, z: number, w: number, d: number, h: number, n: number, along: 'x' | 'y' = 'y', mat: Mat = 'black') {
  g.box(x, y, z, w, d, h * 0.25, mat, { hatch: 5 });
  const step = (along === 'y' ? w : d) / n;
  const order = Array.from({ length: n }, (_, i) => i);
  const pos = (i: number): XY => (along === 'y' ? [x + i * step, y] : [x, y + i * step]);
  order.sort((a, b) => g.depth(...pos(a)) - g.depth(...pos(b))).forEach((i) => {
    const [a, b] = pos(i);
    if (along === 'y') g.box(a + step * 0.2, b, z + h * 0.25, step * 0.55, d, h * 0.75, mat, { hatch: 5, w: 1.1 });
    else g.box(a, b + step * 0.2, z + h * 0.25, w, step * 0.55, h * 0.75, mat, { hatch: 5, w: 1.1 });
  });
}
/** Shielded or toroid power inductor. */
export function inductor(g: Pen, x: number, y: number, s: number, h: number, text: string) {
  g.box(x - s / 2, y - s / 2, 0, s, s, 1.2, 'black', { hatch: 0 });
  g.cyl(x, y, 1.2, s * 0.44, h - 1.2, 'black');
  g.disc(x, y, h, s * 0.27, { fill: 'copper.t', stroke: 'ink', w: 1 });
  g.disc(x, y, h, s * 0.13, { fill: 'black.r', stroke: 'ink', w: 0.8 });
  if (text) g.text(x, y - s * 0.31, h, text, s * 0.14, { fill: 'laser' });
}
export function relayBox(g: Pen, x: number, y: number, label: string[]) {
  g.box(x, y, 0.4, 19, 15.4, 15.2, 'blue', { hatch: 6 });
  label.forEach((t, i) => g.text(x + 9.5, y + 5.4 + i * 3.4, 15.6, t, 2.1, { fill: 'laser', weight: 600 }));
}
/** Soldered RF module: shield can and a printed antenna. Antenna toward +x. */
export function wroom(g: Pen, x: number, y: number, l: number, w: number, label: string[]) {
  g.box(x, y, 0, l, w, 0.8, 'black', { hatch: 0, w: 1.2 });
  for (let i = 0; i < 13; i++) for (const s of [0, 1]) g.box(x + 1.4 + i * 1.27, y + s * (w - 0.7), 0, 0.8, 0.7, 0.86, 'gold', { hatch: 0, w: 0.5 });
  const a: P2[] = [];
  for (let i = 0; i < 7; i++) {
    const v = y + 2 + i * ((w - 4) / 6);
    a.push(g.p(x + l - (i % 2 ? 5 : 1.4), v, 0.8), g.p(x + l - (i % 2 ? 1.4 : 5), v, 0.8));
  }
  g.line(a, { stroke: 'gold.t', w: 2 });
  g.box(x + 1, y + 1.1, 0.8, l - 7.6, w - 2.2, 2.4, 'steel', { hatch: 4 });
  label.forEach((t, i) => g.text(x + 1 + (l - 7.6) / 2, y + w / 2 - 1.2 + i * 2.5, 3.2, t, i ? 1.6 : 2, { fill: 'ink', weight: i ? 500 : 700 }));
}
/** 18650 cell along x, positive end at +x. */
export function cell18650(g: Pen, x: number, y: number, z = 10.5, len = 65, mat: Mat = 'green') {
  g.rod(x, y, z, 2.4, 9, 'x', 'steel');
  g.rod(x + 2.4, y, z, len - 5, 9.1, 'x', mat);
  g.rod(x + len - 2.6, y, z, 1, 8.6, 'x', 'white');
  g.rod(x + len - 1.6, y, z, 1.6, 3, 'x', 'steel');
}
/** Micro servo standing on its base, horn on top. */
export function servo(g: Pen, x: number, y: number, z: number, angle: number, mat: Mat = 'blue') {
  g.box(x - 5, y, z + 15.8, 5, 12.2, 2.5, mat, { hatch: 0 });
  g.box(x, y, z, 22.8, 12.2, 22.7, mat, { hatch: 6 });
  g.box(x + 22.8, y, z + 15.8, 5, 12.2, 2.5, mat, { hatch: 0 });
  g.cyl(x + 6.4, y + 6.1, z + 22.7, 5.9, 4, mat, { w: 1.3 });
  g.cyl(x + 6.4, y + 6.1, z + 26.7, 2.4, 2.6, 'white', { w: 1.1 });
  const a = (angle * Math.PI) / 180;
  const c: XY = [x + 6.4, y + 6.1];
  const u: XY = [Math.cos(a), Math.sin(a)];
  const v: XY = [-u[1], u[0]];
  const q = (l: number, s: number): XY => [c[0] + u[0] * l + v[0] * s, c[1] + u[1] * l + v[1] * s];
  g.prism([q(-3, -2.4), q(-3, 2.4), q(17, 1.6), q(17, -1.6)], z + 29.3, 1.5, 'white', { hatch: 0, w: 1.2 });
}
export function nema17(g: Pen, x: number, y: number, z: number, s = 42, h = 38) {
  const c = s * 0.1;
  const oct = (o: number): XY[] => [[x + c, y + o], [x + s - c, y + o], [x + s - o, y + c], [x + s - o, y + s - c], [x + s - c, y + s - o], [x + c, y + s - o], [x + o, y + s - c], [x + o, y + c]];
  g.prism(oct(0), z, h * 0.24, 'steel');
  g.prism(oct(0.8), z + h * 0.24, h * 0.52, 'black', { hatch: 6 });
  g.prism(oct(0), z + h * 0.76, h * 0.24, 'steel');
  const t = z + h;
  for (const [a, b] of [[0.13, 0.13], [0.87, 0.13], [0.87, 0.87], [0.13, 0.87]] as const) g.disc(x + s * a, y + s * b, t, 1.6, { fill: 'black.r', stroke: 'ink', w: 0.9 }, 10);
  g.cyl(x + s / 2, y + s / 2, t, 11, 2, 'steel');
}
/** Dot-matrix or character display panel. Lit content is overlaid by the page. */
export function panel(g: Pen, x: number, y: number, z: number, w: number, d: number, h: number, inset: number, mat: Mat, screen: string) {
  g.box(x, y, z, w, d, h, mat, { hatch: 5 });
  g.flat([[x + inset, y + inset], [x + w - inset, y + inset], [x + w - inset, y + d - inset], [x + inset, y + d - inset]], z + h, { fill: screen, stroke: 'ink', w: 1.1, cls: 'screen' });
}
export function dht(g: Pen, x: number, y: number, z = 0) {
  for (let i = 0; i < 4; i++) g.box(x + 3.7 + i * P, y + 3, z, 0.6, 0.5, 4, 'tin', { hatch: 0, w: 0.7 });
  g.box(x, y, z + 4, 15.1, 7.7, 25, 'white', { hatch: 7 });
  const front = g.depth(x, y + 1) > g.depth(x, y) ? y + 7.7 : y;
  for (let r = 0; r < 6; r++) for (let c = 0; c < 4; c++) {
    const a = x + 1.8 + c * 3;
    const b = z + 7 + r * 3;
    g.poly([g.p(a, front, b), g.p(a + 2.1, front, b), g.p(a + 2.1, front, b + 1.5), g.p(a, front, b + 1.5)], { fill: 'black.l' });
  }
}
export function ldr(g: Pen, x: number, y: number, z = 0) {
  for (const s of [-1.5, 1.5]) g.wire([[x + s, y, z], [x + s, y, z + 4]], 1.6, 'tin.t', { smooth: false });
  g.cyl(x, y, z + 4, 2.6, 1.9, 'beige', { w: 1.2 });
  const t = z + 5.9;
  const pts: P2[] = [];
  for (let i = 0; i < 6; i++) pts.push(g.p(x - 1.7 + i * 0.68, y + (i % 2 ? 1.2 : -1.2), t), g.p(x - 1.7 + (i + 1) * 0.68, y + (i % 2 ? 1.2 : -1.2), t));
  g.line(pts, { stroke: 'red.r', w: 1.5 });
}
export function hole(g: Pen, x: number, y: number, r = 1.6, z = 0) {
  g.disc(x, y, z, r + 0.8, { fill: 'pad', stroke: 'ink', w: 0.8 });
  g.disc(x, y, z, r, { fill: 'hole', stroke: 'ink', w: 0.9 });
}

/** Micro metal gear motor, shaft along +y or -y. `x`,`y` is the near corner of the 12 mm wide body. */
export function n20(g: Pen, x: number, y: number, z: number, toward: 1 | -1) {
  const first = g.depth(0, 1) > g.depth(0, 0) === toward > 0;
  const can = () => {
    const cap = () => g.box(x + 3, toward > 0 ? y - 1 : y + 24, z + 1, 6, 1, 8, 'white', { hatch: 0, w: 1 });
    if (first) cap();
    g.slab(x, toward > 0 ? y : y + 9, z, 12, 15, 10, 2.4, 'steel', { hatch: 5 });
    if (!first) cap();
  };
  const gear = () => { const y0 = toward > 0 ? y + 15 : y; g.box(x, y0, z, 12, 9, 10, 'gold', { hatch: 5 }); g.line([g.p(x, y0 + 3, z + 10), g.p(x + 12, y0 + 3, z + 10)], { stroke: 'gold.e', w: 1 }); g.line([g.p(x, y0 + 6, z + 10), g.p(x + 12, y0 + 6, z + 10)], { stroke: 'gold.e', w: 1 }); };
  const shaft = () => g.rod(x + 6, toward > 0 ? y + 24 : y - 8, z + 5, 8, 1.5, 'y', 'steel');
  if (first) { can(); gear(); shaft(); } else { shaft(); gear(); can(); }
}
/** Wheel whose spokes sit at `angle` radians. */
export function spokedWheel(g: Pen, x: number, y: number, z: number, r: number, w: number, angle: number) {
  g.rod(x, y, z, w, r, 'y', 'rubber');
  for (const f of g.solid ? [y, y + w] : [g.depth(x, y + w) > g.depth(x, y) ? y + w : y]) {
    const ring = (q: number, n = 20): P2[] => Array.from({ length: n }, (_, i) => g.p(x + Math.cos((i / n) * 6.2832) * q, f, z + Math.sin((i / n) * 6.2832) * q));
    g.curve(ring(r * 0.76), { fill: 'white.t', stroke: 'ink', w: 1.2 });
    for (let i = 0; i < 5; i++) {
      const a = angle + (i / 5) * 6.2832;
      g.line([g.p(x + Math.cos(a) * r * 0.2, f, z + Math.sin(a) * r * 0.2), g.p(x + Math.cos(a) * r * 0.72, f, z + Math.sin(a) * r * 0.72)], { stroke: i ? 'white.e' : 'red.t', w: i ? 3 : 4.2 });
    }
    g.curve(ring(r * 0.2, 12), { fill: 'steel.t', stroke: 'ink', w: 1 });
  }
}
/** Ultrasonic can looking toward +y. */
export function eye(g: Pen, x: number, y: number, z: number, len = 12, r = 8) {
  g.rod(x, y, z, len, r, 'y', 'steel');
  const f = y + len;
  const ring = (q: number, n = 20): P2[] => Array.from({ length: n }, (_, i) => g.p(x + Math.cos((i / n) * 6.2832) * q, f, z + Math.sin((i / n) * 6.2832) * q));
  g.curve(ring(r * 0.8), { fill: 'black.l', stroke: 'ink', w: 1.1 });
  for (let i = -3; i <= 3; i++) {
    const o = (i / 3.6) * r * 0.8, h = Math.sqrt(Math.max(0, (r * 0.76) ** 2 - o * o));
    g.line([g.p(x + o, f, z - h), g.p(x + o, f, z + h)], { stroke: 'steel.l', w: 0.9, o: 0.8 });
    g.line([g.p(x - h, f, z + o), g.p(x + h, f, z + o)], { stroke: 'steel.l', w: 0.9, o: 0.8 });
  }
}
/** D2PAK switching regulator, five leads toward +y, tab toward -y. */
export function to263(g: Pen, x: number, y: number, label: string) {
  g.box(x - 5, y - 6.6, 0, 10, 3, 1.3, 'tin', { hatch: 0, w: 1.1 });
  g.box(x - 5, y - 4.6, 0.1, 10, 8.6, 4.4, 'black', { hatch: 5 });
  for (let i = -2; i <= 2; i++) g.box(x + i * 1.7 - 0.4, y + 4, 0, 0.8, 4, 0.6, 'tin', { hatch: 0, w: 0.7 });
  g.text(x, y + 0.4, 4.5, label, 1.9, { fill: 'laser' });
}
/** Multiwatt15 power package, tab against a heatsink toward -y. */
export function multiwatt(g: Pen, x: number, y: number, label: string) {
  for (let i = 0; i < 15; i++) g.box(x - 9 + i * 1.27, y + (i % 2 ? 3.6 : 1.2), 0, 0.6, 0.5, 4, 'tin', { hatch: 0, w: 0.6 });
  g.box(x - 9.9, y, 4, 19.8, 1.5, 17.5, 'steel', { hatch: 5 });
  g.box(x - 9.9, y + 1.5, 4, 19.8, 3.4, 10.7, 'black', { hatch: 5 });
  g.text(x, y + 4.9, 8, label, 2.6, { fill: 'laser', face: 'f', turn: g.reads('x') });
}
/** Addressable RGB LED, 5 by 5 mm. */
export function ws2812(g: Pen, x: number, y: number) {
  g.box(x - 2.5, y - 2.5, 0, 5, 5, 1.5, 'white', { hatch: 0, w: 1.1 });
  g.disc(x, y, 1.5, 1.9, { fill: 'lens', stroke: 'ink', w: 0.9 });
  g.box(x - 0.6, y - 0.6, 1.5, 1.2, 1.2, 0.1, 'black', { hatch: 0, w: 0.5 });
}
/** White wire-to-board connector. */
export function jst(g: Pen, x: number, y: number, n: number, along: 'x' | 'y') {
  const l = n * 2.5 + 2.4;
  const [w, d] = along === 'x' ? [l, 5.8] : [5.8, l];
  g.box(x, y, 0, w, d, 7, 'white', { hatch: 5 });
  for (let i = 0; i < n; i++) { const c = 2.45 + i * 2.5; const [a, b] = along === 'x' ? [x + c, y + 2.9] : [x + 2.9, y + c]; g.flat([[a - 0.7, b - 0.7], [a + 0.7, b - 0.7], [a + 0.7, b + 0.7], [a - 0.7, b + 0.7]], 7, { fill: 'black.l', stroke: 'ink', w: 0.7 }); }
}
/** Reflective sensor with its infrared LED and phototransistor facing up. */
export function tcrt(g: Pen, x: number, y: number) {
  g.box(x - 5.1, y - 2.9, 0, 10.2, 5.8, 5.2, 'black', { hatch: 5, w: 1.2 });
  g.cyl(x - 2.5, y, 5.2, 1.9, 0.9, 'blue', { dome: true, hatch: false, w: 1 });
  g.cyl(x + 2.5, y, 5.2, 1.9, 0.9, 'black', { dome: true, hatch: false, w: 1 });
}
/** Daughter board standing on its headers. */
export function card(g: Pen, x: number, y: number, z: number, w: number, d: number, mat: Mat = 'pcb2') {
  g.box(x, y, z, w, d, THIN, mat, { hatch: 0, w: 1.3 });
}
export const THIN = 1.4;
/** Soft pouch battery. */
export function lipo(g: Pen, x: number, y: number, z: number, w: number, d: number, h: number, label: string[]) {
  g.slab(x, y, z, w, d, h, 3, 'blue', { hatch: 6 });
  g.box(x + w - 0.2, y + 2, z + 2, 2.6, d - 4, h - 4, 'yellow', { hatch: 0, w: 1.1 });
  label.forEach((t, i) => g.text(x + w / 2, y + d / 2 + 1 + i * 4.6, z + h, t, i ? 3 : 4, { fill: 'laser', weight: i ? 500 : 800 }));
}
/** Piezo sounder. */
export function buzzer(g: Pen, x: number, y: number, r = 6, h = 9, z = 0) {
  g.cyl(x, y, z, r, h, 'black');
  g.disc(x, y, z + h, r * 0.26, { fill: 'black.r', stroke: 'black.e', w: 1 });
  g.text(x - r * 0.55, y + r * 0.2, z + h, '+', r * 0.5, { fill: 'laser' });
}
/** Reads out which way is up on a part that turns: a disc with a pointer. */
export function pointer(g: Pen, x: number, y: number, z: number, r: number, angle: number, mat: Mat = 'red') {
  g.cyl(x, y, z, r, 1.6, 'white', { w: 1.3 });
  const t = z + 1.6;
  for (let i = 0; i < 24; i++) { const a = (i / 24) * 6.2832, k = i % 6 ? 0.86 : 0.76; g.line([g.p(x + Math.cos(a) * r * k, y + Math.sin(a) * r * k, t), g.p(x + Math.cos(a) * r * 0.95, y + Math.sin(a) * r * 0.95, t)], { stroke: 'white.e', w: i % 6 ? 0.8 : 1.4 }); }
  const c = Math.cos(angle), s = Math.sin(angle);
  const q = (l: number, w: number): XY => [x + c * l - s * w, y + s * l + c * w];
  g.prism([q(-r * 0.22, -r * 0.12), q(r * 0.72, -r * 0.03), q(r * 0.72, r * 0.03), q(-r * 0.22, r * 0.12)], t, 0.8, mat, { hatch: 0, w: 1.2 });
  g.disc(x, y, t + 0.8, r * 0.12, { fill: 'steel.t', stroke: 'ink', w: 1 });
}
