import { hold, play } from '../audio/engine';
import { calm } from '../calm';
import type { FigureId } from '../curriculum/ids';
import { loadFigure } from '../curriculum/figures';
import type { Fault, Figure } from '../curriculum/types';
import { fill, type L10n } from '../i18n/types';
import { UI } from '../i18n/ui';
import { warm } from '../physics/models';
import type { Trouble } from '../physics/arena';
import { AMBIENT } from '../physics/ratings';
import { warmScene } from '../render/scene';
import type { Diag } from '../runtime/diag';
import { Host, type Frame } from '../runtime/host';
import type { Wiring } from '../runtime/machine';
import { IDLE, SCREEN, type Hw } from '../runtime/hw';
import type { ArenaSave, BenchSave, LabValue } from '../storage/workspace';
import { flat } from './drawing';
import { append, garble, NO_PLOT, plot } from './serial';
import { benchOf, codeOf, complete, done, hand, labOf, langNow, live, MINE, nextStep, onReplace, patchBench, serial, session, sketchId, smd, source, speaksPython, toast, unsoldered, useSession, useWs, withSketch, ws, type Step } from './state';

/** The jokes arrive with the first thing that goes wrong. */
const tease = (...a: Parameters<typeof import('./egg').tease>) => void import('./egg').then((m) => m.tease(...a));
const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
export { calm };
const here = () => { const f = session.get().figure; return f && { f, b: benchOf(ws.get(), f) }; };
export const faultOf = (f: Figure, id: string | null): Fault | null => f.faults.find((x) => x.id === id) ?? null;
/** Every action checks this ticket, so a slow animation never lands on a bench the visitor has left. */
let shift = 0;

// Sketch thread -------------------------------------------------------------
const host = new Host();
let hw: Hw = IDLE;
let sent = '';
let rest = '';
/** Monitor speed chosen by the visitor. Zero follows the sketch. */
export const monitor = { baud: 0 };

export function clearSerial() { rest = ''; serial.set({ text: '', plot: NO_PLOT, edges: [], us: 0 }); }
function onFrame(f: Frame) {
  hw = f.hw;
  if (f.serial || f.edges.length) {
    const s = serial.get();
    const text = monitor.baud && hw.baud !== SCREEN && monitor.baud !== hw.baud ? garble(f.serial) : f.serial;
    const lines = (rest + text).split('\n');
    rest = lines.pop()!.slice(-400);
    serial.set({ text: append(s.text, text), plot: lines.length ? plot(s.plot, lines) : s.plot, edges: [...s.edges, ...f.edges].slice(-1500), us: hw.ms * 1000 });
  }
  if (f.crash) { stop(); session.set({ crash: f.crash, deck: 'code' }); play('error'); tease('crash', where(f.crash)); } else if (f.hw.out.done) { stop(); session.set({ over: true }); }
  kick();
}
export function stop() {
  host.stop();
  hw = IDLE;
  sent = '';
  hold('buzzer', 0);
  session.set({ running: false });
  kick();
}
export const type = (text: string) => host.send({ type: 'rx', text });
/** What the running controller does right now. */
export const hwNow = () => hw;
/** Hands the sketch what its pins feel, only when that changed. */
export function feed(inputs: Record<string, number>, wiring?: Wiring) {
  const key = JSON.stringify([inputs, wiring]);
  if (key !== sent) { sent = key; host.send({ type: 'inputs', inputs, wiring }); }
}
/** Settings reach the robot while it drives. */
export const tune = (o: Partial<Pick<ArenaSave, 'gains' | 'body'>>) => { const arena = { ...ws.get().arena, ...o }; ws.set({ arena }); host.send({ type: 'tune', gains: arena.gains, body: arena.body }); };
export async function check(code: string, board: Figure['mcu']) {
  if (speaksPython({ mcu: board })) return (await import('../runtime/python')).compilePython(code);
  const { compile } = await import('../runtime/compile');
  return compile(code, board);
}
export const errors = (d: readonly Diag[]) => d.filter((x) => x.severity === 'error');
/** The compiler's words with the line in front, as a tip under a joke. */
const where = ({ line, msg }: { line: number; msg: L10n }): L10n => { const l = fill(UI.line, { n: line }); return { id: `${l.id} ${msg.id}`, en: `${l.en} ${msg.en}` }; };
let late = false;

/** What the arena faults do to the robot. */
export const troubleOf = (f: Figure): Trouble => {
  const t = faultOf(f, session.get().fault)?.set?.trouble;
  return t === 'swapped' ? { swapped: true } : t === 'height' ? { height: 12 } : {};
};
/** Does nothing, so the built-in PID can have the robot to itself. */
const IDLE_SKETCH = 'void setup() {}\nvoid loop() { delay(5); }';
/** Compiles and starts the sketch on screen. False when it does not compile. The breadboard passes in its own wiring. */
export async function launch(f: Figure, quick = false, link?: { inputs: Record<string, number>; wiring: Wiring }): Promise<boolean> {
  const mine = shift;
  const slow = quick || calm() ? 0 : 1;
  session.set({ busy: 'compile', crash: null, over: false, diags: [] });
  const { arena } = ws.get();
  const pid = f.id === 'arena' && arena.mode === 'pid';
  const code = pid ? IDLE_SKETCH : source(f, benchOf(ws.get(), f), langNow(), session.get().fault);
  const [r] = await Promise.all([check(code, f.mcu), wait(420 * slow)]);
  if (mine !== shift) return false;
  session.set({ diags: r.diags });
  if (!r.ok || !r.js) { session.set({ busy: null, deck: 'code' }); play('error'); const e = errors(r.diags)[0]; if (e) tease('code', where(e)); return false; }
  // A computer runs its own files, so there is nothing to send over a cable.
  if (slow && !speaksPython(f)) {
    session.set({ busy: 'upload' });
    for (let i = 0; i < 9; i++) { play('tick'); await wait(95); if (mine !== shift) return false; }
  }
  host.stop();
  hw = IDLE;
  sent = '';
  clearSerial();
  host.start({
    js: r.js, board: f.mcu, wiring: link?.wiring ?? f.wiring, inputs: link?.inputs ?? signals(f),
    ...(f.id === 'arena' ? { arena: { track: arena.track, gains: pid ? arena.gains : null, trouble: troubleOf(f), body: arena.body } } : {}),
  }, onFrame, () => { stop(); toast(UI.workerFailed, { bad: true }); });
  session.set({ busy: null, running: true });
  patchBench(f, { uploaded: true });
  if (!pid) done(f.id, 'code');
  play('done');
  if (!late && !quick && new Date().getHours() < 4) { late = ws.get().jokes; tease('night'); }
  kick();
  return true;
}

// Bench actions -------------------------------------------------------------
export function strip() {
  const h = here();
  if (!h) return;
  shift++;
  stop();
  const before = h.b;
  patchBench(h.f, { placed: [], soldered: [], usb: false, uploaded: false });
  session.set({ fault: null, busy: null, iron: null, sel: null, fresh: [] });
  play('lift');
  if (before.placed.length) toast(UI.stripped, { undo: () => patchBench(h.f, before) });
}
function drop(f: Figure, ids: readonly string[]) {
  const b = benchOf(ws.get(), f);
  patchBench(f, { placed: [...b.placed, ...ids.filter((id) => !b.placed.includes(id))] });
  session.set({ fresh: ids });
  if (complete(f, benchOf(ws.get(), f))) done(f.id, 'build');
}
export async function placeSmd() {
  const h = here();
  if (!h || session.get().busy) return;
  const mine = ++shift;
  const todo = smd(h.f).filter((id) => !h.b.placed.includes(id));
  if (!todo.length) { toast(UI.smdDone); return; }
  session.set({ busy: 'smd' });
  drop(h.f, todo);
  for (let i = 0; i < Math.min(todo.length, 14); i++) { play('snap'); await wait(calm() ? 0 : 55); if (mine !== shift) return; }
  play('sizzle');
  session.set({ busy: null });
}
export function placePart(id?: string) {
  const h = here();
  if (!h || session.get().busy) return;
  const left = hand(h.f).filter((x) => !h.b.placed.includes(x));
  const next = id && left.includes(id) ? id : left[0];
  if (!next) {
    if (smd(h.f).some((x) => !h.b.placed.includes(x))) void placeSmd();
    else toast(UI.allPlaced);
    return;
  }
  drop(h.f, [next]);
  session.set({ sel: next });
  play('snap');
}
export async function solder(only?: string) {
  const h = here();
  if (!h || session.get().busy) return;
  const todo = unsoldered(h.f, h.b).filter((id) => !only || id === only);
  if (!todo.length) { toast(h.b.placed.length ? UI.allSoldered : UI.nothingToSolder); return; }
  const mine = ++shift;
  const joints = todo.flatMap((part) => h.f.board.parts[part].joints!.map((_, joint) => ({ part, joint })));
  const pace = Math.min(95, 2600 / joints.length);
  session.set({ busy: 'solder' });
  for (const [i, iron] of joints.entries()) {
    if (!calm()) {
      session.set({ iron });
      if (i % Math.ceil(70 / pace) === 0) play('sizzle');
      await wait(pace);
      if (mine !== shift) return;
    }
    if (joints[i + 1]?.part !== iron.part) patchBench(h.f, { soldered: [...benchOf(ws.get(), h.f).soldered, iron.part] });
  }
  session.set({ busy: null, iron: null });
  const b = benchOf(ws.get(), h.f);
  if (complete(h.f, b) && !unsoldered(h.f, b).length) done(h.f.id, 'solder');
}
export function toggleUsb() {
  const h = here();
  if (!h || session.get().busy) return;
  if (h.b.usb) { shift++; stop(); patchBench(h.f, { usb: false }); session.set({ fault: null }); play('unplug'); return; }
  const gone = h.f.need.find((id) => !h.b.placed.includes(id));
  if (gone) { toast(fill(UI.needPart, { part: h.f.parts[gone].name })); session.set({ sel: gone }); play('error'); return; }
  const loose = h.f.need.find((id) => unsoldered(h.f, h.b).includes(id));
  if (loose) { toast(fill(UI.needSolder, { part: h.f.parts[loose].name })); session.set({ sel: loose }); play('error'); return; }
  patchBench(h.f, { usb: true });
  play('plug');
  if (complete(h.f, h.b) && !unsoldered(h.f, h.b).length) done(h.f.id, 'power');
}
/** Finishes whatever assembly is missing, so nobody has to build a board twice to run code. */
function ready(f: Figure) {
  const b = benchOf(ws.get(), f);
  const parts = Object.keys(f.board.parts).filter((id) => !b.placed.includes(id));
  const joints = unsoldered(f, b).length;
  if (parts.length || joints) toast(fill(UI.finished, { n: parts.length, m: parts.length + joints }), { undo: () => { stop(); patchBench(f, b); } });
  if (parts.length) drop(f, parts);
  const all = Object.keys(f.board.parts);
  patchBench(f, { soldered: all.filter((id) => f.board.parts[id].joints?.length), usb: true });
  if (!b.usb) play('plug');
  (['build', 'solder', 'power'] as const).forEach((m) => done(f.id, m));
}
export async function upload() {
  const h = here();
  if (!h || session.get().busy) return;
  shift++;
  stop();
  ready(h.f);
  await launch(h.f);
}
/** Puts the robot on the start line and lets it go, building whatever is still missing. */
export async function race() {
  const h = here();
  if (!h || session.get().busy) return;
  shift++;
  stop();
  ready(h.f);
  await launch(h.f, true);
}
export const explode = () => { const on = !session.get().exploded; session.set({ exploded: on, layer: null }); play(on ? 'lift' : 'snap'); };

const SOUND = { smoke: 'pop', spark: 'zap', heat: 'sizzle', dead: 'unplug', glitch: 'error' } as const;
let broke = 0;
export async function breakIt(id: string) {
  const h = here();
  const x = h && faultOf(h.f, id);
  if (!h || !x || session.get().busy) return;
  shift++;
  const was = session.get().running;
  ready(h.f);
  // A mistake that lives in the code needs a sketch that contains it.
  const lang = langNow();
  const code = source(h.f, benchOf(ws.get(), h.f), lang, null);
  if (x.patch && x.patch(code) === code) {
    const fit = h.f.sketches.find((s) => x.patch!(s.code[lang]) !== s.code[lang]);
    if (fit) patchBench(h.f, { lab: { ...benchOf(ws.get(), h.f).lab, sketch: fit.id } });
  }
  broke = performance.now();
  session.set({ fault: id, sel: x.part, deck: 'fault', crash: null });
  done(h.f.id, 'break');
  play(SOUND[x.fx]);
  if (x.stops) stop();
  else if (!was || x.patch || h.f.id === 'arena') await launch(h.f, true);
  session.set({ deck: 'fault' });
  tease('lab', x.fix, x.fx === 'smoke' ? 1 : 0);
  kick();
}
export async function repair() {
  const h = here();
  if (!h || !session.get().fault) return;
  shift++;
  session.set({ fault: null, busy: null });
  play('snap');
  if (h.b.usb) await launch(h.f, true);
}
export function run(step: Step) {
  if (step === 'smd') void placeSmd();
  else if (step === 'place') placePart();
  else if (step === 'solder') void solder();
  else if (step === 'usb') toggleUsb();
  else if (step === 'upload') void upload();
  else if (step === 'repair') void repair();
  else session.set({ deck: 'fault' });
}

// Figures -------------------------------------------------------------------
export async function open(id: FigureId) {
  shift++;
  stop();
  const mine = shift;
  session.set({ fault: null, busy: null, sel: null, layer: null, exploded: false, diags: [], crash: null, fresh: [], iron: null, index: false, ...(session.get().deck === 'fault' ? { deck: 'study' as const } : {}) });
  clearSerial();
  ws.set({ figure: id });
  scrollTo({ top: 0 });
  history.replaceState(null, '', id === 'sandbox' ? '/' : `/?fig=${id}`);
  if (id === 'sandbox') { session.set({ figure: null }); return; }
  try {
    const f = await loadFigure(id);
    if (id !== 'arena' && flat.get().on) await warmScene(f.board);
    if (mine !== shift) return;
    temps = {}; turn = {}; prior = {};
    session.set({ figure: f });
    kick();
  } catch {
    toast(UI.loadFailed, { bad: true });
    // Back to the table, which is always there, instead of waiting for something that will not come.
    if (mine === shift) void open('sandbox');
  }
}

// Physics clock -------------------------------------------------------------
let temps: Record<string, number> = {};
let turn: Record<string, number> = {};
let prior: Record<string, LabValue> = {};
const rate: Record<string, number> = {};
let raf = 0;
let at = 0;
let relay = false;
let horn = 0;
/** Seconds a small part needs to settle within 37 percent of its final temperature. */
const TAU = 1.8;

const labNow = (f: Figure, b: BenchSave) => ({ ...labOf(f, b), ...faultOf(f, session.get().fault)?.set });
function signals(f: Figure): Record<string, number> {
  const fault = faultOf(f, session.get().fault);
  return { ...f.sim({ lab: labNow(f, benchOf(ws.get(), f)), hw, rate, running: true, fault: fault?.id ?? null }).inputs, ...fault?.inputs };
}
function tick(now: number) {
  raf = 0;
  const h = here();
  if (!h || document.hidden) return;
  const ms = now - at;
  if (ms < 30) { raf = requestAnimationFrame(tick); return; }
  at = now;
  const dt = Math.min(0.1, ms / 1000);
  const { f, b } = h;
  const s = session.get();
  const fault = faultOf(f, s.fault);
  const lab = labNow(f, b);
  let busy = false;
  for (const k in lab) {
    const v = lab[k];
    if (typeof v !== 'number') continue;
    const speed = (v - Number(prior[k] ?? v)) / dt;
    rate[k] = Math.abs(speed) < 1e-9 && Math.abs(rate[k] ?? 0) < 0.01 ? 0 : (rate[k] ?? 0) * 0.6 + speed * 0.4;
    busy ||= rate[k] !== 0;
  }
  prior = lab;
  const sim = f.sim({ lab, hw, rate, running: s.running, fault: fault?.id ?? null });
  const on = b.usb && fault?.stops !== 'power';
  const next: Record<string, number> = {};
  const hot = fault?.temp && (on || now - broke < 1600) ? { [fault.part]: fault.temp(lab) } : {};
  for (const id of b.placed) {
    const goal = hot[id] ?? (on ? (sim.heat?.[id] ?? AMBIENT) : AMBIENT);
    const t = warm(temps[id] ?? AMBIENT, goal, dt, id in hot ? 0.35 : TAU);
    next[id] = Math.abs(t - goal) < 0.05 ? goal : t;
    busy ||= next[id] !== goal;
  }
  temps = next;
  const spin: Record<string, number> = { ...turn };
  if (on && sim.turn) for (const k in sim.turn) spin[k] = (spin[k] ?? 0) + sim.turn[k] * dt;
  if (sim.angle) Object.assign(spin, sim.angle);
  turn = spin;
  if (on) {
    if (!!sim.relay !== relay) { relay = !!sim.relay; play('relay'); }
    const pose = Object.values(hw.servo).reduce((a, v) => a + v, 0);
    if (Math.abs(pose - horn) > 3) play('servo');
    horn = pose;
    hold('buzzer', s.running ? (sim.buzz ?? 0) : 0);
  }
  if (s.running) feed({ ...sim.inputs, ...fault?.inputs });
  live.set({ hw, sim, on, temps, turn });
  if (on || busy || s.fault) raf = requestAnimationFrame(tick);
}
export function kick() {
  if (raf || typeof requestAnimationFrame === 'undefined') return;
  at = performance.now() - 34;
  raf = requestAnimationFrame(tick);
}

/** Connects the bench to the page. Returns the clean-up. */
export function mount() {
  const off = [ws.sub(kick), session.sub(kick), onReplace(() => { shift++; stop(); session.set({ fault: null, busy: null, sel: null, fresh: [], iron: null, exploded: false }); void Promise.resolve().then(() => open(ws.get().figure)); })];
  const see = () => { host.send({ type: 'sleep', on: document.hidden }); if (!document.hidden) kick(); };
  document.addEventListener('visibilitychange', see);
  kick();
  return () => { off.forEach((f) => f()); document.removeEventListener('visibilitychange', see); cancelAnimationFrame(raf); raf = 0; shift++; host.stop(); hold('buzzer', 0); };
}

// Editing -------------------------------------------------------------------
export function edit(f: Figure, code: string) {
  const b = benchOf(ws.get(), f);
  const from = sketchId(f, b);
  const old = codeOf(f, b);
  if (from !== MINE && old !== undefined && old !== code) toast(UI.replacedSketch, { undo: () => patchBench(f, withSketch(f, benchOf(ws.get(), f), MINE, old)) });
  patchBench(f, withSketch(f, b, MINE, code));
}
export function choose(f: Figure, id: string) {
  shift++;
  stop();
  patchBench(f, withSketch(f, benchOf(ws.get(), f), id));
  session.set({ diags: [], crash: null, over: false, busy: null });
}
/** The figure on screen and its bench, for components that only make sense with one. */
export const useFigure = () => useSession((s) => s.figure);
export const useStep = (f: Figure) => {
  const w = useWs((x) => x.benches[f.id]);
  const running = useSession((s) => s.running);
  const fault = useSession((s) => s.fault);
  return nextStep(f, w ?? benchOf(ws.get(), f), { running, fault });
};
