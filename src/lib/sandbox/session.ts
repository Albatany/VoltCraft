import { useMemo } from 'react';
import { hold, play } from '../audio/engine';
import type { Figure, Reading } from '../curriculum/types';
import { grade } from '../curriculum/common';
import { fix, si } from '../format';
import { BOX } from '../i18n/box';
import { EASY } from '../i18n/easy';
import { fill, type L10n, type Lang } from '../i18n/types';
import { UI } from '../i18n/ui';
import { AMBIENT, LED_MAX } from '../physics/ratings';
import type { LedColor } from '../physics/ratings';
import { forLed } from '../physics/resistor';
import type { LabValue, SandboxPart, SandboxSave } from '../storage/workspace';
import { store, useStore } from '../store';
import { comeBack } from '../v2/aside';
import { calm, feed, hwNow, launch, stop } from '../workbench/bench';
import { tease } from '../workbench/egg';
import { benchOf, codeOf, EASY_SKETCH, langNow, live, MINE, onReplace, patchBench, session, sketchId, speaksPython, toast, useBench, useWs, withSketch, ws, type Status, type Step } from '../workbench/state';
import { boardId, DEEP, GRID, isTerm, label, LIMIT, net, onSlab, PITCH, slabOf, spin, split, stack, term, toCols, unterm, valid, wide, type Hole, type Slab, type Turn } from './board';
import { CHIP, chipOf, isMcu, type ChipId } from '../chips';
import { defaults, ends, KIND, legAt, shorted, WIRES } from './catalog';
import { EXTRA, isSource } from './extra';
import { Circuit, type MeterMode, type Reading as Meter, type Why } from './circuit';
import { wireUp } from './hooks';
import { kitBench, type Kit } from './kits';
import { banner } from './lettering';
import { exampleFor } from './python';
import { assemble, pack, unpack, write, type Rule, type Template } from './recipes';
import { beside, moved, seatNear } from './seat';
import { NOTES, SKETCHES, WRECKS, type Starter } from './starters';
import { pinsInUse } from './trace';
import { boardRect, isFull, nameFor, obstacles, partRect, placeOf, roomFor, rotated, sane, settled, sizeOn, spare, terms, type Bench } from './table';

export type Tool =
  | { id: 'place'; kind: string; v: SandboxPart['v']; turn: number; /** Part being moved instead of a new one. */ part?: string }
  | { id: 'board'; cols: number; turn: Turn; /** Board being moved instead of a new one. */ n?: number }
  | { id: 'wire'; color: string; from: Hole | null }
  | { id: 'red' }
  | { id: 'black' }
  | { id: 'ch'; n: number };
/** Whether the next tap puts a probe down. */
export const probing = (t: Tool | null) => t?.id === 'red' || t?.id === 'black' || t?.id === 'ch';
export interface Box {
  tool: Tool | null;
  /** Hole or terminal under the pointer, the finger or the keyboard cursor. */
  hole: Hole | null;
  /** Hole that stays lit after a tap. */
  pin: Hole | null;
  meter: MeterMode | null;
  red: Hole | null;
  black: Hole | null;
  scope: boolean;
  probes: readonly (Hole | null)[];
  /** Steps that can be undone, and steps that were undone and can come back. */
  past: number;
  future: number;
  /** Counts physics steps, so readouts know when to look again. */
  tick: number;
}
const START: Box = { tool: null, hole: null, pin: null, meter: null, red: null, black: null, scope: false, probes: [null, null, null, null], past: 0, future: 0, tick: 0 };
export const box = store<Box>(START);
export const useBox = <S,>(pick: (b: Box) => S) => useStore(box, pick);
export const rig = new Circuit();

let written = { key: '', code: '' };
/** The easy mode sketch. Read on every change of the bench, so the last one is kept. */
function recipe(lab: Readonly<Record<string, LabValue>>, lang: Lang): string {
  const key = `${lang} ${lab.rules ?? ''}`;
  if (key !== written.key) written = { key, code: write(unpack(lab.rules), lang) };
  return written.code;
}
/** The breadboard seen as a figure, so the code, fault and notes panels work unchanged. */
const figure = (mcu: ChipId): Figure => ({
  id: 'sandbox', mcu, board: { L: 1, W: 1, rot: 0, scale: 1, parts: {}, plug: { at: [0, 0, 0], dir: [1, 0], kind: 'b' } }, wiring: {}, hook: [], parts: {}, need: [], controls: [],
  sim: () => ({ read: [] }), notes: NOTES, sketches: SKETCHES[mcu], ...(speaksPython({ mcu }) ? {} : { recipe }), faults: WRECKS.map((w) => ({ ...w, part: '', fx: 'smoke' as const })),
});
export const FIGURES = Object.fromEntries((Object.keys(CHIP) as ChipId[]).map((c) => [c, figure(c)])) as Record<ChipId, Figure>;
/** The bench as it may stand on the table. Nothing reads the raw save. */
export const saved = () => sane(ws.get().sandbox);
export const useSaved = <S,>(pick: (s: Bench) => S) => useWs((w) => pick(sane(w.sandbox)));
const hasMcu = () => saved().parts.some((p) => isMcu(p.kind));
export const mcuOf = (parts: readonly SandboxPart[]): ChipId => chipOf(parts.find((p) => isMcu(p.kind))?.kind);
export const powered = () => benchOf(ws.get(), FIGURES.uno).usb;
export const usePower = () => useBench(FIGURES.uno, (b) => b.usb);

// Editing -------------------------------------------------------------------
const past: SandboxSave[] = [], future: SandboxSave[] = [];
const steps = () => box.set({ past: past.length, future: future.length });
/** Every change to the bench goes through here, so all of them can be undone. `more` goes on with the last step instead of adding one. */
function commit(next: Partial<Bench>, more = false) {
  const s = saved();
  if (!more || !past.length) past.push(s);
  if (past.length > 80) past.shift();
  future.length = 0;
  const loose = s.soldered && (next.parts !== undefined || next.boards !== undefined) && next.soldered === undefined;
  ws.set({ sandbox: { parts: next.parts ?? s.parts, boards: next.boards ?? s.boards, soldered: loose ? false : (next.soldered ?? s.soldered) } });
  steps();
  if (loose) toast(BOX.loose);
}
/** One step through what was built, backwards or forwards again. */
function travel(from: SandboxSave[], to: SandboxSave[], sound: 'lift' | 'snap') {
  const s = from.pop();
  if (!s) return;
  to.push(saved());
  lastNudge = null;
  ws.set({ sandbox: s });
  steps();
  box.set({ tool: null });
  session.set({ sel: null, fault: null });
  tidy();
  rig.mend();
  play(sound);
}
export const undo = () => travel(past, future, 'lift');
export const redo = () => travel(future, past, 'snap');
/** Knobs and values change without filling the undo list. */
export const adjust = (id: string, v: Record<string, LabValue>) => { const s = saved(); ws.set({ sandbox: { ...s, parts: s.parts.map((p) => (p.id === id ? { ...p, v: { ...p.v, ...v } } : p)) } }); };
export const partName = (p: Pick<SandboxPart, 'kind'>) => KIND[p.kind].name;
export const boardOf = (id: string | null) => (id && /^bb[1-3]$/.test(id) ? (saved().boards.find((b) => b.n === Number(id[2])) ?? null) : null);

/** Takes a part away, with every wire that was held by its own terminals. */
export function remove(id: string) {
  const { parts, boards } = saved(), b = boardOf(id);
  if (b) {
    const gone = (h: Hole) => !isTerm(h) && split(h)[2] === b.n;
    const left = parts.filter((p) => !p.at.some(gone)), lost = parts.length - left.length;
    commit({ boards: boards.filter((x) => x !== b), parts: left });
    if (lost) toast(fill(BOX.wentWith, { n: lost }), { undo });
  } else commit({ parts: parts.filter((p) => p.id !== id && !p.at.some((h) => isTerm(h) && unterm(h)[0] === id)) });
  rig.state.delete(id);
  session.set({ sel: null });
  tidy();
  play('lift');
}
/** Probes and marks that pointed at something that is no longer there. */
function tidy() {
  const { parts, boards } = saved(), all = new Set(terms(parts)), keep = (h: Hole | null) => (h && (isTerm(h) ? all.has(h) : valid(h, boards)) ? h : null), b = box.get();
  box.set({ hole: null, pin: keep(b.pin), red: keep(b.red), black: keep(b.black), probes: b.probes.map(keep) });
}
function crowded(parts: readonly SandboxPart[]) {
  if (parts.length < LIMIT.parts) return false;
  const say = fill(BOX.crowded, { n: LIMIT.parts });
  if (!tease('many', say)) toast(say);
  play('error');
  return true;
}
/** A message in burning letters is on the board, so the usual jokes wait until it is over. */
let party = false;
/** A puzzle makes way for whatever is opened, and undo brings back the visitor's own build instead of the puzzle. */
function makeWay(): boolean {
  const own = comeBack(ws.get());
  if (own) { past.length = future.length = 0; ws.set(own); }
  return own !== null;
}
/** Swaps the whole bench for another one, which can be undone. */
function lay(parts: SandboxPart[], boards: Slab[], probes: readonly (Hole | null)[] = []) {
  makeWay();
  const old = new Set(saved().parts.map((p) => p.id + p.at.join() + p.on?.join()));
  party = false;
  stop();
  rig.mend();
  commit({ parts, boards, soldered: false });
  box.set({ tool: null, hole: null, pin: null, red: null, black: null, probes: [0, 1, 2, 3].map((i) => probes[i] ?? null) });
  session.set({ sel: null, fault: null, fresh: parts.filter((p) => !old.has(p.id + p.at.join() + p.on?.join())).map((p) => p.id) });
}

/** Takes over a bench that was worked out somewhere else, such as by the blocks. It can be undone like any other step. */
export function bring(b: Bench, fresh: readonly string[]) { commit({ parts: b.parts, boards: b.boards }); session.set({ fresh, sel: null }); play('snap'); }
/** Where something in hand would land, and whether it may. */
export type Landing = { ok: boolean; at?: Hole[]; on?: [number, number, number]; slab?: Slab };
/** Works out what happens when the thing in hand is let go at a point of the table. */
export function landing(t: Tool, x: number, y: number, keep?: Landing | null): Landing | null {
  const b = saved();
  if (t.id === 'board') {
    const [w, d] = t.turn % 2 ? [DEEP, wide(t.cols)] : [wide(t.cols), DEEP], id = t.n ? boardId(t.n) : undefined;
    const to = roomFor(w, d, [x, y], obstacles(b, id), 3);
    return { ok: to !== null, slab: { n: t.n ?? 0, cols: t.cols, turn: t.turn, x: (to?.[0] ?? x) - wide(t.cols) / 2, y: (to?.[1] ?? y) - DEEP / 2 } };
  }
  if (t.id !== 'place') return null;
  const part = t.part ? b.parts.find((p) => p.id === t.part) : undefined, seat = seatNear(t.kind, x, y, b, { part, keep: keep?.at });
  if (seat) return seat;
  const [w, d] = sizeOn({ kind: t.kind, v: t.v }, t.turn), to = roomFor(w, d, [x, y], obstacles(b, t.part), 2);
  return { ok: to !== null, on: [to?.[0] ?? x, to?.[1] ?? y, t.turn] };
}
/** Puts down whatever is in hand. False when it does not fit there. */
export function settle(t: Tool, to: Landing): boolean {
  const { parts, boards } = saved();
  if (!to.ok) { toast(t.id === 'place' ? fill(to.at ? BOX.full : BOX.noFit, { part: KIND[t.kind].name, h: to.at?.find((h) => isFull(h, parts, t.part)) ?? '' }) : BOX.noRoom); play('error'); return false; }
  if (t.id === 'board') {
    const slab = to.slab!;
    if (t.n) commit({ boards: boards.map((b) => (b.n === t.n ? slab : b)) }); else {
      const n = [1, 2, 3].find((i) => !boards.some((b) => b.n === i));
      if (!n) { toast(BOX.boardsMost); play('error'); return false; }
      commit({ boards: [...boards, { ...slab, n }] });
      session.set({ sel: boardId(n), fresh: [boardId(n)] });
    }
    play('snap');
    return true;
  }
  if (t.id !== 'place') return false;
  if (!t.part && crowded(parts)) return false;
  const id = t.part ?? nameFor(t.kind, parts), was = parts.find((p) => p.id === id);
  const at = to.at ?? [];
  // Put back where it came from, so there is nothing to undo.
  if (was && was.at.join() === at.join() && was.on?.join() === to.on?.join()) { play('snap'); return true; }
  commit({ parts: was ? moved(was, { at, on: to.on }, { parts, boards }) : [...parts, { id, kind: t.kind, v: t.v, at, ...(to.on ? { on: to.on } : {}) }] });
  play('snap');
  session.set({ sel: id, fresh: was ? [] : [id] });
  if (to.at && shorted(KIND[t.kind], to.at)) toast(fill(BOX.sameClip, { part: KIND[t.kind].name }));
  return true;
}
/** The last part that was moved with the arrows. A quick series of steps is undone in one go. */
let lastNudge: { id: string; t: number } | null = null;
/** Moves a part or a board by one step: one hole on a breadboard, half a centimetre on the table. `dx` is to the right and `dy` to the front. */
export function nudge(id: string, dx: -1 | 0 | 1, dy: -1 | 0 | 1): boolean {
  const b = saved(), slab = boardOf(id), p = b.parts.find((x) => x.id === id), more = lastNudge?.id === id && performance.now() - lastNudge.t < 900;
  const done = (next: Partial<Bench>) => { commit(next, more); lastNudge = { id, t: performance.now() }; play('snap'); return true; };
  const no = (say: L10n) => { toast(say); play('error'); return false; };
  /** The first free place in that direction, so things can get past each other. */
  const slide = (w: number, d: number, x: number, y: number) => { const taken = obstacles(b, id); for (let i = 1; i <= 60; i++) { const q: [number, number] = [x + dx * i * PITCH * 2, y + dy * i * PITCH * 2], to = roomFor(w, d, q, taken, 1); if (to && Math.hypot(to[0] - q[0], to[1] - q[1]) < 0.01) return q; } return null; };
  if (slab) {
    const r = boardRect(slab), to = slide(r.x1 - r.x0, r.y1 - r.y0, (r.x0 + r.x1) / 2, (r.y0 + r.y1) / 2);
    return to ? done({ boards: b.boards.map((s) => (s === slab ? { ...slab, x: to[0] - wide(slab.cols) / 2, y: to[1] - DEEP / 2 } : s)) }) : no(BOX.tableEnds);
  }
  if (!p || p.kind === 'wire') return false;
  if (p.on) {
    const to = slide(...sizeOn(p, p.on[2]), p.on[0], p.on[1]);
    return to ? done({ parts: moved(p, { at: [], on: [to[0], to[1], p.on[2]] }, b) }) : no(BOX.tableEnds);
  }
  const s = slabOf(split(p.at[0])[2], b.boards)!, [u, v] = spin(dx, dy, ((4 - s.turn) % 4) as Turn) as [-1 | 0 | 1, -1 | 0 | 1], fit = KIND[p.kind].fit;
  const at = beside(p, u, v, b);
  return at ? done({ parts: moved(p, { at }, b) }) : no(v && fit !== 'free' && fit !== 'row' ? fill(BOX.bridges, { part: partName(p) }) : BOX.boardEnds);
}
/** What Ctrl+C has taken from the table. */
let clip: Pick<SandboxPart, 'kind' | 'v'> | null = null;
export function copyPart(): boolean {
  const p = saved().parts.find((x) => x.id === session.get().sel);
  if (!p || p.kind === 'wire') return false;
  clip = { kind: p.kind, v: p.v };
  toast(fill(BOX.copied, { part: partName(p) }));
  play('tick');
  return true;
}
export const pastePart = (): boolean => clip !== null && autoPlace(clip.kind, clip.v) !== null;
/** Picks up a part from the box of parts, or one that is already on the table. */
export function take(kind: string, o: { v?: SandboxPart['v']; part?: string } = {}) {
  // Red for plus, black for ground, and the rest in turn, unless the visitor picks a colour.
  if (kind === 'wire') { box.set({ tool: { id: 'wire', color: String(o.v?.color ?? 'auto'), from: null }, pin: null }); session.set({ sel: null }); play('tick'); return; }
  if (!o.part && isMcu(kind) && hasMcu()) { toast(BOX.oneMcu); play('error'); return; }
  const was = o.part ? saved().parts.find((p) => p.id === o.part) : undefined;
  box.set({ tool: { id: 'place', kind, v: { ...defaults(KIND[kind]), ...o.v }, turn: was?.on?.[2] ?? 0, ...(o.part ? { part: o.part } : {}) }, pin: null });
  if (!o.part) session.set({ sel: null });
  play('tick');
}
export function takeBoard(cols: number, n?: number) {
  const { boards } = saved(), was = boards.find((b) => b.n === n);
  if (!was && boards.length >= LIMIT.boards) { toast(BOX.boardsMost); play('error'); return; }
  box.set({ tool: { id: 'board', cols: toCols(cols), turn: was?.turn ?? 0, ...(was ? { n } : {}) }, pin: null });
  play('tick');
}
/** Next colour of wire, so neighbours are easy to tell apart. Red and black are kept for power. */
function hue(from?: Hole, to?: Hole): string {
  const ground = (h?: Hole) => h !== undefined && (isTerm(h) ? /^(GND|-|K)$/.test(label(unterm(h)[1])) : split(h)[0].endsWith('-')), plus = (h?: Hole) => h !== undefined && (isTerm(h) ? /^(5V|3V3|VCC|VIN|V\+|\+)$/.test(label(unterm(h)[1])) : split(h)[0].endsWith('+'));
  if (ground(from) || ground(to)) return 'black';
  if (plus(from) || plus(to)) return 'red';
  const used = saved().parts.filter((p) => p.kind === 'wire').map((p) => p.v.color), free = WIRES.filter((c) => c !== 'red' && c !== 'black');
  return [...free].sort((a, b) => used.filter((c) => c === a).length - used.filter((c) => c === b).length)[0];
}
/** Joins two points with a wire. False when one of them is taken. */
export function connect(a: Hole, b: Hole, color?: string): boolean {
  const { parts } = saved();
  if (a === b || crowded(parts)) return false;
  const busy = [a, b].find((h) => isFull(h, parts));
  if (busy) { toast(isTerm(busy) ? fill(BOX.pinBusy, { h: label(unterm(busy)[1]) }) : fill(BOX.full, { h: busy })); play('error'); return false; }
  if (net(a) === net(b)) { toast(BOX.sameNet); play('error'); return false; }
  const id = nameFor('wire', parts);
  commit({ parts: [...parts, { id, kind: 'wire', at: [a, b], v: { color: color ?? hue(a, b) } }] });
  session.set({ fresh: [id] });
  play('snap');
  return true;
}
/** Puts a part where there is room, for anyone who would rather not aim. Small parts bring a breadboard along when there is none. */
export function autoPlace(kind: string, v: SandboxPart['v'] = {}): string | null {
  const b = saved(), k = KIND[kind];
  if (isMcu(kind) && hasMcu()) { toast(BOX.oneMcu); play('error'); return null; }
  if (crowded(b.parts)) return null;
  const to = settled(kind, { ...defaults(k), ...v }, b);
  if (!to) { toast(BOX.noRoom); play('error'); return null; }
  const { id } = to.part, add = to.boards.find((s) => !b.boards.includes(s));
  commit({ boards: to.boards, parts: [...b.parts, to.part] });
  box.set({ tool: null, pin: null });
  session.set({ sel: id, fresh: [...(add ? [boardId(add.n)] : []), id] });
  play('snap');
  return id;
}
export function autoBoard(cols: number) {
  const b = saved();
  if (b.boards.length >= LIMIT.boards) { toast(BOX.boardsMost); play('error'); return; }
  const slab = spare(b, toCols(cols));
  if (!slab) { toast(BOX.noRoom); play('error'); return; }
  commit({ boards: [...b.boards, slab] });
  box.set({ tool: null, pin: null });
  session.set({ sel: boardId(slab.n), fresh: [boardId(slab.n)] });
  play('snap');
}
/** Runs the wires a part still needs, and opens an example for the whole bench unless the visitor is writing their own. */
export function autoWire(id: string): boolean {
  const b = saved(), p = b.parts.find((x) => x.id === id);
  if (!p) return false;
  const w = wireUp(id, b);
  if (typeof w === 'string') { toast(w === 'mcu' ? BOX.needBoard : w === 'done' ? fill(BOX.isWired, { part: partName(p) }) : w === 'pins' ? BOX.noPins : BOX.noRoom); play(w === 'done' ? 'tick' : 'error'); return false; }
  commit({ parts: w.parts, boards: w.boards });
  session.set({ fresh: w.added });
  play('snap');
  const f = FIGURES[mcuOf(w.parts)], shown = benchOf(ws.get(), f), mine = sketchId(f, shown) === MINE && codeOf(f, shown) !== example.code;
  const shows = !mine && exampleFor(w.parts, langNow())?.parts.includes(id);
  if (shows) openExample(false);
  // Albatany comments on the new wires, so a message on top would only be in the way.
  if (!ws.get().coach || !shows) toast(fill(shows ? BOX.wiredUp : BOX.wiredOnly, { part: partName(p) }), { undo });
  return true;
}
/** The last example this page wrote, so it may be replaced by a newer one without asking. */
const example = { code: '', unless: false };
/** Writes the example for whatever is wired up right now, and keeps the old sketch within reach. */
export function openExample(say = true): boolean {
  const s = exampleFor(saved().parts, langNow(), example.unless);
  if (!s) { const { parts } = saved(); toast(!hasMcu() ? BOX.noMcu : speaksPython({ mcu: mcuOf(parts) }) && pinsInUse(parts).length ? BOX.noPython : BOX.noExample); play('error'); return false; }
  const f = FIGURES[mcuOf(saved().parts)], old = benchOf(ws.get(), f), was = codeOf(f, old);
  if (was === s.code && sketchId(f, old) === MINE) return true;
  stop();
  example.code = s.code;
  patchBench(f, withSketch(f, old, MINE, s.code));
  if (say) toast(BOX.exampleOpen, was !== undefined && was !== s.code ? { undo: () => patchBench(f, { code: old.code, py: old.py, lab: old.lab }) } : {});
  return true;
}
/** Turns whatever is in hand or selected by a quarter. */
export function turnIt() {
  const { tool } = box.get(), { sel } = session.get(), b = saved(), slab = boardOf(sel);
  if (tool?.id === 'place' || tool?.id === 'board') { box.set({ tool: { ...tool, turn: ((tool.turn + 1) % 4) as Turn } }); play('tick'); return; }
  if (slab) {
    const next = { ...slab, turn: ((slab.turn + 1) % 4) as Turn }, r = boardRect(next), [w, d] = [r.x1 - r.x0, r.y1 - r.y0], to = roomFor(w, d, [(r.x0 + r.x1) / 2, (r.y0 + r.y1) / 2], obstacles(b, sel!), 3);
    if (!to) { toast(BOX.noRoom); play('error'); return; }
    commit({ boards: b.boards.map((x) => (x === slab ? { ...next, x: to[0] - wide(slab.cols) / 2, y: to[1] - DEEP / 2 } : x)) });
    play('snap');
    return;
  }
  const p = b.parts.find((x) => x.id === sel), next = p && p.kind !== 'wire' && rotated(p, b);
  if (!p || !next) { if (p) { toast(fill(BOX.noTurn, { part: partName(p) })); play('error'); } return; }
  if (next.on) { const [w, d] = sizeOn(p, next.on[2]), to = roomFor(w, d, [next.on[0], next.on[1]], obstacles(b, p.id), 2); if (!to) { toast(BOX.noRoom); play('error'); return; } next.on = [to[0], to[1], next.on[2]]; }
  commit({ parts: b.parts.map((x) => (x === p ? { ...p, ...next } : x)) });
  play('snap');
}
/** Makes a breadboard wider or narrower. Parts that no longer reach a hole go back to the box. */
export function resize(n: number, cols: number) {
  const s = saved(), old = s.boards.find((b) => b.n === n), next = toCols(cols);
  if (!old || next === old.cols) return;
  const boards = s.boards.map((b) => (b === old ? { ...b, cols: next } : b)), parts = s.parts.filter((p) => p.at.every((h) => isTerm(h) || valid(h, boards))), lost = s.parts.length - parts.length;
  commit({ boards, parts });
  tidy();
  play('snap');
  if (cols > LIMIT.maxCols) tease('huge', fill(BOX.biggest, { c: LIMIT.maxCols }));
  if (lost) toast(fill(BOX.fellOff, { n: lost }), { undo });
}
/** A tap on a hole or a terminal: it means whatever is in hand. */
export function tap(h: Hole) {
  const { tool, pin, black } = box.get(), { parts } = saved();
  if (!tool || tool.id === 'place' || tool.id === 'board') { box.set({ pin: pin === h ? null : h }); session.set({ sel: null, layer: null }); play('tick'); return; }
  if (tool.id === 'red') { box.set({ red: h, tool: black ? null : { id: 'black' } }); play('tick'); return; }
  if (tool.id === 'black') { box.set({ black: h, tool: null }); play('tick'); return; }
  if (tool.id === 'ch') { box.set({ probes: box.get().probes.map((p, i) => (i === tool.n ? h : p)), tool: null }); play('tick'); return; }
  if (!tool.from) {
    if (isFull(h, parts)) { toast(isTerm(h) ? fill(BOX.pinBusy, { h: label(unterm(h)[1]) }) : fill(BOX.full, { h })); play('error'); return; }
    box.set({ tool: { ...tool, from: h } });
    play('tick');
  } else if (tool.from === h) box.set({ tool: { ...tool, from: null } });
  else if (connect(tool.from, h, tool.color === 'auto' ? undefined : tool.color)) box.set({ tool: { ...tool, from: null } });
}
/** Backs out one step at a time: first the started wire, then the tool, then the selection. */
export function cancel() {
  const { tool, pin } = box.get();
  if (tool?.id === 'wire' && tool.from) box.set({ tool: { ...tool, from: null } });
  else if (tool) box.set({ tool: null });
  else if (pin) box.set({ pin: null });
  else session.set({ sel: null });
}
export function swapLegs(p: SandboxPart) {
  if (p.on) return;
  commit({ parts: saved().parts.map((q) => (q.id === p.id ? { ...q, at: [...q.at].reverse() } : q)) });
  play('snap');
}
export { ends, partRect, placeOf, slabOf, onSlab, term, GRID };

// Bench actions -------------------------------------------------------------
let shift = 0;
const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
export function clear() {
  shift++;
  stop();
  const n = saved().parts.length + saved().boards.length;
  if (n) commit({ parts: [], boards: [], soldered: false });
  patchBench(FIGURES.uno, { usb: false });
  rig.mend();
  box.set({ tool: null, pin: null, red: null, black: null, probes: START.probes });
  session.set({ sel: null, fault: null, busy: null, iron: null });
  play('lift');
  if (n) toast(BOX.cleared, { undo });
}
export async function solder() {
  const s = saved();
  if (!s.parts.length) { toast(UI.nothingToSolder); return; }
  if (s.soldered) { toast(BOX.isProto); return; }
  const mine = ++shift;
  const joints = s.parts.flatMap((p) => p.at.flatMap((h, joint) => (isTerm(h) ? [] : [{ part: p.id, joint }])));
  const pace = Math.min(90, 2400 / joints.length);
  session.set({ busy: 'solder' });
  if (!calm()) for (const [i, iron] of joints.entries()) {
    session.set({ iron });
    if (i % Math.ceil(70 / pace) === 0) play('sizzle');
    await wait(pace);
    if (mine !== shift) return;
  }
  session.set({ busy: null, iron: null });
  commit({ soldered: true });
  toast(BOX.proto, { undo });
}
export function power(on = !powered()) {
  if (on) {
    if (!saved().parts.some((p) => isMcu(p.kind) || isSource(p.kind))) { toast(BOX.noSource); play('error'); return false; }
  } else stop();
  patchBench(FIGURES.uno, { usb: on });
  play(on ? 'plug' : 'unplug');
  return true;
}
/** Copies the workspace into the circuit. */
function sync() {
  const { parts, soldered } = saved();
  const b = box.get();
  Object.assign(rig, { parts, soldered, usb: powered(), hw: hwNow(), ammeter: b.meter === 'A' && b.red && b.black ? [b.red, b.black] : null, probes: b.scope ? b.probes : [] });
}
export async function run() {
  if (session.get().busy) return;
  if (!hasMcu()) { toast(BOX.noMcu); play('error'); return; }
  if (!powered() && !power(true)) return;
  stop();
  sync();
  for (let i = 0; i < 4; i++) rig.step(33);
  const m = rig.mcu!;
  if (!rig.awake) {
    const say = fill(BOX.noPower, { v: si(Math.max(0, rig.supply(m)), 'V') });
    if (!tease('dark', say)) toast(say, { bad: true });
    play('error');
    return;
  }
  await launch(FIGURES[rig.chip], false, rig.signals());
}
const labNow = () => benchOf(ws.get(), FIGURES.uno).lab;
export function loadStarter(s: Pick<Starter, 'name' | 'parts' | 'sketch' | 'probes' | 'boards'>) {
  const had = saved().parts.length > 0;
  lay(s.parts, s.boards, s.probes);
  const f = FIGURES[mcuOf(s.parts)];
  if (s.sketch) patchBench(f, withSketch(f, benchOf(ws.get(), f), s.sketch));
  session.set({ deck: s.sketch ? 'code' : 'study' });
  play('snap');
  // On an empty table there is nothing to bring back, and Albatany already says what comes next.
  if (had || !ws.get().coach) toast(fill(s.sketch ? BOX.loaded : BOX.loadedPlain, { name: s.name }), { undo });
}

// Easy mode -----------------------------------------------------------------
/** Where every part sits. Two circuits with the same print are the same build. */
const print = (parts: readonly SandboxPart[]) => parts.map((p) => `${p.kind}${p.kind === 'led' ? p.v.color : ''}@${p.at.join()}${p.on?.join() ?? ''}`).sort().join(' ');
/** Whether the board holds exactly what these rules ask for. */
export const matches = (rules: readonly Rule[], parts: readonly SandboxPart[]) => { const b = assemble(rules); return b !== null && print(b.parts) === print(parts); };
export function useRules(): Rule[] {
  const s = useBench(FIGURES.uno, (b) => b.lab.rules);
  return useMemo(() => unpack(s), [s]);
}
/** Puts the circuit the rules need on the board. Sensors keep the values they were set to. */
export function build(rules: readonly Rule[] = unpack(labNow().rules)): boolean {
  const b = assemble(rules);
  if (!b) { toast(fill(EASY.noPins, { board: 'Uno' }), { bad: true }); play('error'); return false; }
  // The rules were kept with the puzzle, so they move over to the bench that comes back.
  if (makeWay()) patchBench(FIGURES.uno, { lab: { ...labNow(), rules: pack(rules), sketch: EASY_SKETCH } });
  const old = saved().parts;
  lay(b.parts.map((p) => { const q = old.find((x) => x.id === p.id && x.kind === p.kind); return q && p.kind !== 'led' && p.kind !== 'wire' ? { ...p, v: { ...p.v, ...q.v } } : p; }), b.boards);
  play('snap');
  return true;
}
/** Changes the rules. The board follows along as long as nobody has rewired it by hand. */
export function setRules(next: readonly Rule[]) {
  const { parts } = saved();
  const mine = !parts.length || matches(unpack(labNow().rules), parts);
  if (next.length > LIMIT.rules) { toast(fill(EASY.most, { n: LIMIT.rules })); return; }
  stop();
  patchBench(FIGURES.uno, { lab: { ...labNow(), rules: pack(next), sketch: EASY_SKETCH } });
  if (mine && next.length && !matches(next, parts)) build(next);
}
export function openTemplate(t: Template) {
  const had = saved().parts.length > 0;
  patchBench(FIGURES.uno, { lab: { ...labNow(), rules: pack(t.rules), sketch: EASY_SKETCH } });
  if (!build(t.rules)) return;
  session.set({ deck: 'code' });
  if (had || !ws.get().coach) toast(fill(BOX.loaded, { name: t.name }), { undo });
}
/** A finished project around one of the less common parts, with the sketch that suits it. */
export function openKit(k: Kit) {
  const had = saved().parts.length > 0, b = kitBench(k);
  lay(b.parts, b.boards);
  example.unless = k.unless === true;
  openExample(false);
  session.set({ deck: 'code' });
  play('snap');
  if (had || !ws.get().coach) toast(fill(BOX.loaded, { name: k.name }), { undo });
}
/** Writes a message in resistors that burn out one letter after another. */
export function spell(text: string): boolean {
  const b = banner(text);
  if (!b) { toast(BOX.tooLong); play('error'); return false; }
  lay(b.parts, b.boards);
  party = true;
  play('snap');
  toast(fill(BOX.spelled, { n: b.resistors }), { undo });
  return true;
}
export async function wreck(id: string) {
  const w = WRECKS.find((x) => x.id === id);
  if (!w) return;
  lay(w.parts, stack(GRID));
  patchBench(FIGURES.uno, { usb: true });
  session.set({ fault: id, deck: 'fault' });
  play('plug');
}
export async function repair() {
  const w = WRECKS.find((x) => x.id === session.get().fault);
  rig.mend();
  if (w) commit({ parts: w.good, boards: stack(GRID) });
  session.set({ fault: null, sel: null });
  play('snap');
  toast(BOX.mended, w ? { undo } : {});
}

// Status --------------------------------------------------------------------
export const burnt = () => saved().parts.some((p) => rig.state.get(p.id)?.burnt) || rig.dead.size > 0;
export function statusNow(s: Bench, o: { usb: boolean; running: boolean; fault: boolean; busy: boolean }): Status {
  if (o.fault) return 'FAULT!';
  if (o.busy) return 'SOLDERING';
  if (o.running) return 'RUNNING';
  if (o.usb) return 'POWERED';
  if (!s.parts.length) return 'BARE PCB';
  return s.soldered ? 'READY' : 'ASSEMBLING';
}
export function stepNow(s: Bench, o: { usb: boolean; running: boolean; fault: boolean }): Step {
  if (o.fault) return 'repair';
  if (!s.parts.length) return 'place';
  if (!o.usb) return 'usb';
  return s.parts.some((p) => isMcu(p.kind)) && !o.running ? 'upload' : 'break';
}

// Measurements --------------------------------------------------------------
type Row = Reading & { value: string };
const row = (label: L10n, value: string, state?: Reading['state']): Row => ({ label, value, ...(state ? { state } : {}) });
const near0 = (v: number) => (Math.abs(v) < 5e-7 ? 0 : v);
/** What the multimeter shows, as text. */
export function meterText(m: Meter, mode: MeterMode): { text: string; note?: L10n } {
  if (m.state === 'none') return { text: '----', note: BOX.bothFirst };
  if (m.state === 'live') return { text: '----', note: BOX.offFirst };
  if (m.state === 'fuse') return { text: '----', note: BOX.fuseGone };
  if (m.state === 'open') return { text: 'OL', note: BOX.noPath };
  return { text: mode === 'V' ? si(Math.abs(m.value) < 5e-4 ? 0 : m.value, 'V', 4) : mode === 'A' ? si(near0(m.value), 'A') : si(m.value, 'Ω') };
}
/** Live numbers for one part. */
export function readings(p: SandboxPart): Row[] {
  const { i, p: w } = rig.sol;
  const s = rig.of(p.id);
  const n = KIND[p.kind].legs.length;
  const V = (a: number, b: number) => { const v = rig.between(p, a, b); return si(Math.abs(v) < 5e-3 ? 0 : v, 'V'); };
  const heat = row(BOX.temp, `${Math.round(s.temp)} °C`, s.temp > 60 ? grade(s.temp, 60, 110) : undefined);
  const amps = Math.abs(i[p.id] ?? 0);
  if (p.kind === 'wire') return [row(BOX.volts, si(near0(rig.volts(p.at[0]) - rig.volts(rig.zero)), 'V')), row(BOX.amps, si(near0(amps), 'A'))];
  if (isMcu(p.kind)) return [row(BOX.supplied, si(near0(rig.supply(p)), 'V')), row(BOX.drawn, si(near0(amps), 'A'), grade(amps, 0.4, 0.5)), heat];
  if (p.kind === 'relay') return [row(BOX.coil, V(0, 1)), row(BOX.amps, si(near0(amps), 'A')), row(BOX.contact, `COM ${s.on ? 'NO' : 'NC'}`)];
  if (p.kind === 'npn') { const [E, B, C] = p.v.flip ? [2, 1, 0] : [0, 1, 2]; return [row(L0('Vbe'), V(B, E)), row(L0('Vce'), V(C, E)), row(BOX.amps, si(near0(amps), 'A')), heat]; }
  if (p.kind === 'nmos') { const [G, D, S] = p.v.flip ? [2, 1, 0] : [0, 1, 2]; return [row(L0('Vgs'), V(G, S)), row(L0('Vds'), V(D, S)), row(BOX.amps, si(near0(amps), 'A')), heat]; }
  if (p.kind === 'pot') return [row(L0('A ke B', 'A to B'), V(0, 2)), row(L0('W ke B', 'W to B'), V(1, 2)), heat];
  if (p.kind === 'servo') return [row(BOX.supplied, si(near0(rig.supply(p)), 'V')), row(BOX.angle, `${Math.round(s.angle)}°`)];
  const more = EXTRA[p.kind]?.reads?.(rig.common(p)).map(([l, v]) => row(l, v)) ?? [];
  if (isSource(p.kind) && more.length) return more;
  if ((['sense', 'climate', 'meter'].includes(KIND[p.kind].cat) || p.kind === 'touch') && n > 2) return [row(BOX.supplied, si(near0(rig.supply(p)), 'V')), ...KIND[p.kind].legs.flatMap((l, k) => (/^(DO|AO|OUT|AOUT|S|SIG)$/.test(net(l)) ? [row(L0(label(l)), si(near0(rig.between(p, k, legAt(p.kind, 'GND'))), 'V'))] : [])), ...more];
  if (more.length) return n > 2 && legAt(p.kind, 'VCC') >= 0 ? [row(BOX.supplied, si(near0(rig.supply(p)), 'V')), ...more] : more;
  if (n > 2 && p.kind !== 'btn' && p.kind !== 'sw' && p.kind !== 'rgb') return [row(BOX.supplied, si(near0(rig.supply(p)), 'V'))];
  if (n > 2) return p.kind === 'rgb' ? ['R', 'G', 'B'].map((c, k) => row(L0(c), si(near0(Math.abs(i[`${p.id}.${k}`] ?? 0)), 'A'))) : [];
  return [
    row(BOX.volts, V(0, 1)),
    row(BOX.amps, si(near0(amps), 'A'), p.kind === 'led' ? grade(amps, 0.021, LED_MAX) : undefined),
    row(BOX.watts, si(near0(Math.abs(w[p.id] ?? 0)), 'W')),
    ...(p.kind === 'motor' ? [row(BOX.speed, `${fix(Math.abs(s.rpm), 0)} rpm`)] : []),
    ...(p.kind === 'supply' ? [row(BOX.mode, s.on ? 'CC' : 'CV', s.on ? 'warn' : undefined)] : [heat]),
  ];
}
const L0 = (id: string, en = id): L10n => ({ id, en });
export function whyText(p: SandboxPart, why: Why, amps: number): L10n {
  return fill(UI.causeWhy[why], { part: partName(p), n: si(amps, 'A') });
}
/** What to do about it, with the numbers of this very circuit. */
function cure(p: SandboxPart, why: Why): L10n {
  const volts = Math.max(5, ...rig.parts.filter((q) => q.kind === 'supply').map((q) => Number(q.v.volts)));
  if (p.kind === 'led' && why === 'current') return fill(BOX.cureLed, { r: si(forLed(volts, p.v.color as LedColor), 'Ω'), v: si(volts, 'V') });
  if (why === 'heat' && p.kind === 'res') return fill(BOX.cureRes, { w: si(rig.of(p.id).watts, 'W') });
  if (why === 'volts' && p.kind === 'ecap') return fill(BOX.cureCap, { v: si(volts, 'V') });
  return BOX.cure[why];
}

// Clock ---------------------------------------------------------------------
let raf = 0;
let at = 0;
let idle = 0;
let tripped = false;
let clicks = '';
let horns = 0;
let sagging = 0;
/** Parts that blew up a moment ago, for the drawing to animate. */
export const booms = store<{ list: readonly { id: string; t: number }[] }>({ list: [] });
function boom(ids: string[], now: number): boolean {
  const loud = now - (booms.get().list.at(-1)?.t ?? -1e3) > 90;
  booms.set({ list: [...booms.get().list.filter((b) => now - b.t < 2500), ...ids.map((id) => ({ id, t: now }))].slice(-40) });
  return loud;
}

function frame(now: number) {
  raf = requestAnimationFrame(frame);
  if (document.hidden) { at = now; return; }
  const ms = now - at;
  // On a crowded board the drawing gives way, so the page stays quick to the touch.
  if (ms < Math.max(30, rig.cost * 2.5)) return;
  at = now;
  const b = box.get();
  sync();
  const warm = [...rig.state.values()].some((s) => s.temp > AMBIENT + 0.5 || s.rpm);
  // A few steps after the power goes, nothing moves any more and the solver can rest.
  idle = rig.usb || warm || b.meter ? 0 : idle + 1;
  if (idle > 8) { hold('buzzer', 0); hold('meter', 0); cancelAnimationFrame(raf); raf = 0; return; }
  rig.step(Math.min(100, ms));
  const gone = rig.events.splice(0).flatMap((e) => { const p = rig.parts.find((q) => q.id === e.part); return p ? [{ p, why: e.why }] : []; });
  if (gone.length) {
    const { p, why } = gone[gone.length - 1];
    const show = boom(gone.map((g) => g.p.id), now);
    if (party) {
      ws.set({ booms: ws.get().booms + gone.length });
      if (rig.parts.every((q) => q.kind !== 'res' || rig.of(q.id).burnt)) { party = false; setTimeout(() => tease('party'), 1400); }
    } else if (!tease(why, cure(p, why), gone.length)) toast(whyText(p, why, rig.of(p.id).amps), { bad: true });
    if (show) play(why === 'reverse' || why === 'heat' ? 'pop' : 'zap');
    if (gone.length === 1 && rig.parts.length < 40) session.set({ sel: p.id });
  }
  if (rig.tripped !== tripped) { tripped = rig.tripped; if (tripped) { if (!session.get().fault && !tease('short', BOX.tripped)) toast(BOX.tripped, { bad: true }); play('relay'); } }
  // A supply that gives everything it may while its voltage has collapsed is feeding a short.
  const s = rig.parts.find((p) => p.kind === 'supply');
  const flat = !!s && rig.of(s.id).on && Number(s.v.volts) > 1 && rig.between(s, 0, 1) < 0.5;
  if (!flat) sagging = 0; else if (sagging >= 0 && (sagging += ms) > 500) { sagging = -1; if (!session.get().fault && !tease('short', BOX.atLimit)) toast(BOX.atLimit, { bad: true }); play('error'); }
  if (session.get().running) {
    if (!rig.awake) { stop(); if (!tease('dark', BOX.lostPower)) toast(BOX.lostPower, { bad: true }); } else { const s = rig.signals(); feed(s.inputs, s.wiring); }
  }
  sounds(b);
  live.set({ hw: rig.hw, on: rig.usb });
  box.set({ tick: b.tick + 1 });
}
function sounds(b: Box) {
  const relays = rig.parts.filter((p) => p.kind === 'relay' || p.kind === 'lock').map((p) => rig.of(p.id).on).join();
  if (relays !== clicks) { if (clicks && relays) play('relay'); clicks = relays; }
  const pose = rig.parts.reduce((t, p) => t + (p.kind === 'servo' ? rig.of(p.id).angle : 0), 0);
  if (Math.abs(pose - horns) > 4) { play('servo'); horns = pose; }
  let hz = 0;
  for (const p of rig.parts) {
    if ((p.kind !== 'buzzer' && p.kind !== 'speaker') || rig.of(p.id).burnt || Math.abs(rig.between(p, 0, 1)) < (p.kind === 'speaker' ? 0.03 : 1.4)) continue;
    const pin = rig.driver(rig.leg(p, '+'));
    const tone = pin === null ? 0 : (rig.hw.pins[pin]?.hz ?? 0);
    // A passive buzzer on steady voltage only clicks once. It needs the pitch to come from the pin.
    hz = Math.max(hz, tone > 30 ? tone : p.kind === 'speaker' || p.v.type === 'passive' ? 0 : 2300);
  }
  hold('buzzer', hz);
  const m = b.meter === 'beep' ? rig.measure('beep', b.red, b.black) : null;
  hold('meter', m?.state === 'ok' && m.value < 30 ? 2000 : 0);
}
/** The clock goes on from now. It stands still while nothing on the table is alive. */
function tickOn() { if (raf) return; at = performance.now(); raf = requestAnimationFrame(frame); }
/** Starts the bench clock. Returns the clean-up. */
export function mount() {
  idle = 0;
  rig.budget = 8;
  const wake = ws.sub(() => { idle = 0; tickOn(); });
  const poke = box.sub(() => { if (idle > 8) { idle = 8; tickOn(); } });
  const off = onReplace(() => { past.length = 0; rig.mend(); box.set(START); });
  tickOn();
  return () => { cancelAnimationFrame(raf); raf = 0; wake(); poke(); off(); shift++; hold('buzzer', 0); hold('meter', 0); box.set({ ...START, past: past.length }); };
}
