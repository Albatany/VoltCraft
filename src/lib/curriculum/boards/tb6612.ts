import { canCap, n20, sma, pins, soic, spokedWheel, terminal } from '@/lib/render/parts';
import type { BoardDef } from '@/lib/render/scene';
import { chips, frame, ink, lamp, row } from './util';

export const tb6612: BoardDef = {
  L: 64, W: 40, rot: 1, scale: 6.9, radius: 2.2,
  holes: [[3.2, 3.2], [60.8, 3.2], [60.8, 36.8]],
  pads: row(16, 36.4, 10),
  traces: [
    ...[0, 1, 2, 3, 4, 5, 6].map((i): [number, number][] => [[16 + i * 2.54, 36], [16 + i * 2.54, 32 - i * 0.5], [28.4 + i * 0.65, 27 - i * 0.6 + 1.6], [28.4 + i * 0.65, 23.6]]),
    [[14, 6], [14, 11], [22, 17.6], [28.4, 17.6]], [[19, 6], [19, 9.6], [24, 14.6], [29, 16]], [[46, 6], [46, 9.6], [40, 15], [35, 16]], [[51, 6], [51, 11], [44, 17.6], [36, 17.6]], [[8, 21], [16, 21], [20, 20], [28, 20]],
  ],
  silk: (g) => {
    const t = ink(g);
    ['PWMA', 'AI2', 'AI1', 'STBY', 'BI1', 'BI2', 'PWMB', 'VCC', 'GND', 'VM'].forEach((s, i) => t(16 + i * 2.54, 34.4, s, 0.95));
    t(16.5, 12.6, 'MOTOR A', 1.6); t(48.5, 12.6, 'MOTOR B', 1.6); t(11.4, 29.4, 'VM 4.5-13.5V', 1.3); frame(g, 26.6, 14.4, 11.4, 11.4); t(45, 26.6, 'TB6612FNG', 2, 'start'); t(45, 29.4, 'DUAL MOSFET BRIDGE', 1.2, 'start');
  },
  plug: { at: [1, 21, 3.2], dir: [-1, 0], kind: 'lead' },
  parts: {
    u1: { at: [28, 16, 8.4, 8.2, 1.5], lift: 'smd', draw: (g) => soic(g, 32.2, 20.1, 24, 0.65, 8, 5.6, 'TB6612FNG', { h: 1.1, size: 1.15 }) },
    cv: { at: [11, 17, 8.6, 8.6, 8.4], lift: 'smd', draw: (g) => canCap(g, 15.3, 21.3, 4, 7.4, ['100', '25V']) },
    cs: chips([[23.6, 19.2, 'y', 'c'], [23.6, 22.4, 'y', 'c'], [39.6, 19.2, 'y', 'c']]),
    rs: chips([[24, 28.6, 'x', 'r', '103']]),
    dp: { at: [9, 9.6, 2.8, 5.6, 2.2], lift: 'smd', draw: (g) => sma(g, 10.4, 12.4, 'y', false, 'SS34') },
    ledA: lamp(23.6, 9.4),
    ledB: lamp(41, 9.4),
    ledP: lamp(8.6, 33.6),
    termVM: { at: [1, 16, 7.8, 10.2, 10], lift: 'top', joints: [[9.6, 18.5], [9.6, 23.6]], draw: (g) => terminal(g, 1, 16, 2, 'y') },
    termA: { at: [11.4, 0.6, 10.2, 7.8, 10], lift: 'top', joints: [[14, 9.4], [19, 9.4]], draw: (g) => terminal(g, 11.4, 0.6, 2, 'x', { mat: 'blue' }) },
    termB: { at: [43.4, 0.6, 10.2, 7.8, 10], lift: 'top', joints: [[46, 9.4], [51, 9.4]], draw: (g) => terminal(g, 43.4, 0.6, 2, 'x', { mat: 'blue' }) },
    hdr: { at: [14.7, 35.1, 25.4, 2.6, 8.5], lift: 'top', joints: row(16, 38.4, 10), draw: (g) => pins(g, 16, 36.4, 10, 'x') },
    mA: { at: [10.5, -42, 12, 32, 10], lift: 'off', draw: (g) => n20(g, 10.5, -42, 0, 1) },
    wA: { at: [0.5, -10, 32, 7, 32], z: -11, lift: 'off', draw: (g) => spokedWheel(g, 16.5, -10, 5, 16, 7, 0), live: { key: (s) => (s.turn.a ?? 0).toFixed(2), draw: (g, s) => spokedWheel(g, 16.5, -10, 5, 16, 7, -(s.turn.a ?? 0)) } },
    mB: { at: [42.5, -42, 12, 32, 10], lift: 'off', draw: (g) => n20(g, 42.5, -42, 0, 1) },
    wB: { at: [33, -10, 32, 7, 32], z: -11, lift: 'off', draw: (g) => spokedWheel(g, 48.5, -10, 5, 16, 7, 0), live: { key: (s) => (s.turn.b ?? 0).toFixed(2), draw: (g, s) => spokedWheel(g, 48.5, -10, 5, 16, 7, -(s.turn.b ?? 0)) } },
  },
};
