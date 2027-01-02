'use client';
import { Bi } from '@/components/ui/Bi';
import { Icon } from '@/components/ui/Icon';
import { UI } from '@/lib/i18n/ui';
import './pages.css';

/** When a page cannot go on. The header and the menu stay. */
export default function Broken() {
  return (
    <main id="main" className="doc lost">
      <h1><Bi t={UI.brokeTitle} /></h1>
      <p><Bi t={UI.brokeText} /></p>
      <div className="row"><button type="button" className="btn primary" onClick={() => location.reload()}><Icon n="reset" /><Bi t={UI.brokeGo} /></button></div>
    </main>
  );
}
