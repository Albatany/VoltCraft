import { esp32, hx } from '../curriculum/boards/esp32';
import { l298n } from '../curriculum/boards/l298n';
import { uno } from '../curriculum/boards/uno';
import { encode, BAND_HEX } from '../physics/resistor';
import { LAMP, LED, type LedColor } from '../physics/ratings';
import type { Stuff } from '../render/pen';
import { axialD, axialR, buzzer, cell18650, chip, crystal, dip, discCap, eye, jst, ldr, P, pins, qfn, radialCap, relayBox, slideSwitch, soic, tact, terminal, to220, to92, usbSmall } from '../render/parts';
import { THICK } from '../render/scene';
import { si } from '../format';
import type { Solid, V3 } from '../solid/solid';
import { DEEP, EDGE, HIGH, LETTERS, local, PITCH, railHoles, RAILS, ROW, wide } from './board';
import { KEYS, KIND } from './catalog';
import { EXTRA } from './extra';
import { BACK, box3, bulb, chipShape, compare, duo, feet, FRONT, glow, holesFlat, holesUp, leg, LEG, level, mask, names, num, onLegs, reach, row, smd, thin, twoLegs, UP, upright, whole, type Grip, type Seat, type Shape, type Top, type Values } from './forms';

export type { Glass, Grip, Knob, Lamp, Seat, Shape } from './forms';

/** One breadboard, drawn from its back left corner. */
export function drawBoard(g: Solid, cols: number) {
  const w = wide(cols), H = HIGH, q = 0.55;
  g.slab(0, 0, 0, w, DEEP, H, 0.8, 'white', { hatch: 6, w: 1.8 });
  g.fresh();
  const mid = (ROW.e + ROW.f) / 2;
  g.flat([[0.5, mid - 1.5], [w - 0.5, mid - 1.5], [w - 0.5, mid + 1.5], [0.5, mid + 1.5]], H, { fill: 'white.r' });
  for (const y of [9, 45.5]) g.line([g.p(0.4, y, H), g.p(w - 0.4, y, H)], { stroke: 'white.e', w: 0.9 });
  for (const [r, side, c] of [['R+', -1, 'red.t'], ['R-', 1, 'blue.t'], ['L+', -1, 'red.t'], ['L-', 1, 'blue.t']] as const) {
    const y = ROW[r] + side * 1.75;
    g.line([g.p(5, y, H), g.p(w - 5, y, H)], { stroke: c, w: 2.4 });
    for (const x of [2.4, w - 2.4]) g.text(x, ROW[r] + 0.9, H, r[1] === '+' ? '+' : '−', 2.6, { fill: c, weight: 800 });
  }
  const hole = (h: string) => { const [x, y] = local(h); g.flat([[x - q, y - q], [x + q, y - q], [x + q, y + q], [x - q, y + q]], H, { fill: 'hole' }); };
  for (const r of LETTERS) { for (let n = 1; n <= cols; n++) hole(`${r}${n}`); for (const x of [1.7, w - 1.7]) g.text(x, ROW[r] + 0.6, H, r, 1.7, { fill: 'black.r' }); }
  for (const r of RAILS) for (let n = 1; n <= railHoles(cols); n++) hole(`${r}${n}`);
  for (let n = 1; n <= cols; n++) if (n === 1 || n % 5 === 0) for (const y of [11, 44.2]) g.text(EDGE + (n - 1) * PITCH, y, H, String(n), 1.5, { fill: 'black.r' });
}

// Every kind -----------------------------------------------------------------
const lens = (color: unknown) => (color === 'white' ? 'white' : ['red', 'yellow', 'green', 'blue'].includes(color as string) ? color : 'red') as 'red';
const hexOf = (color: unknown) => (LED[color as LedColor] ?? LED.red).hex;
const UNO_UP = 4, TOP = UNO_UP + THICK + 8.5;
const D13 = 28.956;

const MAKE: Record<string, (v: Values, s: Seat) => Shape> = {
  uno: () => ({
    foot: [-6.2, 0, 68.6, 53.4], tall: 16.4,
    grips: [...row(27.94 + P, 50.8, 7, TOP), ...row(50.8, 50.8, 6, TOP), ...row(D13 - 4 * P, 2.54, 10, TOP), ...row(45.72, 2.54, 8, TOP)],
    draw: (g) => { feet(g, [[5, 48], [15.24, 48], [62, 45.72], [62, 17.78], [14, 5]], UNO_UP); whole(g, uno, UNO_UP); },
    lamps: glow(uno, UNO_UP, { ledOn: ['power', '#55e06a'], ledL: ['D13', '#ffc22e'] }),
  }),
  nano: (_, s) => {
    const up = s.table ? 1.2 : 2.5, z = up + 1.6, at = (i: number, front: boolean): V3 => [i * P, front ? 0 : -15.24, z + 8.5];
    return {
      foot: [-4.4, -16.6, 38.8, 1.4], tall: z + (s.table ? 8.5 : 3.4),
      grips: KIND.nano.legs.map((_l, i) => ({ at: i < 15 ? at(i, true) : at(29 - i, false), dir: UP })),
      draw: (g) => {
        for (const y of [0, -15.24]) { if (s.table) g.lift(z, () => pins(g, 0, y, 15, 'x')); else { g.box(-P / 2, y - P / 2, 0, 15 * P, P, 2.5, 'black', { hatch: 4, w: 1.1 }); for (let i = 0; i < 15; i++) thin(g, i * P, y, -LEG, LEG); } }
        g.box(-3.8, -16.5, up, 42.8, 17.8, 1.6, mask.blue, { hatch: 0, w: 1.4 });
        g.fresh(0.02);
        for (let i = 0; i < 15; i++) for (const y of [0, -15.24]) g.disc(i * P, y, z, 0.85, { fill: 'pad', stroke: 'ink', w: 0.6 });
        names('nano').forEach((t, i) => { const x = i < 15 ? i * P : (29 - i) * P; g.text(x, i < 15 ? -1.9 : -12.5, z, t.replace('RESET', 'RST').replace(/^D(\d)$/, 'D$1'), 0.92, { fill: 'laser' }); });
        g.lift(z, () => { usbSmall(g, -4.6, -7.6, { w: 5.6, d: 7.6, h: 2.7 }); g.within(16.5, -7.6, 0, Math.PI / 4, () => qfn(g, 0, 0, 5.2, 8, ['328P'])); g.box(26, -9.6, 0, 3.6, 3.6, 1.6, 'steel', { hatch: 0, w: 1 }); g.cyl(27.8, -7.8, 1.6, 0.9, 0.5, 'white', { hatch: false, w: 0.7 }); g.text(8.6, -7, 0, 'NANO', 2, { fill: 'laser', weight: 800, turn: 3 }); chip(g, 23, -5.4, 'x', 'led'); chip(g, 23, -9.8, 'x', 'led'); });
      },
      lamps: [{ at: [23, -5.4, z + 0.8], r: 1.5, hex: '#55e06a', of: 'power' }, { at: [23, -9.8, z + 0.8], r: 1.5, hex: '#ffc22e', of: 'D13' }],
    };
  },
  esp32: () => {
    const side = (y: number): Grip[] => Array.from({ length: 22 }, (_, i) => ({ at: [hx(i), y, 3 + THICK + 8.5], dir: UP }));
    return { foot: [-1, 0, 69.1, 25.4], tall: 13.1, grips: [...side(1.27), ...side(24.13)], draw: (g) => { feet(g, [[4, 12.7], [59, 4.5], [59, 21], [30, 12.7]], 3); whole(g, esp32, 3); }, lamps: glow(esp32, 3, { ledP: ['power', '#ff4a36'], rgb: ['IO48', '#ffffff'] }) };
  },

  led: (v, s) => {
    const mm = num(v, 'mm', 5), k = mm / 5, c = lens(v.color), x = s.span / 2, z = 3 + (mm - 5) * 0.2;
    return twoLegs(s.span, 3 * k, z + 6.6 * k, (g) => { reach(g, s.span, x - 1.1, x + 1.1, z); g.cyl(x, 0, z, 2.9 * k, 1 * k, c, { w: 1.1, hatch: false }); g.cyl(x, 0, z + k, 2.5 * k, 3.2 * k, c, { dome: true, hatch: false, w: 1.3 }); }, { lamps: [{ at: [x, 0, z + 3.4 * k], r: 2.5 * k, hex: hexOf(v.color), of: '0' }] });
  },
  rgb: () => onLegs(4, [-1.4, -4.2, 9, 4.2], 13, (g) => { for (let i = 0; i < 4; i++) g.wire([[i * P, 0, -LEG], [i * P, 0, 2], [3.81 + (i - 1.5) * 1.3, 0, 4]], 1.8, 'tin.t', { smooth: false }); g.cyl(3.81, 0, 4, 4.1, 1, 'glass', { w: 1.1, hatch: false }); g.cyl(3.81, 0, 5, 3.6, 4.4, 'glass', { dome: true, hatch: false }); }, { lamps: [{ at: [3.81, 0, 8.6], r: 3.6, hex: '#ffffff', of: 'mix' }] }),
  neo: (v, s) => {
    const n = num(v, 'count', 8), cols = Math.min(8, n), rows = Math.ceil(n / 8), step = n === 1 ? 0 : 6.5;
    const at = (t: Top, i: number): [number, number] => [t.x + t.w / 2 + ((i % 8) - (cols - 1) / 2) * step, t.y + 9.6 + Math.floor(i / 8) * 6.6];
    return level('neo', s, {
      w: Math.max(12, cols * 6.5 + 4), d: 14 + (rows - 1) * 6.6, mat: mask.black, tall: 1.6,
      top: (g, t) => { for (let i = 0; i < n; i++) { const [x, y] = at(t, i); g.box(x - 2.5, y - 2.5, t.z, 5, 5, 1.5, 'white', { hatch: 0, w: 1 }); g.disc(x, y, t.z + 1.5, 1.9, { fill: 'lens', stroke: 'ink', w: 0.8 }); } },
      lamps: (t) => Array.from({ length: n }, (_, i) => { const [x, y] = at(t, i); return { at: [x, y, t.z + 1.6] as V3, r: 2.1, hex: '#ffffff', of: String(i) }; }),
    });
  },
  traffic: (_, s) => upright('traffic', s, {
    w: 21, h: 53, mat: mask.red, deep: 10,
    front: (g, f) => { ['red', 'yellow', 'green'].forEach((c, i) => { const z = f.z + 43 - i * 14; g.rod(f.x + 10.5, 0.8, z, 1.4, 5.2, 'y', c as Stuff, { w: 1 }); g.tip(f.x + 10.5, 2.2, z, () => g.cyl(0, 0, 0, 4.6, 2.6, c as Stuff, { dome: true, hatch: false })); }); smd(g, f.x + 4, 6.4, 2, 1.2, 'black'); smd(g, f.x + 17, 6.4, 2, 1.2, 'black'); smd(g, f.x + 17, 8.6, 2, 1.2, 'black'); },
    lamps: (f) => [['#ff4a36', 'R'], ['#ffc22e', 'Y'], ['#55e06a', 'G']].map(([hex, of], i) => ({ at: [f.x + 10.5, 7.8, f.z + 43 - i * 14] as V3, r: 4.6, hex, of })),
  }),
  lamp: (v) => {
    const big = (LAMP[String(v.type)]?.volts ?? 6) > 10 ? 1.15 : 1;
    return {
      foot: [-13, -11, 13, 11], tall: 27 * big, grips: [{ at: [-9, 6, 4.4], dir: FRONT }, { at: [9, 6, 4.4], dir: FRONT }],
      draw: (g) => {
        g.slab(-12.5, -9, 0, 25, 17, 3.2, 2, 'black', { hatch: 0, w: 1.3 });
        for (const x of [-9, 9]) { g.cyl(x, 4, 3.2, 2.4, 1.2, 'steel', { hatch: false, w: 1 }); g.line([g.p(x - 1.5, 4, 4.4), g.p(x + 1.5, 4, 4.4)], { stroke: 'ink', w: 1.6 }); }
        g.cyl(0, -1, 3.2, 5.6, 6, 'gold', { w: 1.2 });
        for (const z of [5, 6.8, 8.4]) g.cyl(0, -1, z, 5.8, 0.6, 'gold', { hatch: false, w: 0.7 });
        g.cyl(0, -1, 9.2, 4.4, 2, 'glass', { hatch: false, w: 1 });
        g.cyl(0, -1, 11.2, 7.4 * big, 4.4, 'glass', { dome: true, hatch: false });
        g.wire([[-2, -1, 11], [-3, -1, 16], [-1.2, -1, 17.6], [0, -1, 16.4], [1.2, -1, 17.6], [3, -1, 16], [2, -1, 11]], 1.4, 'copper.t', { smooth: false });
      },
      lamps: [{ at: [0, -1, 15.6], r: 6.6 * big, hex: '#ffd27a', of: '0' }],
    };
  },
  buzzer: (_, s) => twoLegs(s.span, 6, 11, (g) => { const x = s.span / 2; reach(g, s.span, x - 3.2, x + 3.2, 1.6); buzzer(g, x, 0, 6, 9, 1.6); }),

  sonar: (_, s) => upright('sonar', s, {
    w: 45, h: 20, mat: mask.blue, deep: 13,
    front: (g, f) => { eye(g, f.x + 9.6, 0.8, f.z + 10.5, 12, 8); eye(g, f.x + 35.4, 0.8, f.z + 10.5, 12, 8); g.box(f.x + 19.6, 0.8, f.z + 13, 5.8, 2.6, 3.4, 'steel', { hatch: 0, w: 1 }); g.text(f.x + 22.5, 0.8, f.z + 9.6, 'HC-SR04', 1.7, { fill: 'laser', face: 'f', weight: 700 }); holesUp(g, [[f.x + 1.9, f.z + 1.9], [f.x + 43.1, f.z + 1.9], [f.x + 1.9, f.z + 18.1], [f.x + 43.1, f.z + 18.1]], 0.9); },
    back: (g, f) => { for (const x of [8, 19, 31]) g.box(f.x + x, -2.1, f.z + 6, 6, 1.3, 4, 'black', { hatch: 0, w: 0.9 }); },
  }),
  ldr: (_, s) => twoLegs(s.span, 2.7, 6, (g) => { const x = s.span / 2; reach(g, s.span, x - 1.5, x + 1.5, 4); g.lift(0.2, () => ldr(g, x, 0)); }),
  dht: (_, s) => upright('dht', s, {
    w: 15.4, h: 32, mat: mask.black, deep: 9,
    front: (g, f) => { g.box(f.x + 0.2, 0.8, f.z + 6.6, 15, 7.7, 25, 'white', { hatch: 7 }); for (let r = 0; r < 6; r++) for (let c = 0; c < 4; c++) { const a = f.x + 2 + c * 3, b = f.z + 10 + r * 3; g.poly([g.p(a, 8.5, b), g.p(a + 2.1, 8.5, b), g.p(a + 2.1, 8.5, b + 1.5), g.p(a, 8.5, b + 1.5)], { fill: 'black.l' }); } g.text(f.x + 7.7, 8.5, f.z + 28.6, 'DHT22', 1.9, { fill: 'black.r', face: 'f', weight: 700 }); smd(g, f.x + 12.6, f.z + 4.2, 2, 1.2, 'black'); },
  }),
  pir: (_, s) => upright('pir', s, {
    w: 32, h: 24, mat: mask.green, deep: 16,
    front: (g, f) => {
      const [x, z] = [f.x + 16, f.z + 12];
      g.box(x - 11.5, 0.8, z - 11.5, 23, 2, 23, 'white', { hatch: 0, w: 1.1 });
      g.tip(x, 2.8, z, () => g.cyl(0, 0, 0, 10.6, 2, 'white', { dome: true, hatch: false }));
      // The lens is made of small facets.
      for (const [q, r] of [[8.4, 9.2], [11, 6.4]] as const) g.line(Array.from({ length: 24 }, (_, i) => g.p(x + Math.cos((i / 24) * 6.2832) * r, q + 0.3, z + Math.sin((i / 24) * 6.2832) * r)), { stroke: 'white.e', w: 0.7 }, 0, true);
      for (const a of [-1, 1]) { g.box(f.x + 16 + a * 12.6 - 1.6, 0.8, f.z + 2, 3.2, 1.6, 3.2, 'orange', { hatch: 0, w: 0.9 }); }
    },
  }),
  irob: (_, s) => upright('irob', s, {
    w: 14, h: 32, mat: mask.blue, deep: 9,
    front: (g, f) => { compare(g, f, f.z + 5); bulb(g, f.x + 3.8, f.z + 27, 'glass'); bulb(g, f.x + 10.2, f.z + 27, 'black'); },
    lamps: (f) => duo(f.x + 3, f.z + 13.8),
  }),
  line: (_, s) => upright('line', s, {
    w: 14, h: 31, mat: mask.blue, deep: 8,
    front: (g, f) => { compare(g, f, f.z + 5); g.box(f.x + 1.9, 0.8, f.z + 22, 10.2, 5.2, 5.8, 'black', { hatch: 5, w: 1.2 }); g.rod(f.x + 4.5, 6, f.z + 24.9, 0.9, 1.9, 'y', 'blue', { w: 0.9 }); g.rod(f.x + 9.5, 6, f.z + 24.9, 0.9, 1.9, 'y', 'black', { w: 0.9 }); },
    lamps: (f) => duo(f.x + 3, f.z + 13.8),
  }),
  soil: (_, s) => upright('soil', s, {
    w: 22, h: 72, mat: mask.black, deep: 6,
    front: (g, f) => { const z = f.z + 20; g.poly([g.p(f.x + 2.4, 0.8, z), g.p(f.x + 19.6, 0.8, z), g.p(f.x + 19.6, 0.8, f.z + 62), g.p(f.x + 11, 0.8, f.z + 70), g.p(f.x + 2.4, 0.8, f.z + 62)], { fill: 'mask.t', stroke: 'laser', w: 1 }); g.text(f.x + 11, 0.8, f.z + 16, 'SOIL v1.2', 2, { fill: 'laser', face: 'f' }); smd(g, f.x + 11, f.z + 9, 5, 4, 'black', 1.4); smd(g, f.x + 4, f.z + 9, 1.3, 2, 'brown'); smd(g, f.x + 18, f.z + 9, 1.3, 2, 'black'); },
  }),
  rain: (_, s) => upright('rain', s, {
    w: 40, h: 54, mat: mask.red, deep: 6,
    front: (g, f) => { for (let i = 0; i < 9; i++) { const z = f.z + 14 + i * 4.3, l = i % 2; g.poly([g.p(f.x + (l ? 5 : 2.4), 0.8, z), g.p(f.x + (l ? 37.6 : 35), 0.8, z), g.p(f.x + (l ? 37.6 : 35), 0.8, z + 1.6), g.p(f.x + (l ? 5 : 2.4), 0.8, z + 1.6)], { fill: 'tin.t', stroke: 'ink', w: 0.5 }); } for (const x of [2.4, 36]) g.poly([g.p(f.x + x, 0.8, f.z + 14), g.p(f.x + x + 1.6, 0.8, f.z + 14), g.p(f.x + x + 1.6, 0.8, f.z + 50), g.p(f.x + x, 0.8, f.z + 50)], { fill: 'tin.t' }); smd(g, f.x + 20, f.z + 8, 5, 4, 'black', 1.3); g.box(f.x + 26, 0.8, f.z + 5, 6, 4.6, 6, 'blue', { hatch: 0, w: 1 }); },
    lamps: (f) => duo(f.x + 8, f.z + 8),
  }),
  water: (_, s) => upright('water', s, {
    w: 20, h: 62, mat: mask.red, deep: 4,
    front: (g, f) => { for (let i = 0; i < 10; i++) { const x = f.x + 2 + i * 1.72; g.poly([g.p(x, 0.8, f.z + 22), g.p(x + 0.8, 0.8, f.z + 22), g.p(x + 0.8, 0.8, f.z + 60), g.p(x, 0.8, f.z + 60)], { fill: 'pad' }); } smd(g, f.x + 6, f.z + 12, 2.6, 2.4, 'black', 1.2); smd(g, f.x + 12, f.z + 12, 2, 1.2, 'black'); g.text(f.x + 10, 0.8, f.z + 17.4, 'WATER', 2, { fill: 'laser', face: 'f' }); },
    lamps: (f) => [{ at: [f.x + 16, 1.6, f.z + 12], r: 1.1, hex: '#ff4a36', of: 'power' }],
  }),
  gas: (_, s) => upright('gas', s, {
    w: 32, h: 21, mat: mask.blue, deep: 17,
    front: (g, f) => { const [x, z] = [f.x + 20, f.z + 11]; g.rod(x, 0.8, z, 5, 9.6, 'y', 'white'); g.rod(x, 5.8, z, 9.6, 8.6, 'y', 'steel'); const ring = (q: number) => Array.from({ length: 20 }, (_, i) => g.p(x + Math.cos((i / 20) * 6.2832) * q, 15.4, z + Math.sin((i / 20) * 6.2832) * q)); g.curve(ring(6.8), { fill: 'copper.l', stroke: 'ink', w: 1 }); for (let i = -4; i <= 4; i++) { const o = i * 1.45, h = Math.sqrt(Math.max(0, 6.6 ** 2 - o * o)); g.line([g.p(x + o, 15.4, z - h), g.p(x + o, 15.4, z + h)], { stroke: 'steel.l', w: 0.8 }); g.line([g.p(x - h, 15.4, z + o), g.p(x + h, 15.4, z + o)], { stroke: 'steel.l', w: 0.8 }); } g.text(f.x + 5.4, 0.8, f.z + 16.6, 'MQ-2', 2, { fill: 'laser', face: 'f', weight: 700 }); smd(g, f.x + 5, f.z + 12, 3, 4, 'black', 1.3); },
    lamps: (f) => duo(f.x + 3.4, f.z + 6.8),
  }),
  flame: (_, s) => upright('flame', s, {
    w: 15, h: 34, mat: mask.red, deep: 8,
    front: (g, f) => { compare(g, f, f.z + 6); bulb(g, f.x + 7.5, f.z + 28, 'black'); g.text(f.x + 7.5, 0.8, f.z + 32, 'FLAME', 1.5, { fill: 'laser', face: 'f' }); },
    lamps: (f) => duo(f.x + 3.2, f.z + 14.8),
  }),
  vib: (_, s) => upright('vib', s, {
    w: 15, h: 32, mat: mask.blue, deep: 9,
    front: (g, f) => { compare(g, f, f.z + 5); g.cyl(f.x + 7.5, 4.2, f.z + 18.6, 3.1, 11, 'black', { w: 1.2 }); g.text(f.x + 7.5, 7.3, f.z + 24, 'SW420', 1.3, { fill: 'laser', face: 'f' }); },
    lamps: (f) => duo(f.x + 3.2, f.z + 13.8),
  }),
  mic: (_, s) => upright('mic', s, {
    w: 15, h: 34, mat: mask.red, deep: 9,
    front: (g, f) => { compare(g, f, f.z + 6); g.rod(f.x + 7.5, 0.8, f.z + 27, 6.4, 4.8, 'y', 'steel'); const ring = (q: number) => Array.from({ length: 16 }, (_, i) => g.p(f.x + 7.5 + Math.cos((i / 16) * 6.2832) * q, 7.2, f.z + 27 + Math.sin((i / 16) * 6.2832) * q)); g.curve(ring(3.8), { fill: 'black.l', stroke: 'ink', w: 0.9 }); },
    lamps: (f) => duo(f.x + 3.2, f.z + 14.8),
  }),
  lm35: () => onLegs(3, [-1.4, -3, 6.6, 3], 8, (g) => { for (let i = 0; i < 3; i++) leg(g, i * P, 0, -LEG, LEG + 0.4); g.within(P, 0, 0, 0, () => to92(g, 0, 0, 'LM35')); }),
  ds18: (_, s) => upright('ds18', s, {
    w: 16, h: 22, mat: mask.black, deep: 6,
    front: (g, f) => { g.rod(f.x + 8, 0.8, f.z + 15, 4.2, 2.6, 'y', 'black'); g.text(f.x + 8, 5, f.z + 14.4, '18B20', 1.4, { fill: 'laser', face: 'f' }); smd(g, f.x + 3.4, f.z + 8, 2, 1.2, 'black'); g.text(f.x + 3.4, 1.7, f.z + 7.7, '472', 0.8, { fill: 'laser', face: 'f' }); holesUp(g, [[f.x + 13, f.z + 19]], 1.2); },
    lamps: (f) => [{ at: [f.x + 12.6, 1.6, f.z + 8], r: 1.1, hex: '#ff4a36', of: 'power' }],
  }),
  bmp: (_, s) => level('bmp', s, { w: 15.4, d: 11.8, mat: mask.purple, tall: 1.2, top: (g, t) => { g.box(t.x + 6.4, t.y + 7.4, t.z, 2.6, 2.4, 0.9, 'steel', { hatch: 0, w: 1 }); g.disc(t.x + 7.2, t.y + 8.2, t.z + 0.9, 0.3, { fill: 'black.r' }); chip(g, t.x + 3.2, t.y + 7.4, 'y', 'c', { z: t.z }); chip(g, t.x + 12.2, t.y + 7.4, 'y', 'r', { z: t.z }); g.text(t.x + 7.7, t.y + 5.9, t.z, 'BMP280', 1.1, { fill: 'laser' }); } }),
  imu: (_, s) => level('imu', s, { w: 21.2, d: 16.4, mat: mask.blue, tall: 1.2, top: (g, t) => { g.lift(t.z, () => { qfn(g, t.x + 10.6, t.y + 9.4, 4, 6, ['MPU', '6050']); chip(g, t.x + 4, t.y + 8, 'y', 'c'); chip(g, t.x + 16.6, t.y + 8, 'y', 'r'); chip(g, t.x + 16.6, t.y + 11.4, 'y', 'r'); }); g.text(t.x + 10.6, t.y + 14.8, t.z, 'GY-521', 1.5, { fill: 'laser', weight: 700 }); holesFlat(g, [[t.x + 2.6, t.y + 13.6], [t.x + 18.6, t.y + 13.6]], t.z, 1.4); }, lamps: (t) => [{ at: [t.x + 4, t.y + 12, t.z + 0.6], r: 1, hex: '#55e06a', of: 'power' }] }),
  reed: (_, s) => twoLegs(s.span, 2, 3, (g) => { const x = s.span / 2; reach(g, s.span, x - 7, x + 7, 1.9); g.rod(x - 7, 0, 1.9, 14, 1.35, 'x', 'glass'); g.box(x - 6, -0.25, 1.7, 6.6, 0.5, 0.25, 'steel', { hatch: 0, w: 0.6 }); g.box(x - 0.6, -0.25, 2.1, 6.6, 0.5, 0.25, 'steel', { hatch: 0, w: 0.6 }); }),
  tilt: (_, s) => twoLegs(s.span, 3, 14, (g) => { const x = s.span / 2; reach(g, s.span, x - 1.1, x + 1.1, 2.6); g.cyl(x, 0, 2.6, 2.7, 10.4, 'black'); g.cyl(x, 0, 13, 2, 0.4, 'black', { hatch: false, w: 0.8 }); }),

  btn: () => ({ foot: [-1.4, -8.8, 6.6, 1.4], tall: 8, grips: [{ at: [0, 0, 0.8], dir: FRONT }, { at: [5.08, 0, 0.8], dir: FRONT }, { at: [0, -7.62, 0.8], dir: BACK }, { at: [5.08, -7.62, 0.8], dir: BACK }], draw: (g) => { for (const x of [0, 5.08]) for (const y of [0, -7.62]) { leg(g, x, y, -LEG, LEG); g.box(x - 0.35, Math.min(y, -0.9 - 5.8), 0, 0.7, 1.2, 1.2, 'tin', { hatch: 0, w: 0.6 }); } tact(g, 2.54, -3.81, { cap: 'red' }); }, knobs: [{ id: 'press', box: box3(-0.5, -6.9, 0, 6.1, 6.2, 8) }] }),
  sw: (v) => onLegs(3, [-1.8, -2.4, 6.9, 2.4], 7, (g) => { for (let i = 0; i < 3; i++) leg(g, i * P, 0, -LEG, LEG); slideSwitch(g, P, 0, v.right === true); }, { knobs: [{ id: 'right', box: box3(-1.8, -2.1, 0, 8.6, 4.2, 7) }] }),
  pot: () => onLegs(3, [-6, -5, 11, 5], 17, (g) => { for (let i = 0; i < 3; i++) leg(g, i * P, 0, -LEG, LEG + 1); g.box(P - 4.9, -4.7, 1, 9.8, 9.4, 6, 'blue'); g.cyl(P, 0, 7, 4, 1, 'steel', { hatch: false, w: 1 }); }, { knobs: [{ id: 'pos', box: box3(P - 6, -6, 0, 12, 12, 18) }] }),
  touch: (_, s) => upright('touch', s, { w: 15, h: 24, mat: mask.blue, deep: 3, front: (g, f) => { const ring = (q: number) => Array.from({ length: 22 }, (_, i) => g.p(f.x + 7.5 + Math.cos((i / 22) * 6.2832) * q, 0.8, f.z + 15 + Math.sin((i / 22) * 6.2832) * q)); g.curve(ring(6), { fill: 'pad', stroke: 'ink', w: 1 }); g.curve(ring(5.2), { fill: 'mask.t', stroke: 'laser', w: 0.8 }); g.text(f.x + 7.5, 0.8, f.z + 14.4, 'TOUCH', 1.6, { fill: 'laser', face: 'f', weight: 700 }); }, lamps: (f) => [{ at: [f.x + 12.6, 1.6, f.z + 6], r: 1, hex: '#ff4a36', of: 'signal' }], knobs: (f) => [{ id: 'on', box: box3(f.x, -1, f.z + 6, 15, 6, 18) }] }),
  joy: (_, s) => level('joy', s, { w: 26, d: 34, mat: mask.black, tall: 24, top: (g, t) => { g.box(t.x + 5, t.y + 11, t.z, 16, 16, 9, 'black', { hatch: 6 }); g.box(t.x + 21, t.y + 14, t.z, 3.4, 10, 8, 'green', { hatch: 0, w: 1 }); g.box(t.x + 8, t.y + 27, t.z, 10, 3.4, 8, 'green', { hatch: 0, w: 1 }); g.cyl(t.x + 13, t.y + 19, t.z + 9, 6.6, 2.4, 'black', { w: 1.2 }); holesFlat(g, [[t.x + 2.8, t.y + 8], [t.x + 23.2, t.y + 8], [t.x + 2.8, t.y + 31], [t.x + 23.2, t.y + 31]], t.z); }, knobs: (t) => [{ id: 'stick', box: box3(t.x + 3, t.y + 9, t.z, 20, 20, 30) }] }),
  enc: (_, s) => level('enc', s, { w: 19, d: 30, mat: mask.black, tall: 24, top: (g, t) => { g.box(t.x + 3.4, t.y + 10, t.z, 12.2, 13, 6.6, 'green', { hatch: 5 }); g.box(t.x + 3.4, t.y + 11, t.z + 6.6, 12.2, 11, 0.6, 'steel', { hatch: 0, w: 1 }); g.cyl(t.x + 9.5, t.y + 16.5, t.z + 7.2, 3.4, 5, 'steel', { w: 1.1 }); holesFlat(g, [[t.x + 2.8, t.y + 27], [t.x + 16.2, t.y + 27]], t.z); }, knobs: (t) => [{ id: 'turn', box: box3(t.x + 2, t.y + 9, t.z, 15, 15, 30) }] }),
  keypad: () => {
    const [w, d] = [69, 77], cell = (i: number): [number, number] => [5 + (i % 4) * 15.4, 5 + Math.floor(i / 4) * 17.2];
    return {
      foot: [0, 0, w, d + 26], tall: 2, grips: row(w / 2 - 3.5 * P, d + 24.6, 8, 1.8, FRONT),
      draw: (g) => {
        g.slab(0, 0, 0, w, d, 1.2, 3, 'black', { hatch: 0, w: 1.6 });
        g.box(w / 2 - 10.4, d, 0.2, 20.8, 14, 0.5, 'white', { hatch: 0, w: 1 });
        g.box(w / 2 - 10.6, d + 14, 0, 21.2, 9, 3.4, 'black', { hatch: 5, w: 1.2 });
        for (let i = 0; i < 8; i++) { g.box(w / 2 - 3.5 * P + i * P - 0.32, d + 23, 1.5, 0.64, 3, 0.64, 'gold', { hatch: 0, w: 0.6 }); g.line([g.p(w / 2 - 9 + i * 2.57, d + 1, 0.7), g.p(w / 2 - 9 + i * 2.57, d + 13, 0.7)], { stroke: 'white.e', w: 1 }); }
        g.fresh();
        [...KEYS].forEach((c, i) => { const [x, y] = cell(i); g.slab(x, y, 1.2, 13, 14.6, 0.6, 2, /[A-D*#]/.test(c) ? 'red' : 'blue', { hatch: 0, w: 1.1 }); g.text(x + 6.5, y + 9.8, 1.8, c, 7, { fill: 'white.t', weight: 800 }); });
        names('keypad').forEach((t, i) => g.text(w / 2 - 3.5 * P + i * P, d + 21, 3.4, t, 1.1, { fill: 'laser' }));
      },
      knobs: [...KEYS].map((c, i) => { const [x, y] = cell(i); return { id: `key:${c}`, box: box3(x, y, 0, 13, 14.6, 3) }; }),
    };
  },
  ir: () => onLegs(3, [-1.6, -3.4, 6.8, 5], 11, (g) => { for (let i = 0; i < 3; i++) leg(g, i * P, 0, -LEG, LEG + 3); g.box(-0.6, -2.4, 3, 6.4, 4.4, 7.4, 'black', { hatch: 5 }); g.tip(P, 1.6, 6.6, () => g.cyl(0, 0, 0, 2.6, 0.4, 'black', { dome: true, hatch: false, w: 1 })); }),
  rfid: (_, s) => level('rfid', s, { w: 40, d: 60, mat: mask.blue, tall: 3, top: (g, t) => { g.lift(t.z, () => { qfn(g, t.x + 12, t.y + 12, 5, 8, ['RC522']); crystal(g, t.x + 25, t.y + 12, 'x', '27.12', 1.6, 9, 4); chip(g, t.x + 5, t.y + 10, 'y', 'c'); chip(g, t.x + 34, t.y + 10, 'y', 'c'); }); for (const k of [0, 1.7, 3.4]) { const q = (x: number, y: number) => g.p(t.x + x, t.y + y, t.z); g.line([q(3 + k, 21 + k), q(37 - k, 21 + k), q(37 - k, 57 - k), q(3 + k, 57 - k)], { stroke: 'pad', w: 3 }, 0, true); } g.text(t.x + 20, t.y + 41, t.z, 'RFID-RC522', 3, { fill: 'laser', weight: 700 }); holesFlat(g, [[t.x + 7.5, t.y + 17], [t.x + 32.5, t.y + 17]], t.z); }, lamps: (t) => [{ at: [t.x + 31, t.y + 6.6, t.z + 0.6], r: 1.1, hex: '#ff4a36', of: 'power' }], knobs: (t) => [{ id: 'card', box: box3(t.x, t.y + 18, t.z - 2, 40, 42, 8) }] }),

  servo: (_, s) => {
    const z = s.table ? 0 : 2.6;
    return {
      foot: [-12, s.table ? -18 : -16, 17, s.table ? 7 : 2], tall: z + 32, grips: s.table ? row(0, 6, 3, 1.6, FRONT) : [],
      draw: (g) => {
        if (s.table) { g.box(-1.3, -2, 0.3, 7.7, 6.4, 2.6, 'black', { hatch: 0, w: 1 }); for (let i = 0; i < 3; i++) g.box(i * P - 0.32, 4.4, 1.3, 0.64, 2.6, 0.64, 'gold', { hatch: 0, w: 0.6 }); } else { g.box(-1.3, -1.3, 0, 7.7, 2.6, 6, 'black', { hatch: 4, w: 1 }); for (let i = 0; i < 3; i++) thin(g, i * P, 0, -LEG, LEG); }
        ['brown.t', 'red.t', 'orange.t'].forEach((c, i) => g.wire(s.table ? [[i * P, -2, 1.6], [i * P, -4, 1.8], [2.5 + (i - 1), -6, 2.2]] : [[i * P, 0, 6], [i * P, -1, 8], [2.5 + (i - 1), -3, 8]], 5, c));
        g.lift(z, () => { g.box(-14, -16, 15.8, 5, 12.2, 2.5, 'blue', { hatch: 0 }); g.box(-9, -16, 0, 22.8, 12.2, 22.7, 'blue', { hatch: 6 }); g.box(13.8, -16, 15.8, 5, 12.2, 2.5, 'blue', { hatch: 0 }); g.cyl(-2.6, -9.9, 22.7, 5.9, 4, 'blue', { w: 1.3 }); g.cyl(-2.6, -9.9, 26.7, 2.4, 2.4, 'white', { w: 1.1, hatch: false }); g.text(3, -3.8, 11, 'SG90', 3.4, { fill: 'laser', face: 'f', weight: 700 }); });
      },
    };
  },
  motor: (_, s) => {
    const x = s.span / 2;
    return twoLegs(s.span, 11, 23, (g) => { for (const [a, b, c] of [[0, -4, 'red.t'], [s.span, 4, 'black.l']] as const) g.wire([[a, 0, s.table ? 0.8 : -LEG], [a, 0, 2], [a * 0.7 + (x + b) * 0.3, -2.4, 4], [x + b, -5, 6]], 5, c); g.within(x, -16, 0, 0, () => { g.box(-9.4, -13, 0.4, 18.8, 22, 22, 'yellow', { hatch: 6 }); g.rod(0, 9, 11.4, 9, 8, 'y', 'yellow'); g.rod(0, 18, 11.4, 1.6, 6.4, 'y', 'white', { w: 1 }); }); }, { foot: [Math.min(-1, x - 23), -30, Math.max(s.span + 1, x + 11), 4] });
  },
  stepper: () => ({
    foot: [0, -4.2, 81, 38.2], tall: 24, grips: [...row(5.4, 30.6, 4, 10.2), ...row(22, 30.6, 2, 10.2)],
    draw: (g) => {
      feet(g, [[3, 3], [32, 3], [3, 31], [32, 31]], 2);
      g.lift(2, () => { g.box(0, 0, 0, 35, 34, 1.6, mask.green, { hatch: 0, w: 1.3 }); g.fresh(0.02); g.lift(1.6, () => { pins(g, 5.4, 30.6, 4, 'x', { h: 6.6 }); pins(g, 22, 30.6, 2, 'x', { h: 6.6 }); dip(g, 14.6, 14, 16, 7.62, 0, 'ULN2003'); jst(g, 27, 6, 5, 'y'); for (let i = 0; i < 4; i++) chip(g, 6 + i * 4, 23.6, 'y', 'led'); }); ['IN1', 'IN2', 'IN3', 'IN4'].forEach((t, i) => g.text(5.4 + i * P, 28.4, 1.6, t, 1, { fill: 'laser' })); g.text(22, 28.2, 1.6, '−', 2, { fill: 'laser' }); g.text(24.5, 28.2, 1.6, '+', 2, { fill: 'laser' }); });
      ['blue.t', 'red.t', 'yellow.t', 'orange.t', 'white.l'].forEach((c, i) => g.wire([[30, 9 + i * 2.2, 8], [38, 9 + i * 2.2, 9], [47, 14 + i * 1.4, 6], [54, 15.6 + i * 0.8, 6]], 4, c));
      g.cyl(66, 17, 0, 14, 19, 'steel', {});
      for (const y of [-0.4, 34.4]) g.cyl(66, y, 15, 3.5, 1, 'steel', { hatch: false, w: 1 });
      g.box(52, 10, 2, 4, 14, 12, 'blue', { hatch: 5 });
      g.cyl(66, 9, 19, 4.5, 1.5, 'steel', { hatch: false, w: 1.1 });
    },
    lamps: [0, 1, 2, 3].map((i) => ({ at: [6 + i * 4, 23.6, 4.4] as V3, r: 1.2, hex: '#ff4a36', of: `IN${i + 1}` })),
  }),
  l298: () => ({
    foot: [0, 0, 46, 46], tall: 28, grips: [...[16.5, 21.6].map((y): Grip => ({ at: [0.8, y, 5.4], dir: [-1, 0, 0] })), ...[5.5, 10.6, 15.7].map((x): Grip => ({ at: [x, 44.8, 5.4], dir: FRONT })), ...[16.5, 21.6].map((y): Grip => ({ at: [45.2, y, 5.4], dir: [1, 0, 0] })), ...row(22.5, 41.6, 6, 12.1)],
    draw: (g) => { feet(g, [[4, 4], [42, 4], [42, 42], [4, 32]], 2); whole(g, l298n, 2); }, lamps: glow(l298n, 2, { ledP: ['power', '#ff4a36'] }),
  }),
  relaymod: () => ({
    foot: [-3.4, 0, 51, 26], tall: 20, grips: [...[7.6, 10.14, 12.68].map((y): Grip => ({ at: [-2.6, y, 5.2], dir: [-1, 0, 0] })), ...[5.6, 10.7, 15.8].map((y): Grip => ({ at: [50.4, y + 2.2, 6.4], dir: [1, 0, 0] }))],
    draw: (g) => {
      feet(g, [[3, 3], [3, 23], [47, 3], [47, 23]], 2);
      g.lift(2, () => { g.box(0, 0, 0, 51, 26, 1.6, mask.blue, { hatch: 0, w: 1.4 }); g.fresh(0.02); g.lift(1.6, () => { g.box(1.6, 6.2, 0, 2.6, 7.8, 2.5, 'black', { hatch: 0, w: 1 }); for (let i = 0; i < 3; i++) g.box(-3.4, 7.3 + i * P, 1.3, 7, 0.64, 0.64, 'gold', { hatch: 0, w: 0.6 }); relayBox(g, 18, 5.4, ['SRD-05VDC', '10A 250VAC']); terminal(g, 42.4, 5.4, 3, 'y', { mat: 'blue', flip: true }); soic(g, 11.6, 16.6, 4, 2.54, 4.6, 6.2, '817', { h: 2.6 }); chip(g, 8.6, 21.6, 'x', 'r'); chip(g, 12.6, 21.6, 'x', 'led'); chip(g, 8.6, 4, 'x', 'led'); }); ['VCC', 'GND', 'IN'].forEach((t, i) => g.text(5.2, 8.1 + i * P, 1.6, t, 1.3, { fill: 'laser', anchor: 'start' })); ['NO', 'COM', 'NC'].forEach((t, i) => g.text(40.4, 8.6 + i * 5.08, 1.6, t, 1.5, { fill: 'laser', anchor: 'middle', turn: 3 })); });
    },
    lamps: [{ at: [8.6, 4, 4.2], r: 1.3, hex: '#ff4a36', of: 'power' }, { at: [12.6, 21.6, 4.2], r: 1.3, hex: '#55e06a', of: 'signal' }],
  }),

  oled: (_, s) => level('oled', s, { w: 27, d: 27, mat: mask.blue, tall: 1.8, top: (g, t) => { g.box(t.x + 0.3, t.y + 5, t.z, 26.4, 18.6, 1.4, 'black', { hatch: 0, w: 1.2 }); g.flat([[t.x + 1.6, t.y + 6.4], [t.x + 25.4, t.y + 6.4], [t.x + 25.4, t.y + 19.4], [t.x + 1.6, t.y + 19.4]], t.z + 1.4, { fill: '#05080c', stroke: 'ink', w: 0.9 }); holesFlat(g, [[t.x + 2.4, t.y + 2.4], [t.x + 24.6, t.y + 2.4], [t.x + 2.4, t.y + 25], [t.x + 24.6, t.y + 25]], t.z, 1.1); }, glass: (t) => [{ at: [t.x + 2.6, t.y + 7.4, t.z + 1.45], across: [21.8, 0, 0], down: [0, 11, 0], of: 'oled', w: 128, h: 64 }] }),
  lcd: () => ({
    foot: [-4, 0, 80, 36], tall: 14, grips: [0, 1, 2, 3].map((i): Grip => ({ at: [-3.2, 8 + i * P, 2.4], dir: [-1, 0, 0] })),
    draw: (g) => { feet(g, [[3, 3], [77, 3], [3, 33], [77, 33]], 4); g.box(2, 5, 1.4, 42, 19, 1.6, 'black', { hatch: 0, w: 1.1 }); g.box(-1, 6.6, 1.4, 3, 10.4, 2.4, 'black', { hatch: 0, w: 1 }); for (let i = 0; i < 4; i++) g.box(-4, 7.7 + i * P, 2.1, 3.4, 0.64, 0.64, 'gold', { hatch: 0, w: 0.6 }); g.box(0, 0, 4, 80, 36, 1.6, mask.green, { hatch: 0, w: 1.4 }); g.fresh(0.02); for (let i = 0; i < 16; i++) g.disc(8 + i * P, 2.2, 5.6, 0.85, { fill: 'pad', stroke: 'ink', w: 0.6 }); holesFlat(g, [[2.8, 2.8], [77.2, 2.8], [2.8, 33.2], [77.2, 33.2]], 5.6); g.box(4.5, 6, 5.6, 71, 24.4, 7.4, 'black', { hatch: 6 }); g.flat([[8, 10], [72, 10], [72, 26.4], [8, 26.4]], 13, { fill: '#26406b', stroke: 'ink', w: 1.2 }); names('lcd').forEach((t, i) => g.text(1.6, 8.5 + i * P, 5.6, t, 1.2, { fill: 'laser', anchor: 'start' })); },
    glass: [{ at: [8.6, 10.6, 13.05], across: [62.8, 0, 0], down: [0, 15.2, 0], of: 'lcd', w: 16 * 6, h: 2 * 9 }], lamps: [{ at: [40, 8, 3.2], r: 1, hex: '#ff4a36', of: 'power' }],
  }),
  tm1637: (_, s) => level('tm1637', s, { w: 42, d: 26, mat: mask.blue, tall: 8, top: (g, t) => { g.box(t.x + 6, t.y + 6.6, t.z, 30, 14, 7.4, 'black', { hatch: 6 }); holesFlat(g, [[t.x + 2.6, t.y + 3], [t.x + 39.4, t.y + 3], [t.x + 2.6, t.y + 23], [t.x + 39.4, t.y + 23]], t.z, 1.2); g.text(t.x + 21, t.y + 24, t.z, 'TM1637', 1.6, { fill: 'laser' }); }, glass: (t) => [{ at: [t.x + 6.6, t.y + 7.2, t.z + 7.45], across: [28.8, 0, 0], down: [0, 12.8, 0], of: 'digits', w: 4, h: 1 }], lamps: (t) => [{ at: [t.x + 38, t.y + 14, t.z + 0.6], r: 1, hex: '#ff4a36', of: 'power' }] }),
  seg7: () => ({ foot: [-1.5, -16.8, 11.7, 1.6], tall: 8.4, grips: KIND.seg7.legs.map((_, i) => ({ at: i < 5 ? [i * P, 0.4, 0.9] : [(9 - i) * P, -15.64, 0.9], dir: i < 5 ? FRONT : BACK })), draw: (g) => { for (let i = 0; i < 5; i++) for (const y of [0, -15.24]) thin(g, i * P, y, -LEG, LEG + 0.6); g.box(-1.2, -17.1, 0.4, 12.6, 19, 8, 'black', { hatch: 6 }); }, glass: [{ at: [-0.2, -16.1, 8.45], across: [10.6, 0, 0], down: [0, 17, 0], of: 'digits', w: 1, h: 1 }] }),
  matrix: (_, s) => level('matrix', s, { w: 33, d: 46, mat: mask.green, tall: 9, top: (g, t) => { g.box(t.x + 0.5, t.y + 7, t.z, 32, 32, 8, 'black', { hatch: 6 }); g.text(t.x + 16.5, t.y + 43.4, t.z, 'MAX7219', 2, { fill: 'laser' }); }, glass: (t) => [{ at: [t.x + 1, t.y + 7.5, t.z + 8.05], across: [31, 0, 0], down: [0, 31, 0], of: 'dots', w: 8, h: 8 }] }),

  res: (v, s) => {
    const w = num(v, 'watts', 0.25), k = w >= 2 ? 1.9 : w >= 1 ? 1.55 : w >= 0.5 ? 1.25 : w < 0.2 ? 0.72 : 1, len = Math.min(6.3 * k, Math.max(3, s.span - 2)), bands = (encode(num(v, 'ohms', 220), 4) ?? encode(220, 4)!).bands.map((b) => BAND_HEX[b]);
    return twoLegs(s.span, 1.3 * k, 2.8 * k, (g) => { for (const x of [0, s.span]) leg(g, x, 0, -LEG, LEG); axialR(g, s.span / 2, 0, 'x', bands, { span: s.span, len, r: 1.25 * k }); });
  },
  cap: (_, s) => twoLegs(s.span, 2.8, 8, (g) => { const x = s.span / 2; reach(g, s.span, x - 1.27, x + 1.27, 2.6); g.lift(0.6, () => discCap(g, x, 0, 'x')); }),
  ecap: (v, s) => {
    const f = num(v, 'farads', 4.7e-4), k = f >= 2e-3 ? 1.5 : f >= 4e-4 ? 1.15 : f >= 5e-5 ? 0.9 : 0.72, x = s.span / 2;
    return twoLegs(s.span, 4.2 * k, 14 * k, (g) => { reach(g, s.span, x - 1.27, x + 1.27, 1.4); radialCap(g, x, 0, 4 * k, 11 * k, 'blue', '', 1, [1, 0]); g.text(x - 2.2 * k, 3.4 * k, 1 + 7 * k, si(f, 'F'), 2 * k, { fill: 'laser', face: 'f' }); });
  },
  diode: (v, s) => { const small = v.type === '1N4148', big = v.type === 'SS34'; return twoLegs(s.span, 1.6, 3.4, (g) => { for (const x of [0, s.span]) leg(g, x, 0, -LEG, LEG); axialD(g, s.span / 2, 0, 'x', { span: s.span, len: Math.min(small ? 3.8 : 5.2, Math.max(2.6, s.span - 2)), r: small ? 0.95 : big ? 1.7 : 1.35, mat: small ? 'orange' : 'black' }); }); },
  npn: (v) => onLegs(3, [-1.4, -3, 6.6, 3], 8, (g) => { for (let i = 0; i < 3; i++) leg(g, i * P, 0, -LEG, LEG); g.within(P, 0, 0, v.flip ? Math.PI : 0, () => to92(g, 0, 0, '2N2222')); }),
  nmos: (v) => onLegs(3, [-3, -2, 8, 4], 20, (g) => { for (let i = 0; i < 3; i++) leg(g, i * P, 0.2, -LEG, LEG); g.within(P, 0, 0, v.flip ? Math.PI : 0, () => to220(g, 0, 0, String(v.type ?? 'IRLZ44N'))); }),
  relay: (v) => onLegs(5, [-4.4, -8, 14.6, 8], 16, (g) => { for (let i = 0; i < 5; i++) leg(g, i * P, 0, -LEG, LEG + 0.5); relayBox(g, 5.08 - 9.5, -7.7, [`SRD-${v.coil === 12 ? '12' : '05'}VDC`, '10A 250VAC', '10A 30VDC']); }),
  fuse: (v, s) => { const x = s.span / 2; return twoLegs(s.span, 3, 7, (g) => { for (const q of [0, s.span]) leg(g, q, 0, -LEG, LEG + 0.6); g.slab(x - 11.5, -3.2, 0.4, 23, 6.4, 1.6, 1, 'black', { hatch: 0, w: 1.1 }); g.rod(x - 10, 0, 4.4, 4.4, 2.6, 'x', 'steel'); g.rod(x - 5.6, 0, 4.4, 11.2, 2.4, 'x', 'glass'); g.rod(x + 5.6, 0, 4.4, 4.4, 2.6, 'x', 'steel'); g.text(x, 3.2, 1.7, si(num(v, 'amps', 0.5), 'A'), 1.8, { fill: 'laser', face: 'f' }); }, { foot: [x - 12, -4, x + 12, 4] }); },
  ic555: () => chipShape(8, 'NE555'),
  and: () => chipShape(14, '74HC08'), or: () => chipShape(14, '74HC32'), xor: () => chipShape(14, '74HC86'), not: () => chipShape(14, '74HC04'),

  batt: (v) => {
    const kind = String(v.type), pack: Record<string, [number, number, number]> = { '9v': [49, 27, 18], aa2: [58, 32, 16], aa4: [58, 62, 16], li1: [77, 22, 20], li2: [77, 42, 20] }, [w, d, h] = pack[kind] ?? pack['9v'];
    const x = w + 12, grips: Grip[] = [{ at: [x, d / 2 - 4, 2.2], dir: [1, 0, 0] }, { at: [x, d / 2 + 4, 2.2], dir: [1, 0, 0] }];
    return {
      foot: [0, 0, x + 1, d], tall: h, grips,
      draw: (g) => {
        if (kind === '9v') { g.slab(0, 0, 0, w - 4, d, h, 2, 'black', { hatch: 6 }); g.slab(w - 16, 0, 0.01, 12.2, d + 0.02, h + 0.02, 2, 'orange', { hatch: 6, w: 1.2 }); g.box(w - 4, 2, 1, 3.4, d - 4, h - 2, 'black', { hatch: 0, w: 1.2 }); g.text(17, d / 2 + 3, h, '9V', 9, { fill: 'laser', weight: 850 }); } else if (kind.startsWith('aa')) {
          const n = kind === 'aa4' ? 4 : 2;
          g.box(0, 0, 0, w, d, 4, 'black', { hatch: 5 }); for (const y of [0, d - 1.4]) g.box(0, y, 4, w, 1.4, 7, 'black', { hatch: 0, w: 1.1 }); for (const q of [0, w - 1.6]) g.box(q, 1.4, 4, 1.6, d - 2.8, 8, 'black', { hatch: 0, w: 1.1 });
          for (let i = 0; i < n; i++) { const y = d / 2 + (i - (n - 1) / 2) * 14.8, flip = i % 2; g.rod(3, y, 8.6, 50, 7, 'x', i % 2 ? 'steel' : 'green'); g.rod(flip ? 2 : 53, y, 8.6, 1.6, 2.6, 'x', 'steel', { w: 1 }); g.text(28, y, 15.6, 'AA 1.5V', 4, { fill: 'laser', weight: 800 }); }
        } else { const n = kind === 'li2' ? 2 : 1; g.box(0, 0, 0, w, d, 5, 'black', { hatch: 5 }); for (const q of [0, w - 2]) g.box(q, 0, 5, 2, d, 10, 'black', { hatch: 0, w: 1.1 }); for (let i = 0; i < n; i++) { const y = d / 2 + (i - (n - 1) / 2) * 20; cell18650(g, 6, y, 11, 65, i ? 'blue' : 'green'); g.text(38, y + 1.4, 20.1, 'Li-ion 3.7V', 4, { fill: 'laser', weight: 800 }); } }
        for (const [q, c] of [[-4, 'red.t'], [4, 'black.l']] as const) g.wire([[w - 1, d / 2 + q * 0.5, h * 0.5], [w + 4, d / 2 + q * 0.7, h * 0.4], [x - 2, d / 2 + q, 2.2]], 6, c);
      },
    };
  },
  supply: (v, s) => {
    const { table } = s;
    return {
      foot: table ? [-26, -44, 26, 6] : [-1, -1, s.span + 1, 1], tall: table ? 34 : 8,
      grips: table ? [{ at: [-6, 3.4, 9], dir: FRONT }, { at: [6, 3.4, 9], dir: FRONT }] : [],
      draw: (g) => {
        if (!table) { for (const [a, c] of [[0, 'red'], [s.span, 'black']] as const) { thin(g, a, 0, -LEG, LEG); g.box(a - 1.25, -1.25, 0, 2.5, 2.5, 9, c, { hatch: 4, w: 1.1 }); g.wire([[a, 0, 9], [a, 0, 13], [a - 7, 1, 17], [a - 22, 2, 9]], 8, c === 'red' ? 'red.t' : 'black.l'); } return; }
        g.slab(-25, -43, 0, 50, 44, 32, 3, 'white', { hatch: 7 });
        g.fresh();
        const f = (a: number, b: number, w: number, h: number) => [g.p(a, 1, b), g.p(a + w, 1, b), g.p(a + w, 1, b + h), g.p(a, 1, b + h)];
        g.poly(f(-20, 18, 40, 10), { fill: '#10181f', stroke: 'ink', w: 1.2 });
        g.text(-10, 1, 20.6, si(num(v, 'volts', 5), 'V'), 5, { fill: '#ff6a55', face: 'f', weight: 700 }); g.text(10, 1, 20.6, si(num(v, 'amps', 2), 'A'), 5, { fill: '#55e06a', face: 'f', weight: 700 });
        g.rod(-6, 1, 9, 3, 2.6, 'y', 'red'); g.rod(6, 1, 9, 3, 2.6, 'y', 'black'); for (const a of [-17, 17]) g.rod(a, 1, 9, 3, 3.6, 'y', 'steel');
      },
    };
  },
  wire: () => ({ foot: [0, 0, 1, 1], tall: 1, grips: [], draw: () => {} }),
};
/** Loose parts on the table stand on the legs that would otherwise sit inside a board. */
const LEGS_OF_ITS_OWN = new Set(['led', 'rgb', 'buzzer', 'ldr', 'lm35', 'reed', 'tilt', 'btn', 'sw', 'pot', 'ir', 'res', 'cap', 'ecap', 'diode', 'npn', 'nmos', 'relay', 'fuse', 'ic555', 'and', 'or', 'xor', 'not', 'seg7']);
const raise = (o: Shape, by: number): Shape => {
  const up = ([x, y, z]: V3): V3 => [x, y, z + by];
  return { ...o, tall: o.tall + by, draw: (g) => g.lift(by, () => o.draw(g)), grips: o.grips.map((q) => ({ ...q, at: up(q.at) })), lamps: o.lamps?.map((l) => ({ ...l, at: up(l.at) })), glass: o.glass?.map((q) => ({ ...q, at: up(q.at) })), knobs: o.knobs?.map((q) => ({ id: q.id, box: { lo: up(q.box.lo), hi: up(q.box.hi) } })) };
};
/** How far above the table a part's own zero is. */
export const lifted = (kind: string, s: Seat) => (s.table && (LEGS_OF_ITS_OWN.has(kind) || EXTRA[kind]?.legged) ? LEG : 0);

const made = new Map<string, Shape>();
/** How a part is built. The same settings give the same shape, so its geometry can be shared. */
export function shapeOf(kind: string, v: Values, s: Seat): Shape {
  const key = shapeKey(kind, v, s);
  let out = made.get(key);
  if (!out) { const flat = (MAKE[kind] ?? EXTRA[kind]?.draw ?? MAKE.res)(v, s), by = lifted(kind, s); made.set(key, (out = by ? raise(flat, by) : flat)); if (made.size > 600) made.delete(made.keys().next().value!); }
  return out;
}
const LOOKS: Record<string, readonly string[]> = { led: ['color', 'mm'], neo: ['count'], lamp: ['type'], res: ['ohms', 'watts'], ecap: ['farads'], diode: ['type'], npn: ['flip'], nmos: ['flip', 'type'], relay: ['coil'], fuse: ['amps'], batt: ['type'], supply: ['volts', 'amps'], sw: ['right'] };
/** Everything that changes how a part looks while it stands still. */
export const shapeKey = (kind: string, v: Values, s: Seat) => `${kind}|${(LOOKS[kind] ?? EXTRA[kind]?.looks ?? []).map((k) => v[k]).join()}|${s.table ? 't' : s.span.toFixed(1)}`;

// What moves -----------------------------------------------------------------
export interface Pose { angle: number; rpm: number; on: boolean; down: boolean; step: number }
/** Names the position of the moving piece, or null when nothing on the part moves. */
export function poseKey(kind: string, v: Values, p: Pose): string | null {
  switch (kind) {
    case 'servo': return Math.round(p.angle).toString();
    case 'motor': return `${v.use} ${Math.round(((p.angle % 360) + 360) % 360 / 12)}`;
    case 'pot': return Math.round(num(v, 'pos', 50)).toString();
    case 'enc': return `${num(v, 'pos', 0)} ${v.press || p.down}`;
    case 'joy': return `${num(v, 'x', 0)} ${num(v, 'y', 0)} ${v.press || p.down}`;
    case 'btn': return v.hold || p.down ? 'down' : null;
    case 'stepper': return Math.round((((p.step / 2048) * 360) % 360) / 4).toString();
    case 'rfid': return v.card ? String(v.card) : null;
    case 'reed': return v.near ? 'near' : null;
    default: return EXTRA[kind]?.poseKey?.(v, p) ?? null;
  }
}
/** The moving piece on its own, in the frame of its part. */
export function drawPose(g: Solid, kind: string, v: Values, s: Seat, p: Pose) {
  if (EXTRA[kind]) { EXTRA[kind].pose?.(g, v, s, p); return; }
  const rad = (d: number) => (d * Math.PI) / 180;
  if (kind === 'servo') g.within(-2.6, -9.9, (s.table ? 0 : 2.6) + 29.1, rad(-p.angle), () => { g.prism([[-3, -2.4], [-3, 2.4], [17, 1.6], [17, -1.6]], 0, 1.5, 'white', { hatch: 0, w: 1.2 }); g.cyl(0, 0, 1.5, 1.3, 0.6, 'steel', { hatch: false, w: 0.8 }); });
  else if (kind === 'motor') {
    const x = s.span / 2, a = rad(Math.round(((p.angle % 360) + 360) % 360 / 12) * 12);
    g.within(x, -16, 0, 0, () => {
      if (v.use === 'fan') { g.rod(0, 19.6, 11.4, 3, 2.6, 'y', 'white', { w: 1 }); for (let i = 0; i < 4; i++) { const q = a + (i * Math.PI) / 2, c = Math.cos(q), d = Math.sin(q), u = (l: number, t: number, y: number) => g.p(c * l - d * t, y, 11.4 + d * l + c * t); g.poly([u(2, -1.4, 20.6), u(15, -4.6, 20), u(15.6, 1.6, 21.6), u(2, 1.4, 21.4)], { fill: 'orange.t', stroke: 'ink', w: 1.2 }); } } else if (v.use === 'pump') { g.rod(0, 19.6, 11.4, 8, 9.4, 'y', 'green'); g.rod(0, 27.6, 11.4, 5, 2.6, 'y', 'green', { w: 1 }); g.cyl(0, 23.6, 20, 2.4, 7, 'green', { w: 1 }); for (let i = 0; i < 3; i++) { const q = a + (i * Math.PI * 2) / 3; g.line([g.p(0, 27.7, 11.4), g.p(Math.cos(q) * 7, 27.7, 11.4 + Math.sin(q) * 7)], { stroke: 'white.t', w: 2.6 }); } } else {
        g.rod(-18, 2, 11.4, 9, 11.2, 'y', 'rubber'); // The wheel stands beside the gearbox, on its own axle.
        for (const y of [2, 11]) { const ring = (q: number, n = 20) => Array.from({ length: n }, (_, i) => g.p(-18 + Math.cos((i / n) * 6.2832) * q, y, 11.4 + Math.sin((i / n) * 6.2832) * q)); g.curve(ring(8.6), { fill: 'yellow.t', stroke: 'ink', w: 1.2 }); for (let i = 0; i < 5; i++) { const q = a + (i / 5) * 6.2832; g.line([g.p(-18 + Math.cos(q) * 2, y, 11.4 + Math.sin(q) * 2), g.p(-18 + Math.cos(q) * 8, y, 11.4 + Math.sin(q) * 8)], { stroke: i ? 'yellow.e' : 'red.t', w: i ? 3 : 4 }); } g.curve(ring(2, 10), { fill: 'steel.t', stroke: 'ink', w: 0.9 }); }
      }
    });
  } else if (kind === 'pot') g.within(P, 0, 8, rad(-135 + num(v, 'pos', 50) * 2.7), () => { g.cyl(0, 0, 0, 5.4, 7, 'black', { w: 1.2 }); g.cyl(0, 0, 7, 4.8, 1, 'black', { hatch: false, w: 1 }); g.flat([[-0.5, -5], [0.5, -5], [0.5, -0.8], [-0.5, -0.8]], 8, { fill: 'white.t' }); });
  else if (kind === 'enc') { const x = ((KIND.enc.legs.length - 1) * P - 19) / 2 + 9.5; g.within(x, 14.8, v.press || p.down ? 13.8 : 15.4, rad(num(v, 'pos', 0) * 18), () => { g.cyl(0, 0, 0, 6.4, 11, 'black', { w: 1.3 }); g.disc(0, 0, 11, 5.2, { fill: 'steel.t', stroke: 'ink', w: 1 }); g.flat([[-0.5, -4.8], [0.5, -4.8], [0.5, -1.4], [-0.5, -1.4]], 11, { fill: 'red.t' }); }); } else if (kind === 'joy') {
    const x = ((KIND.joy.legs.length - 1) * P - 26) / 2 + 13, dx = num(v, 'x', 0) * 0.055, dy = -num(v, 'y', 0) * 0.055, z = v.press || p.down ? 20.6 : 22;
    g.tube([[x, 17.3, 14], [x + dx * 0.4, 17.3 + dy * 0.4, 18], [x + dx, 17.3 + dy, z + 1]], 3, 'black', 1.1);
    g.cyl(x + dx, 17.3 + dy, z, 9, 2.4, 'black', { w: 1.3 }); g.cyl(x + dx, 17.3 + dy, z + 2.4, 6, 1.2, 'black', { hatch: false, w: 1 });
  } else if (kind === 'btn') g.cyl(2.54, -3.81, 3.6, 1.8, 0.7, 'red', { hatch: false, w: 1.2 });
  else if (kind === 'stepper') g.within(66, 9, 20.5, rad((p.step / 2048) * 360), () => { g.cyl(0, 0, 0, 2.5, 5, 'gold', { w: 1 }); g.prism([[-1.6, -1.6], [15, -0.7], [15, 0.7], [-1.6, 1.6]], 5, 1.4, 'red', { hatch: 0, w: 1.1 }); });
  else if (kind === 'rfid') { const x = (7 * P) / 2; if (v.card === 'white') g.slab(x - 27, 22, 10, 85, 54, 0.9, 3, 'white', { hatch: 0, w: 1.4 }); else { g.cyl(x, 38, 10, 14, 3.4, 'blue', { w: 1.4 }); g.cyl(x, 20.6, 10, 4.6, 2.6, 'blue', { hatch: false, w: 1.1 }); g.disc(x, 20.6, 12.6, 2, { fill: 'hole', stroke: 'ink', w: 0.8 }); } } else if (kind === 'reed') { const x = s.span / 2; g.box(x - 9, -10, 0, 9, 5, 5, 'red', { hatch: 5 }); g.box(x, -10, 0, 9, 5, 5, 'blue', { hatch: 5 }); g.text(x - 4.5, -5, 1.4, 'N', 3, { fill: 'laser', face: 'f', weight: 800 }); g.text(x + 4.5, -5, 1.4, 'S', 3, { fill: 'laser', face: 'f', weight: 800 }); }
}
