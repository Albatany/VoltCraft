import { BAND_HEX, encode } from '@/lib/physics/resistor';
import type { Mat } from '@/lib/render/iso';
import { axialR, canCap, chip, led5, pins, slideSwitch, sma, socket, tact, terminal, usbSmall } from '@/lib/render/parts';
import type { BoardDef, LiveView } from '@/lib/render/scene';
import { chips, col, frame, ink, lamp, row } from './util';

const bandsOf = (s: LiveView | null) => {
  const n = s?.lab.count === 5 ? 5 : 4;
  return (encode(Number(s?.lab.ohms ?? 220), n, Number(s?.lab.tol ?? 5)) ?? encode(220, 4)!).bands.map((b) => BAND_HEX[b]);
};
const lensMat = (s: LiveView | null): Mat => ({ red: 'red', yellow: 'yellow', green: 'green', blue: 'blue', white: 'white' } as const)[String(s?.lab.color ?? 'red') as 'red'] ?? 'red';
const watt = (s: LiveView | null) => Number(s?.lab.watts ?? 1);

export const led: BoardDef = {
  L: 64, W: 42, rot: 1, scale: 9.2, radius: 2.4,
  holes: [[3.4, 3.4], [60.6, 3.4], [3.4, 38.6]],
  pads: [...row(17.4, 4, 5), ...col(57.6, 20.6, 4), [30.65, 13], [43.35, 13], [50.23, 13], [52.77, 13], [30.1, 25.4], [47.9, 25.4]],
  traces: [
    [[6, 19], [12.6, 19], [12.6, 23]], [[17, 24.4], [20, 24.4], [20, 30], [21, 32]], [[27, 32], [29, 30], [29, 15], [30.65, 13]], [[43.35, 13], [50.23, 13]],
    [[52.77, 13], [57.6, 18], [57.6, 20.6]], [[29, 25.4], [30.1, 25.4]], [[47.9, 25.4], [57.6, 25.4]], [[17.4, 4], [17.4, 8], [29, 8.4], [36, 8.4]], [[14, 31], [14, 35], [12, 36.8]], [[27.6, 4], [27.6, 7], [44, 7], [47, 10], [47, 13]],
  ],
  silk: (g) => {
    const t = ink(g);
    frame(g, 30.2, 10.6, 13.6, 4.8);
    frame(g, 29.4, 22.2, 19.2, 6.4);
    t(37, 18, 'R1', 2); t(51.5, 19, 'LED1', 2); t(39, 31.2, 'R2 LOAD', 1.8); t(24, 30.6, 'POWER', 1.5);
    ['D9', 'D10', 'A0', '5V', 'GND'].forEach((s, i) => t(17.4 + i * 2.54, 7.4, s, 1.2));
    ['V+', 'A', 'B', 'GND'].forEach((s, i) => t(55.4, 21.1 + i * 2.54, s, 1.4, 'end'));
    t(45.6, 13.6, 'A', 1.5); t(56.2, 13.6, 'K', 1.5); t(46.5, 31.4, '+', 2); t(51.7, 31.4, '-', 2);
    t(8, 13.4, 'OHM LAB', 2.6, 'start'); t(8, 10.6, 'V = I x R', 1.8, 'start'); t(35, 40.6, 'S2', 1.4);
  },
  plug: { at: [-1.2, 21, 1.7], dir: [-1, 0], kind: 'small' },
  parts: {
    usb: { at: [-1.2, 16.5, 7.3, 8.9, 3.2], lift: 'smd', draw: (g) => usbSmall(g, -1.2, 21) },
    rcc: chips([[9.4, 17.6, 'x', 'r', '512'], [9.4, 20.2, 'x', 'r', '512']]),
    ptc: { at: [12.6, 22.8, 4.6, 3.2, 1], lift: 'smd', draw: (g) => chip(g, 14.9, 24.4, 'x', 'ptc', { l: 4.5, w: 3.2, text: '500' }) },
    d1: { at: [12, 29, 5.6, 2.8, 2.2], lift: 'smd', draw: (g) => sma(g, 14.8, 30.4, 'x') },
    c1: { at: [20.2, 20.4, 5.8, 5.8, 6], lift: 'smd', draw: (g) => canCap(g, 23.1, 23.3, 2.6, 5, ['10', '16V']) },
    ledP: lamp(9.4, 36.6),
    rp: chips([[12.8, 36.6, 'x', 'r', '102']]),
    sw: { at: [19.7, 32.2, 8.6, 4.2, 6.6], joints: [[21.5, 37], [24, 37], [26.5, 37]], draw: (g) => slideSwitch(g, 24, 34.3, false), live: { key: (s) => String(s.on), draw: (g, s) => slideSwitch(g, 24, 34.3, s.on) } },
    r1: { at: [30.4, 11.7, 13.2, 2.6, 2.9], joints: [[30.65, 13], [43.35, 13]], draw: (g) => axialR(g, 37, 13, 'x', bandsOf(null), { span: 12.7, len: 6.8, r: 1.3 }), live: { key: (s) => bandsOf(s).join(), draw: (g, s) => axialR(g, 37, 13, 'x', bandsOf(s), { span: 12.7, len: 6.8, r: 1.3 }) } },
    led1: { at: [48.6, 10.1, 5.8, 5.8, 11.3], lens: [51.5, 13, 6.4, 2.6], joints: [[50.23, 14.6], [52.77, 14.6]], draw: (g) => led5(g, 51.5, 13, 'red'), live: { key: (s) => lensMat(s), draw: (g, s) => led5(g, 51.5, 13, lensMat(s)) } },
    r2: { at: [29.8, 23.2, 18.4, 4.4, 4.8], joints: [[30.1, 25.4], [47.9, 25.4]], draw: (g) => axialR(g, 39, 25.4, 'x', ['#f0c330', '#7d4fa3', '#23262b', '#c99a3a'], { span: 17.8, len: 11.4, r: 2.1 }), live: { key: watt, draw: (g, s) => axialR(g, 39, 25.4, 'x', ['#f0c330', '#7d4fa3', '#23262b', '#c99a3a'], watt(s) >= 1 ? { span: 17.8, len: 11.4, r: 2.1 } : { span: 17.8, len: 6.5, r: 1.25 }) } },
    btn: { at: [32, 33, 6, 6, 5.2], joints: [[31.6, 39.4], [38.4, 39.4]], draw: (g) => tact(g, 35, 36) },
    hdr: { at: [16.1, 2.7, 12.7, 2.6, 8.5], lift: 'top', joints: row(17.4, 6, 5), draw: (g) => socket(g, 17.4, 4, 5, 'x') },
    tp: { at: [56.3, 19.3, 2.6, 10.2, 8.5], lift: 'top', joints: col(55.9, 20.6, 4), draw: (g) => pins(g, 57.6, 20.6, 4, 'y') },
    term: { at: [43.6, 32.8, 10.2, 7.8, 10], lift: 'top', joints: [[46.1, 41.2], [51.2, 41.2]], draw: (g) => terminal(g, 43.6, 32.8, 2, 'x', { flip: true }) },
  },
};
