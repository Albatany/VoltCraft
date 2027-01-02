'use client';
import Link from 'next/link';
import { UI } from '@/lib/i18n/ui';
import { CLUB, COPYRIGHT, NAME, NAV, UNIVERSITY } from '@/lib/site';
import { useText } from '@/lib/workbench/state';
import { Owl, UkmLogo } from '../brand/Seals';
import { Out } from '../shell/Out';
import { T } from '../ui/T';

export function Footer() {
  const text = useText();
  return (
    <footer className="foot">
      <div>
        <div className="who-made">
          {/* A phone shows the two marks, and the long line stays for screen readers. */}
          <p className="foot-logos" aria-hidden="true"><Owl size={46} /> × <UkmLogo size={46} /></p>
          <strong>{NAME} × {CLUB}, {UNIVERSITY}</strong>
          <p><T t={UI.tagline} /></p>
        </div>
        <nav aria-label={text(UI.nav)}>
          <h2><T t={UI.nav} /></h2>
          <ul className="links">{NAV.map((n) => <li key={n.href}><Link href={n.href}><T t={n.short ?? n.label} /></Link></li>)}</ul>
        </nav>
        <Out />
        <p className="copy">{COPYRIGHT}</p>
      </div>
    </footer>
  );
}
