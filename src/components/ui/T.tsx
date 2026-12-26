'use client';
import { Fragment } from 'react';
import type { L10n } from '@/lib/i18n/types';
import { useOneLang } from '@/lib/workbench/state';

/** Text in the visitor's language. Both stay in the page and CSS shows one, so waking up or switching redraws nothing. */
export { Bi as T } from './Bi';
/** Compiler text with its `code` in the code face. */
export function Ticks({ t }: { t: L10n }) {
  const lang = useOneLang();
  return t[lang].split('`').map((s, i) => (i % 2 ? <code key={i}>{s}</code> : <Fragment key={i}>{s}</Fragment>));
}
