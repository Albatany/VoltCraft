import type { Figure, Sim } from '../curriculum/types';
import { LIFT, type Lift, type LiveView } from '../render/scene';
import { IDLE, type Hw } from '../runtime/hw';
import type { LabValue } from '../storage/workspace';
import { share } from '../v2/spread';
import type { BoardShape, PartShape } from './boards';
import { Solid, type Box3, type Mesh, type V3 } from './solid';
import { calmly, ISO, Space, type Pad } from './space';
import { ease, heat, rgbOf } from './tint';
import type { Body, Dot, Look } from './view';

type Layer = Lift | 'copper' | 'mask' | 'silk' | 'core';
/** Everything one picture of a device is made of. The bench reads it from its stores, the guide makes up its own. */
export interface Shot {
  placed: readonly string[];
  soldered: readonly string[];
  usb: boolean;
  /** Its lights and tracks are alive. */
  alive?: boolean;
  open?: boolean;
  thermal?: boolean;
  labels?: boolean;
  lab?: Readonly<Record<string, LabValue>>;
  hw?: Hw;
  turn?: Readonly<Record<string, number>>;
  temps?: Readonly<Record<string, number>>;
  glow?: Sim['glow'];
  sel?: string | null;
  over?: string | null;
  layer?: Layer | null;
  /** What has just arrived, in the order it falls. */
  fresh?: readonly string[];
  /** A part that has gone up in smoke, face and all. */
  burnt?: string | null;
}
export type Slot = { part: string } | { ghost: string } | { layer: Layer } | null;
/** Milliseconds a part falls, and the gap between two of a whole tray. */
const FALL = 420, GAP = 45;
const SOOT = [0.145, 0.157, 0.176] as const;

/** One device on its table, drawn from whatever `read` says. */
export abstract class Model {
  readonly space: Space;
  protected slots: Slot[] = [];
  /** How far the layers of an opened board are pulled apart, from 0 to 1. */
  private spread = 1;
  private e = 0;
  private raw = 0;
  private plug: number | null = null;
  private last = 0;
  private born = new Map<string, number>();
  private seen: ReadonlySet<string> | null = null;
  private moving = new Map<string, { key: string; mesh: Mesh; old: Map<string, Mesh> }>();
  private flat = false;
  private bang: { id: string; t: number } | null = null;

  /** Whoever extends this calls `home` once it has something to read. */
  constructor(el: HTMLElement, canvas: HTMLCanvasElement, protected fig: Figure, readonly shape: BoardShape, font: string, private pad: () => Partial<Pad>, look: () => Look, still = false) {
    this.space = new Space(el, canvas, { font, look, still, start: { yaw: this.yaw, pitch: ISO.pitch }, before: (now) => this.step(now) });
    this.space.floor = shape.floor;
  }
  /** What to draw. Asked before every frame. */
  protected abstract read(): Shot;
  /** Runs before the picture is put together. True keeps the frames coming. */
  protected stir(now: number): boolean { return now < 0; }
  destroy() { this.space.destroy(); }

  /** The side a device is usually drawn from. */
  get yaw() { return Math.PI / 4 - (Math.PI / 2) * this.fig.board.rot; }
  private get up() { return 1 / this.fig.board.scale; }
  private lift(l: Lift | 'copper' | 'mask' | 'silk') { return LIFT[l] * this.up * share(l, this.spread); }
  private whole(open: boolean): Box3 { const { lo, hi } = this.shape.box; return open ? { lo, hi: [hi[0], hi[1], Math.max(hi[2], LIFT.top * this.up + 8)] } : { lo, hi }; }
  /** Shows all of it, from the side it is usually drawn. */
  home(ms = 420) {
    const open = this.read().open === true, p = this.pad();
    this.space.fit(this.whole(open), { ms, most: 22, yaw: this.yaw, pitch: ISO.pitch, pad: open ? { ...p, r: (p.r ?? 24) + (this.space.w < 520 ? 96 : 150) } : p });
  }
  pull(spread: number) { this.spread = spread; this.space.wake(); }
  private part(id: string) { return this.shape.parts.find((x) => x.id === id); }
  /** Where a part's label belongs. */
  tip(id: string): V3 | null { const p = this.part(id); return p ? [p.tip[0], p.tip[1], p.tip[2] + this.rise(p)] : null; }
  mid(id: string): V3 | null { const p = this.part(id); return p ? [p.mid[0], p.mid[1], p.mid[2] + this.rise(p)] : null; }
  spot(id: string, n: number): V3 | null { return this.part(id)?.spots[n] ?? null; }
  /** Rightmost point of a layer on screen, for its name. */
  edge(l: Layer): V3 {
    const z = l === 'core' ? 0 : this.lift(l) * this.e;
    let best: V3 = [0, 0, z], x = -Infinity;
    for (const [a, b] of this.shape.outline) { const s = this.space.screen([a, b, z])[0]; if (s > x) { x = s; best = [a, b, z]; } }
    return best;
  }
  private rise(p: PartShape) { return p.lift === 'off' ? 0 : this.lift(p.lift) * this.e; }

  /** The turning, glowing or printed version of a part, rebuilt only when it looks different. */
  private now(p: PartShape, view: LiveView): Mesh {
    const def = this.fig.board.parts[p.id].live;
    if (!def) return p.mesh;
    const key = String(def.key(view)), had = this.moving.get(p.id);
    if (had?.key === key) return had.mesh;
    const m = had ?? { key: '', mesh: p.mesh, old: new Map<string, Mesh>() };
    let mesh = m.old.get(key);
    if (!mesh) {
      const g = new Solid(this.fig.board.rot, this.fig.board.L, this.fig.board.W);
      def.draw(g, view);
      mesh = g.mesh();
      m.old.set(key, mesh);
      if (m.old.size > 16) { const [k, gone] = m.old.entries().next().value!; m.old.delete(k); this.space.forget(gone); }
    }
    this.moving.set(p.id, { key, mesh, old: m.old });
    return mesh;
  }

  /** Puts the scene together for one frame. True while something is still on its way. */
  private step(now: number): boolean {
    let busy = this.stir(now);
    const { fig, shape } = this, s = this.read(), { fresh = [], temps = {} } = s, open = s.open === true;
    const dt = Math.min(0.1, (now - this.last) / 1000), still = calmly();
    this.last = now;
    if (open !== this.flat) { this.flat = open; this.home(620); }
    const toward = (v: number, goal: number, ms: number) => (still ? goal : v + Math.sign(goal - v) * Math.min(Math.abs(goal - v), (dt * 1000) / ms));
    this.raw = toward(this.raw, open ? 1 : 0, 620);
    this.e = this.raw < 0.5 ? 4 * this.raw ** 3 : 1 - (2 - 2 * this.raw) ** 3 / 2;
    const plugged = s.usb && !open ? 1 : 0, plug = (this.plug = this.plug === null ? plugged : toward(this.plug, plugged, 480));
    busy ||= (this.raw > 0 && this.raw < 1) || (plug > 0 && plug < 1);

    // Parts that were not there a moment ago fall into place.
    const placed = new Set(s.placed);
    this.seen ??= placed;
    for (const id of s.placed) if (!this.seen.has(id)) { const k = fresh.indexOf(id); if (k >= 0 && !still) this.born.set(id, now + (fresh.length > 1 ? k * GAP : 0)); }
    this.seen = placed;

    const bodies: Body[] = [], slots: Slot[] = [];
    const add = (mesh: Mesh, slot: Slot, o: Partial<Body> = {}) => { bodies.push({ mesh, x: 0, y: 0, z: 0, turn: 0, ...o }); slots.push(slot); };
    const cold = s.thermal ? heat(25, 0.84) : undefined, apart = this.e > 0;
    const layer = (n: Layer) => ({ mark: s.layer === n ? 1 : undefined });
    if (shape.under) add(shape.under, null);
    add(shape.core, { layer: 'core' }, { tint: cold, ...layer('core') });
    const gap = this.lift('copper') * this.e;
    // Lying right under the mask it would only shimmer through.
    if (apart && gap > 0.02) add(shape.copper, { layer: 'copper' }, { z: gap, shade: false, ...layer('copper') });
    const mz = this.lift('mask') * this.e;
    add(shape.mask, { layer: 'mask' }, { z: mz, tint: cold, shade: apart, ...layer('mask') });
    if (!s.thermal) add(s.usb && s.alive ? shape.lit : shape.dim, { layer: 'mask' }, { z: mz, shade: false });
    if (shape.silk) add(shape.silk, { layer: 'silk' }, { z: this.lift('silk') * this.e, tint: cold, shade: false, ...layer('silk') });
    if (plug > 0) { const [x, y] = fig.board.plug.dir, far = (1 - ease(plug)) * 42; add(shape.cable, null, { x: x * far, y: y * far, ghost: plug < 0.35 }); }
    if (s.labels && !apart) add(shape.dims, null, { shade: false });

    const view: LiveView = { lab: s.lab ?? {}, hw: s.hw ?? IDLE, on: s.usb, turn: s.turn ?? {} };
    const next = Object.keys(fig.board.parts).find((id) => fig.board.parts[id].lift !== 'smd' && !placed.has(id));
    const dots: Dot[] = [];
    for (const p of shape.parts) {
      if (!placed.has(p.id)) {
        if (apart || s.thermal) continue;
        add(shape.empty.get(p.id)!, { ghost: p.id }, { shade: false });
        if (p.id === next || p.id === s.over) add(p.mesh, { ghost: p.id }, { ghost: true, shade: false, mark: p.id === s.over ? 1 : 0.5 });
        continue;
      }
      const t0 = this.born.get(p.id), t = t0 === undefined ? 1 : (now - t0) / FALL;
      if (t < 1) busy = true; else this.born.delete(p.id);
      if (t < 0) continue;
      const z = this.rise(p) + (1 - ease(t)) * 26, temp = temps[p.id] ?? 25;
      add(this.now(p, view), { part: p.id }, { z, tint: s.thermal ? heat(temp, 0.84) : temp > 170 ? [...rgbOf('#25282d'), Math.min(0.7, (temp - 170) / 160)] : p.id === s.burnt ? [...SOOT, 0.72] : undefined, mark: s.sel === p.id ? 1 : s.over === p.id ? 0.35 : undefined });
      if (p.joints && s.soldered.includes(p.id) && t >= 1) add(p.joints, null, { shade: false, z: apart ? mz : 0 });
      const g = p.lens && this.space.cam.pitch > -0.05 ? s.glow?.[p.id] : undefined;
      if (g && p.lens && g.level > 0.02) dots.push({ x: p.lens.at[0], y: p.lens.at[1], z: p.lens.at[2] + z, r: p.lens.r * 2.9, min: 22, rgb: rgbOf(g.hex), a: Math.min(1, g.level), kind: 'glow' });
    }
    if ((s.burnt ?? null) !== (this.bang?.id ?? null)) this.bang = s.burnt ? { id: s.burnt, t: now } : null;
    const at = this.bang && this.mid(this.bang.id);
    if (this.bang && at) {
      const t = (now - this.bang.t) / 1500, [x, y, z] = at;
      dots.push({ x, y, z: z + 2, r: 9, min: 24, rgb: SOOT, a: 1, kind: 'face' });
      if (t < 1) busy = true;
      if (t < 1 && !still) dots.push({ x, y, z: z + 3, r: 17, min: 44, rgb: [1, 0.77, 0.3], a: Math.max(0.001, t), kind: 'burst' });
    }
    this.slots = slots;
    this.space.bodies = bodies;
    this.space.dots = dots;
    return busy;
  }
}
