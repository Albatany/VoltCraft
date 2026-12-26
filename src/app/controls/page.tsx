import Link from 'next/link';
import { KeyBoard, KeyRows } from '@/components/pages/Keys';
import { Page, Part } from '@/components/pages/Page';
import { Say } from '@/components/pages/Say';
import { Bi } from '@/components/ui/Bi';
import { Icon } from '@/components/ui/Icon';
import { CONTROLS as C } from '@/lib/i18n/controls';
import { meta } from '@/lib/seo';

export const metadata = meta('/controls', 'Keyboard, mouse and touch controls', 'Every shortcut of the VoltCraft workbench: undo, redo, copy, move a part by one hole, run a wire and turn the 3D table with keys, a mouse or a finger. Daftar kontrol keyboard, tetikus, dan sentuhan.', ['voltcraft shortcuts', 'kontrol keyboard voltcraft', 'arduino simulator shortcuts', 'pintasan simulator arduino']);

export default function Controls() {
  return (
    <Page title={C.title} lead={C.lead} contents={C.toc} stops={C.heads}>
      <Part id="try" name={C.heads.try} text={C.try.text}>
        <KeyBoard />
        <p className="prose quiet no-keys"><Bi t={C.try.touch} /></p>
        <p className="prose"><Say t={C.note} /></p>
        <Link className="btn primary" href="/"><Icon n="bench" /><Bi t={C.go} /></Link>
      </Part>
      {(['build', 'wires', 'view', 'code'] as const).map((g) => <Part key={g} id={g} name={C.heads[g]}><KeyRows at={g} /></Part>)}
    </Page>
  );
}
