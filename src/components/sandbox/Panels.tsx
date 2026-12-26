'use client';
import { isMcu } from '@/lib/chips';
import { TEMPLATES } from '@/lib/sandbox/recipes';
import { FIGURES, mcuOf, repair, run, setRules, useRules, useSaved, wreck } from '@/lib/sandbox/session';
import { Decks } from '../bench/Decks';
import { FaultDeck } from '../bench/Fault';
import { CodeDeck } from '../code/Code';
import { SerialDeck } from '../code/Serial';
import { Built, Easy, Pins, templateOf } from './Easy';
import { Inspector } from './Inspector';

/** The circuit, the code, the serial port and the fault lab of the table. */
export default function Panels() {
  const parts = useSaved((s) => s.parts);
  const rules = useRules();
  const fig = FIGURES[mcuOf(parts)];
  return (
    <Decks circuit study={<Inspector />} fault={<FaultDeck fig={fig} onBreak={wreck} onRepair={repair} />}
      code={<CodeDeck key={fig.mcu} fig={fig} onRun={run} extra={fig.recipe && { list: TEMPLATES, now: templateOf(rules), pick: (id) => { const t = TEMPLATES.find((x) => x.id === id); setRules(t ? t.rules : rules); }, panel: <Easy />, note: <Built />, pins: <Pins /> }} />}
      serial={<SerialDeck board={parts.find((p) => isMcu(p.kind))?.kind} />} />
  );
}
