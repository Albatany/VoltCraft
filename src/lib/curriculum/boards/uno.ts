import { canCap, chip, crystal, dcJack, dip, dipSocket, P, pins, qfn, resonator, rnet, sma, socket, soic, sot223, sot23, tact, usbB } from '@/lib/render/parts';
import type { BoardDef, XY } from '@/lib/render/scene';

const row = (x: number, y: number, n: number): XY[] => Array.from({ length: n }, (_, i) => [x + i * P, y] as const);
const D13 = 28.956;
/** x of a digital pin on the top header. */
const dx = (n: number) => (n >= 8 ? D13 + (13 - n) * P : 45.72 + (7 - n) * P);
const DIP_R = 61.6;
/** Header pin to DIP leg, routed with 45 degree bends the way a layout tool does. */
const drop = (x0: number, leg: number, bus: number): XY[] => {
  const x1 = DIP_R - leg * P;
  const s = Math.abs(x1 - x0);
  return [[x0, 3], [x0, bus], [x1, bus + s], [x1, 36]];
};

export const uno: BoardDef = {
  L: 68.6,
  W: 53.4,
  rot: 1,
  scale: 8,
  outline: [[0, 0], [64.5, 0], [66, 1.5], [66, 15.2], [68.6, 17.8], [68.6, 50.8], [66, 53.4], [0, 53.4]],
  holes: [[13.97, 2.54], [15.24, 50.8], [66.04, 17.78], [66.04, 45.72]],
  pads: [...row(18.796, 2.54, 10), ...row(45.72, 2.54, 8), ...row(27.94, 50.8, 8), ...row(50.8, 50.8, 6), ...row(28.58, 36.19, 14), ...row(28.58, 43.81, 14)],
  traces: [
    drop(dx(0), 1, 12), drop(dx(1), 2, 11), drop(dx(2), 3, 10), drop(dx(3), 4, 9), drop(dx(4), 5, 8), drop(dx(5), 10, 7),
    drop(dx(6), 11, 9.6), drop(dx(7), 12, 11.2), drop(dx(8), 13, 12.8),
    ...[0, 1, 2, 3, 4, 5].map((i): XY[] => [[50.8 + i * P, 50], [50.8 + i * P, 48], [DIP_R - (5 - i) * P - 0.6, 46.4], [DIP_R - (5 - i) * P, 44.4]]),
    [[22.5, 20.5], [22.5, 23], [27, 27.5], [27, 31], [30, 34], [30, 35.6]],
    [[10.2, 13], [17, 13], [19.5, 15.5]], [[10.2, 17], [16.6, 17], [18.6, 19]],
    [[13.5, 46], [17, 46]], [[21.6, 45], [24.5, 45], [27.94, 48.6], [27.94, 50]], [[40.6, 50], [40.6, 47.6], [38, 45], [26, 45]],
    [[38.1, 50], [38.1, 48.8], [35.6, 46.4], [24.6, 46.4]], [[15.5, 33], [15.5, 29], [12.8, 27], [8, 27]],
  ],
  silk: (g) => {
    const t = (x: number, y: number, s: string, z = 1.7, a: 'start' | 'middle' | 'end' = 'middle') => g.text(x, y, 0, s, z, { anchor: a });
    [13, 12, 11, 10, 9, 8].forEach((n) => t(dx(n), 6.3, [11, 10, 9].includes(n) ? `~${n}` : `${n}`, 1.5));
    [7, 6, 5, 4, 3, 2].forEach((n) => t(dx(n), 6.3, [6, 5, 3].includes(n) ? `~${n}` : `${n}`, 1.5));
    t(dx(1), 6.3, 'TX', 1.3); t(dx(0), 6.3, 'RX', 1.3); t(26.4, 6.3, 'GND', 1.2); t(23.7, 6.3, 'AREF', 1.1);
    ['', 'IO', 'RST', '3V3', '5V', 'GND', 'GND', 'VIN'].forEach((s, i) => s && t(27.94 + i * P, 48.6, s, 1.15));
    ['A0', 'A1', 'A2', 'A3', 'A4', 'A5'].forEach((s, i) => t(50.8 + i * P, 48.6, s, 1.35));
    t(47, 9.4, 'DIGITAL (PWM ~)', 1.8); t(37, 47, 'POWER', 1.5); t(57.2, 47, 'ANALOG IN', 1.5);
    t(49.4, 21.4, 'UNO', 6); t(49.4, 25.2, 'R3', 2.6);
    t(31.4, 11.1, 'L', 1.4, 'start'); t(31.2, 16.2, 'TX', 1.4, 'start'); t(31.2, 19.1, 'RX', 1.4, 'start'); t(60.6, 13.4, 'ON', 1.5);
    t(5.8, 9.6, 'RESET', 1.4);
  },
  plug: { at: [-6.2, 15.6, 5.4], dir: [-1, 0], kind: 'b' },
  parts: {
    u16: { at: [19.8, 14.6, 5.4, 5.4, 1], lift: 'smd', draw: (g) => qfn(g, 22.5, 17.3, 5, 8, ['ATMEGA', '16U2']) },
    x16: { at: [12, 23, 12.2, 5.6, 4.1], lift: 'smd', draw: (g) => crystal(g, 18, 25.8, 'x', '16.000') },
    y328: { at: [38.2, 31.8, 3.4, 1.6, 0.8], lift: 'smd', draw: (g) => resonator(g, 39.9, 32.6) },
    reg5: { at: [16.2, 41.6, 6.8, 7.4, 1.8], lift: 'smd', draw: (g) => sot223(g, 19.6, 45.1, '1117-5') },
    reg3: { at: [29.4, 26.4, 3, 3.4, 1.2], lift: 'smd', draw: (g) => sot23(g, 30.9, 28.1, { five: true, text: '3V3' }) },
    opamp: { at: [33.8, 26, 3.4, 5, 1.2], lift: 'smd', draw: (g) => soic(g, 35.4, 28.5, 8, 0.65, 3, 3, 'LMV', { h: 0.9, size: 0.85 }) },
    pfet: { at: [26, 30.2, 3, 3.4, 1.2], lift: 'smd', draw: (g) => sot23(g, 27.4, 31.9, { text: '340' }) },
    d1: { at: [18.6, 49.6, 5.6, 2.8, 2.2], lift: 'smd', draw: (g) => sma(g, 21.4, 51, 'x') },
    ptc: { at: [2.4, 25, 4.6, 3.3, 1], lift: 'smd', draw: (g) => chip(g, 4.7, 26.6, 'x', 'ptc', { l: 4.5, w: 3.2, text: '500' }) },
    caps: { at: [11.6, 32, 13.6, 7, 6.4], lift: 'smd', draw: (g) => { canCap(g, 15, 35.4, 3.1, 5.4, ['47', '25V']); canCap(g, 22, 35.4, 3.1, 5.4, ['47', '25V']); } },
    ledOn: { at: [59.4, 14.4, 2.4, 1.5, 0.8], lift: 'smd', lens: [60.6, 15.1, 0.8, 1.8], draw: (g) => chip(g, 60.6, 15.1, 'x', 'led') },
    ledL: { at: [28, 9.9, 2.4, 1.5, 0.8], lift: 'smd', lens: [29.2, 10.6, 0.8, 1.8], draw: (g) => chip(g, 29.2, 10.6, 'x', 'led') },
    ledTx: { at: [28, 15, 2.4, 4.4, 0.8], lift: 'smd', lens: [29.2, 17.1, 0.8, 2.4], draw: (g) => { chip(g, 29.2, 15.7, 'x', 'led'); chip(g, 29.2, 18.5, 'x', 'led'); } },
    rnet: { at: [33.2, 13.6, 7.6, 7, 0.9], lift: 'smd', draw: (g) => { rnet(g, 36.4, 15.4); rnet(g, 36.4, 19); chip(g, 39.6, 14.6, 'y', 'c'); chip(g, 39.6, 18.6, 'y', 'c'); } },
    usb: { at: [-6.2, 9.6, 16.3, 12, 10.8], joints: [[11, 10.6], [11, 14], [11, 17.4], [11, 20.8]], draw: (g) => usbB(g, -6.2, 15.6) },
    jack: { at: [-1.9, 40.6, 14, 9, 11], joints: [[12.9, 42], [12.9, 46]], draw: (g) => dcJack(g, -1.9, 45.1) },
    reset: { at: [2.8, 1.4, 6, 6, 5.2], joints: [[2.2, 7.9], [9.4, 7.9]], draw: (g) => tact(g, 5.8, 4.4, { cap: 'red' }) },
    hDig2: { at: [17.5, 1.27, 25.4, 2.54, 8.5], lift: 'top', joints: row(18.796, 4.6, 10), draw: (g) => socket(g, 18.796, 2.54, 10, 'x') },
    hDig1: { at: [44.45, 1.27, 20.32, 2.54, 8.5], lift: 'top', joints: row(45.72, 4.6, 8), draw: (g) => socket(g, 45.72, 2.54, 8, 'x') },
    hPow: { at: [26.67, 49.53, 20.32, 2.54, 8.5], lift: 'top', joints: row(27.94, 52.7, 8), draw: (g) => socket(g, 27.94, 50.8, 8, 'x') },
    hAna: { at: [49.53, 49.53, 15.24, 2.54, 8.5], lift: 'top', joints: row(50.8, 52.7, 6), draw: (g) => socket(g, 50.8, 50.8, 6, 'x') },
    icsp: { at: [62.2, 26.6, 5.1, 7.7, 8.5], lift: 'top', joints: [[61.8, 27.9], [61.8, 30.4], [61.8, 33]], draw: (g) => { pins(g, 63.5, 27.94, 3, 'y', { rows: 2 }); } },
    socket: { at: [27.3, 35, 35.6, 10, 2.6], joints: row(28.58, 45.9, 14), draw: (g) => dipSocket(g, 45.1, 40, 28, 7.62) },
    mcu: { at: [27.1, 36, 36, 8, 4.6], z: 2.6, lift: 'top', draw: (g) => dip(g, 45.1, 40, 28, 7.62, 2.6, 'ATMEGA328P-PU', { notch: 'r', lift: 0.3 }) },
  },
};
