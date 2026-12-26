import { uno } from '../curriculum/boards/uno';
import { linePath, type P2 } from './ink';
import { inkMarks, type Mark } from './iso';
import { paintHex } from './palette';
import { buildScene } from './scene';
import { defsMarkup } from './svg';

export const POSTER = { width: 1200, height: 630 };
export const BLUE = { paper: '#0f2b40', grid: '#1d4159', line: '#f3ead6', soft: '#b9cdd6', amber: '#ffc44d', ink: '#17202a', white: '#ffffff' };
/** Parts hanging above their place, in drawing units, so the poster shows a build in progress. */
const HANG: Readonly<Record<string, number>> = { usb: 74, jack: 0, hDig2: 96, hDig1: 96, mcu: 176, hAna: 62, hPow: 62, reset: 60 };

/** One-line drafting letters on a grid of 4 by 6, written as pen paths of `xy` pairs. */
export const PEN: Readonly<Record<string, string>> = {
  A: '062046 1434', B: '06003041423303 3344453606', C: '4130100105163645', D: '06002042442606', E: '40000646 0333', F: '400006 0333', G: '41301001051636454323', H: '0006 4046 0343', I: '0006', J: '4045361605',
  K: '0006 400346', L: '000646', M: '0600234046', N: '06004640', O: '103041453616050110', P: '06003041423303', Q: '103041453616050110 3446', R: '06003041423303 2346', S: '413010010213334445361605', T: '0040 2026',
  U: '000516364540', V: '002640', W: '0016233640', X: '0046 4006', Y: '002340 2326', Z: '00400646', 0: '103041453616050110', 1: '112026', 2: '01103041420646', 3: '004023334445361605', 4: '36300444',
  5: '400003334445361605', 6: '30100105163645443303', 7: '004016', 8: '13020110304142331304051636454433', 9: '43130201103041453616', '-': '1333', '.': '0606', '/': '0640', '+': '1333 2224', '~': '0312233443', '(': '10010516', ')': '00111506',
};
/** Silkscreen lettering as pen strokes. The image renderer has no fonts inside an SVG. */
function letters(s: string, size: number, anchor: 'start' | 'middle' | 'end'): string {
  const [w, h] = [size * 0.115, size * 0.118];
  let x = 0;
  let d = '';
  for (const c of s.toUpperCase()) {
    const pen = (PEN[c] ?? '').split(' ').filter((q) => q.length > 2).map((q) => q.match(/../g)!.map(([px, py]) => [Number(px), Number(py)]));
    for (const q of pen) d += q.map(([px, py], i) => `${i ? 'L' : 'M'}${(x + px * w).toFixed(2)} ${((py - 6) * h).toFixed(2)}`).join('');
    x += (pen.length ? Math.max(...pen.flat().map((q) => q[0])) + 1.5 : 2.6) * w;
  }
  const shift = anchor === 'middle' ? -x / 2 : anchor === 'end' ? -x : 0;
  return `<path transform="translate(${shift.toFixed(2)} 0)" d="${d}"/>`;
}
function draw(marks: readonly Mark[], k: number): string {
  const c = (p: string) => paintHex(p, 'light', 'blue');
  return inkMarks(marks, k).map((m) => {
    if ('g' in m) return `<g transform="matrix(${m.m.map((n) => n.toFixed(3)).join(' ')})" stroke="${c(m.fill)}" stroke-width="${(m.size * 0.105).toFixed(2)}" fill="none">${letters(m.s, m.size, m.anchor)}</g>`;
    const fill = m.fill ? (m.fill.startsWith('url') ? m.fill : c(m.fill)) : 'none';
    return `<path d="${m.d}" fill="${fill}"${m.stroke ? ` stroke="${c(m.stroke)}" stroke-width="${m.w ?? 1}"` : ''}${m.o !== undefined ? ` opacity="${m.o}"` : ''}${m.dash ? ` stroke-dasharray="${m.dash}"` : ''}/>`;
  }).join('');
}

/** A blueprint sheet with an Arduino Uno being put together, drawn by the engine of the workbench. */
export function poster(): string {
  const { width: W, height: H } = POSTER;
  const k = 0.8;
  const s = buildScene(uno);
  const [vx, vy, vw, vh] = s.view;
  const still = s.parts.filter((p) => !HANG[p.id]);
  const up = s.parts.filter((p) => HANG[p.id]);
  const drop = up.map((p) => {
    const xs = p.ghost.map((q) => q[0]);
    const ends = [xs.indexOf(Math.min(...xs)), xs.indexOf(Math.max(...xs))].map((i) => p.ghost[i]);
    return ends.map(([x, y]) => `M${x.toFixed(1)} ${y.toFixed(1)}V${(y - HANG[p.id]).toFixed(1)}`).join('');
  }).join('');
  let grid = '';
  for (let x = 0; x <= W; x += 15) grid += `<path d="M${x} 0V${H}" stroke-width="${x % 75 ? 0.6 : 1.5}"/>`;
  for (let y = 0; y <= H; y += 15) grid += `<path d="M0 ${y}H${W}" stroke-width="${y % 75 ? 0.6 : 1.5}"/>`;
  const box = (i: number): P2[] => [[i, i], [W - i, i], [W - i, H - i], [i, H - i]];
  const size = Math.min(640 / vw, 480 / vh);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><defs>${defsMarkup('light')}</defs>`
    + `<rect width="${W}" height="${H}" fill="${BLUE.paper}"/><g stroke="${BLUE.grid}" fill="none">${grid}</g>`
    + `<g stroke="${BLUE.line}" fill="none" stroke-linecap="round"><path d="${linePath(box(20), 3, 1.1, 1, true)}" stroke-width="3.4"/><path d="${linePath(box(30), 9, 0.9, 0, true)}" stroke-width="1.3"/></g>`
    + `<g transform="translate(${861 - (vx + vw / 2) * size} ${380 - (vy + vh / 2) * size}) scale(${size})" stroke-linecap="round" stroke-linejoin="round">`
    + draw(s.core, k) + draw(s.mask, k) + still.map((p) => draw(p.marks, k)).join('')
    + `<path d="${drop}" stroke="${BLUE.line}" stroke-width="1.8" stroke-dasharray="7 7" fill="none"/>`
    + up.map((p) => `<g transform="translate(0 ${-HANG[p.id]})">${draw(p.marks, k)}</g>`).join('')
    + '</g></svg>';
}
