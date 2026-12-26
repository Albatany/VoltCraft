import { card, heatsink, jst, jumperCap, nema17, P, pins, pointer, qfn, radialCap, socket, terminal, trimpot, chip } from '@/lib/render/parts';
import type { BoardDef, LiveView } from '@/lib/render/scene';
import { frame, ink, lamp, row } from './util';

const CX = 24, CY = 12;
const TOP = 10.4;
const ms = (s: LiveView): [boolean, boolean, boolean] => ({ 1: [false, false, false], 2: [true, false, false], 4: [false, true, false], 8: [true, true, false], 16: [true, true, true] } as Record<number, [boolean, boolean, boolean]>)[Number(s.lab.micro)] ?? [false, false, false];

export const a4988: BoardDef = {
  L: 66, W: 42, rot: 1, scale: 6.6, radius: 2.2,
  holes: [[3.2, 3.2], [62.8, 3.2], [62.8, 38.8]],
  pads: [...row(CX, CY, 8), ...row(CX, CY + 12.7, 8), ...row(10, 38, 7), ...row(33, 32, 3), ...row(33, 34.54, 3)],
  traces: [
    [[8, 17], [16, 17], [20, 13], [24, 13]], [[8, 12], [14, 12], [18, 8], [40, 8], [41.8, 10]], ...[2, 3, 4, 5].map((i): [number, number][] => [[CX + i * P, CY], [CX + i * P, 9 - i * 0.4], [50, 6.4 + i], [54, 6.4 + i]]),
    ...[0, 1, 2, 3].map((i): [number, number][] => [[10 + i * P, 38], [10 + i * P, 33 - i], [CX + (7 - i) * P, 29 - i * 0.5], [CX + (7 - i) * P, CY + 12.7]]), [[33, 32], [33, 28], [31.6, 26]], [[35.5, 32], [35.5, 29], [34.2, 26]],
  ],
  silk: (g) => {
    const t = ink(g);
    ['STEP', 'DIR', 'EN', 'SLP', 'RST', '5V', 'GND'].forEach((s, i) => t(10 + i * P, 41, s, 1.05)); ['MS1', 'MS2', 'MS3'].forEach((s, i) => t(33 + i * P, 38, s, 1.1));
    t(7, 24.6, 'VMOT 8-35V', 1.5, 'start'); t(57, 22, 'MOTOR', 1.6); frame(g, CX - 2, CY - 2.4, 22, 17.4); t(48, 34, 'STEP LAB', 2.4, 'start');
  },
  plug: { at: [1, 14.1, 3.2], dir: [-1, 0], kind: 'lead' },
  parts: {
    sock: { at: [CX - 1.3, CY - 1.3, 20.4, 15.3, 8.5], joints: row(CX, CY + 15.4, 8), draw: (g) => { socket(g, CX, CY, 8, 'x'); socket(g, CX, CY + 12.7, 8, 'x'); } },
    pcb: { at: [CX - 1.5, CY - 1.5, 20.6, 15.7, 1.5], z: 8.9, lift: 'top', draw: (g) => { card(g, CX - 1.5, CY - 1.5, 8.9, 20.6, 15.7); for (let i = 0; i < 8; i++) for (const y of [CY, CY + 12.7]) g.disc(CX + i * P, y, 10.3, 0.7, { fill: 'pad', stroke: 'ink', w: 0.6 }, 8); } },
    rs: { at: [CX + 13.4, CY + 3.4, 3, 6, 0.6], z: TOP, lift: 'top', draw: (g) => { chip(g, CX + 14.9, CY + 4.4, 'x', 'r', { l: 2.6, w: 1.6, text: 'R100', z: TOP }); chip(g, CX + 14.9, CY + 8, 'x', 'r', { l: 2.6, w: 1.6, text: 'R100', z: TOP }); } },
    vref: { at: [CX + 0.6, CY + 4.2, 3, 3, 1.4], z: TOP, lift: 'top', draw: (g) => { g.box(CX + 0.6, CY + 4.2, TOP, 3, 3, 1.4, 'steel', { hatch: 0, w: 1 }); }, live: { key: (s) => Number(s.lab.vref ?? 0.4), draw: (g, s) => { g.box(CX + 0.6, CY + 4.2, TOP, 3, 3, 1.4, 'steel', { hatch: 0, w: 1 }); const a = Number(s.lab.vref ?? 0.4) * 3; g.line([g.p(CX + 2.1 - Math.cos(a), CY + 5.7 - Math.sin(a), TOP + 1.4), g.p(CX + 2.1 + Math.cos(a), CY + 5.7 + Math.sin(a), TOP + 1.4)], { stroke: 'ink', w: 1.8 }); } } },
    u1: { at: [CX + 6, CY + 3.4, 5.3, 5.3, 1], z: TOP, lift: 'top', draw: (g) => qfn(g, CX + 8.6, CY + 6, 5, 7, ['A4988', 'ET'], { z: TOP }) },
    hs: { at: [CX + 4.6, CY + 1.6, 8.2, 9, 5], z: TOP + 1, lift: 'top', draw: (g) => heatsink(g, CX + 4.6, CY + 1.6, TOP + 1, 8.2, 9, 5, 5, 'y', 'blue') },
    cv: { at: [11, 6.6, 8, 8, 11.6], joints: [[13.8, 15.8], [16.3, 15.8]], draw: (g) => radialCap(g, 15, 10.6, 4, 11, 'black', '') },
    ledP: lamp(12, 22),
    pot: { at: [52, 26.6, 5.6, 5.6, 4], joints: [[53, 33], [56.6, 33]], draw: (g) => trimpot(g, 54.8, 29.4, 5.6, 4) },
    msj: { at: [31.7, 30.7, 7.7, 5.1, 8.6], lift: 'top', joints: row(33, 37, 3), draw: (g) => pins(g, 33, 32, 3, 'x', { rows: 2 }), live: { key: (s) => ms(s).join(), draw: (g, s) => { pins(g, 33, 32, 3, 'x', { rows: 2 }); ms(s).forEach((on, i) => on && jumperCap(g, 33 + i * P, 32, 'y')); } } },
    termVM: { at: [1, 9, 7.8, 10.2, 10], lift: 'top', joints: [[9.6, 11.5], [9.6, 16.6]], draw: (g) => terminal(g, 1, 9, 2, 'y') },
    hdr: { at: [8.7, 36.7, 17.8, 2.6, 8.5], lift: 'top', joints: row(10, 40, 7), draw: (g) => pins(g, 10, 38, 7, 'x') },
    jm: { at: [54, 6, 5.8, 12.4, 7], lift: 'top', joints: [[53, 8.5], [53, 11], [53, 13.5], [53, 16]], draw: (g) => jst(g, 54, 6, 4, 'y') },
    motor: { at: [16, -58, 42, 42, 40], z: -14, lift: 'off', draw: (g) => nema17(g, 16, -58, -14) },
    flag: { at: [24, -50, 26, 26, 22], z: 26, lift: 'off', draw: (g) => { g.cyl(37, -37, 26, 2.5, 18, 'steel'); pointer(g, 37, -37, 44, 13, 0); }, live: { key: (s) => (s.turn.m ?? 0).toFixed(3), draw: (g, s) => { g.cyl(37, -37, 26, 2.5, 18, 'steel'); pointer(g, 37, -37, 44, 13, s.turn.m ?? 0); } } },
  },
};
