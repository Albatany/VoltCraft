'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useRef } from 'react';
import { UI } from '@/lib/i18n/ui';
import { NAV } from '@/lib/site';
import { door, useText } from '@/lib/workbench/state';
import { Owl, UkmLogo } from '../brand/Seals';
import { Menu } from '../shell/Menu';
import { Icon } from '../ui/Icon';
import { T } from '../ui/T';

/** The name, the club, the three places everybody needs, and a menu for the rest. A phone keeps those three at the bottom, within reach of a thumb. */
export function Header() {
  const at = usePathname();
  const text = useText();
  const taps = useRef<number[]>([]);
  /** Five quick taps on the owl wake it up. */
  const poke = () => {
    const now = Date.now();
    taps.current = [...taps.current.filter((t) => now - t < 2500), now];
    if (taps.current.length > 4) { taps.current = []; void import('@/lib/workbench/egg').then((m) => m.tease('owl')); }
  };
  const name = <><span className="long">Robotics: </span>VoltCraft</>;
  return (
    <header className="top">
      <div>
        <Link className="brand" href="/" onClick={(e) => { poke(); if (at === '/' && door.open && !e.metaKey && !e.ctrlKey) { e.preventDefault(); door.open('sandbox'); } }}>
          <Owl size={38} priority />
          {at === '/' ? <h1>{name}</h1> : <strong>{name}</strong>}
        </Link>
        <Link className="club" href="/ukm" title={text(UI.clubLink)} aria-label={`${text(UI.club)}, ${text(UI.clubLink)}`}>
          <UkmLogo size={34} priority />
          <span><T t={UI.club} /></span>
        </Link>
        <nav className="pages" aria-label={text(UI.dock)}>{NAV.filter((n) => n.group === 'main').map((n) => <Link key={n.href} href={n.href} aria-current={at === n.href ? 'page' : undefined}><T t={n.short ?? n.label} /></Link>)}</nav>
        <button type="button" className="btn more" aria-haspopup="dialog" onClick={() => door.menu?.()}><Icon n="menu" /><T t={UI.menu} /></button>
      </div>
      <Menu />
    </header>
  );
}
