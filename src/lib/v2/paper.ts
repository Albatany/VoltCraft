import owlPic from '@/assets/og/owl.png';
import clubPic from '@/assets/og/ukm.png';
import unjaPic from '@/assets/og/unja.png';
import { DEVICES, metaOf } from '../curriculum/meta';
import { strokes } from '@/components/ui/Icon';
import { fill, type Lang } from '../i18n/types';
import { CLUB, NAME, SITE, UNIVERSITY } from '../site';
import { MARKS } from './marks';
import { ring } from './ring';
import { V2 } from './text';
import { TOPICS } from './topics';

const P = V2.paper;
/** Pixels of the two shapes: a sheet of A4 on its side, and a story for a phone. */
export const SIZE = { wide: [2400, 1697], tall: [1350, 2400] } as const;
export type Shape = keyof typeof SIZE;
export interface Sheet { name: string; passed: readonly boolean[]; devices: number; /** One entry for every badge. */ solved: readonly boolean[]; date: Date; lang: Lang }
const C = { paper: '#123252', deep: '#0d2640', ink: '#f2f6f4', soft: '#b3cbdb', line: '#7fa9c6', grid: 'rgb(160 200 226 / .11)', grid2: 'rgb(160 200 226 / .22)', stamp: '#ff9d86', plate: '#fdfcf8' };
export const STAMP = C.stamp;
/** Where the stamp goes and how large it is, as shares of the width and height, so the page can draw it in over the picture. */
export const SEAL = { wide: { x: 352 / 2400, y: 1424 / 1697, r: 148 / 2400, turn: -9 }, tall: { x: 1090 / 1350, y: 2050 / 2400, r: 138 / 1350, turn: -9 } } as const;

const load = (src: string) => new Promise<HTMLImageElement | null>((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });
let pics: Promise<(HTMLImageElement | null)[]> | null = null;
const day = (d: Date, lang: Lang) => d.toLocaleDateString(lang === 'id' ? 'id-ID' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
/** What a name may contain: letters of any language, and nothing that would break the line. */
export const tidyName = (s: string) => s.replace(/[\u0000-\u001f\u007f\u200b-\u200f\u2028-\u202e]/g, '').replace(/\s+/g, ' ').slice(0, 40);

/** Draws the certificate. `scale` keeps the preview small, and the stamp is left out while the page draws it in by itself. */
export async function draw(canvas: HTMLCanvasElement, shape: Shape, s: Sheet, o: { scale?: number; stamp: boolean; sample: boolean }): Promise<void> {
  const [W, H] = SIZE[shape], k = o.scale ?? 1, tall = shape === 'tall', { lang } = s;
  const face = getComputedStyle(document.body).fontFamily;
  await Promise.all([500, 650, 850].map((w) => document.fonts.load(`${w} 40px ${face}`).catch(() => [])));
  const [owl, club, unja] = await (pics ??= Promise.all([owlPic.src, clubPic.src, unjaPic.src].map(load)));
  canvas.width = Math.round(W * k); canvas.height = Math.round(H * k);
  const g = canvas.getContext('2d')!;
  g.scale(k, k);
  const write = (t: string, x: number, y: number, size: number, weight = 500, color = C.ink, align: CanvasTextAlign = 'left', wide = Infinity) => { g.font = `${weight} ${size}px ${face}`; const w = g.measureText(t).width; if (w > wide) g.font = `${weight} ${Math.floor((size * wide) / w)}px ${face}`; g.fillStyle = color; g.textAlign = align; g.fillText(t, x, y); };
  const para = (t: string, x: number, y: number, size: number, gap: number, wide: number, color = C.soft) => { g.font = `500 ${size}px ${face}`; let row = '', at = y; for (const w of t.split(' ')) { const next = row ? `${row} ${w}` : w; if (g.measureText(next).width > wide && row) { write(row, x, at, size, 500, color); at += gap; row = w; } else row = next; } write(row, x, at, size, 500, color); return at; };
  const stroke = (d: string, x: number, y: number, width: number, color = C.line) => { g.save(); g.translate(x, y); g.strokeStyle = color; g.lineWidth = width; g.lineCap = 'round'; g.lineJoin = 'round'; g.stroke(new Path2D(d)); g.restore(); };

  // Blueprint paper with its two grids, darker towards the edges.
  const glow = g.createRadialGradient(W / 2, H * 0.42, 0, W / 2, H / 2, Math.hypot(W, H) / 2);
  glow.addColorStop(0, '#17406a'); glow.addColorStop(0.6, C.paper); glow.addColorStop(1, C.deep);
  g.fillStyle = glow; g.fillRect(0, 0, W, H);
  for (const [step, color] of [[24, C.grid], [120, C.grid2]] as const) { g.strokeStyle = color; g.lineWidth = 1.4; g.beginPath(); for (let x = step; x < W; x += step) { g.moveTo(x, 0); g.lineTo(x, H); } for (let y = step; y < H; y += step) { g.moveTo(0, y); g.lineTo(W, y); } g.stroke(); }
  // The frame of a drawing, with its zones.
  g.strokeStyle = C.ink; g.lineWidth = 4; g.strokeRect(44, 44, W - 88, H - 88); g.lineWidth = 1.8; g.strokeRect(84, 84, W - 168, H - 168);
  const across = tall ? 4 : 8, down = tall ? 8 : 6;
  g.lineWidth = 1.8; g.beginPath();
  for (let i = 1; i < across; i++) { const x = 84 + ((W - 168) * i) / across; g.moveTo(x, 44); g.lineTo(x, 84); g.moveTo(x, H - 84); g.lineTo(x, H - 44); }
  for (let i = 1; i < down; i++) { const y = 84 + ((H - 168) * i) / down; g.moveTo(44, y); g.lineTo(84, y); g.moveTo(W - 84, y); g.lineTo(W - 44, y); }
  g.stroke();
  for (let i = 0; i < across; i++) for (const y of [73, H - 55]) write(String(i + 1), 84 + ((W - 168) * (i + 0.5)) / across, y, 21, 650, C.soft, 'center');
  for (let i = 0; i < down; i++) for (const x of [64, W - 64]) write('ABCDEFGH'[i], x, 84 + ((H - 168) * (i + 0.5)) / down + 8, 21, 650, C.soft, 'center');

  // Who stands behind it.
  const plate = (pic: HTMLImageElement | null, x: number, y: number, r: number, inner = 0.94) => { g.fillStyle = C.plate; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); if (pic) { const q = (r * 2 * inner) / Math.max(pic.width, pic.height); g.drawImage(pic, x - (pic.width * q) / 2, y - (pic.height * q) / 2, pic.width * q, pic.height * q); } stroke(ring(r + 9, Math.round(x), 0.008), x, y, 2.6); };
  const L0 = tall ? 130 : 140;
  if (owl) g.drawImage(owl, L0 - 10, 122, 176, 176);
  write(NAME, L0 + 190, 208, 54, 850, C.ink, 'left', tall ? 530 : 800); write(P.lab[lang], L0 + 190, 256, 28, 500, C.soft, 'left', tall ? 530 : 800);
  const R0 = tall ? 82 : 92;
  plate(club, W - (tall ? 388 : 450), 214, R0); plate(unja, W - (tall ? 192 : 226), 214, R0, 0.8);
  if (!tall) { write(CLUB, W - 570, 205, 32, 750, C.ink, 'right'); write(UNIVERSITY, W - 570, 247, 28, 500, C.soft, 'right'); } else write(`${CLUB}, ${UNIVERSITY}`, L0, 372, 30, 650, C.soft);

  // For whom, and for what.
  const wide = tall ? W - 2 * L0 : 1130, top = tall ? 500 : 450;
  write(P.title[lang], L0, top, tall ? 104 : 116, 850, C.ink, 'left', wide);
  write(P.given[lang], L0, top + 84, 35, 500, C.soft);
  write(s.name || P.someone[lang], L0, top + 206, 96, 850, s.name ? C.ink : C.line, 'left', wide);
  stroke(`M0 0C${wide * 0.2} -9 ${wide * 0.34} 8 ${wide * 0.52} 1S${wide * 0.84} -7 ${wide} 2`, L0, top + 242, 4.5, C.ink);
  const end = para(P.because[lang], L0, top + 318, 34, 50, wide);

  // Seven pads on one trace.
  const X = tall ? L0 + 26 : 1480, Y = tall ? end + 116 : 448, gap = tall ? 98 : 113, n = s.passed.filter(Boolean).length;
  write(P.parts[lang], tall ? L0 : X - 28, Y - (tall ? 42 : 20), 34, 850);
  g.strokeStyle = C.line; g.lineWidth = 7; g.lineJoin = 'round'; g.beginPath(); g.moveTo(X, Y + 58);
  for (let i = 1; i < TOPICS.length; i++) { const y = Y + 58 + i * gap, dx = i % 2 ? 22 : 0, px = (i - 1) % 2 ? 22 : 0; g.lineTo(X + px, y - gap + 34); g.lineTo(X + dx, y - 34); g.lineTo(X + dx, y); }
  g.stroke();
  TOPICS.forEach((t, i) => {
    const y = Y + 58 + i * gap, x = X + (i % 2 ? 22 : 0), on = s.passed[i];
    g.fillStyle = on ? C.ink : C.paper; g.beginPath(); g.arc(x, y, 27, 0, Math.PI * 2); g.fill(); stroke(ring(27, i + 11, 0.02), x, y, 4, on ? C.ink : C.line);
    if (on) stroke('M-11 1 -3 9 12 -8', x, y, 6, C.paper); else write(String(i + 1), x, y + 9, 25, 700, C.soft, 'center');
    write(t.name[lang], X + 76, y - 2, 36, 750, on ? C.ink : C.soft); write(t.figs.map((f) => metaOf(f).name[lang].replace(/ (Motor Driver|Stepper Driver|DevKit.*|Servo Board|IMU)$/, '')).join(', '), X + 76, y + 33, 24, 500, C.soft, 'left', (tall ? W - L0 : W - 130) - X - 76);
  });

  // The badges of the puzzles, in ink once they are earned.
  const by0 = tall ? 1772 : end + 128, br = tall ? 42 : 41;
  write(P.badges[lang], L0, by0, tall ? 30 : 31, 800);
  MARKS.forEach(([, sign], i) => {
    const x = L0 + br + 2 + i * ((wide - 2 * br - 4) / (MARKS.length - 1)), y = by0 + br + 26, on = s.solved[i];
    if (on) { g.fillStyle = 'rgb(242 246 244 / .14)'; g.beginPath(); g.arc(x, y, br, 0, Math.PI * 2); g.fill(); }
    g.save(); g.globalAlpha = on ? 1 : 0.55; if (!on) g.setLineDash([7, 8]); stroke(ring(br, i + 3, 0.02), x, y, on ? 3.6 : 2.4, on ? C.ink : C.line); g.setLineDash([]);
    const q = (br * 1.02) / 24; g.translate(x - 12 * q, y - 12 * q); g.scale(q, q); g.strokeStyle = on ? C.ink : C.line; g.lineWidth = 1.8; g.lineCap = g.lineJoin = 'round'; g.stroke(new Path2D(strokes(sign))); g.restore();
  });

  // The block every drawing has in its corner.
  const cells: [string, string][] = [[P.date[lang], day(s.date, lang)], [P.finished[lang], fill(P.of, { n, all: TOPICS.length })[lang]], [P.ran[lang], fill(P.of, { n: s.devices, all: DEVICES.length })[lang]], [P.puzzles[lang], fill(P.of, { n: s.solved.filter(Boolean).length, all: s.solved.length })[lang]]];
  const bx = tall ? L0 : 620, bw = (tall ? 760 : W - 130) - (tall ? 0 : bx), by = tall ? 1932 : 1388, cw = tall ? bw / 2 : bw / 4, ch = tall ? 120 : 118;
  g.strokeStyle = C.line; g.lineWidth = 2.4; g.strokeRect(bx, by, bw, tall ? ch * 2 : ch); g.beginPath();
  if (tall) { g.moveTo(bx + cw, by); g.lineTo(bx + cw, by + ch * 2); g.moveTo(bx, by + ch); g.lineTo(bx + bw, by + ch); } else for (let i = 1; i < 4; i++) { g.moveTo(bx + cw * i, by); g.lineTo(bx + cw * i, by + ch); }
  g.stroke();
  cells.forEach(([a, b], i) => { const x = bx + 24 + (tall ? i % 2 : i) * cw, y = by + (tall ? Math.floor(i / 2) * ch : 0); write(a, x, y + 42, 24, 500, C.soft, 'left', cw - 44); write(b, x, y + 84, 33, 750, C.ink, 'left', cw - 44); });
  write(P.small[lang], tall ? L0 : bx, by + (tall ? ch * 2 : ch) + 50, 23, 500, C.soft, 'left', tall ? W - 2 * L0 : bw); write(new URL(SITE).host, tall ? L0 : bx, by + (tall ? ch * 2 : ch) + 84, 25, 700, C.ink);

  if (o.stamp) stamp(g, shape, s, face);
  if (o.sample) { g.save(); g.translate(W / 2, H / 2); g.rotate(-0.42); g.globalAlpha = 0.13; write(P.sample[lang], 0, 90, tall ? 260 : 380, 900, C.ink, 'center'); g.restore(); }
}
/** Two rings, letters that run around between them, and the score in the middle. */
function stamp(g: CanvasRenderingContext2D, shape: Shape, s: Sheet, face: string) {
  const [W, H] = SIZE[shape], at = SEAL[shape], r = at.r * W, n = s.passed.filter(Boolean).length;
  g.save(); g.translate(at.x * W, at.y * H); g.rotate((at.turn * Math.PI) / 180); g.globalAlpha = 0.94;
  g.strokeStyle = g.fillStyle = C.stamp; g.lineCap = 'round'; g.textAlign = 'center';
  for (const [q, w, seed] of [[1, 8, 5], [0.9, 2.6, 6], [0.62, 3.6, 7]] as const) { g.lineWidth = w; g.stroke(new Path2D(ring(r * q, seed, 0.009))); }
  const around = (t: string, from: number, size: number, flip: boolean) => {
    g.font = `800 ${size}px ${face}`;
    const q = r * 0.76, all = [...t], wide = all.map((c) => g.measureText(c).width + size * 0.09), total = wide.reduce((a, b) => a + b, 0) / q;
    let a = from - (flip ? -1 : 1) * (total / 2);
    all.forEach((c, i) => { const half = wide[i] / q / 2; a += flip ? -half : half; g.save(); g.rotate(a + (flip ? Math.PI : 0)); g.fillText(c, 0, (flip ? 1 : -1) * q + size * 0.35); g.restore(); a += flip ? -half : half; });
  };
  around(CLUB.toUpperCase(), 0, r * 0.155, false); around(UNIVERSITY.toUpperCase(), Math.PI, r * 0.155, true);
  g.font = `900 ${r * 0.5}px ${face}`; g.fillText(`${n}/${TOPICS.length}`, 0, r * 0.1); g.font = `750 ${r * 0.15}px ${face}`; g.fillText(P.stamp[s.lang], 0, r * 0.34);
  g.restore();
}
export async function file(shape: Shape, s: Sheet): Promise<File> {
  const c = document.createElement('canvas');
  await draw(c, shape, s, { stamp: true, sample: false });
  const blob = await new Promise<Blob>((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('blob'))), 'image/png'));
  return new File([blob], `voltcraft-${s.lang === 'id' ? 'sertifikat' : 'certificate'}${shape === 'tall' ? '-story' : ''}.png`, { type: 'image/png' });
}
