import type { CSSProperties } from 'react';
import Link from 'next/link';
import { SHOTS } from '@/assets/guide';
import { UkmLogo } from '@/components/brand/Seals';
import { Ld } from '@/components/pages/Ld';
import { Pic } from '@/components/pages/Pic';
import { Say } from '@/components/pages/Say';
import { Bi } from '@/components/ui/Bi';
import { PaperButton } from '@/components/v2/Doors';
import { Icon } from '@/components/ui/Icon';
import { DEVICES } from '@/lib/curriculum/meta';
import { GUIDE } from '@/lib/i18n/guide';
import { UKM as U } from '@/lib/i18n/ukm';
import { UI } from '@/lib/i18n/ui';
import { ORG, meta } from '@/lib/seo';
import { CLUB, LINKS } from '@/lib/site';
import '../pages.css';

export const metadata = meta('/ukm', 'UKM Robotika dan Otomasi, Universitas Jambi', 'The student robotics club at Universitas Jambi that pioneered VoltCraft, the way from a first LED to a racing robot, and its official channels. Kenalan dengan UKM Robotika dan Otomasi UNJA.', ['UKM Robotika dan Otomasi', 'robotika UNJA', 'Universitas Jambi', 'klub robotika mahasiswa', 'student robotics club Indonesia', 'belajar robotika']);

/** Where a pad sits on a trace that runs back and forth, for five and for three pads per row. */
const route = (i: number): CSSProperties => Object.fromEntries([5, 3].flatMap((n) => { const r = Math.floor(i / n), c = i % n; return [[`--r${n}`, r + 1], [`--c${n}`, r % 2 ? n - c : c + 1]]; })) as CSSProperties;

export default function Ukm() {
  const about = <><h2 id="about"><Bi t={U.about.name} /></h2><p><Bi t={U.about.text} /></p></>;
  return (
    <main id="main" className="doc union">
      <Ld data={ORG} />
      <header className="union-head">
        <UkmLogo size={184} priority />
        <div><h1>{CLUB}</h1><p className="place"><Bi t={U.place} /></p><p><Bi t={U.lead} /></p></div>
      </header>

      <section className="union-about" aria-labelledby="about">
        <div>{about}</div>
        <ul className="channels">
          <li><a href={LINKS.portal} target="_blank" rel="noopener noreferrer"><Icon n="unja" size={28} /><span><Bi t={UI.portal} /></span></a></li>
          <li><a href={LINKS.instagram} target="_blank" rel="noopener noreferrer"><Icon n="instagram" size={28} /><span><Bi t={UI.instagram} /></span></a></li>
          <li><a href={LINKS.facebook} target="_blank" rel="noopener noreferrer"><Icon n="facebook" size={28} /><span><Bi t={UI.facebook} /></span></a></li>
        </ul>
      </section>

      <section className="topic" aria-labelledby="path">
        <h2 id="path"><Bi t={U.path.name} /></h2>
        <p className="prose"><Bi t={U.path.text} /></p>
        <div className="pcb">
          <i /><i /><i /><i />
          <ol>{DEVICES.map((m, i) => (
            <li key={m.id} style={route(i)} data-turn5={i % 5 === 4 && i < DEVICES.length - 1 ? (Math.floor(i / 5) % 2 ? 'l' : 'r') : undefined} data-turn3={i % 3 === 2 && i < DEVICES.length - 1 ? (Math.floor(i / 3) % 2 ? 'l' : 'r') : undefined}>
              <Link href={`/?fig=${m.id}`} prefetch={false}><b className="pad-no">{m.no}</b><span><Bi t={m.track} /></span><b><Bi t={m.name} /></b></Link>
            </li>
          ))}</ol>
        </div>
        <p><PaperButton /></p>
      </section>

      <section className="topic twin" aria-labelledby="race">
        <div className="shot"><Pic {...SHOTS.race} alt={GUIDE.arena.pic} /></div>
        <div className="tell"><h2 id="race"><Bi t={U.race.name} /></h2><p><Bi t={U.race.text} /></p><Link className="btn" href="/?fig=arena"><Icon n="play" /><Bi t={U.race.go} /></Link></div>
      </section>

      <section className="topic" aria-labelledby="join">
        <h2 id="join"><Bi t={U.join.name} /></h2>
        <p className="prose"><Say t={U.join.text} /></p>
        <Link className="btn primary" href="/"><Icon n="wire" /><Bi t={U.join.go} /></Link>
      </section>
    </main>
  );
}
