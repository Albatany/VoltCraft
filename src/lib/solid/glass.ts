import { glyph } from '../runtime/font5x7';
import type { Hw } from '../runtime/hw';
import type { Glass } from '../sandbox/shapes';
import type { Screen } from './view';

/** Pictures for the displays on the table. Each one is painted again only when its content changes. */
interface Pane { c: HTMLCanvasElement; key: string; rev: number }
const panes = new Map<string, Pane>();
let revs = 0;

function pane(id: string, w: number, h: number, key: string, paint: (g: CanvasRenderingContext2D) => void): Pane {
  let p = panes.get(id);
  if (!p) panes.set(id, (p = { c: document.createElement('canvas'), key: '', rev: 0 }));
  if (p.key !== key) {
    if (p.c.width !== w || p.c.height !== h) { p.c.width = w; p.c.height = h; }
    const g = p.c.getContext('2d')!;
    g.clearRect(0, 0, w, h);
    paint(g);
    p.key = key; p.rev = ++revs;
  }
  return p;
}
/** Seven bars of one digit inside a cell, slanted like the real thing. */
function digit(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, bits: number, on: string, off: string) {
  const t = w * 0.16, m = h / 2, s = (px: number, py: number) => [x + px + (h - py) * 0.09, y + py] as const;
  const bar = (k: number, pts: readonly (readonly [number, number])[]) => { g.fillStyle = (bits >> k) & 1 ? on : off; g.beginPath(); pts.forEach(([a, b], i) => { const [u, v] = s(a, b); if (i) g.lineTo(u, v); else g.moveTo(u, v); }); g.fill(); };
  const flat = (k: number, py: number) => bar(k, [[t * 0.7, py], [t * 1.2, py - t / 2], [w - t * 1.2, py - t / 2], [w - t * 0.7, py], [w - t * 1.2, py + t / 2], [t * 1.2, py + t / 2]]);
  const tall = (k: number, px: number, a: number, b: number) => bar(k, [[px, a + t * 0.2], [px + t / 2, a + t * 0.7], [px + t / 2, b - t * 0.7], [px, b - t * 0.2], [px - t / 2, b - t * 0.7], [px - t / 2, a + t * 0.7]]);
  flat(0, t / 2); tall(1, w - t / 2, t / 2, m); tall(2, w - t / 2, m, h - t / 2); flat(3, h - t / 2); tall(4, t / 2, m, h - t / 2); tall(5, t / 2, t / 2, m); flat(6, m);
}
export interface Shown { oled?: Hw['oled']; tft?: Hw['tft']; lcd?: Hw['lcd']; digits?: readonly number[]; dots?: readonly number[]; on: boolean }
/** The screens of one part, ready for the graphics card. */
export function screensOf(id: string, glass: readonly Glass[], s: Shown): Screen[] {
  return glass.map((q, i) => {
    const key = `${id}.${i}`;
    let p: Pane;
    if (q.of === 'oled') {
      const f = s.oled?.on ? s.oled : null;
      let sum = f ? (f.invert ? 1 : 2) : 0;
      if (f) for (let k = 0; k < f.px.length; k++) sum = (Math.imul(sum, 31) + f.px[k]) | 0;
      p = pane(key, 256, 128, String(sum), (g) => {
        g.fillStyle = '#05080c'; g.fillRect(0, 0, 256, 128);
        if (!f) return;
        g.fillStyle = '#bfe9ff';
        for (let y = 0; y < 64; y++) for (let x = 0; x < 128; x++) if (Boolean((f.px[(y >> 3) * 128 + x] >> (y & 7)) & 1) !== f.invert) g.fillRect(x * 2, y * 2, 2, 2);
      });
    } else if (q.of === 'lcd') {
      const f = s.lcd, lit = s.on && f?.light === true;
      const [cols, lines] = [q.w / 6, q.h / 9], [w, h] = [16 + cols * 31, 8 + lines * 58];
      p = pane(key, w, h, `${lit}${s.on ? f?.rows.join('|') : ''}`, (g) => {
        g.fillStyle = lit ? '#3f78d6' : '#26406b'; g.fillRect(0, 0, w, h);
        for (let r = 0; r < lines; r++) for (let c = 0; c < cols; c++) {
          const x = 8 + c * 31, y = 6 + r * 58, k = s.on ? (f?.rows[r]?.charCodeAt(c) ?? 32) : 32, dots = k > 32 ? glyph(k) : null;
          for (let a = 0; a < 5; a++) for (let b = 0; b < 8; b++) { g.fillStyle = dots && (dots[a] >> b) & 1 ? (lit ? '#ffffff' : '#9fb6dc') : lit ? '#4f87dd' : '#2a4877'; g.fillRect(x + a * 5.2, y + b * 6.5, 4.6, 5.8); }
        }
      });
    } else if (q.of === 'tft') {
      const f = s.tft;
      p = pane(key, q.w, q.h, f ? `${f.key} ${f.rev}` : 'dark', (g) => {
        if (!f) { g.fillStyle = s.on ? '#20242b' : '#0b0d10'; g.fillRect(0, 0, q.w, q.h); return; }
        const pic = g.createImageData(q.w, q.h);
        for (let k = 0; k < f.px.length; k++) { const c = f.px[k]; pic.data[k * 4] = ((c >> 11) * 255) / 31; pic.data[k * 4 + 1] = (((c >> 5) & 63) * 255) / 63; pic.data[k * 4 + 2] = ((c & 31) * 255) / 31; pic.data[k * 4 + 3] = 255; }
        g.putImageData(pic, 0, 0);
      });
    } else if (q.of === 'digits') {
      const list = s.digits ?? [];
      p = pane(key, 90 * q.w, 150, list.join(), (g) => {
        g.fillStyle = '#17191d'; g.fillRect(0, 0, 90 * q.w, 150);
        for (let k = 0; k < q.w; k++) {
          const b = list[k] ?? 0, x = 90 * k + 14;
          digit(g, x, 18, 50, 112, b, '#ff4a36', '#2c1c1d');
          // On the clock display the point of the second digit is the colon.
          g.fillStyle = b & 0x80 ? '#ff4a36' : '#2c1c1d';
          if (q.w === 1) { g.beginPath(); g.arc(x + 66, 126, 7, 0, 7); g.fill(); } else if (k === 1) for (const y of [54, 96]) { g.beginPath(); g.arc(x + 70, y, 6.5, 0, 7); g.fill(); }
        }
      });
    } else {
      const rows = s.dots ?? [];
      p = pane(key, 256, 256, rows.join(), (g) => {
        g.fillStyle = '#17191d'; g.fillRect(0, 0, 256, 256);
        for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) { const on = ((rows[r] ?? 0) >> (7 - c)) & 1; g.fillStyle = on ? '#ff4a36' : '#3a2022'; g.beginPath(); g.arc(16 + c * 32, 16 + r * 32, on ? 13.5 : 12, 0, 7); g.fill(); }
      });
    }
    return { id: key, at: q.at, across: q.across, down: q.down, pic: p.c, rev: p.rev };
  });
}
export const dropGlass = (id: string) => { for (const k of panes.keys()) if (k.startsWith(`${id}.`)) panes.delete(k); };
