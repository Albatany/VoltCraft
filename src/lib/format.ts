/** A value and its unit. Percent and degree signs sit right against the number. */
export const amount = (v: number | string, unit = '') => `${v}${!unit || unit === '%' || unit === '°' ? '' : ' '}${unit}`;
/** Whole degrees with a real minus sign. */
export const deg = (v: number) => { const n = Math.round(v); return `${n < 0 ? '−' : ''}${Math.abs(n)}°`; };
/** Engineering notation: three significant digits and an SI prefix. */
export function si(value: number, unit: string, digits = 3): string {
  if (!Number.isFinite(value)) return `∞ ${unit}`;
  const a = Math.abs(value);
  if (a < 1e-12) return `0 ${unit}`;
  const steps: [number, string][] = [[1e9, 'G'], [1e6, 'M'], [1e3, 'k'], [1, ''], [1e-3, 'm'], [1e-6, 'μ'], [1e-9, 'n'], [1e-12, 'p']];
  const [k, p] = steps.find(([s]) => a >= s * 0.9995) ?? steps[steps.length - 1];
  return `${value < 0 ? '−' : ''}${Number((a / k).toPrecision(digits))} ${p}${unit}`;
}
/** Fixed decimals with a real minus sign, and never a minus on zero. */
export const fix = (v: number, d = 1) => { const n = Math.abs(v).toFixed(d); return v < 0 && Number(n) ? `−${n}` : n; };
