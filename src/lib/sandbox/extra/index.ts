import { BASIC_PARTS } from './basic';
import { BOARD_PARTS } from './boards';
import { CLIMATE_PARTS } from './climate';
import { INPUT_PARTS } from './input';
import { LIGHT_PARTS } from './light';
import { LINK_PARTS, LOGIC_PARTS } from './logic';
import { METER_PARTS } from './meter';
import { MOVE_PARTS } from './move';
import { POWER_PARTS } from './power';
import { SCREEN_PARTS } from './screen';
import { SENSE_PARTS } from './sense';
import { V2_PARTS } from '../../v2/parts';
import type { PartDef } from './types';

/** Everything the third round added to the shelf, in the order it is listed. */
export const EXTRAS: readonly PartDef[] = [...BOARD_PARTS, ...LIGHT_PARTS, ...SENSE_PARTS, ...CLIMATE_PARTS, ...METER_PARTS, ...INPUT_PARTS, ...MOVE_PARTS, ...SCREEN_PARTS, ...BASIC_PARTS, ...POWER_PARTS, ...LOGIC_PARTS, ...LINK_PARTS, ...V2_PARTS];
export const EXTRA: Readonly<Record<string, PartDef>> = Object.fromEntries(EXTRAS.map((x) => [x.kind.id, x]));
/** Parts that give power on their own. */
export const isSource = (kind: string) => kind === 'supply' || kind === 'batt' || EXTRA[kind]?.source === true;
