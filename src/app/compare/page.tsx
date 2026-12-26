import { Compare } from '@/components/compare/Compare';
import { Bi } from '@/components/ui/Bi';
import { COMPARE as C } from '@/lib/i18n/compare';
import { meta } from '@/lib/seo';
import '@/app/box.css';
import '@/app/pages.css';
import '@/app/compare.css';

export const metadata = meta('/compare', 'Compare robotics parts side by side', 'Hold two or three boards, sensors, motors or chips against each other: a 3D picture at the same scale, and numbers from their datasheets. Bandingkan komponen robotika dalam bahasa Indonesia.', ['Arduino Uno vs ESP32', 'ESP32 vs ESP8266', 'DHT11 vs DHT22', 'L298N vs TB6612', 'bandingkan komponen elektronika']);

export default function Page() {
  return (
    <main id="main" className="doc compare">
      {/* Somebody who comes with a pair of their own should not see the first one flash by. */}
      <script dangerouslySetInnerHTML={{ __html: "if(location.search)document.documentElement.dataset.ask='1'" }} />
      <header className="doc-head"><h1><Bi t={C.title} /></h1><p><Bi t={C.lead} /></p></header>
      <Compare />
    </main>
  );
}
