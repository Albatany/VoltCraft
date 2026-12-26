import Image from 'next/image';
import photo from '@/assets/developer/aziz.jpg';
import { Contact } from '@/components/developer/Contact';
import { GitHubPixels, HeadPixels } from '@/components/developer/Pixels';
import { Ld } from '@/components/pages/Ld';
import { Bi } from '@/components/ui/Bi';
import { Icon } from '@/components/ui/Icon';
import { ME } from '@/lib/i18n/maker';
import { meta, PERSON } from '@/lib/seo';
import { MAKER, MINE } from '@/lib/site';
import '../pages.css';

export const metadata = meta('/developer', `${MAKER}, the developer`, 'The Informatics student at Universitas Jambi who made VoltCraft, with a button for problems, ideas and criticism. Tentang pengembang VoltCraft dan cara mengirim masukan.', ['pengembang voltcraft', MAKER, 'Informatika Universitas Jambi', 'kontak voltcraft']);

export default function Developer() {
  return (
    <main id="main" className="doc maker">
      <Ld data={PERSON} />
      <header className="maker-head">
        {/* The whole picture, untouched. The link opens the file itself. */}
        <a className="face-photo" href={photo.src} target="_blank" rel="noopener"><Image src={photo} alt={MAKER} sizes="(max-width: 767px) 260px, 340px" quality={90} priority /><span className="vh"><Bi t={ME.whole} /></span></a>
        <div>
          <h1>{MAKER}</h1>
          <p className="place"><Bi t={ME.study} /></p>
          <p className="prose"><Bi t={ME.about} /></p>
          <p className="prose"><Bi t={ME.goal} /></p>
        </div>
      </header>
      <section className="topic" aria-labelledby="mine">
        <h2 id="mine"><Bi t={ME.mine} /></h2>
        <ul className="mine">
          <li><a href={MINE.github} target="_blank" rel="me noopener noreferrer"><GitHubPixels /><span><b>GitHub</b><small>github.com/Albatany</small><span><Bi t={ME.github} /></span></span></a></li>
          <li><a href={MINE.web} target="_blank" rel="me noopener noreferrer"><HeadPixels /><span><b>Albatany</b><small>albatany.site</small><span><Bi t={ME.web} /></span></span></a></li>
        </ul>
      </section>
      <section className="topic" aria-labelledby="write">
        <h2 id="write"><Bi t={ME.write} /></h2>
        <p className="prose"><Bi t={ME.how} /></p>
        <Contact />
      </section>
      <section className="topic" aria-labelledby="thanks">
        <h2 id="thanks"><Bi t={ME.thanks} /></h2>
        <p className="prose"><Bi t={ME.credit} /></p>
        <a className="btn" href={MINE.idea} target="_blank" rel="noopener noreferrer"><Bi t={ME.visit} /><Icon n="right" size={18} /></a>
      </section>
    </main>
  );
}
