import type { ReactNode } from 'react';
import type { L10n } from '@/lib/i18n/types';
import { Bi } from '../ui/Bi';
import { Icon } from '../ui/Icon';
import { Say } from './Say';
import '@/app/pages.css';

/** A reading page: its contents beside it on a wide screen, folded under the title on a small one. */
export function Page({ title, lead, contents, stops, tools, children }: { title: L10n; lead: L10n; contents: L10n; stops: Readonly<Record<string, L10n>>; tools?: ReactNode; children: ReactNode }) {
  const list = <ol className="stops">{Object.entries(stops).map(([id, name]) => <li key={id}><a href={`#${id}`}><Bi t={name} /></a></li>)}</ol>;
  return (
    <main id="main" className="doc">
      <nav className="doc-rail" aria-labelledby="toc-wide"><p id="toc-wide"><Bi t={contents} /></p>{list}</nav>
      <div className="doc-body">
        <header className="doc-head"><h1><Bi t={title} /></h1><p><Bi t={lead} /></p></header>
        {tools}
        <details className="doc-toc"><summary><Bi t={contents} /><Icon n="down" size={18} /></summary>{list}</details>
        {children}
      </div>
    </main>
  );
}
/** One stop of a reading page. */
export function Part({ id, name, text, children }: { id: string; name: L10n; text?: L10n; children?: ReactNode }) {
  return (
    <section id={id} className="topic" aria-labelledby={`${id}-h`}>
      <h2 id={`${id}-h`}><Bi t={name} /></h2>
      {text && <p className="prose"><Say t={text} /></p>}
      {children}
    </section>
  );
}
