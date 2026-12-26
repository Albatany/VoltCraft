import { GLYPHS } from '@/lib/runtime/font5x7';
import type { Pen } from '@/lib/render/pen';
import type { P2 } from '@/lib/render/ink';
import { card, jumperCap, panel, pins, soic, trimpot, usbSmall } from '@/lib/render/parts';
import type { BoardDef, LiveView } from '@/lib/render/scene';
import { chips, frame, ink, lamp, row } from './util';

const LCD = { x: 6, y: 4, w: 80, d: 36, z: 5 } as const;
const OLED = { x: 10, y: 45, w: 27, d: 27, z: 5 } as const;
/** Lit pixels as one path: each run of neighbours becomes a single quad. */
function runs(g: Pen, on: (c: number, r: number) => boolean, cols: number, rows: number, box: readonly [number, number, number, number], z: number, paint: string) {
  const [x, y, w, d] = box, px = w / cols, py = d / rows;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    if (!on(c, r)) continue;
    const from = c;
    while (c < cols && on(c, r)) c++;
    const q = (a: number, b: number): P2 => g.p(x + a * px, y + b * py, z);
    g.poly([q(from, r + 0.04), q(c - 0.06, r + 0.04), q(c - 0.06, r + 0.96), q(from, r + 0.96)], { fill: paint });
  }
}
const lcdKey = (s: LiveView) => (s.on && s.hw.lcd ? `${s.hw.lcd.light}${s.hw.lcd.rows.join('|')}` : String(s.on));
let shown: Uint8Array | null = null;
let stamp = 0;
/** Changes only when the frame does, without hashing 1 KB on every tick. */
const oledKey = (s: LiveView) => {
  const f = s.on ? (s.hw.oled?.on ? s.hw.oled.px : null) : null;
  if (f !== shown && !(f && shown && f.length === shown.length && f.every((b, i) => b === shown![i]))) stamp++;
  shown = f;
  return stamp;
};
const lcdBody = (g: Pen) => {
  pins(g, LCD.x + 8, LCD.y + 2, 16, 'x', { h: LCD.z, body: LCD.z });
  card(g, LCD.x, LCD.y, LCD.z, LCD.w, LCD.d);
};

export const display: BoardDef = {
  L: 92, W: 76, rot: 1, scale: 5.9, radius: 2.4,
  holes: [[3.4, 72.6], [88.6, 72.6], [88.6, 43]],
  pads: [...row(16.8, 47, 4), ...row(48, 71, 8)],
  traces: [[[16.8, 47], [20, 44], [44, 44], [52, 52]], [[19.3, 47], [22, 45], [42, 45], [51, 54]], [[60, 52], [64, 46], [64, 42]], [[63, 52], [67, 46], [67, 42]], [[53, 71], [53, 64], [57, 60]], [[55.6, 71], [55.6, 65], [59, 61]], [[6, 58], [8, 58], [8, 66], [44, 74], [48, 72]]],
  silk: (g) => {
    const t = ink(g);
    ['GND', 'VCC', 'SCL', 'SDA', 'INT', 'A0', 'A1', 'A2'].forEach((s, i) => t(48 + i * 2.54, 68.6, s, 1.05)); frame(g, 44, 43.4, 42, 22); t(76.4, 61.4, 'CONTRAST', 1.3); t(47, 47, 'I2C BACKPACK 0x27', 1.5, 'start'); t(40, 60, 'SSD1306 0x3C', 1.4, 'middle', 1); t(56.4, 62.6, 'PULL-UPS', 1.2);
  },
  plug: { at: [-1.2, 58, 1.7], dir: [-1, 0], kind: 'small' },
  parts: {
    usb: { at: [-1.2, 53.6, 7.3, 8.9, 3.2], lift: 'smd', draw: (g) => usbSmall(g, -1.2, 58) },
    exp: { at: [50, 50.4, 11, 8.2, 2.6], lift: 'smd', draw: (g) => soic(g, 55.5, 54.5, 16, 1.27, 10.2, 5.6, 'PCF8574T', { h: 1.9, size: 1.5 }) },
    pull: chips([[50, 62, 'y', 'r', '472'], [52.4, 62, 'y', 'r', '472']]),
    cs: chips([[65, 51, 'y', 'c'], [65, 55, 'y', 'c']]),
    q1: chips([[69, 51, 'x', 'r', '102']]),
    ledP: lamp(69, 56),
    adr: chips([[63, 62, 'y', 'r'], [65.4, 62, 'y', 'r'], [67.8, 62, 'y', 'r']]),
    trim: { at: [73, 50, 6.5, 6.5, 4.8], joints: [[74, 57.6], [78.6, 57.6]], draw: (g) => trimpot(g, 76.2, 53.2) },
    jbl: { at: [82, 48.7, 2.6, 5.1, 8.5], lift: 'top', joints: [[82, 55], [84.6, 55]], draw: (g) => { pins(g, 83.3, 50, 2, 'y'); jumperCap(g, 83.3, 50, 'y'); } },
    hdr: { at: [46.7, 69.7, 20.3, 2.6, 8.5], lift: 'top', joints: row(48, 73.2, 8), draw: (g) => pins(g, 48, 71, 8, 'x') },
    oled: {
      at: [OLED.x, OLED.y, OLED.w, OLED.d, 7.4], lift: 'top', joints: row(16.8, 73.2, 4),
      draw: (g) => oledDraw(g, null), live: { key: oledKey, draw: (g, s) => oledDraw(g, s) },
    },
    lcd: { at: [LCD.x, LCD.y, LCD.w, LCD.d, 14], lift: 'top', joints: row(16, 41.6, 16), draw: (g) => lcdDraw(g, null), live: { key: lcdKey, draw: (g, s) => lcdDraw(g, s) } },
  },
};
function oledDraw(g: Pen, s: LiveView | null) {
  pins(g, OLED.x + 9.7, OLED.y + 2, 4, 'x', { h: OLED.z, body: OLED.z });
  card(g, OLED.x, OLED.y, OLED.z, OLED.w, OLED.d, 'blue');
  for (let i = 0; i < 4; i++) g.disc(OLED.x + 9.7 + i * 2.54, OLED.y + 2, OLED.z + 1.4, 0.8, { fill: 'pad', stroke: 'ink', w: 0.7 }, 8);
  panel(g, OLED.x + 0.3, OLED.y + 5, OLED.z + 1.4, 26.4, 18, 1, 1.6, 'black', '#05080c');
  const o = s?.on ? s.hw.oled : null;
  if (!o?.on) return;
  runs(g, (c, r) => c < 128 && Boolean((o.px[(r >> 3) * 128 + c] >> (r & 7)) & 1) !== o.invert, 128, 64, [OLED.x + 2.6, OLED.y + 7.4, 21.8, 11.8], OLED.z + 2.4, '#bfe9ff');
}
function lcdDraw(g: Pen, s: LiveView | null) {
  lcdBody(g);
  const z = LCD.z + 1.4;
  g.box(LCD.x + 4.5, LCD.y + 6, z, 71, 24, 7, 'black', { hatch: 6 });
  const f = s?.on ? s.hw.lcd : null;
  const lit = Boolean(f?.light);
  const sx = LCD.x + 9, sy = LCD.y + 11, sw = 62, sd = 14;
  g.flat([[sx, sy], [sx + sw, sy], [sx + sw, sy + sd], [sx, sy + sd]], z + 7, { fill: lit ? '#3f78d6' : '#26406b', stroke: 'ink', w: 1.2 });
  const cw = 58 / 16, ch = 5.6;
  for (let r = 0; r < 2; r++) for (let c = 0; c < 16; c++) {
    const x = sx + 2 + c * cw, y = sy + 1 + r * (ch + 0.9);
    g.flat([[x, y], [x + cw - 0.5, y], [x + cw - 0.5, y + ch], [x, y + ch]], z + 7, { fill: lit ? '#5a90e6' : '#2c4a7a' });
    const k = f?.rows[r]?.charCodeAt(c) ?? 32;
    if (k > 32) runs(g, (a, b) => Boolean((GLYPHS[Math.max(0, Math.min(GLYPHS.length / 5 - 1, k - 32)) * 5 + a] >> b) & 1), 5, 7, [x + 0.2, y + 0.3, cw - 0.9, ch - 0.6], z + 7, lit ? '#ffffff' : '#9fb6dc');
  }
}
