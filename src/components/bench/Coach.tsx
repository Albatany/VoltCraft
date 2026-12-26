'use client';
import type { Hint } from '@/lib/albatany/hints';
import type { Figure } from '@/lib/curriculum/types';
import type { L10n } from '@/lib/i18n/types';
import { UI } from '@/lib/i18n/ui';
import { FACTS } from '@/lib/i18n/owl';
import { useStep } from '@/lib/workbench/bench';
import type { Step } from '@/lib/workbench/state';
import { Albatany } from '../albatany/Albatany';

const HINT: Record<Step, L10n> = { smd: UI.hSmd, place: UI.hPlace, solder: UI.hSolder, usb: UI.hUsb, upload: UI.hUpload, break: UI.hBreak, repair: UI.hRepair };
const KNOWS: Partial<Record<Figure['id'], string>> = { uno: 'uno', led: 'led', esp32: 'esp32', l298n: 'l298', sense: 'sonar', node: 'dht', display: 'oled' };
/** One line for the step ahead, and a fact about the device for whoever asks again. */
export function FigureGuide({ fig }: { fig: Figure }) {
  const step = useStep(fig), fact = KNOWS[fig.id];
  const hints: Hint[] = [{ id: `${fig.id}.${step}`, mood: step === 'repair' ? 'bad' : step === 'break' ? 'good' : 'think', text: HINT[step] }, ...(fact ? [{ id: `fact.${fact}`, mood: 'fact' as const, text: FACTS[fact] }] : [])];
  return <Albatany hints={hints} />;
}
