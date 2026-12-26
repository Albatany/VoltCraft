import Link from 'next/link';
import { Bi } from '@/components/ui/Bi';
import { Icon } from '@/components/ui/Icon';
import { UI } from '@/lib/i18n/ui';
import { NAME } from '@/lib/site';
import './pages.css';

export const metadata = { title: `Page not found | ${NAME}` };

/** A trace that stops halfway, with the way back. */
export default function NotFound() {
  return (
    <main id="main" className="doc lost">
      <svg viewBox="0 0 640 170" fill="none" aria-hidden="true">
        <path className="trace" d="M34 122h112l40-40h84M382 84h70l38 38h116" />
        <path className="crack" d="m296 26-14 34 22 16-18 30 14 34M344 30l12 30-20 20 16 28-10 32" />
        {[[34, 122], [606, 122]].map(([x, y]) => <g key={x}><circle className="ring" cx={x} cy={y} r="20" /><circle className="hole" cx={x} cy={y} r="9" /></g>)}
      </svg>
      <h1><Bi t={UI.lostTitle} /></h1>
      <p><Bi t={UI.lostText} /></p>
      <div className="row"><Link className="btn primary" href="/"><Icon n="wire" /><Bi t={UI.lostHome} /></Link><Link className="btn" href="/guide"><Bi t={UI.guide} /></Link></div>
    </main>
  );
}
