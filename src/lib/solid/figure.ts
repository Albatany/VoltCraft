import type { Figure } from '../curriculum/types';
import { faultOf, placePart, placeSmd } from '../workbench/bench';
import { benchOf, labOf, live, session, ws } from '../workbench/state';
import type { BoardShape } from './boards';
import { lookNow } from './look';
import { Model, type Shot, type Slot } from './model';
import { pickBody } from './pick';
import type { Pad } from './space';
import type { Ray } from './view';

/** The device people work on: follows the stores and answers taps. */
export class FigureScene extends Model {
  private over: string | null = null;
  private off: (() => void)[];

  constructor(el: HTMLElement, canvas: HTMLCanvasElement, fig: Figure, shape: BoardShape, font: string, pad: () => Partial<Pad>) {
    super(el, canvas, fig, shape, font, pad, lookNow);
    this.space.hands = {
      tap: (t) => this.tap(t.ray, t.type === 'mouse' ? 0 : 1.6),
      hover: (t) => { const s = t && this.at(t.ray, 0); const id = s && ('part' in s ? s.part : 'ghost' in s ? s.ghost : null); if (id !== this.over) { this.over = id; canvas.style.cursor = id ? 'pointer' : ''; this.space.wake(); } },
    };
    this.off = [ws, session, live].map((s) => s.sub(() => this.space.wake()));
    this.home(0);
  }
  destroy() { this.off.forEach((f) => f()); super.destroy(); }
  protected read(): Shot {
    const { fig } = this, w = ws.get(), b = benchOf(w, fig), s = session.get(), l = live.get(), fault = faultOf(fig, s.fault);
    return {
      placed: b.placed, soldered: b.soldered, usb: b.usb, alive: fault?.stops !== 'power', open: s.exploded, thermal: w.thermal, labels: w.labels,
      lab: { ...labOf(fig, b), ...fault?.set }, hw: l.hw, turn: l.turn, temps: l.temps, glow: l.on ? l.sim.glow : undefined, sel: s.sel, over: this.over, layer: s.layer, fresh: s.fresh,
    };
  }
  private at(r: Ray, grow: number): Slot {
    const hit = pickBody(r, this.space.bodies, (i) => { const s = this.slots[i]; return !!s && !('layer' in s); }, grow);
    const s = hit && this.slots[hit.i];
    return s && !('layer' in s) ? s : null;
  }
  private tap(r: Ray, grow: number) {
    const s = this.at(r, grow);
    if (!s) { if (session.get().sel) session.set({ sel: null }); return; }
    if ('ghost' in s) { if (this.fig.board.parts[s.ghost].lift === 'smd') void placeSmd(); else placePart(s.ghost); return; }
    if ('part' in s) { const { sel, deck } = session.get(); session.set({ sel: sel === s.part ? null : s.part, layer: null, deck: deck === 'fault' ? 'fault' : 'study' }); }
  }
}
