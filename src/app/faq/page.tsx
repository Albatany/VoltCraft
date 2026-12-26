import { Ld } from '@/components/pages/Ld';
import { Page, Part } from '@/components/pages/Page';
import { Say } from '@/components/pages/Say';
import { Bi } from '@/components/ui/Bi';
import { Icon } from '@/components/ui/Icon';
import { FAQ } from '@/lib/i18n/faq';
import { plain } from '@/lib/i18n/labels';
import type { L10n, Lang } from '@/lib/i18n/types';
import { meta } from '@/lib/seo';

export const metadata = meta('/faq', 'Frequently asked questions', 'Accounts, the 48 hour cache, how exact the circuit solver is, which Arduino functions run, and using VoltCraft in a class. Jawaban dalam bahasa Indonesia dan Inggris.', ['simulator arduino gratis', 'arduino simulator online free', 'simulator tanpa login', 'MNA circuit solver', 'arduino di HP', 'praktikum elektronika online']);

const items = FAQ.groups.flatMap((g) => [...g.items]);
export default function Faq() {
  return (
    <Page title={FAQ.title} lead={FAQ.lead} contents={FAQ.toc} stops={Object.fromEntries(FAQ.groups.map((g) => [g.id, g.name] as [string, L10n]))} tools={<p className="prose"><Say t={FAQ.more} /></p>}>
      <Ld data={{ '@type': 'FAQPage', inLanguage: ['id', 'en'], mainEntity: (['id', 'en'] as Lang[]).flatMap((l) => items.map((x) => ({ '@type': 'Question', inLanguage: l, name: x.q[l], acceptedAnswer: { '@type': 'Answer', text: plain(x.a)[l] } }))) }} />
      {FAQ.groups.map((g) => (
        <Part key={g.id} id={g.id} name={g.name}>
          <div className="qa">{g.items.map((x) => (
            <details key={x.id} id={x.id}><summary><h3><Bi t={x.q} /></h3><Icon n="down" /></summary><p className="prose"><Say t={x.a} /></p></details>
          ))}</div>
        </Part>
      ))}
    </Page>
  );
}
