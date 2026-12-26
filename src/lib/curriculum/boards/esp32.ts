import { chip, pins, qfn, sot223, sot23, tact, usbSmall, wroom, ws2812 } from '@/lib/render/parts';
import type { BoardDef } from '@/lib/render/scene';
import { chips, ink, lamp, row } from './util';

/** Header pins from the antenna end. */
export const LEFT = ['3V3', '3V3', 'RST', '4', '5', '6', '7', '15', '16', '17', '18', '8', '3', '46', '9', '10', '11', '12', '13', '14', '5V', 'G'];
export const RIGHT = ['G', 'TX', 'RX', '1', '2', '42', '41', '40', '39', '38', '37', '36', '35', '0', '45', '48', '47', '21', '20', '19', 'G', 'G'];
/** Sizes from Espressif's own drawing, PCB_ESP32-S3-DevKitC-1_V1 of 12 March 2021: pin rows 1.27 mm from the long edges, the last pin 8 mm from the USB edge, and the antenna hanging over the far one. */
const L = 62.74, W = 25.4, X0 = 8, EDGE = 1.27, FAR = W - EDGE;
/** Header order runs from the antenna end, so it is mirrored onto the drawing. */
export const hx = (i: number) => X0 + (21 - i) * 2.54;
const MICRO = { w: 5.6, d: 7.5, h: 2.7 };

export const esp32: BoardDef = {
  L, W, rot: 1, scale: 10, radius: 0.8,
  pads: [...row(X0, EDGE, 22), ...row(X0, FAR, 22)],
  padR: 0.9,
  traces: [
    [[4.6, 5.2], [10, 5.2], [15.6, 10.8], [15.6, 12.6], [17.4, 12.6]], [[4.6, 6.2], [9.2, 6.2], [14.6, 11.6], [14.6, 13.6], [17.4, 13.6]], [[4.6, 18.8], [9.6, 18.8], [11.6, 20.6], [31, 20.6], [36, 18.6], [43.6, 18.6]], [[4.6, 19.8], [9, 19.8], [10.8, 21.4], [32, 21.4], [37, 19.4], [43.6, 19.4]], [[22.8, 12.4], [25, 10.4], [32, 10.4], [33.4, 11.4]], [[39.6, 13.4], [43.6, 13.4]],
    ...[1, 3, 5, 7, 9, 11].map((i): [number, number][] => [[hx(i), EDGE], [hx(i), 3.6], [hx(i) + 1.5, 5]]), ...[2, 4, 6, 8, 10, 12].map((i): [number, number][] => [[hx(i), FAR], [hx(i), 21.8], [hx(i) + 1.5, 20.4]]),
  ],
  silk: (g) => {
    const t = ink(g);
    LEFT.forEach((s, i) => t(hx(i), 3.55, s, 1.15)); RIGHT.forEach((s, i) => t(hx(i), 22.75, s, 1.15));
    t(22.4, 8, 'RGB@48', 1.2); t(2.6, 11.8, 'UART', 1.3); t(2.6, 14.9, 'USB', 1.3); t(22, 19.6, 'ESP32-S3', 1.9); t(13.9, 10.9, 'BOOT', 1.1); t(13.9, 15.6, 'RST', 1.1);
  },
  plug: { at: [-1, 6, 1.4], dir: [-1, 0], kind: 'small' },
  parts: {
    usbUart: { at: [-1, 2.25, 5.6, 7.5, 2.7], lift: 'smd', draw: (g) => usbSmall(g, -1, 6, MICRO) },
    usbOtg: { at: [-1, 15.65, 5.6, 7.5, 2.7], lift: 'smd', draw: (g) => usbSmall(g, -1, 19.4, MICRO) },
    bridge: { at: [17.3, 10.75, 5.5, 5.5, 1], lift: 'smd', draw: (g) => qfn(g, 20.05, 13.5, 5, 7, ['CP', '2102N']) },
    auto: { at: [27.4, 10.8, 3.2, 8.7, 1.2], lift: 'smd', draw: (g) => { sot23(g, 29, 12.6, { text: 'J3Y' }); sot23(g, 29, 17.8, { text: 'J3Y' }); } },
    ldo: { at: [32.9, 9.95, 6.8, 7.4, 1.8], lift: 'smd', draw: (g) => sot223(g, 36.3, 13.45, 'LDO 3.3') },
    caps: chips([[34, 7.4, 'y', 'c'], [36.4, 7.4, 'y', 'c'], [38.8, 7.4, 'y', 'c'], [41.2, 7.4, 'y', 'c']]),
    esd: { at: [8, 4.7, 1.6, 3, 1.2], lift: 'smd', draw: (g) => chip(g, 8.8, 6.2, 'y', 'r', { l: 2.6, w: 1.4 }) },
    ledP: lamp(34.9, 19.1),
    rgb: { at: [26.5, 5, 5, 5, 1.6], lift: 'smd', lens: [29, 7.5, 1.6, 2.6], draw: (g) => ws2812(g, 29, 7.5) },
    boot: { at: [11.9, 5.9, 4, 3, 2.6], lift: 'smd', draw: (g) => tact(g, 13.9, 7.5, { s: 3.4 }) },
    rst: { at: [11.9, 16.3, 4, 3, 2.6], lift: 'smd', draw: (g) => tact(g, 13.9, 17.9, { s: 3.4 }) },
    module: { at: [43.6, 3.7, 25.5, 18, 3.4], lift: 'smd', draw: (g) => wroom(g, 43.6, 3.7, 25.5, 18, ['ESP32-S3', 'WROOM-1  N8R8']) },
    hL: { at: [X0 - 1.3, -0.03, 55.9, 2.6, 8.5], lift: 'top', joints: row(X0, 2.95, 22), draw: (g) => pins(g, X0, EDGE, 22, 'x') },
    hR: { at: [X0 - 1.3, 22.83, 55.9, 2.6, 8.5], lift: 'top', joints: row(X0, 25, 22), draw: (g) => pins(g, X0, FAR, 22, 'x') },
  },
};
