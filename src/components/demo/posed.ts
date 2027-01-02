import { IDLE } from '@/lib/runtime/hw';
import { boardId, isTerm, type Hole, type Slab } from '@/lib/sandbox/board';
import { Circuit } from '@/lib/sandbox/circuit';
import { bodyOf, extent, gripOf, placeOf } from '@/lib/sandbox/table';
import { lookNow } from '@/lib/solid/look';
import type { Box3, V3 } from '@/lib/solid/solid';
import type { Space } from '@/lib/solid/space';
import { START, Tabletop, type Scene } from '@/lib/solid/tabletop';
import type { SandboxPart } from '@/lib/storage/workspace';

/** Where the camera stands, and what has to be in the picture. */
export interface Shoot {
  yaw?: number;
  pitch?: number;
  /** Parts, holes and pins to look at. Everything on the table when left out. */
  on?: readonly string[];
  /** Or a stretch of table, for a camera that waits for things to arrive. */
  box?: Box3;
  /** Millimetres kept free around them. */
  gap?: number;
  most?: number;
  /** Shares of the stage that belong to buttons and words: left, top, right, bottom. */
  keep?: readonly [number, number, number, number];
  ms?: number;
}
/** One moment on a table of the guide. */
export interface Pose extends Pick<Scene, 'sel' | 'ghost' | 'lit' | 'aim' | 'probes' | 'open'> {
  parts: readonly SandboxPart[];
  boards: readonly Slab[];
  usb?: boolean;
  /** Pins the sketch holds high, and one that blinks. */
  high?: readonly number[];
  blink?: number;
  /** Colour of every pixel on a data pin. */
  pixels?: { pin: number; rgb: readonly number[] };
  burnt?: ReadonlySet<string>;
  /** Buttons somebody holds down. */
  pressed?: readonly string[];
  /** Wire that hangs from the hand. */
  pull?: { from: Hole; color: string };
  shoot?: Shoot;
}
const NONE: ReadonlySet<string> = new Set();

/** The table of the bench, showing the poses of a demonstration. It can only be turned around, and only where a page allows it. */
export class PosedTable extends Tabletop {
  private pose: Pose = { parts: [], boards: [] };
  private rig = new Circuit();
  private fresh: string[] = [];
  private booms: { id: string; t: number }[] = [];
  private live = false;
  /** Steps the circuit still needs to settle. They are spread over the next pictures, so a new scene never stops the page. */
  private owed = 0;
  private lamp = true;
  private aimed = '';
  private started = false;
  private size: ResizeObserver;

  constructor(el: HTMLElement, canvas: HTMLCanvasElement, font: string, turns = false) {
    super(el, canvas, font, () => ({}), lookNow, !turns);
    this.size = new ResizeObserver(() => { this.aimed = ''; this.camera(0); });
    this.size.observe(el);
  }
  destroy() { this.size.disconnect(); super.destroy(); }
  /** The camera belongs to the script. */
  protected grown() {}
  protected read(): Scene {
    const { pose: p } = this, pull = p.pull;
    return {
      bench: { parts: p.parts as SandboxPart[], boards: p.boards as Slab[] }, rig: this.rig, open: p.open, sel: p.sel, lit: p.lit, aim: p.aim, probes: p.probes, ghost: p.ghost, fresh: this.fresh, booms: this.booms,
      pull: pull && { from: pull.from, to: this.hand(), color: pull.color },
    };
  }
  /** Point of the table under the tip of the drawn hand. */
  private hand(): V3 | null {
    const h = this.el.closest('.demo-scene')?.querySelector('.hand')?.getBoundingClientRect(), [left, top] = this.space.corner;
    return h ? this.space.onTable(h.left - left, h.top - top, 8.5) : null;
  }
  protected stir(now: number): boolean {
    const { pose: p } = this;
    if (this.owed > 0) { this.owed -= 2; this.drive(2); }
    if (!this.live) return this.owed > 0;
    if (p.blink !== undefined) { const on = now % 1000 < 500; if (on !== this.lamp) { this.lamp = on; this.drive(3); } }
    return p.usb === true || p.pull !== undefined || this.owed > 0;
  }
  /** Gives the circuit what the sketch would, and lets it settle. */
  private drive(steps: number) {
    const { pose: p, rig } = this, on = [...(p.high ?? []), ...(p.blink !== undefined && this.lamp ? [p.blink] : [])];
    rig.hw = { ...IDLE, pins: Object.fromEntries([...on, ...(p.pixels ? [p.pixels.pin] : [])].map((g) => [g, { m: 1, v: g === p.pixels?.pin ? 0 : 1, hz: 0 }])), rgb: p.pixels ? { [p.pixels.pin]: [...p.pixels.rgb] } : {} };
    for (let i = 0; i < steps; i++) rig.step(33);
    rig.events = [];
  }
  show(p: Pose, live: boolean, still: boolean) {
    const old = this.pose, had = new Set([...old.parts.map((x) => x.id), ...old.boards.map((b) => boardId(b.n))]), burnt = p.burnt ?? NONE;
    this.pose = p;
    this.live = live;
    this.lamp = true;
    if (p !== old) {
      this.fresh = this.started && !still ? [...p.boards.map((b) => boardId(b.n)), ...p.parts.map((x) => x.id)].filter((id) => !had.has(id)) : [];
      this.booms = [...(still || !this.started ? [] : [...burnt].filter((id) => !old.burnt?.has(id)).map((id) => ({ id, t: performance.now() }))), ...this.booms.filter((b) => burnt.has(b.id))];
      this.rig.mend();
      this.rig.parts = p.parts;
      this.rig.usb = p.usb === true;
      this.rig.pressed = new Set(p.pressed);
      for (const id of burnt) this.rig.of(id).burnt = 'current';
      this.owed = p.usb && !still ? 12 : 0;
      this.drive(p.usb ? 14 - this.owed : 0);
    }
    this.camera(this.started && !still ? undefined : 0);
    this.started = true;
    this.space.wake();
  }
  private camera(ms?: number) {
    const { shoot: s = {} } = this.pose, [l, t, r, b] = s.keep ?? [0, 0, 0, 0], { w, h } = this.space, box = s.box ?? this.around(s.on, s.gap ?? 4), key = JSON.stringify([s.yaw, s.pitch, box, s.most, s.keep, w, h]);
    if (key === this.aimed || w < 2) return;
    this.aimed = key;
    this.space.fit(box, { yaw: s.yaw ?? START.yaw, pitch: s.pitch ?? START.pitch, most: s.most ?? 14, ms: ms ?? s.ms ?? 700, pad: { l: 14 + l * w, t: 14 + t * h, r: 14 + r * w, b: 14 + b * h } });
  }
  /** Box around parts, boards and holes. */
  private around(on: readonly string[] | undefined, gap: number): Box3 {
    const { parts, boards } = this.read().bench;
    if (!on) return extent({ parts, boards });
    const [lo, hi] = [[Infinity, Infinity, 0], [-Infinity, -Infinity, 9]], see = (x: number, y: number, z: number) => { lo[0] = Math.min(lo[0], x); lo[1] = Math.min(lo[1], y); hi[0] = Math.max(hi[0], x); hi[1] = Math.max(hi[1], y); hi[2] = Math.max(hi[2], z); };
    for (const id of on) {
      const p = parts.find((x) => x.id === id), r = p && bodyOf(p, boards), g = p ? null : gripOf(id, { parts, boards });
      if (p && r) { const top = placeOf(p, boards)!; see(r.x0, r.y0, top.z + top.shape.tall); see(r.x1, r.y1, 0); }
      if (g) see(...g.at);
    }
    return Number.isFinite(lo[0]) ? { lo: [lo[0] - gap, lo[1] - gap, 0], hi: [hi[0] + gap, hi[1] + gap, hi[2]] } : extent({ parts, boards });
  }
  /** Where a hole, a pin or a part will be on screen once the camera has arrived. */
  spot(at: string, sp: Space): [number, number] | null {
    const { bench } = this.read(), p = isTerm(at) || !bench.parts.some((x) => x.id === at) ? gripOf(at, bench)?.at : this.tip(at);
    if (!p) return null;
    const [x, y] = sp.screen(p, sp.goal);
    return [x, y];
  }
}
