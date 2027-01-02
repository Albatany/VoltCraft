import { Quiz } from '@/components/quiz/Quiz';
import { Bi } from '@/components/ui/Bi';
import { QUIZ as Q } from '@/lib/i18n/quiz';
import { meta } from '@/lib/seo';
import '@/app/pages.css';
import '@/app/quiz.css';

export const metadata = meta('/quiz', 'Daily electronics and robotics quiz', 'Ten new questions every day, from easy to advanced: read colour codes, run wires, build circuits and find bugs, checked by a real circuit simulator. Kuis elektronika dan robotika harian dalam bahasa Indonesia.', ['electronics quiz', 'robotics quiz', 'Arduino quiz', 'kuis elektronika', 'kuis robotika', 'kuis Arduino', 'soal elektronika', 'latihan soal Arduino']);

export default function Daily() {
  return (
    <main id="main" className="doc quiz">
      <header className="doc-head"><h1><Bi t={Q.title} /></h1><p><Bi t={Q.lead} /></p></header>
      <Quiz />
      <section className="q-rules" aria-labelledby="how-h">
        <h2 id="how-h"><Bi t={Q.how} /></h2>
        <dl>{Q.rules.map(([name, t]) => <div key={name.en}><dt><Bi t={name} /></dt><dd><Bi t={t} /></dd></div>)}</dl>
      </section>
    </main>
  );
}
