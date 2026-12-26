import { BUILD } from '../physics/robot';
import { PSU } from '../physics/ratings';
import { LIMIT } from '../sandbox/board';
import { BOX, RACE } from './box';
import { EASY } from './easy';
import { both, fill, type L10n } from './types';
import { UI } from './ui';

/** Names of buttons and panels that the pages mention as `{name}`. Taken from the buttons, so they always match. */
export const LABELS: Readonly<Record<string, L10n>> = {
  smd: UI.aSmd, place: UI.aPlace, solder: UI.aSolder, usb: UI.aUsb, upload: UI.aUpload, stop: UI.aStop, explode: UI.aExplode, break: UI.aBreak, repair: UI.aRepair,
  index: UI.index, thermal: UI.thermalView, share: UI.share, sheet: UI.sheet, export: UI.export, import: UI.import, reset: UI.reset, fit: UI.fit, side: UI.otherSide, menu: UI.menu,
  study: UI.tStudy, faults: UI.tFault, code: UI.tCode, serial: UI.tSerial, monitor: UI.monitor, plotter: UI.plotter, mine: UI.mySketch,
  lofi: UI.lofi, effects: UI.effects, jokes: UI.jokes,
  parts: BOX.parts, auto: BOX.auto, wire: BOX.wire, meter: BOX.meter, scope: BOX.scope, size: BOX.size, gallery: BOX.gallery, letters: BOX.shows, live: BOX.live,
  undo: BOX.undo, redo: BOX.redo, remove: BOX.remove, cancel: BOX.cancel, replace: BOX.replace, flip: BOX.flip, turn: BOX.turn, move: BOX.move, more: BOX.more, wireit: BOX.wireIt, power: BOX.powerOn,
  easy: EASY.easy, add: EASY.add, from: EASY.from, build: EASY.build, when: EASY.when, then: EASY.then,
  start: RACE.start, tosketch: RACE.toCode, pid: RACE.pid, race: RACE.tracks.ukm, body: RACE.body,
};
/** Figures the code already knows. Also written as `{name}`, and shown as plain text. */
export const FACTS: Readonly<Record<string, L10n>> = {
  most: both(String(LIMIT.rules)), minCols: both(String(LIMIT.minCols)), maxCols: both(String(LIMIT.maxCols)), maxBoards: both(String(LIMIT.boards)), maxParts: both(String(LIMIT.parts)),
  psuVolts: both(String(PSU.volts)), psuAmps: both(String(PSU.amps)),
  baseA: both(String(BUILD.base[0])), baseB: both(String(BUILD.base[1])), aheadA: both(String(BUILD.ahead[0])), aheadB: both(String(BUILD.ahead[1])), vmaxA: both(String(BUILD.vmax[0])), vmaxB: both(String(BUILD.vmax[1])),
};
/** The text with every name written out and no markup left, for places such as structured data. */
export function plain(t: L10n): L10n {
  const all = fill(t, { ...LABELS, ...FACTS });
  const bare = (s: string) => s.replace(/`/g, '').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1');
  return { id: bare(all.id), en: bare(all.en) };
}
