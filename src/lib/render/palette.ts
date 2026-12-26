import type { Mat } from './iso';

export type Theme = 'light' | 'dark';
export type PcbColor = 'amber' | 'crimson' | 'mint' | 'blue' | 'sakura' | 'stealth';
export const PCB_COLORS: readonly PcbColor[] = ['amber', 'crimson', 'mint', 'blue', 'sakura', 'stealth'];

/** top, left face, right face, inner edge, hatch */
type Five = readonly [string, string, string, string, string];

const MATS: Record<Theme, Record<Exclude<Mat, 'mask'>, Five>> = {
  light: {
    black: ['#444b55', '#343a43', '#262b33', '#9aa3ad', '#5b6470'],
    steel: ['#e9eae6', '#d0d4d3', '#acb3b6', '#5d6770', '#78828a'],
    gold: ['#efce74', '#d5ac4c', '#b0852f', '#6e5118', '#80601f'],
    tin: ['#e6e9ea', '#c6cdd0', '#9ea8ad', '#5d6770', '#7b858b'],
    white: ['#fdfaf3', '#eee8dc', '#d9d1c1', '#8d8573', '#aca28f'],
    blue: ['#5b93d0', '#4378b2', '#335d8f', '#1f3f66', '#24486f'],
    green: ['#68ad80', '#4e9166', '#39714d', '#1f4a30', '#275539'],
    yellow: ['#f5cd56', '#e0b039', '#bc8a20', '#6d4c0c', '#83600f'],
    red: ['#e76f5d', '#cb4f40', '#a43a2e', '#5e1a13', '#701f17'],
    orange: ['#f09a4a', '#d87c2f', '#b15f1e', '#63310b', '#74390d'],
    brown: ['#d2a672', '#b48755', '#926a3e', '#503717', '#60431f'],
    beige: ['#efe3c4', '#dccca6', '#c2ae84', '#7a6840', '#8a774c'],
    glass: ['#dbe9ec', '#bfd4d9', '#9dbac1', '#56757d', '#6d8b93'],
    copper: ['#dc9462', '#c0743f', '#9a592d', '#552d12', '#6b3a19'],
    fr4: ['#dcd9a4', '#c4c088', '#a5a06b', '#6d693c', '#8b8653'],
    pcb2: ['#3f7f63', '#c4c088', '#a5a06b', '#245340', '#8b8653'],
    rubber: ['#4d4f54', '#3a3c41', '#2a2c30', '#94989f', '#606369'],
  },
  dark: {
    black: ['#2a3541', '#1f2933', '#161e27', '#8b98a5', '#445261'],
    steel: ['#6b7b87', '#52616c', '#3c4953', '#cdd4d6', '#94a3ad'],
    gold: ['#dca45c', '#b5803f', '#8a5f2c', '#f7dcae', '#e6bd80'],
    tin: ['#75858f', '#5a6973', '#424f58', '#d5dbdc', '#9cabb4'],
    white: ['#a9adaa', '#868c8b', '#646b6c', '#f3efe6', '#c9ccc7'],
    blue: ['#2f669a', '#24507a', '#193a5a', '#a4cbee', '#6b9fce'],
    green: ['#37754f', '#295c3d', '#1c432c', '#a5d9b8', '#6fae87'],
    yellow: ['#b88a26', '#92691b', '#6c4c12', '#ffe3a0', '#e0b858'],
    red: ['#ab4638', '#86342a', '#62251d', '#ffc1b5', '#e08372'],
    orange: ['#b9682a', '#914f1e', '#6b3914', '#ffd2a8', '#e59a5d'],
    brown: ['#8d6a42', '#6f5232', '#523c23', '#ecd0a8', '#bd9767'],
    beige: ['#9c8e6b', '#7c7052', '#5d533b', '#f1e5c4', '#c5b78f'],
    glass: ['#47636c', '#354d55', '#263940', '#c6dde2', '#83a5ae'],
    copper: ['#e0935a', '#b87040', '#8a512c', '#ffd9bb', '#f0b083'],
    fr4: ['#6f6e48', '#575638', '#403f29', '#d8d6a4', '#97956a'],
    pcb2: ['#1d4a38', '#575638', '#403f29', '#9fd3bd', '#97956a'],
    rubber: ['#2f3339', '#23272c', '#191c20', '#8f969e', '#4b525a'],
  },
};

/** soldermask top, traces under the mask, silkscreen */
export const PCBS: Record<Theme, Record<PcbColor, readonly [string, string, string]>> = {
  light: {
    amber: ['#dba63c', '#edc468', '#33240a'],
    crimson: ['#b23a3a', '#cb5a52', '#fff5e8'],
    mint: ['#2f8d84', '#54aba1', '#f3fbf8'],
    blue: ['#1c6f8c', '#3a8eaa', '#f3f9fa'],
    sakura: ['#e9a2b5', '#f6c3d0', '#4d2130'],
    stealth: ['#33373e', '#4b5059', '#ece6da'],
  },
  dark: {
    amber: ['#574112', '#e5a451', '#f5e6c3'],
    crimson: ['#54202a', '#e08a5e', '#f8dfd9'],
    mint: ['#124743', '#e09a5e', '#dcf4ee'],
    blue: ['#123f54', '#e39a5c', '#dceef5'],
    sakura: ['#633847', '#f0ab82', '#fde6ed'],
    stealth: ['#1d232b', '#d08c52', '#ece6da'],
  },
};

const NAMED: Record<Theme, Record<string, string>> = {
  light: { ink: '#1b2430', pad: '#dcb255', hole: '#2b3440', amp: '#d9730b', shadow: '#5a5142', dim: '#3d5f8f', lens: '#f4efe2', laser: '#e4e7e8', print: '#fdfaf3', bread: '#fdfaf3', groove: '#d9d1c1', pin: '#2b3440', faint: '#6f6857' },
  dark: { ink: '#efeae0', pad: '#dca45c', hole: '#0a0f15', amp: '#ffc44d', shadow: '#000308', dim: '#7fa9c9', lens: '#3c4650', laser: '#d3d6d4', print: '#efeae0', bread: '#1b2733', groove: '#111a22', pin: '#8a99a6', faint: '#9aa7b1' },
};

/** Lighter and darker versions of a plain colour, in the order of a material. */
export function shade(hex: string, f: 't' | 'l' | 'r' | 'e' | 'h'): string {
  const k = { t: 1.08, l: 0.9, r: 0.7, e: 0.45, h: 0.55 }[f];
  return `#${[1, 3, 5].map((i) => Math.min(255, Math.round(parseInt(hex.slice(i, i + 2), 16) * k)).toString(16).padStart(2, '0')).join('')}`;
}

/** Concrete colour, for the PNG sheet and the social image where CSS variables do not reach. */
export function paintHex(paint: string, theme: Theme, pcb: PcbColor): string {
  if (paint.startsWith('#')) return paint;
  const [m, f] = paint.split('.');
  const p = PCBS[theme][pcb];
  if (m === 'mask') return f === 't' ? p[0] : MATS[theme].fr4[f === 'l' ? 1 : f === 'r' ? 2 : f === 'e' ? 3 : 4];
  if (m === 'trace') return p[1];
  if (m === 'silk') return p[2];
  const five = MATS[theme][m as 'black'];
  if (five) return five['tlreh'.indexOf(f)];
  return NAMED[theme][m] ?? '#ff00ff';
}

export const paintVar = (paint: string) => (paint.startsWith('#') || paint.startsWith('url') ? paint : `var(--${paint.replace('.', '-')})`);

/** The same palette as custom properties, so the live SVG recolours without re-rendering. */
export function materialCss(): string {
  const block = (t: Theme) => {
    let s = '';
    for (const [m, five] of Object.entries(MATS[t])) five.forEach((c, i) => (s += `--${m}-${'tlreh'[i]}:${c};`));
    for (const [n, c] of Object.entries(NAMED[t])) if (n !== 'ink') s += `--${n}:${c};`;
    return s + `--mask-l:var(--fr4-l);--mask-r:var(--fr4-r);--mask-e:var(--fr4-e);--mask-h:var(--fr4-h);`;
  };
  const pcb = (t: Theme, sel: string) => PCB_COLORS.map((c) => `${sel}[data-pcb="${c}"]{--mask-t:${PCBS[t][c][0]};--trace:${PCBS[t][c][1]};--silk:${PCBS[t][c][2]}}`).join('');
  const ramp = Array.from({ length: 6 }, (_, i) => `--heat-${i}:${heatHex(25 + i * 25)};`).join('');
  return `:root{${ramp}${block('light')}}:root[data-theme="dark"]{${block('dark')}}${pcb('light', '')}${pcb('dark', ':root[data-theme="dark"]')}`;
}

/** Infrared ramp. Input in degrees Celsius. */
export function heatHex(c: number): string {
  const stops: [number, number, number, number][] = [
    [20, 38, 30, 92], [35, 88, 34, 128], [55, 164, 44, 118], [80, 222, 74, 72], [110, 246, 134, 42], [150, 252, 206, 72], [220, 255, 247, 214],
  ];
  const v = Math.max(20, Math.min(220, c));
  let i = 1;
  while (i < stops.length - 1 && v > stops[i][0]) i++;
  const [a, b] = [stops[i - 1], stops[i]];
  const t = (v - a[0]) / (b[0] - a[0]);
  const ch = (n: 1 | 2 | 3) => Math.round(a[n] + (b[n] - a[n]) * t).toString(16).padStart(2, '0');
  return `#${ch(1)}${ch(2)}${ch(3)}`;
}
