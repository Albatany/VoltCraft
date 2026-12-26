import { inkMarks, type Mark } from './iso';
import { paintHex, paintVar, type PcbColor, type Theme } from './palette';
import type { Scene } from './scene';

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

export const ISO_PLANE = 'matrix(0.866 0.5 -0.866 0.5 0 0)';

/** Shared pattern and gradient definitions: FR-4 weave and soldermask sheen. */
export const defsMarkup = (theme: Theme) =>
  `<pattern id="weave" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="${ISO_PLANE}">` +
  `<path d="M0 2.2h4.5M4.5 6.7h4.5M2.2 4.5v4.5M6.7 0v4.5" stroke="${theme === 'dark' ? '#ffffff' : '#10202c'}" stroke-opacity=".16" stroke-width="1.3" fill="none"/></pattern>` +
  `<linearGradient id="sheen" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="${theme === 'dark' ? 0.1 : 0.22}"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".14"/></linearGradient>`;

export function marksMarkup(marks: readonly Mark[], theme: Theme, pcb: PcbColor, k: number, font?: string): string {
  let s = '';
  for (const m of inkMarks(marks, k)) {
    if ('g' in m) {
      if (font === undefined) continue;
      s += `<text transform="matrix(${m.m.map((n) => n.toFixed(3)).join(' ')})" font-family="${font}" font-weight="${m.weight}" font-size="${m.size.toFixed(1)}" text-anchor="${m.anchor}" fill="${paintHex(m.fill, theme, pcb)}">${esc(m.s)}</text>`;
      continue;
    }
    const fill = m.fill ? (m.fill.startsWith('url') ? m.fill : paintHex(m.fill, theme, pcb)) : 'none';
    s += `<path d="${m.d}" fill="${fill}"${m.stroke ? ` stroke="${paintHex(m.stroke, theme, pcb)}" stroke-width="${m.w ?? 1}"` : ''}${m.o !== undefined ? ` opacity="${m.o}"` : ''}${m.dash ? ` stroke-dasharray="${m.dash}"` : ''}/>`;
  }
  return s;
}

/** The finished board as one SVG group, for the lab sheet and the social image. */
export function boardMarkup(scene: Scene, o: { theme: Theme; pcb: PcbColor; wobble: number; placed?: ReadonlySet<string>; font?: string }): string {
  const draw = (m: readonly Mark[]) => marksMarkup(m, o.theme, o.pcb, o.wobble, o.font);
  return `<g stroke-linecap="round" stroke-linejoin="round">${draw(scene.under)}${draw(scene.core)}${draw(scene.mask)}${scene.parts.filter((p) => !o.placed || o.placed.has(p.id)).map((p) => draw(p.marks)).join('')}</g>`;
}

/** Marks for the live page. Colours are custom properties, so theme and board colour change without re-rendering. */
export function liveMarkup(marks: readonly Mark[], k: number): string {
  let s = '';
  for (const m of inkMarks(marks, k)) {
    const cls = m.cls ? ` class="${m.cls}"` : '';
    if ('g' in m) {
      s += `<text${cls} transform="matrix(${m.m.map((n) => +n.toFixed(3)).join(' ')})" font-weight="${m.weight}" font-size="${+m.size.toFixed(1)}" text-anchor="${m.anchor}" fill="${paintVar(m.fill)}">${esc(m.s)}</text>`;
      continue;
    }
    s += `<path${cls} d="${m.d}"${m.fill ? ` fill="${paintVar(m.fill)}"` : ''}${m.stroke ? ` stroke="${paintVar(m.stroke)}" stroke-width="${m.w ?? 1}"` : ''}${m.o !== undefined ? ` opacity="${m.o}"` : ''}${m.dash ? ` stroke-dasharray="${m.dash}"` : ''}/>`;
  }
  return s;
}
