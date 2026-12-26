import { chip, pins, qfn, sot23 } from '@/lib/render/parts';
import type { BoardDef } from '@/lib/render/scene';
import { chips, frame, ink, lamp, row } from './util';

const N = ['VCC', 'GND', 'SCL', 'SDA', 'XDA', 'XCL', 'AD0', 'INT'];
export const mpu6050: BoardDef = {
  L: 22, W: 17, rot: 1, scale: 24, radius: 0.8,
  holes: [[2.7, 14.3], [19.3, 14.3]], holeR: 1.5,
  pads: row(2.11, 1.7, 8), padR: 0.85,
  traces: [
    [[2.11, 1.7], [2.11, 4], [3.2, 5.2]], [[7.19, 1.7], [7.19, 4], [9.4, 6.4], [9.4, 7.4]], [[9.73, 1.7], [9.73, 3.6], [10.4, 4.6], [10.4, 7.4]], [[17.35, 1.7], [17.35, 4.4], [14.2, 8.2], [13.4, 8.6]], [[19.89, 1.7], [19.89, 6.2], [16.2, 10], [13.4, 10]],
    [[5.4, 6.4], [7.6, 8.6], [9, 8.6]], [[11.4, 12], [11.4, 14.2], [9, 15]],
  ],
  silk: (g) => {
    const t = ink(g);
    N.forEach((s, i) => t(2.11 + i * 2.54, 3.6, s, 0.72));
    frame(g, 8.7, 7.2, 4.8, 4.8);
    const arrow = (x0: number, y0: number, x1: number, y1: number) => { const a = Math.atan2(y1 - y0, x1 - x0); g.line([g.p(x0, y0), g.p(x1, y1)], { stroke: 'silk', w: 1.8 }); g.line([g.p(x1 + Math.cos(a + 2.6) * 0.7, y1 + Math.sin(a + 2.6) * 0.7), g.p(x1, y1), g.p(x1 + Math.cos(a - 2.6) * 0.7, y1 + Math.sin(a - 2.6) * 0.7)], { stroke: 'silk', w: 1.8 }); };
    arrow(15.4, 13.2, 17.4, 13.2); t(16.2, 12.6, 'X', 0.8); arrow(15.4, 13.2, 15.4, 11.4); t(14.7, 11.9, 'Y', 0.8);
    t(6, 16.2, 'GY-521', 1, 'start');
  },
  plug: { at: [2.4, 0.4, 0.8], dir: [0, -1], kind: 'lead' },
  parts: {
    u1: { at: [9, 7.5, 4.3, 4.3, 1], lift: 'smd', draw: (g) => qfn(g, 11.1, 9.6, 4, 6, ['MPU', '6050'], { size: 0.8 }) },
    reg: { at: [2.4, 5.2, 3, 3.4, 1.2], lift: 'smd', draw: (g) => sot23(g, 3.9, 6.9, { five: true, text: '4A2D' }) },
    c10: { at: [2.7, 10, 1.6, 3.2, 1.3], lift: 'smd', draw: (g) => { g.box(2.7, 10, 0, 1.6, 3.2, 1.2, 'yellow', { hatch: 0, w: 1 }); g.flat([[2.7, 10], [4.3, 10], [4.3, 10.6], [2.7, 10.6]], 1.2, { fill: 'orange.l' }); g.text(3.5, 12.2, 1.2, '106', 0.8, { fill: 'ink' }); } },
    c100: chips([[7.2, 11, 'y', 'c'], [15.2, 7.6, 'y', 'c']], { l: 1.6, w: 0.9 }),
    cp: chips([[9.6, 13.4, 'x', 'c']], { l: 1.6, w: 0.9 }),
    pull: chips([[7, 5.5, 'y', 'r', '472'], [8.3, 5.5, 'y', 'r', '472']], { l: 1.6, w: 0.9 }),
    rad: chips([[16.4, 5.9, 'y', 'r', '472']], { l: 1.6, w: 0.9 }),
    ledP: { ...lamp(6.4, 14.2), draw: (g) => chip(g, 6.4, 14.2, 'x', 'led', { l: 1.8, w: 1.1 }) },
    rl: chips([[9.4, 15.2, 'x', 'r', '102']], { l: 1.6, w: 0.9 }),
    hdr: { at: [0.84, 0.43, 20.3, 2.54, 8.5], lift: 'top', joints: row(2.11, 2.9, 8), draw: (g) => pins(g, 2.11, 1.7, 8, 'x') },
  },
};
