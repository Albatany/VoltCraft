import { Arena, type Trouble } from '../physics/arena';
import type { Body, Gains, TrackId } from '../physics/robot';
import type { Board } from './diag';
import { Machine, type Edge, type Wiring } from './machine';
import type { Hw } from './hw';
import { Runner, type Crash } from './runner';

export interface Start {
  js: string;
  board: Board;
  wiring: Wiring;
  inputs: Record<string, number>;
  /** With gains the robot steers itself, without them the sketch does. */
  arena?: { track: TrackId; gains: Gains | null; trouble?: Trouble; body: Body };
}
export type ToWorker = ({ type: 'start' } & Start) | { type: 'inputs'; inputs: Record<string, number>; wiring?: Wiring } | { type: 'rx'; text: string } | { type: 'sleep'; on: boolean } | { type: 'tune'; gains: Gains; body: Body };
export interface Frame {
  hw: Hw;
  /** New Serial output since the previous frame. */
  serial: string;
  edges: Edge[];
  crash: Crash | null;
}

const port = self as unknown as { postMessage(m: Frame): void; onmessage: ((e: MessageEvent<ToWorker>) => void) | null };
let run: Runner | null = null;
/** Real time at which the sketch clock read zero. */
let zero = 0;
let sent = 0;
let asleep = false;
/** Change of the colour screen the page has already seen. */
let painted = -1;
const NO_DOTS = new Uint16Array(0);

function post(now: number) {
  const { m, crash } = run!;
  sent = now;
  const hw = m.snapshot();
  if (hw.tft) { if (hw.tft.rev === painted) hw.tft = { ...hw.tft, px: NO_DOTS }; else painted = hw.tft.rev; }
  port.postMessage({ hw, serial: m.serial.out.slice(-8000), edges: m.edges.slice(-800), crash });
  m.serial.out = '';
  m.edges = [];
}
function loop() {
  if (!run || asleep) return;
  const { m } = run;
  const now = performance.now();
  // More than 300 ms behind means the tab slept or the sketch is heavy: skip the gap instead of racing through it.
  if ((now - zero) * 1000 - m.us > 3e5) zero = now - m.us / 1000 - 20;
  const until = (now - zero) * 1000;
  while (m.us < until && !run.crash && performance.now() - now < 12) run.run(until, 4);
  if (run.crash || now - sent >= 33) post(now);
  if (!run.crash) setTimeout(loop, 6);
}

port.onmessage = ({ data: d }) => {
  if (d.type === 'start') {
    const world = d.arena ? new Arena(d.arena.track, d.arena.gains, d.arena.trouble, d.arena.body) : null;
    painted = -1;
    run = new Runner(new Machine(d.board, { ...d.wiring }, d.inputs, world), d.js);
    zero = performance.now();
    loop();
  } else if (d.type === 'inputs') {
    if (!run) return;
    run.m.inputs = d.inputs;
    if (d.wiring) Object.assign(run.m.wiring, d.wiring);
  } else if (d.type === 'tune') {
    if (run?.m.world instanceof Arena) run.m.world.tune(d.gains, d.body);
  } else if (d.type === 'rx') {
    for (const c of d.text) run?.m.serial.rx.push(c.charCodeAt(0) & 255);
  } else {
    const was = asleep;
    asleep = d.on;
    if (was && !d.on) loop();
  }
};
