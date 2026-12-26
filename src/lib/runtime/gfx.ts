import { glyph } from './font5x7';
import { clamp } from './sig';

/** Lines, shapes and letters for every screen, the way Adafruit GFX draws them. A screen only says how one dot is coloured. */
export abstract class Gfx {
  protected x = 0;
  protected y = 0;
  private size = 1;
  private color = 1;
  private bg = -1;
  private wrap = 1;
  constructor(protected w: number, protected h: number) {}
  abstract drawPixel(x: number, y: number, c: number): void;
  width() { return this.w; }
  height() { return this.h; }
  setTextSize(s: number) { this.size = clamp(s | 0, 1, 8); }
  setTextColor(c: number, bg = -1) { this.color = c; this.bg = bg; }
  setTextWrap(on: number) { this.wrap = on; }
  setCursor(x: number, y: number) { this.x = x; this.y = y; }
  print(s: string) {
    const z = this.size;
    for (const ch of s) {
      if (ch === '\n') { this.x = 0; this.y += 8 * z; continue; }
      if (ch === '\r') continue;
      if (this.wrap && this.x + 6 * z > this.w) { this.x = 0; this.y += 8 * z; }
      const g = glyph(ch.charCodeAt(0));
      for (let c = 0; c < 6; c++) for (let r = 0; r < 8; r++) {
        const on = c < 5 && (g[c] >> r) & 1;
        if (on) this.fillRect(this.x + c * z, this.y + r * z, z, z, this.color);
        else if (this.bg >= 0) this.fillRect(this.x + c * z, this.y + r * z, z, z, this.bg);
      }
      this.x += 6 * z;
    }
  }
  println(s = '') { this.print(s + '\n'); }
  printf(s: string) { this.print(s); }
  drawLine(x0: number, y0: number, x1: number, y1: number, c: number) {
    x0 |= 0; y0 |= 0; x1 |= 0; y1 |= 0;
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let e = dx + dy;
    for (let n = 0; n < 4096; n++) {
      this.drawPixel(x0, y0, c);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * e;
      if (e2 >= dy) { e += dy; x0 += sx; }
      if (e2 <= dx) { e += dx; y0 += sy; }
    }
  }
  drawFastHLine(x: number, y: number, w: number, c: number) { this.fillRect(x, y, w, 1, c); }
  drawFastVLine(x: number, y: number, h: number, c: number) { this.fillRect(x, y, 1, h, c); }
  fillRect(x: number, y: number, w: number, h: number, c: number) {
    x |= 0; y |= 0; w |= 0; h |= 0;
    for (let j = Math.max(0, y); j < Math.min(this.h, y + h); j++) for (let i = Math.max(0, x); i < Math.min(this.w, x + w); i++) this.drawPixel(i, j, c);
  }
  drawRect(x: number, y: number, w: number, h: number, c: number) {
    this.fillRect(x, y, w, 1, c); this.fillRect(x, y + h - 1, w, 1, c); this.fillRect(x, y, 1, h, c); this.fillRect(x + w - 1, y, 1, h, c);
  }
  private round(r: number, each: (x: number, y: number) => void) {
    let x = 0, y = r | 0, d = 1 - y;
    while (x <= y) {
      each(x, y);
      if (x !== y) each(y, x);
      x++;
      if (d < 0) d += 2 * x + 1; else { y--; d += 2 * (x - y) + 1; }
    }
  }
  drawCircle(cx: number, cy: number, r: number, c: number) {
    cx |= 0; cy |= 0;
    const seen = new Set<number>();
    const put = (x: number, y: number) => { const k = y * 512 + x; if (!seen.has(k)) { seen.add(k); this.drawPixel(x, y, c); } };
    this.round(r, (x, y) => { put(cx + x, cy + y); put(cx - x, cy + y); put(cx + x, cy - y); put(cx - x, cy - y); });
  }
  fillCircle(cx: number, cy: number, r: number, c: number) {
    cx |= 0; cy |= 0; r |= 0;
    for (let y = -r; y <= r; y++) { const w = Math.floor(Math.sqrt(r * r + r * 0.6 - y * y)); this.fillRect(cx - w, cy + y, 2 * w + 1, 1, c); }
  }
  fillRoundRect(x: number, y: number, w: number, h: number, r: number, c: number) {
    r = Math.min(r | 0, w >> 1, h >> 1);
    for (let j = 0; j < h; j++) {
      const k = j < r ? r - j : j >= h - r ? j - (h - r - 1) : 0;
      const inset = k ? r - Math.floor(Math.sqrt(Math.max(0, r * r - (k - 0.5) ** 2))) : 0;
      this.fillRect(x + inset, y + j, w - 2 * inset, 1, c);
    }
  }
  drawRoundRect(x: number, y: number, w: number, h: number, r: number, c: number) {
    r = Math.min(r | 0, w >> 1, h >> 1);
    this.fillRect(x + r, y, w - 2 * r, 1, c); this.fillRect(x + r, y + h - 1, w - 2 * r, 1, c);
    this.fillRect(x, y + r, 1, h - 2 * r, c); this.fillRect(x + w - 1, y + r, 1, h - 2 * r, c);
    this.round(r, (a, b) => {
      this.drawPixel(x + w - r - 1 + a, y + h - r - 1 + b, c); this.drawPixel(x + r - a, y + h - r - 1 + b, c);
      this.drawPixel(x + w - r - 1 + a, y + r - b, c); this.drawPixel(x + r - a, y + r - b, c);
    });
  }
  drawTriangle(a: number, b: number, d: number, e: number, g: number, h: number, c: number) { this.drawLine(a, b, d, e, c); this.drawLine(d, e, g, h, c); this.drawLine(g, h, a, b, c); }
  fillTriangle(x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, c: number) {
    const cross = (ax: number, ay: number, bx: number, by: number, px: number, py: number) => (bx - ax) * (py - ay) - (by - ay) * (px - ax);
    const [xa, xb] = [Math.max(0, Math.min(x0, x1, x2)), Math.min(this.w - 1, Math.max(x0, x1, x2))];
    const [ya, yb] = [Math.max(0, Math.min(y0, y1, y2)), Math.min(this.h - 1, Math.max(y0, y1, y2))];
    for (let y = ya | 0; y <= yb; y++) for (let x = xa | 0; x <= xb; x++) {
      const p = cross(x0, y0, x1, y1, x, y), q = cross(x1, y1, x2, y2, x, y), r = cross(x2, y2, x0, y0, x, y);
      if ((p >= 0 && q >= 0 && r >= 0) || (p <= 0 && q <= 0 && r <= 0)) this.drawPixel(x, y, c);
    }
  }
}
