import type { FigureId } from '../curriculum/ids';
import { L, type L10n } from '../i18n/types';
import type { Workspace } from '../storage/workspace';
import { MARKS } from './marks';

/** The seven parts of the lab, and the devices that belong to each. One device that ran its code is enough to finish a part. */
export const TOPICS: readonly { id: string; name: L10n; figs: readonly FigureId[] }[] = [
  { id: 'ohm', name: L('Listrik dasar', 'Basic electricity'), figs: ['led'] },
  { id: 'switch', name: L('Sakelar dan catu daya', 'Switches and power'), figs: ['active', 'power'] },
  { id: 'arduino', name: L('Arduino', 'Arduino'), figs: ['uno'] },
  { id: 'iot', name: L('ESP32 dan IoT', 'ESP32 and IoT'), figs: ['esp32'] },
  { id: 'move', name: L('Motor dan servo', 'Motors and servos'), figs: ['tb6612', 'l298n', 'a4988', 'pca9685'] },
  { id: 'sense', name: L('Indra robot', 'Robot senses'), figs: ['mpu6050', 'sense'] },
  { id: 'show', name: L('Otomasi dan layar', 'Automation and screens'), figs: ['node', 'display'] },
];
export const ran = (w: Pick<Workspace, 'benches'>, id: FigureId) => w.benches[id]?.done.includes('code') ?? false;
export const passed = (w: Pick<Workspace, 'benches'>): boolean[] => TOPICS.map((t) => t.figs.some((f) => ran(w, f)));
/** Parts that are done, as one number that a component can watch. */
export const progress = (w: Pick<Workspace, 'benches'>) => passed(w).filter(Boolean).length;
/** How many broken circuits there are, and which of them are solved, as a row of 0 and 1. */
export const PUZZLE_COUNT = MARKS.length;
export const solvedRow = (w: Pick<Workspace, 'debugChallengesSolved'>) => MARKS.map(([id]) => (w.debugChallengesSolved?.[id] === undefined ? '0' : '1')).join('');
export const solvedCount = (w: Pick<Workspace, 'debugChallengesSolved'>) => solvedRow(w).replace(/0/g, '').length;
