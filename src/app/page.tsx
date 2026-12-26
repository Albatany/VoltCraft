import Link from 'next/link';
import { Workbench } from '@/components/bench/Workbench';
import { UkmLogo } from '@/components/brand/Seals';
import { Ld } from '@/components/pages/Ld';
import { Bi } from '@/components/ui/Bi';
import { UKM } from '@/lib/i18n/ukm';
import { fill } from '@/lib/i18n/types';
import { APP, meta, ORG } from '@/lib/seo';
import { CLUB, NAME, UNIVERSITY } from '@/lib/site';
import './bench.css';

export const metadata = meta('/', `${NAME}, a robotics lab in your browser`, 'Build an Arduino Uno part by part, solder it, wire a breadboard, write the code and break it safely. Laboratorium robotika gratis dari UKM Robotika dan Otomasi, Universitas Jambi.', ['simulator arduino', 'arduino simulator', 'ESP32-S3 simulator', 'breadboard simulator', 'belajar robotika', 'simulator breadboard', 'line follower PID', 'UKM Robotika UNJA', 'electronics lab online']);

export default function Home() {
  const R = UKM.ribbon;
  return (
    <>
      <Ld data={APP} /><Ld data={ORG} />
      <Workbench />
      <aside className="ribbon">
        <UkmLogo size={56} />
        <p><Bi t={fill(R.text, { club: CLUB, university: UNIVERSITY })} /></p>
        <nav aria-label={CLUB}>
          <Link className="btn" href="/ukm"><Bi t={R.ukm} /></Link>
          <Link className="btn" href="/guide"><Bi t={R.guide} /></Link>
          <Link className="btn" href="/learn"><Bi t={R.learn} /></Link>
        </nav>
      </aside>
    </>
  );
}
