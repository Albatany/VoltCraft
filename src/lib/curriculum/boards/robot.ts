import { buzzer, card, chip, lipo, n20, pins, slideSwitch, soic, spokedWheel, tact, tcrt, usbSmall, wroom } from '@/lib/render/parts';
import type { BoardDef } from '@/lib/render/scene';
import { chips, ink, lamp, row } from './util';

const NOSE = 96;
export const robot: BoardDef = {
  L: 124, W: 80, rot: 3, scale: 4.7,
  outline: [[4, 8], [18, 8], [18, 20], [46, 20], [46, 8], [82, 8], [NOSE, 18], [NOSE, 6], [118, 2], [124, 8], [124, 72], [118, 78], [NOSE, 74], [NOSE, 62], [82, 72], [46, 72], [46, 60], [18, 60], [18, 72], [4, 72], [0, 66], [0, 14]],
  holes: [[8, 14], [8, 66], [76, 16], [76, 64]], holeR: 1.7,
  pads: [...row(60, 24.5, 9), ...row(60, 55.5, 9)],
  traces: [[[112, 14], [104, 20], [92, 34], [84, 36]], [[112, 27], [104, 30], [92, 38], [84, 38]], [[112, 40], [84, 40]], [[112, 53], [104, 50], [92, 42], [84, 42]], [[112, 66], [104, 60], [92, 46], [84, 44]], [[60, 40], [52, 40]], [[44, 34], [34, 24]], [[44, 46], [34, 56]]],
  silk: (g) => { const t = ink(g); t(90, 40, 'VOLTCRAFT', 3.6, 'middle', 3); t(120.6, 40, 'UKM ROBOTIKA & OTOMASI UNJA', 3.2, 'middle', 3); [0, 1, 2, 3, 4].forEach((i) => t(107.4, 14 + i * 13, `S${i + 1}`, 2.4, 'middle', 3)); },
  plug: { at: [56, 73, 1.7], dir: [0, 1], kind: 'small' },
  parts: {
    usb: { at: [51.6, 66, 8.9, 7.3, 3.2], lift: 'smd', draw: (g) => usbSmall(g, 56, 66, { along: 'y', flip: true }) },
    drv: { at: [43.6, 34, 8.4, 12, 1.5], lift: 'smd', draw: (g) => soic(g, 47.8, 40, 24, 0.65, 8, 5.6, 'TB6612', { h: 1.1, size: 1.3 }) },
    mux: chips([[94, 26, 'x', 'r'], [94, 30, 'x', 'r'], [94, 50, 'x', 'r'], [94, 54, 'x', 'r']]),
    leds: { ...lamp(70, 62), draw: (g) => { chip(g, 70, 62, 'x', 'led', { l: 2.6, w: 1.8 }); } },
    s1: { at: [109, 8.9, 5.8, 10.2, 7.8], joints: [[116, 12], [116, 16]], draw: (g) => tcrtY(g, 112, 14) },
    s2: { at: [109, 21.9, 5.8, 10.2, 7.8], joints: [[116, 25], [116, 29]], draw: (g) => tcrtY(g, 112, 27) },
    s3: { at: [109, 34.9, 5.8, 10.2, 7.8], joints: [[116, 38], [116, 42]], draw: (g) => tcrtY(g, 112, 40) },
    s4: { at: [109, 47.9, 5.8, 10.2, 7.8], joints: [[116, 51], [116, 55]], draw: (g) => tcrtY(g, 112, 53) },
    s5: { at: [109, 60.9, 5.8, 10.2, 7.8], joints: [[116, 64], [116, 68]], draw: (g) => tcrtY(g, 112, 66) },
    sw: { at: [47.6, 14, 8.6, 4.2, 6.6], joints: [[49, 19.6], [52, 19.6], [55, 19.6]], draw: (g) => slideSwitch(g, 52, 16, true) },
    btn: { at: [79, 24, 6, 6, 5.2], joints: [[78.6, 31], [85.4, 31]], draw: (g) => tact(g, 82, 27, { cap: 'green' }) },
    buz: { at: [78, 48, 10, 10, 8], joints: [[79, 59], [87, 59]], draw: (g) => buzzer(g, 83, 53, 5, 7) },
    hdr: { at: [58.7, 23.2, 23, 33.6, 8.5], lift: 'th', joints: row(60, 58, 8), draw: (g) => { pins(g, 60, 24.5, 9, 'x', { h: 8.5, body: 8.5 }); pins(g, 60, 55.5, 9, 'x', { h: 8.5, body: 8.5 }); } },
    mL: { at: [26, 10, 12, 29.8, 10.2], lift: 'off', draw: (g) => n20(g, 26, 15.4, 0.2, -1) },
    mR: { at: [26, 40.2, 12, 29.8, 10.2], lift: 'off', draw: (g) => n20(g, 26, 40.6, 0.2, 1) },
    wL: { at: [16, 3, 32, 7, 32], z: -11, lift: 'off', draw: (g) => spokedWheel(g, 32, 3, 5, 16, 7, 0), live: { key: (s) => (s.turn.a ?? 0).toFixed(2), draw: (g, s) => spokedWheel(g, 32, 3, 5, 16, 7, -(s.turn.a ?? 0)) } },
    wR: { at: [16, 70, 32, 7, 32], z: -11, lift: 'off', draw: (g) => spokedWheel(g, 32, 70, 5, 16, 7, 0), live: { key: (s) => (s.turn.b ?? 0).toFixed(2), draw: (g, s) => spokedWheel(g, 32, 70, 5, 16, 7, -(s.turn.b ?? 0)) } },
    batt: { at: [3, 22, 20, 36, 16], lift: 'top', draw: (g) => { lipo(g, 3, 22, 0, 20, 36, 15, []); g.text(13, 40, 15, 'LiPo 7.4V', 3.4, { fill: 'laser', weight: 800, turn: 3 }); g.text(17.6, 40, 15, '850mAh 2S', 2.6, { fill: 'laser', turn: 3 }); } },
    mcu: { at: [57, 27.8, 27, 24.4, 5], z: 8.6, lift: 'top', draw: (g) => { card(g, 57, 27.8, 8.6, 27, 24.4, 'black'); g.lift(10, () => wroom(g, 58, 31, 25, 18, [])); g.text(67, 40, 13.2, 'ESP32-S3', 2.8, { fill: 'ink', weight: 700, turn: 3 }); } },
    sonar: { at: [98, 17.4, 8.4, 45, 23], z: 8, lift: 'top', draw: (g) => sonarX(g) },
  },
};
type G = Parameters<typeof tcrt>[0];
function tcrtY(g: G, x: number, y: number) {
  g.box(x - 2.9, y - 5.1, 0, 5.8, 10.2, 5.2, 'black', { hatch: 5, w: 1.2 });
  g.cyl(x, y - 2.5, 5.2, 1.9, 0.9, 'blue', { dome: true, hatch: false, w: 1 });
  g.cyl(x, y + 2.5, 5.2, 1.9, 0.9, 'black', { dome: true, hatch: false, w: 1 });
}
/** Range finder standing on the nose, looking along +x. */
function sonarX(g: G) {
  g.box(98, 17.4, 8, 1.6, 45, 20, 'blue', { hatch: 6 });
  for (const y of [27, 53]) {
    g.rod(99.6, y, 18, 12, 8, 'x', 'steel');
    const ring = (q: number) => Array.from({ length: 20 }, (_, i) => g.p(111.6, y + Math.cos((i / 20) * 6.2832) * q, 18 + Math.sin((i / 20) * 6.2832) * q));
    g.curve(ring(6.4), { fill: 'black.l', stroke: 'ink', w: 1.1 });
    for (let i = -3; i <= 3; i++) { const o = i * 1.75, h = Math.sqrt(Math.max(0, 6 ** 2 - o * o)); g.line([g.p(111.6, y + o, 18 - h), g.p(111.6, y + o, 18 + h)], { stroke: 'steel.l', w: 0.9 }); g.line([g.p(111.6, y - h, 18 + o), g.p(111.6, y + h, 18 + o)], { stroke: 'steel.l', w: 0.9 }); }
  }
}
