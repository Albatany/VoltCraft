import { canCap, card, crystal, eye, pins, soic, tcrt, trimpot, usbSmall } from '@/lib/render/parts';
import type { BoardDef } from '@/lib/render/scene';
import { chips, ink, lamp, row } from './util';

const sx = (i: number) => 14 + i * 16;
const EYE = 9;
export const sense: BoardDef = {
  L: 92, W: 42, rot: 1, scale: 7.1, radius: 2.4,
  outline: [[8, 0], [84, 0], [92, 12], [92, 38], [88, 42], [4, 42], [0, 38], [0, 12]],
  holes: [[5.4, 14], [86.6, 14]],
  pads: [...row(42.2, 8, 4), ...row(66, 19, 8)],
  traces: [
    ...[0, 1, 2, 3, 4].map((i): [number, number][] => [[sx(i) - 2, 33.6], [sx(i) - 2, 30], [36 + i * 1.6, 26], [36 + i * 1.6, 23.4]]), [[42.2, 8], [42.2, 13], [60, 16.6], [66, 17]], [[44.7, 8], [44.7, 12], [62, 15.4], [68.5, 17]], [[14, 20], [20, 20], [33, 20]],
  ],
  silk: (g) => {
    const t = ink(g);
    [0, 1, 2, 3, 4].forEach((i) => t(sx(i), 32, `S${i + 1}`, 1.7)); ['5V', 'TRIG', 'ECHO', 'GND'].forEach((s, i) => t(42.2 + i * 2.54, 11.4, s, 1.05));
    ['S1', 'S2', 'S3', 'S4', 'S5', 'TRG', 'ECH', 'GND'].forEach((s, i) => t(66 + i * 2.54, 22.4, s, 1.05)); t(47, 28.6, 'ROBOT PERCEPTION BAR', 1.9);
  },
  plug: { at: [-0.8, 20, 1.7], dir: [-1, 0], kind: 'small' },
  parts: {
    usb: { at: [-0.8, 15.6, 7.3, 8.9, 3.2], lift: 'smd', draw: (g) => usbSmall(g, -0.8, 20) },
    cb: { at: [10, 17.4, 5.8, 5.8, 6], lift: 'smd', draw: (g) => canCap(g, 12.9, 20.3, 2.6, 5, ['47', '16V']) },
    cmp: { at: [33.6, 17, 9.4, 6.8, 1.7], lift: 'smd', draw: (g) => soic(g, 38.3, 20.4, 14, 1.27, 8.6, 3.9, 'LM339', { size: 1.4 }) },
    rl: chips([[20, 25.6, 'x', 'r', '221'], [24, 25.6, 'x', 'r', '221'], [28, 25.6, 'x', 'r', '221'], [60, 25.6, 'x', 'r', '221'], [64, 25.6, 'x', 'r', '221']]),
    rp: chips([[21, 18, 'y', 'r', '103'], [23.4, 18, 'y', 'r', '103'], [25.8, 18, 'y', 'r', '103'], [28.2, 18, 'y', 'r', '103'], [30.6, 18, 'y', 'r', '103']]),
    leds: { at: [47, 18, 12.4, 1.5, 0.8], lift: 'smd', lens: [53.2, 18.8, 0.8, 2.4], draw: (g) => [0, 1, 2, 3, 4].forEach((i) => lamp(48.2 + i * 2.5, 18.8, 'y').draw(g)) },
    trim: { at: [51, 21.6, 5.4, 5.4, 4.2], joints: [[52, 28], [55.6, 28]], draw: (g) => trimpot(g, 53.7, 24.3, 5.4, 4.2), live: { key: (s) => Number(s.lab.threshold ?? 50), draw: (g, s) => trimpot(g, 53.7, 24.3, 5.4, 4.2, 'blue', Number(s.lab.threshold ?? 50) / 20) } },
    s1: { at: [sx(0) - 5.1, 33.6, 10.2, 5.8, 7.8], joints: [[sx(0) - 2.5, 40.6], [sx(0) + 2.5, 40.6]], draw: (g) => tcrt(g, sx(0), 36.5) },
    s2: { at: [sx(1) - 5.1, 33.6, 10.2, 5.8, 7.8], joints: [[sx(1) - 2.5, 40.6], [sx(1) + 2.5, 40.6]], draw: (g) => tcrt(g, sx(1), 36.5) },
    s3: { at: [sx(2) - 5.1, 33.6, 10.2, 5.8, 7.8], joints: [[sx(2) - 2.5, 40.6], [sx(2) + 2.5, 40.6]], draw: (g) => tcrt(g, sx(2), 36.5) },
    s4: { at: [sx(3) - 5.1, 33.6, 10.2, 5.8, 7.8], joints: [[sx(3) - 2.5, 40.6], [sx(3) + 2.5, 40.6]], draw: (g) => tcrt(g, sx(3), 36.5) },
    s5: { at: [sx(4) - 5.1, 33.6, 10.2, 5.8, 7.8], joints: [[sx(4) - 2.5, 40.6], [sx(4) + 2.5, 40.6]], draw: (g) => tcrt(g, sx(4), 36.5) },
    hdr: { at: [64.7, 17.7, 20.3, 2.6, 8.5], lift: 'top', joints: row(66, 21, 8), draw: (g) => pins(g, 66, 19, 8, 'x') },
    sonar: {
      at: [23.5, 5.4, 45, 15.2, 23], lift: 'top', joints: row(42.2, 10, 4),
      draw: (g) => {
        g.box(41, 6.6, 0, 10.2, 2.4, 3, 'black', { w: 1.1 });
        g.box(23.5, 6.8, 3, 45, 1.6, 20, 'blue', { hatch: 6 });
        crystalFace(g);
        eye(g, 33, 8.4, 3 + EYE); eye(g, 59, 8.4, 3 + EYE);
        g.text(46, 8.4, 20.4, 'HC-SR04', 1.9, { fill: 'laser', face: 'f' }); g.text(33, 8.4, 20.9, 'T', 1.8, { fill: 'laser', face: 'f' }); g.text(59, 8.4, 20.9, 'R', 1.8, { fill: 'laser', face: 'f' });
      },
    },
  },
};
function crystalFace(g: Parameters<typeof crystal>[0]) {
  g.box(43, 8.4, 11, 6, 2.6, 3.6, 'steel', { hatch: 4, w: 1.1 });
  card(g, 44.6, 8.4, 17, 2.8, 0.6, 'black');
}
