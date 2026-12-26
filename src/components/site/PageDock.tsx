'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { UI } from '@/lib/i18n/ui';
import { NAV } from '@/lib/site';
import { door, useText } from '@/lib/workbench/state';
import { Icon, type IconName } from '../ui/Icon';
import { T } from '../ui/T';

const ICONS: Record<string, IconName> = { '/': 'bench', '/guide': 'help', '/faq': 'info' };
/** The same row at the bottom of the reading pages, where it leads from page to page. The bench brings its own. */
export function PageDock() {
  const at = usePathname();
  const text = useText();
  if (at === '/') return null;
  return (
    <nav className="dock" aria-label={text(UI.dock)}>
      {NAV.filter((n) => n.href in ICONS).map((n) => <Link key={n.href} href={n.href} aria-current={at === n.href ? 'page' : undefined}><span><Icon n={ICONS[n.href]} size={23} /></span><small><T t={n.short ?? n.label} /></small></Link>)}
      <button type="button" aria-haspopup="dialog" onClick={() => door.menu?.()}><span><Icon n="menu" size={23} /></span><small><T t={UI.menu} /></small></button>
    </nav>
  );
}
