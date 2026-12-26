import Link from 'next/link';
import { FACTS, LABELS } from '@/lib/i18n/labels';
import type { L10n, Lang } from '@/lib/i18n/types';

const MARK = /(`[^`]+`|\{\w+\}|\[[^\]]+\]\([^)]+\))/;
const line = (s: string, lang: Lang) => s.split(MARK).map((x, i) => {
  if (!(i % 2)) return x;
  if (x[0] === '`') return <code key={i}>{x.slice(1, -1)}</code>;
  if (x[0] === '[') {
    const [, name, to] = /^\[(.+)\]\((.+)\)$/.exec(x)!;
    return to[0] === '/' ? <Link key={i} href={to}>{name}</Link> : <a key={i} href={to} target="_blank" rel="noopener noreferrer">{name}</a>;
  }
  const k = x.slice(1, -1);
  return LABELS[k] ? <b key={i}>{LABELS[k][lang]}</b> : (FACTS[k]?.[lang] ?? x);
});
/** Page text with its `code`, {button names} and [links](/to), in both languages. Needs no script. */
export const Say = ({ t }: { t: L10n }) => (
  <><span lang="id" data-l="id">{line(t.id, 'id')}</span><span lang="en" data-l="en">{line(t.en, 'en')}</span></>
);
