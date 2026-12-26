import type { Mat } from '@/lib/render/iso';
import type { Pen } from '@/lib/render/pen';
import { P, pins, radialCap, rnet, servo, soic, sot23, terminal } from '@/lib/render/parts';
import type { BoardDef, LiveView, PartDraw } from '@/lib/render/scene';
import { chips, ink, lamp, row } from './util';

const group = (i: number) => 5 + i * 14.2;
const bank = (g: Pen, i: number) => { const x = group(i); (['black', 'red', 'yellow'] as Mat[]).map((m, r) => ({ m, y: 23.4 - r * P })).sort((a, b) => a.y - b.y).forEach(({ m, y }) => pins(g, x, y, 4, 'x', { mat: m })); };
const arm = (x: number, ch: number): PartDraw => ({
  at: [x - 5, -26, 32.8, 12.2, 31], z: -6, lift: 'off', draw: (g) => servo(g, x, -26, -6, 90),
  live: { key: (s) => Math.round(deg(s, ch)), draw: (g, s) => servo(g, x, -26, -6, 180 - deg(s, ch)) },
});
/** The sketch wins over the sliders once it moves a channel. */
const deg = (s: LiveView, ch: number) => s.hw.servo[ch] ?? Number(s.lab[`s${ch}`] ?? 90);

export const pca9685: BoardDef = {
  L: 64, W: 27, rot: 1, scale: 7, radius: 1.8,
  holes: [[2.6, 2.6], [61.4, 2.6]], holeR: 1.2,
  pads: [...[0, 1, 2, 3].flatMap((i) => [0, 1, 2].flatMap((r) => row(group(i), 23.4 - r * P, 4)))], padR: 0.8,
  traces: [
    ...[0, 1, 2, 3].flatMap((b) => [0, 1, 2, 3].map((i): [number, number][] => [[group(b) + i * P, 18.3], [group(b) + i * P, 16.6 - Math.abs(b - 1.5) * 0.5], [27 + (b * 4 + i) * 0.62, 14.6], [27 + (b * 4 + i) * 0.62, 12]])),
    [[6, 8], [14, 8], [20, 9], [27, 9]], [[6, 10.5], [15, 10.5], [27, 10.5]], [[31, 4], [31, 7]],
  ],
  silk: (g) => {
    const t = ink(g);
    for (let i = 0; i < 16; i++) t(group(i >> 2) + (i & 3) * P, 26.4, String(i), 1.05);
    ['PWM', 'V+', 'GND'].forEach((s, i) => t(2.4, 18.9 + i * P, s, 0.85)); t(48, 13.4, '16 x 12-BIT PWM', 1.4); t(46.4, 5.4, 'A0 A1 A2 A3 A4 A5', 1);
  },
  plug: { at: [31.4, -0.4, 3.2], dir: [0, -1], kind: 'lead' },
  parts: {
    u1: { at: [26.2, 7.4, 10.4, 6.6, 1.4], lift: 'smd', draw: (g) => soic(g, 31.4, 10.7, 28, 0.65, 9.7, 4.4, 'PCA9685', { h: 1.05, size: 1.3 }) },
    rn: { at: [12.4, 12.4, 7.2, 3.2, 0.8], lift: 'smd', draw: (g) => { rnet(g, 14.2, 14); rnet(g, 17.8, 14); } },
    rn2: { at: [41, 14.6, 7.2, 3.2, 0.8], lift: 'smd', draw: (g) => { rnet(g, 42.8, 16.2); rnet(g, 46.4, 16.2); } },
    adr: chips([[42, 7.6, 'y', 'r'], [44, 7.6, 'y', 'r'], [46, 7.6, 'y', 'r'], [48, 7.6, 'y', 'r'], [50, 7.6, 'y', 'r'], [52, 7.6, 'y', 'r']]),
    pull: chips([[12.6, 5.6, 'x', 'r', '103'], [12.6, 8, 'x', 'r', '103']]),
    fet: { at: [38.4, 2.6, 3, 3.4, 1.2], lift: 'smd', draw: (g) => sot23(g, 39.9, 4.3, { text: 'A1SHB' }) },
    ledP: lamp(18, 5.6),
    cv: { at: [19.8, 0.9, 6.2, 6.2, 11.6], joints: [[21.6, 8.2], [24.1, 8.2]], draw: (g) => radialCap(g, 22.9, 4, 3.1, 11, 'black', '') },
    termV: { at: [26.4, -1.4, 10.2, 7.8, 10], lift: 'top', joints: [[29, 7], [34, 7]], draw: (g) => terminal(g, 26.4, -1.4, 2, 'x', { mat: 'blue' }) },
    i2c: { at: [4, 5, 2.6, 15.3, 8.5], z: 0, lift: 'top', joints: [[8.4, 6.3], [8.4, 8.8], [8.4, 11.4]], draw: (g) => pins(g, 5.3, 6.3, 4, 'y') },
    b0: { at: [group(0) - 1.3, 17, 10.2, 7.7, 8.5], lift: 'top', joints: row(group(0), 26, 4), draw: (g) => bank(g, 0) },
    b1: { at: [group(1) - 1.3, 17, 10.2, 7.7, 8.5], lift: 'top', joints: row(group(1), 26, 4), draw: (g) => bank(g, 1) },
    b2: { at: [group(2) - 1.3, 17, 10.2, 7.7, 8.5], lift: 'top', joints: row(group(2), 26, 4), draw: (g) => bank(g, 2) },
    b3: { at: [group(3) - 1.3, 17, 10.2, 7.7, 8.5], lift: 'top', joints: row(group(3), 26, 4), draw: (g) => bank(g, 3) },
    sv0: arm(-6, 0), sv1: arm(30, 1), sv2: arm(66, 2),
  },
};
