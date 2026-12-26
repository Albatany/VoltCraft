import { canCap, heatsink, jumperCap, multiwatt, pins, sma, sot223, terminal } from '@/lib/render/parts';
import type { BoardDef } from '@/lib/render/scene';
import { chips, ink, lamp, row } from './util';

export const l298n: BoardDef = {
  L: 46, W: 46, rot: 1, scale: 10.6, radius: 1.8,
  holes: [[3.4, 3.4], [42.6, 3.4], [42.6, 42.6]],
  pads: [...row(22.5, 41.6, 6), ...row(22.5, 39.06, 1), ...row(35.2, 39.06, 1)],
  traces: [
    [[8, 17], [12, 17], [14, 19]], [[8, 22], [11, 22], [15, 19]], [[38, 17], [34, 17], [31, 19]], [[38, 22], [35, 22], [30, 19]], [[5, 38], [5, 34], [9, 31]], [[10, 38], [10, 35], [14, 31]], [[15, 38], [15, 36], [18, 33]],
    ...[0, 1, 2, 3, 4, 5].map((i): [number, number][] => [[22.5 + i * 2.54, 39], [22.5 + i * 2.54, 34], [18.4 + i * 1.9, 27], [18.4 + i * 1.9, 21]]),
  ],
  silk: (g) => {
    const t = ink(g);
    t(9.6, 15.4, 'OUT1', 1.2, 'start', 1); t(36.4, 15.4, 'OUT4', 1.2, 'start', 1); ['12V', 'GND', '5V'].forEach((s, i) => t(5.6 + i * 5.08, 35.4, s, 1.3));
    ['ENA', 'IN1', 'IN2', 'IN3', 'IN4', 'ENB'].forEach((s, i) => t(22.5 + i * 2.54, 44.6, s, 1));
    t(25, 32, 'L298N', 2.6);
  },
  plug: { at: [8.1, 44.6, 3.2], dir: [0, 1], kind: 'lead' },
  parts: {
    reg: { at: [9.6, 23.6, 6.8, 7.4, 1.8], lift: 'smd', draw: (g) => sot223(g, 13, 27.1, '78M05') },
    dA: { at: [9.6, 9, 2.8, 12, 2.2], lift: 'smd', draw: (g) => { sma(g, 11, 12, 'y'); sma(g, 11, 18, 'y'); } },
    dB: { at: [33.6, 9, 2.8, 12, 2.2], lift: 'smd', draw: (g) => { sma(g, 35, 12, 'y'); sma(g, 35, 18, 'y'); } },
    c1: { at: [18.6, 23.4, 7, 7, 8.4], lift: 'smd', draw: (g) => canCap(g, 22.1, 26.9, 3.2, 7.4, ['220', '35V']) },
    c2: { at: [27.6, 23.4, 7, 7, 8.4], lift: 'smd', draw: (g) => canCap(g, 31.1, 26.9, 3.2, 7.4, ['220', '16V']) },
    rs: chips([[37.6, 31, 'y', 'r', '102'], [39.8, 31, 'y', 'r', '102']]),
    ledP: lamp(38.6, 35.4),
    sink: { at: [11.5, 1, 23, 11, 25], joints: [[13, 13], [33, 13]], draw: (g) => heatsink(g, 11.5, 1, 0, 23, 11, 25, 7, 'y') },
    u1: { at: [13.1, 12.6, 19.8, 4.9, 21.5], joints: row(14, 18.6, 8, 2.54), draw: (g) => multiwatt(g, 23, 12.6, 'L298N') },
    outA: { at: [0.6, 14, 7.8, 10.2, 10], lift: 'top', joints: [[9, 16.5], [9, 21.6]], draw: (g) => terminal(g, 0.6, 14, 2, 'y', { mat: 'blue' }) },
    outB: { at: [37.6, 14, 7.8, 10.2, 10], lift: 'top', joints: [[37, 16.5], [37, 21.6]], draw: (g) => terminal(g, 37.6, 14, 2, 'y', { mat: 'blue', flip: true }) },
    termIn: { at: [3, 37.2, 15.3, 7.8, 10], lift: 'top', joints: [[5.6, 36.6], [10.7, 36.6], [15.7, 36.6]], draw: (g) => terminal(g, 3, 37.2, 3, 'x', { mat: 'blue', flip: true }) },
    j5v: { at: [16.7, 31.7, 5.1, 2.6, 8.5], lift: 'top', joints: [[18, 34.6], [20.5, 34.6]], draw: (g) => { pins(g, 18, 33, 2, 'x'); jumperCap(g, 18, 33, 'x'); }, live: { key: (s) => String(s.lab.jumper), draw: (g, s) => { pins(g, 18, 33, 2, 'x'); if (s.lab.jumper !== false) jumperCap(g, 18, 33, 'x'); } } },
    hdr: { at: [21.2, 37.8, 15.3, 5.1, 8.6], lift: 'top', joints: row(22.5, 44, 6), draw: (g) => { pins(g, 22.5, 39.06, 1, 'x'); pins(g, 35.2, 39.06, 1, 'x'); pins(g, 22.5, 41.6, 6, 'x'); jumperCap(g, 22.5, 39.06, 'y'); jumperCap(g, 35.2, 39.06, 'y'); } },
  },
};
