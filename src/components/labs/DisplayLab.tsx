'use client';
import { lit } from '@/lib/curriculum/figures/display';
import type { Figure } from '@/lib/curriculum/types';
import { LAB } from '@/lib/i18n/labs';
import { fill } from '@/lib/i18n/types';
import { glyph } from '@/lib/runtime/font5x7';
import { live, useLive, useText } from '@/lib/workbench/state';
import { T } from '../ui/T';
import { useCanvas } from '../ui/useCanvas';

/** The sketch's own framebuffer, dot for dot. */
function Oled() {
  const text = useText();
  const n = useLive((l) => (l.on ? lit(l.hw) : 0));
  const ref = useCanvas((g, w, h, ink) => {
    g.fillStyle = ink('--oled-off'); g.fillRect(0, 0, w, h);
    const f = live.get().on ? live.get().hw.oled : null;
    if (!f?.on) return;
    const s = w / 128;
    g.fillStyle = ink('--oled-on');
    for (let x = 0; x < 128; x++) for (let y = 0; y < 64; y++) if (((f.px[(y >> 3) * 128 + x] >> (y & 7)) & 1) !== Number(f.invert)) g.fillRect(x * s, y * s, s * 0.92, s * 0.92);
  }, [live.sub]);
  return <figure className="screen oled"><canvas ref={ref} role="img" aria-label={text(fill(LAB.oledView, { n }))} /><figcaption>OLED SSD1306, 128 × 64</figcaption></figure>;
}
/** Sixteen by two cells of 5 × 8 dots, the way the glass really looks. */
function Lcd() {
  const text = useText();
  const rows = useLive((l) => (l.on && l.hw.lcd ? l.hw.lcd.rows.join(' / ') : ''));
  const ref = useCanvas((g, w, h, ink) => {
    const { on, hw } = live.get();
    const f = on ? hw.lcd : null;
    g.fillStyle = ink(f?.light ? '--lcd-lit' : '--lcd-off'); g.fillRect(0, 0, w, h);
    const s = w / (16 * 6 + 5), top = (h - 17 * s) / 2;
    for (let r = 0; r < 2; r++) for (let c = 0; c < 16; c++) {
      const bits = f ? glyph((f.rows[r] ?? '').charCodeAt(c) || 32) : null;
      for (let x = 0; x < 5; x++) for (let y = 0; y < 8; y++) {
        g.fillStyle = ink(bits && (bits[x] >> y) & 1 ? '--lcd-dot' : '--lcd-cell');
        g.fillRect((3 + c * 6 + x) * s, top + (r * 9 + y) * s, s * 0.88, s * 0.88);
      }
    }
  }, [live.sub]);
  return <figure className="screen lcd"><canvas ref={ref} role="img" aria-label={text(fill(LAB.lcdView, { t: rows || LAB.blank }))} /><figcaption>LCD 16 × 2</figcaption></figure>;
}
export function DisplayLab({ fig }: { fig: Figure }) {
  const idle = useLive((l) => !l.hw.oled && !l.hw.lcd);
  return <div className="screens" data-figure={fig.id}><Oled /><Lcd />{idle && <p className="quiet"><T t={LAB.screenIdle} /></p>}</div>;
}
