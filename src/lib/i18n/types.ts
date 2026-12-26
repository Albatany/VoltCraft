export type Lang = 'id' | 'en';
/** Every visible string carries both languages, so a missing translation is a type error. */
export interface L10n {
  readonly id: string;
  readonly en: string;
}
/** Keeps a number on the same line as its unit. */
export const glue = (s: string) => s.replace(/(\d) (?=(?:[pnuμmkMG]?(?:V|A|W|Ω|F|Hz)|[cm]?m|[mμ]?s|°C|KB|bit)(?![\p{L}\d]))/gu, '$1\u00a0');
export const both = (s: string): L10n => { const g = glue(s); return { id: g, en: g }; };
export const L = (id: string, en: string): L10n => ({ id: glue(id), en: glue(en) });
/** Fills `{name}` slots in both languages. */
export function fill(t: L10n, v: Record<string, string | number | L10n>): L10n {
  const f = (lang: Lang) => t[lang].replace(/\{(\w+)\}/g, (m, k: string) => { const x = v[k]; return x === undefined ? m : typeof x === 'object' ? x[lang] : String(x); });
  return { id: glue(f('id')), en: glue(f('en')) };
}
