import { Iso, type Mark, type P2 } from './iso';

/** Soot. The same in both themes. */
export const CHAR = '#25282d';
const WHITE = '#fffdf5';

/** What is left of a part that went too far: a sooty face with its hair on end. Drawn around its own centre. */
export function scorchMarks(r: number, seed: number): Mark[] {
  const g = new Iso(1, 0, 0, 0);
  const disc = (x: number, y: number, q: number, fill: string, w: number) => g.curve(Array.from({ length: 16 }, (_, i): P2 => [x + Math.cos((i * Math.PI) / 8) * q, y + Math.sin((i * Math.PI) / 8) * q]), { fill, ...(w ? { stroke: 'ink', w } : {}) });
  const line = (p: P2[], w: number, stroke = CHAR) => g.line(p, { stroke, w }, 0);
  return g.capture(() => {
    for (let i = 0; i < 7; i++) {
      const a = -Math.PI / 2 + (i - 3) * 0.36;
      const [x, y] = [Math.cos(a), Math.sin(a)];
      const far = r * (1.42 + (i % 2) * 0.24);
      line([[x * r * 0.9, y * r * 0.9], [x * r * 1.2 + y * 2.4, y * r * 1.2 - x * 2.4], [x * far, y * far]], 1.9, 'ink');
    }
    disc(0, 0, r, CHAR, 1.7);
    g.poly([[-r * 0.8, -r * 0.25], [-r * 0.45, -r * 0.8], [-r * 0.3, -r * 0.62], [-r * 0.62, -r * 0.1]], { fill: '#4a4f57' });
    for (const s of [-1, 1]) { disc(s * r * 0.38, -r * 0.12, r * 0.3, WHITE, 1.1); disc(s * r * 0.38 + r * 0.05, -r * 0.08, r * 0.11, CHAR, 0); }
    // Clenched teeth.
    const [l, t, w, h, q] = [-r * 0.42, r * 0.34, r * 0.84, r * 0.3, r * 0.1];
    g.poly([[l + q, t], [l + w - q, t], [l + w, t + q], [l + w, t + h - q], [l + w - q, t + h], [l + q, t + h], [l, t + h - q], [l, t + q]], { fill: WHITE });
    line([[-r * 0.42, r * 0.49], [r * 0.42, r * 0.49]], 0.9);
    for (const u of [-0.2, 0, 0.2]) line([[u * r, r * 0.34], [u * r, r * 0.64]], 0.9);
  }, seed * 13 + 3);
}
