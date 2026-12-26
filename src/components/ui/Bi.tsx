import type { L10n } from '@/lib/i18n/types';

/** Both languages in the page, one shown by CSS. Needs no script, so static pages switch instantly. */
export const Bi = ({ t }: { t: L10n }) =>
  t.id === t.en ? <>{t.en}</> : <><span lang="id" data-l="id">{t.id}</span><span lang="en" data-l="en">{t.en}</span></>;
