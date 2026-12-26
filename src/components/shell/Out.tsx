'use client';
import { UI } from '@/lib/i18n/ui';
import { LINKS } from '@/lib/site';
import { useText } from '@/lib/workbench/state';
import { Icon, type IconName } from '../ui/Icon';

/** The university and the club elsewhere on the web. Every one opens a tab of its own. */
export function Out() {
  const text = useText();
  return (
    <div className="badges">
      {([['portal', 'unja'], ['instagram', 'instagram'], ['facebook', 'facebook']] as const satisfies readonly (readonly [keyof typeof LINKS, IconName])[]).map(([k, icon]) => (
        <a key={k} href={LINKS[k]} target="_blank" rel="noopener noreferrer" aria-label={`${text(UI[k])} (${text(UI.newTab)})`}><Icon n={icon} size={26} /><span className="tip" aria-hidden="true">{text(UI[k])}</span></a>
      ))}
    </div>
  );
}
