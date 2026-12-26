'use client';
import type { ReactNode } from 'react';
import type { L10n } from '@/lib/i18n/types';
import { UI } from '@/lib/i18n/ui';
import { useText } from '@/lib/workbench/state';
import { Icon, type IconName } from '../ui/Icon';
import { T } from '../ui/T';

export interface Item { id: string; icon: IconName; label: L10n; go: () => void; /** Stays on while its panel or tool is up. */ on?: boolean; /** The one thing worth doing next. */ main?: boolean; busy?: boolean; long?: L10n }
/** Row of buttons at the bottom of a phone, within reach of a thumb. */
export function Dock({ items, children }: { items: readonly Item[]; children?: ReactNode }) {
  const text = useText();
  return (
    <nav className="dock" aria-label={text(UI.dock)}>
      {items.map((i) => (
        <button key={i.id} type="button" className={i.main ? 'main' : undefined} aria-pressed={i.on} aria-label={text(i.long ?? i.label)} data-busy={i.busy || undefined} onClick={i.go}>
          <span><Icon n={i.icon} size={i.main ? 26 : 23} /></span><small><T t={i.label} /></small>
        </button>
      ))}
      {children}
    </nav>
  );
}
