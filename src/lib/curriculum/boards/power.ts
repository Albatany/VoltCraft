import { canCap, cell18650, chip, dip, heatsink, inductor, jumperCap, pins, relayBox, sma, sot223, sot23, terminal, to220, to263, trimpot } from '@/lib/render/parts';
import type { BoardDef } from '@/lib/render/scene';
import { chips, col, frame, ink, lamp, row } from './util';

export const power: BoardDef = {
  L: 104, W: 66, rot: 1, scale: 5.8, radius: 2.6,
  holes: [[3.6, 62.4], [100.4, 62.4], [100.4, 3.6]],
  pads: [...row(79, 60, 4), ...row(79, 50, 4), ...col(98, 25, 3)],
  traces: [
    [[8, 47], [12, 44], [12, 38]], [[17, 38], [24, 38], [28, 36]], [[8, 52], [26, 52], [40, 38], [40, 36]], [[45, 38], [45, 42], [54, 42], [60, 36]], [[64, 32], [70, 32]], [[64, 32], [64, 46], [70, 46]], [[72, 38], [78, 38], [82, 36]],
    [[79, 50], [79, 45]], [[81.5, 50], [81.5, 47], [86, 44]], [[79, 60], [79, 55]], [[84, 60], [84, 55]], [[86.6, 28], [92, 28], [96, 26]], [[84, 20], [84, 23]],
  ],
  silk: (g) => {
    const t = ink(g);
    frame(g, 11, 26, 24, 15.6); frame(g, 37.4, 26, 38, 23); frame(g, 77, 27, 16, 13); frame(g, 75.4, 42, 18, 21.6);
    t(23, 45, '7805 LINEAR', 1.9); t(56, 52.6, 'LM2596 BUCK', 1.9); t(85, 42, 'AMS1117', 1.4); t(84.4, 57, '3V3  LEVEL  5V', 1.4);
    ['LV1', 'LV2', 'LV', 'GND'].forEach((s, i) => t(79 + i * 2.54, 48.6, s, 1.05)); ['HV1', 'HV2', 'HV', 'GND'].forEach((s, i) => t(79 + i * 2.54, 63.2, s, 1.05));
    t(97, 34.4, 'JD-VCC', 1.4); t(6, 58, 'VIN 7-12V', 1.7, 'start'); t(36, 24.6, '18650  3.7V', 2.2);
    ['5V', '3V3', 'GND'].forEach((s, i) => t(33.5 + i * 5.08, 53.4, s, 1.4));
  },
  plug: { at: [1, 47.1, 3.2], dir: [-1, 0], kind: 'lead' },
  parts: {
    ams: { at: [78.4, 28, 6.8, 7.4, 1.8], lift: 'smd', draw: (g) => sot223(g, 81.8, 31.5, '1117-3.3') },
    bss: { at: [78.4, 43.4, 9, 3.4, 1.2], lift: 'smd', draw: (g) => { sot23(g, 80, 45.1, { text: 'J1' }); sot23(g, 85.6, 45.1, { text: 'J1' }); } },
    pull: chips([[78.6, 54, 'y', 'r'], [81.2, 54, 'y', 'r'], [83.8, 54, 'y', 'r'], [86.4, 54, 'y', 'r']]),
    dsw: { at: [50.6, 40.6, 5.6, 2.8, 2.2], lift: 'smd', draw: (g) => sma(g, 53.4, 42, 'x', false, 'SS34') },
    cout: { at: [66.6, 28.4, 8.6, 8.6, 9], lift: 'smd', draw: (g) => canCap(g, 70.9, 32.7, 4, 8, ['220', '16V']) },
    cin: { at: [26.4, 28.6, 6.8, 6.8, 7.4], lift: 'smd', draw: (g) => canCap(g, 29.8, 32, 3.1, 6.4, ['47', '35V']) },
    ledP: lamp(5, 40, 'y'),
    d2: { at: [90, 43.6, 2.8, 5.6, 2.2], lift: 'smd', draw: (g) => sma(g, 91.4, 46.4, 'y', false, '4148') },
    buck: { at: [39, 27.4, 10, 14.6, 4.6], lift: 'smd', draw: (g) => to263(g, 44, 34, '2596S') },
    ind: { at: [52, 27, 12, 12, 7], lift: 'smd', draw: (g) => inductor(g, 58, 33, 12, 7, '330') },
    sink: { at: [9.6, 25, 15, 6, 22], joints: [[9, 32], [25.4, 32]], draw: (g) => heatsink(g, 9.6, 25, 0, 15, 6, 22, 5, 'y') },
    reg: { at: [12, 31.7, 10, 4.6, 19.2], joints: [[14.5, 37.4], [17, 37.4], [19.5, 37.4]], draw: (g) => to220(g, 17, 33, 'L7805') },
    trim: { at: [66.6, 41.6, 6.5, 6.5, 4.8], joints: [[67.4, 49], [72.4, 49]], draw: (g) => trimpot(g, 69.8, 44.8), live: { key: (s) => Number(s.lab.vout ?? 5), draw: (g, s) => trimpot(g, 69.8, 44.8, 6.5, 4.8, 'blue', Number(s.lab.vout ?? 5) * 0.5) } },
    relay: { at: [78, 4, 19, 15.4, 15.6], joints: [[80, 20.4], [87, 20.4], [95, 20.4]], draw: (g) => relayBox(g, 78, 4, ['SRD-05VDC', '10A 250VAC']) },
    opto: { at: [87.4, 21.4, 5.6, 8.8, 4.6], joints: [[89, 31], [91.5, 31]], draw: (g) => dip(g, 90.2, 25.8, 4, 7.62, 0, '817') },
    jd: { at: [96.7, 23.7, 2.6, 7.7, 8.6], lift: 'top', joints: col(100.4, 25, 3), draw: (g) => { pins(g, 98, 25, 3, 'y'); jumperCap(g, 98, 25, 'y'); }, live: { key: (s) => String(s.lab.jd), draw: (g, s) => { pins(g, 98, 25, 3, 'y'); if (s.lab.jd !== false) jumperCap(g, 98, 25, 'y'); } } },
    lv: { at: [77.7, 48.7, 10.2, 2.6, 8.5], lift: 'top', joints: row(79, 52, 4), draw: (g) => pins(g, 79, 50, 4, 'x') },
    hv: { at: [77.7, 58.7, 10.2, 2.6, 8.5], lift: 'top', joints: row(79, 62, 4), draw: (g) => pins(g, 79, 60, 4, 'x') },
    termIn: { at: [1, 42, 7.8, 10.2, 10], lift: 'top', joints: [[9.6, 44.5], [9.6, 49.6]], draw: (g) => terminal(g, 1, 42, 2, 'y') },
    termOut: { at: [31, 55, 15.3, 7.8, 10], lift: 'top', joints: [[33.5, 63.6], [38.6, 63.6], [43.7, 63.6]], draw: (g) => terminal(g, 31, 55, 3, 'x', { flip: true }) },
    holder: { at: [3, 2, 72, 20, 7], joints: [[4.4, 22.6], [73, 22.6]], draw: (g) => { g.box(3, 2, 0, 72, 20, 4, 'black', { hatch: 6 }); g.box(3, 2, 4, 2.4, 20, 9, 'black'); g.box(72.6, 2, 4, 2.4, 20, 9, 'black'); } },
    cell: { at: [5.6, 3, 66.4, 18, 16.6], z: 4, lift: 'top', draw: (g) => { cell18650(g, 6, 12, 13); g.text(24, 12.6, 22.1, '18650  3.7V  2600mAh', 3, { fill: 'laser', anchor: 'start', weight: 700 }); } },
    ptc: { at: [12.4, 53, 7.4, 5, 1], lift: 'smd', draw: (g) => chip(g, 16, 55.4, 'x', 'ptc', { l: 7.2, w: 4.6, text: '300' }) },
  },
};
