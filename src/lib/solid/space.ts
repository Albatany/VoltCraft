import { calm as calmly } from '../calm';
import { noteFrame, rate, stage, tierNow, type Tier } from './quality';
import type { Box3, Mesh, V3 } from './solid';
import { lens, onPlane, project, sight, View, type Body, type Cam, type Dot, type Frame, type Look, type Paper, type Ray, type Rgb } from './view';

export interface Touch {
  /** CSS pixels from the top left of the stage. */
  x: number;
  y: number;
  ray: Ray;
  type: string;
  shift: boolean;
}
/** What the scene does with a pointer. Whatever it leaves alone turns the camera. */
export interface Hands {
  /** Pointer down. True keeps the pointer for `drag` and `drop`. */
  grab?: (t: Touch) => boolean;
  /** Finger held still for a moment. True picks something up. */
  hold?: (t: Touch) => boolean;
  drag?: (t: Touch) => void;
  /** `t` is null when the gesture was taken away, for example by a call. */
  drop?: (t: Touch | null) => void;
  tap?: (t: Touch) => void;
  hover?: (t: Touch | null) => void;
}
export interface Pad { l: number; t: number; r: number; b: number }
interface Options {
  font: string;
  look: () => Look;
  hands?: Hands;
  /** Lowest and highest angle above the table, in radians. */
  pitch?: readonly [number, number];
  start?: { yaw: number; pitch: number };
  still?: boolean;
  /** Runs before every frame. True asks for another one after it. */
  before?: (now: number) => boolean | void;
}

const quarter = Math.PI / 2;
/** Almost level with the table, in radians. */
const LEVEL = 0.07;
/** Milliseconds within which the next picture belongs to the same movement. */
const SOON = 130;
export const ISO = { yaw: -Math.PI / 4, pitch: Math.asin(1 / Math.sqrt(3)) };
export { calmly };
const hexRgb = (s: string): Rgb => { const h = s.trim().replace('#', ''); const f = h.length === 3 ? [...h].map((c) => c + c).join('') : h; const n = parseInt(f, 16) || 0; return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; };
const mix = (a: Rgb, b: Rgb, t: number): Rgb => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
/** Shortest way round from one angle to another. */
const around = (a: number, b: number) => { const d = (b - a) % (Math.PI * 2); return d > Math.PI ? d - Math.PI * 2 : d < -Math.PI ? d + Math.PI * 2 : d; };

const list = <T>(a: readonly T[] | undefined, b: readonly T[] | undefined, same: (x: T, y: T) => boolean = Object.is) => a === b || (!!a && !!b && a.length === b.length && a.every((x, i) => same(x, b[i])));
/** Two pictures show the same thing, however sharp. Most of them do, because a running circuit asks for one thirty times a second. */
export function alike(a: Frame, b: Frame): boolean {
  return a.w === b.w && a.h === b.h && a.shadows === b.shadows && a.plain === b.plain && a.floor === b.floor && a.paper === b.paper
    && a.cam.yaw === b.cam.yaw && a.cam.pitch === b.cam.pitch && a.cam.zoom === b.cam.zoom && list(a.cam.at, b.cam.at) && a.look.theme === b.look.theme && a.look.pcb === b.look.pcb && a.look.k === b.look.k && a.look.real === b.look.real
    && list(a.bodies, b.bodies, (p, q) => p.mesh === q.mesh && p.x === q.x && p.y === q.y && p.z === q.z && p.turn === q.turn && p.mark === q.mark && p.ghost === q.ghost && p.shade === q.shade && list(p.tint, q.tint) && list(p.screens, q.screens, (s, t) => s.id === t.id && s.rev === t.rev))
    && list(a.dots, b.dots, (p, q) => p.x === q.x && p.y === q.y && p.z === q.z && p.r === q.r && p.a === q.a && p.kind === q.kind && p.min === q.min && list(p.rgb, q.rgb));
}
const papers = new Map<string, Paper>();
/** Colours of the page, so the table belongs to it. */
export function paper(real: boolean): Paper {
  const root = document.documentElement, key = `${root.dataset.theme}${real}`;
  let p = papers.get(key);
  if (!p) {
    const css = getComputedStyle(root), v = (n: string) => hexRgb(css.getPropertyValue(n)), dark = root.dataset.theme === 'dark';
    const [sheet, grid] = [v('--sheet'), v('--grid')];
    p = real ? { sheet: dark ? [0.125, 0.14, 0.16] : [0.93, 0.93, 0.925], thin: dark ? [0.045, 0.05, 0.06] : [0.72, 0.725, 0.735], bold: [0, 0, 0], mark: v('--act') }
      : { sheet, thin: mix(sheet, grid, dark ? 0.24 : 0.28), bold: mix(sheet, grid, dark ? 0.52 : 0.55), mark: v('--act') };
    papers.set(key, p);
  }
  return p;
}

/** Camera, touch, picking and drawing for one stage. Knows nothing about electronics. */
export class Space {
  cam: Cam;
  bodies: readonly Body[] = [];
  dots: readonly Dot[] = [];
  floor: number | null = 0;
  /** Magnifier: where it floats, and what it looks at. */
  loupe: { x: number; y: number; size: number; at: V3; zoom: number } | null = null;
  hands: Hands;
  /** Runs after every frame, for page elements that follow the scene. */
  readonly after = new Set<(s: Space) => void>();
  w = 1;
  h = 1;
  private view: View;
  private raf = 0;
  private from: { a: Cam; b: Cam; t0: number; ms: number } | null = null;
  /** The camera is where `fit` put it, so it may follow when the stage changes size. */
  private free = false;
  private want: { box: Box3; pad: Pad; most: number } | null = null;
  /** Where the camera was before it came closer to help a hand. */
  private back: { cam: Cam; free: boolean } | null = null;
  private spin = { yaw: 0, pitch: 0 };
  private moving = false;
  private pull = 0;
  /** When the last picture was drawn, and when a hand last moved the table. */
  private last = 0;
  private felt = 0;
  /** A hand moved the table in the last picture. */
  private steered = false;
  /** What the canvas shows, until something happens to it that the scene does not know of. */
  private shown: Frame | null = null;
  private rest: ReturnType<typeof setTimeout> | undefined;
  /** It is time to ask the graphics chip how fast it is. */
  private due = false;
  /** When the table was last turned, and when something on it last looked different. */
  private turned = 0;
  private changed = 0;
  private pins = new Map<HTMLElement, () => V3 | null>();
  private off: (() => void)[] = [];
  private seen = true;
  /** Last mouse or finger to touch the stage. */
  private pointers = new Map<number, { x: number; y: number }>();

  constructor(readonly el: HTMLElement, readonly canvas: HTMLCanvasElement, private o: Options) {
    this.view = new View(canvas, o.font);
    this.cam = { yaw: o.start?.yaw ?? ISO.yaw, pitch: o.start?.pitch ?? ISO.pitch, zoom: 4, at: [0, 0, 0] };
    this.hands = o.hands ?? {};
    const size = new ResizeObserver(() => this.resize());
    size.observe(el);
    const eye = new IntersectionObserver(([e]) => { this.seen = e.isIntersecting; if (this.seen) this.wake(); });
    eye.observe(el);
    const lost = (e: Event) => { e.preventDefault(); this.view.lost = true; };
    const back = () => { this.view.restore(); this.shown = null; this.wake(); };
    canvas.addEventListener('webglcontextlost', lost);
    canvas.addEventListener('webglcontextrestored', back);
    this.off.push(() => size.disconnect(), () => eye.disconnect(), () => { canvas.removeEventListener('webglcontextlost', lost); canvas.removeEventListener('webglcontextrestored', back); });
    let ask: ReturnType<typeof setTimeout> | undefined;
    if (!o.still) { this.listen(); if (stage()) ask = setTimeout(() => { this.due = true; this.wake(); }, 1200); }
    this.off.push(() => { clearTimeout(ask); clearTimeout(this.rest); });
    this.resize();
  }
  /** Somebody has moved the camera since the last fit. */
  get moved() { return this.free; }
  /** Lends the pointer to something else, which keeps whatever it does not answer itself. Returns the way to give it back. */
  lend(h: Hands): () => void { const was = this.hands; this.hands = { ...was, ...h }; return () => { this.hands = was; this.canvas.style.cursor = ''; }; }
  setFont(font: string) { this.view.setFont(font); this.shown = null; this.wake(); }
  destroy() { cancelAnimationFrame(this.raf); this.raf = -1; this.off.forEach((f) => f()); this.view.free(); }

  private resize() {
    const w = this.el.clientWidth, h = this.el.clientHeight;
    if (!w || !h || (w === this.w && h === this.h)) return;
    this.w = w; this.h = h;
    if (!this.free && this.want) { this.from = null; this.cam = this.aimed(this.cam.yaw, this.cam.pitch); }
    this.wake();
  }
  /** Asks for a new picture. */
  wake() { if (!this.raf) this.raf = requestAnimationFrame(this.frame); }

  // Camera ------------------------------------------------------------------
  /** Camera that shows a whole box inside the free part of the stage. */
  private aimed(yaw: number, pitch: number): Cam {
    const { box, pad, most } = this.want!;
    const l = lens({ yaw, pitch }), mid: V3 = [0, 1, 2].map((i) => (box.lo[i] + box.hi[i]) / 2) as unknown as V3;
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const x of [box.lo[0], box.hi[0]]) for (const y of [box.lo[1], box.hi[1]]) for (const z of [box.lo[2], box.hi[2]]) {
      const [u, v] = project({ yaw, pitch, zoom: 1, at: mid }, [x, y, z]);
      x0 = Math.min(x0, u); x1 = Math.max(x1, u); y0 = Math.min(y0, v); y1 = Math.max(y1, v);
    }
    const zoom = Math.max(0.6, Math.min(most, (this.w - pad.l - pad.r) / Math.max(1, x1 - x0), (this.h - pad.t - pad.b) / Math.max(1, y1 - y0)));
    // Pixels the middle of the box has to move so the picture sits in the free part.
    const dx = (pad.l - pad.r) / 2 - ((x0 + x1) / 2) * zoom, dy = (pad.t - pad.b) / 2 - ((y0 + y1) / 2) * zoom;
    const at = [0, 1, 2].map((i) => (l.right[i] * -dx + l.up[i] * dy) / zoom);
    return { yaw, pitch, zoom, at: [mid[0] + at[0], mid[1] - at[1], mid[2] + at[2]] };
  }
  fit(box: Box3, o: { pad?: Partial<Pad>; most?: number; yaw?: number; pitch?: number; ms?: number } = {}) {
    this.back = null;
    this.want = { box, pad: { l: 24, t: 24, r: 24, b: 24, ...o.pad }, most: o.most ?? 26 };
    this.free = false;
    this.glide(this.aimed(o.yaw ?? this.cam.yaw, o.pitch ?? this.cam.pitch), o.ms ?? 420);
  }
  /** Says what the whole scene is, without moving a camera the visitor has placed. */
  reframe(box: Box3, o: { pad?: Partial<Pad>; most?: number } = {}) {
    if (this.free) { this.want = { box, pad: { l: 24, t: 24, r: 24, b: 24, ...o.pad }, most: o.most ?? 26 }; return; }
    this.fit(box, { ...o, ms: 360 });
  }
  glide(to: Partial<Cam>, ms = 420) {
    const b = { ...this.cam, ...to };
    this.spin = { yaw: 0, pitch: 0 };
    if (ms <= 0 || calmly()) { this.from = null; this.cam = b; } else this.from = { a: this.cam, b, t0: performance.now(), ms };
    this.wake();
  }
  get goal(): Cam { return this.from?.b ?? this.cam; }
  /** Looks from another side, keeping the whole scene in view while nobody has moved the camera. */
  look(yaw: number, pitch: number, ms = 480) {
    const y = this.cam.yaw + around(this.cam.yaw, yaw);
    if (!this.free && this.want) this.glide(this.aimed(y, pitch), ms); else this.glide({ yaw: y, pitch }, ms);
  }
  /** Zooms towards a point on the stage. */
  by(f: number, x = this.w / 2, y = this.h / 2, ms = 180) {
    const c = this.goal, zoom = Math.max(0.6, Math.min(48, c.zoom * f)), l = lens(c);
    this.back = null;
    const u = x - this.w / 2, v = this.h / 2 - y, k = 1 / c.zoom - 1 / zoom;
    const m = [0, 1, 2].map((i) => (l.right[i] * u + l.up[i] * v) * k);
    this.free = true;
    this.glide({ zoom, at: [c.at[0] + m[0], c.at[1] - m[1], c.at[2] + m[2]] }, ms);
  }
  /** Comes closer until a millimetre is `zoom` pixels, without moving what lies at a point of the stage. `relax` goes back. */
  focus(zoom: number, x: number, y: number) {
    if (this.back || this.goal.zoom > zoom * 0.86) return;
    const back = { cam: this.goal, free: this.free };
    this.by(zoom / this.goal.zoom, x, y, 320);
    this.back = back;
  }
  get near() { return this.back !== null; }
  /** The same around a point of the table, which moves to the middle of the stage. */
  focusOn(p: V3, zoom: number) {
    const back = this.back ?? { cam: this.goal, free: this.free };
    if (!this.back && this.goal.zoom > zoom * 0.7) { this.show(p, 70); return; }
    this.free = true;
    this.glide({ zoom: Math.max(zoom, this.goal.zoom), at: p }, 340);
    this.back = back;
  }
  /** Back to where the camera was before `focus`, unless somebody has moved it since. */
  relax() {
    const b = this.back;
    if (!b) return;
    this.back = null;
    this.free = b.free;
    this.glide(b.cam, 380);
  }
  /** Slides the picture by some pixels. */
  pan(dx: number, dy: number) {
    const c = this.cam, l = lens(c), m = [0, 1, 2].map((i) => (-l.right[i] * dx + l.up[i] * dy) / c.zoom);
    this.free = true;
    this.cam = { ...c, at: [c.at[0] + m[0], c.at[1] - m[1], c.at[2] + m[2]] };
    this.wake();
  }
  private orbit(dx: number, dy: number, glide = false) {
    const [lo, hi] = this.o.pitch ?? [-1.4, quarter];
    let pitch = Math.max(lo, Math.min(hi, this.cam.pitch + dy * 0.0062));
    const yaw = this.cam.yaw - dx * 0.0078;
    // The edge of the table holds for a moment, so nobody ends up under it by accident.
    if (this.cam.pitch >= LEVEL && pitch < LEVEL) { this.pull -= glide ? 0 : dy; if (this.pull < 80) pitch = LEVEL; } else if (dy > 0 || pitch > LEVEL + 0.02) this.pull = 0;
    this.from = null; this.back = null;
    this.cam = !this.free && this.want ? this.aimed(yaw, pitch) : { ...this.cam, yaw, pitch };
    this.wake();
  }
  turnBy(yaw: number, pitch = 0) { const c = this.goal, [lo, hi] = this.o.pitch ?? [-1.4, quarter]; const p = Math.max(lo, Math.min(hi, c.pitch + pitch)); if (!this.free && this.want) this.glide(this.aimed(c.yaw + yaw, p), 260); else this.glide({ yaw: c.yaw + yaw, pitch: p }, 260); }

  // Points ------------------------------------------------------------------
  /** Stage pixels of a point on the table, now or once the camera has arrived. */
  screen(p: V3, cam = this.cam): [x: number, y: number, depth: number] { const [x, y, d] = project(cam, p); return [x + this.w / 2, y + this.h / 2, d]; }
  ray(x: number, y: number) { return sight(this.cam, x - this.w / 2, y - this.h / 2); }
  /** Moves the camera just enough to bring a point into view. */
  show(p: V3, edge: number) {
    const [x, y] = this.screen(p), dx = x < edge ? edge - x : x > this.w - edge ? this.w - edge - x : 0, dy = y < edge ? edge - y : y > this.h - edge ? this.h - edge - y : 0;
    if (dx || dy) this.pan(dx, dy); else this.wake();
  }
  onTable(x: number, y: number, z = 0) { return onPlane(this.ray(x, y), z); }
  /** Keeps an element of the page on a point of the scene. Returns the way to let go. */
  pin(el: HTMLElement, at: () => V3 | null) { this.pins.set(el, at); this.wake(); return () => void this.pins.delete(el); }

  // Pointers ----------------------------------------------------------------
  /** Top left of the picture in the window. Not that of the canvas, which may be stretched at the moment. */
  get corner(): [x: number, y: number] { const { el } = this, r = el.getBoundingClientRect(); return [r.left + el.clientLeft, r.top + el.clientTop]; }
  private touch(e: PointerEvent): Touch { const [left, top] = this.corner, x = e.clientX - left, y = e.clientY - top; return { x, y, ray: this.ray(x, y), type: e.pointerType, shift: e.shiftKey }; }
  private listen() {
    const c = this.canvas;
    let start: { x: number; y: number; id: number; t: number } | null = null;
    let mode: 'none' | 'wait' | 'orbit' | 'pan' | 'hand' | 'pinch' = 'none';
    let timer: ReturnType<typeof setTimeout> | undefined;
    let pinch = { d: 1, x: 0, y: 0 };
    const busy = (on: boolean) => { this.moving = on; this.el.dataset.moving = String(on); if (!on) this.wake(); };
    const two = () => { const [a, b] = [...this.pointers.values()]; return { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; };
    const end = (e: PointerEvent, gone: boolean) => {
      if (!this.pointers.delete(e.pointerId)) return;
      clearTimeout(timer);
      const was = mode;
      if (was === 'pinch') { if (this.pointers.size === 1) { const [id, p] = [...this.pointers.entries()][0]; start = { x: p.x, y: p.y, id, t: 0 }; mode = 'orbit'; } else { mode = 'none'; busy(false); } return; }
      if (this.pointers.size) return;
      mode = 'none';
      if (was === 'hand') this.hands.drop?.(gone ? null : this.touch(e));
      else if (was === 'wait' && !gone) this.hands.tap?.(this.touch(e));
      if (was !== 'wait') busy(false);
      if (was !== 'orbit' || calmly()) this.spin = { yaw: 0, pitch: 0 };
      else this.wake();
      start = null;
    };
    const down = (e: PointerEvent) => {
      if (e.pointerType === 'mouse' && e.button > 2) return;
      this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      try { c.setPointerCapture(e.pointerId); } catch { /* a pointer that has already left cannot be held */ }
      this.spin = { yaw: 0, pitch: 0 };
      if (this.pointers.size === 2) {
        clearTimeout(timer);
        if (mode === 'hand') this.hands.drop?.(null);
        this.from = null; mode = 'pinch'; pinch = two(); busy(true);
        return;
      }
      if (this.pointers.size > 2) return;
      start = { x: e.clientX, y: e.clientY, id: e.pointerId, t: performance.now() };
      this.pull = 0;
      const t = this.touch(e);
      if (e.button === 1 || e.button === 2 || (e.shiftKey && e.pointerType === 'mouse')) { mode = 'pan'; busy(true); return; }
      if (this.hands.grab?.(t)) { mode = 'hand'; busy(true); return; }
      mode = 'wait';
      if (this.hands.hold && e.pointerType !== 'mouse') timer = setTimeout(() => { if (mode === 'wait' && this.hands.hold!(t)) { mode = 'hand'; busy(true); } }, 340);
    };
    const move = (e: PointerEvent) => {
      const p = this.pointers.get(e.pointerId);
      if (!p) { if (e.pointerType === 'mouse' && !e.buttons) this.hands.hover?.(this.touch(e)); return; }
      const dx = e.clientX - p.x, dy = e.clientY - p.y;
      p.x = e.clientX; p.y = e.clientY;
      if (mode === 'pinch') {
        const n = two(), [left, top] = this.corner;
        this.by(n.d / pinch.d, n.x - left, n.y - top, 0);
        this.pan(n.x - pinch.x, n.y - pinch.y);
        pinch = n;
      } else if (mode === 'hand') this.hands.drag?.(this.touch(e));
      else if (mode === 'pan') { this.back = null; this.pan(dx, dy); }
      else if (mode === 'wait') {
        if (Math.hypot(e.clientX - start!.x, e.clientY - start!.y) < (e.pointerType === 'mouse' ? 4 : 8)) return;
        clearTimeout(timer);
        mode = 'orbit'; busy(true);
      } else if (mode === 'orbit') {
        this.orbit(dx, dy);
        // A quick flick keeps turning for a moment, but never so far that the visitor loses the front.
        const ease = (v: number, d: number) => Math.max(-13, Math.min(13, v * 0.6 + d * 0.4));
        this.spin = { yaw: ease(this.spin.yaw, dx), pitch: ease(this.spin.pitch, dy) };
        this.felt = performance.now();
      }
    };
    const up = (e: PointerEvent) => { if (mode === 'orbit' && performance.now() - this.felt > 60) this.spin = { yaw: 0, pitch: 0 }; end(e, false); };
    const lost = (e: PointerEvent) => end(e, true);
    const wheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      const [left, top] = this.corner;
      this.by(Math.exp(-e.deltaY * 0.008), e.clientX - left, e.clientY - top, 0);
    };
    const menu = (e: Event) => e.preventDefault();
    const leave = (e: PointerEvent) => { if (e.pointerType === 'mouse' && !e.buttons) this.hands.hover?.(null); };
    const on: [string, EventListener, AddEventListenerOptions?][] = [
      ['pointerdown', down as EventListener], ['pointermove', move as EventListener], ['pointerup', up as EventListener], ['pointercancel', lost as EventListener], ['pointerleave', leave as EventListener],
      ['wheel', wheel as EventListener, { passive: false }], ['contextmenu', menu],
    ];
    on.forEach(([n, f, o]) => c.addEventListener(n, f, o));
    this.off.push(() => { clearTimeout(timer); on.forEach(([n, f]) => c.removeEventListener(n, f)); });
  }

  // Drawing -----------------------------------------------------------------
  private frame = (now: number) => {
    if (this.raf < 0) return;
    this.raf = 0;
    if (!this.seen || document.hidden || !this.w) return;
    if (!this.view.ready) { this.wake(); return; }
    const tier = tierNow(), glides = !this.moving && Math.abs(this.spin.yaw) + Math.abs(this.spin.pitch) > 0.15;
    // Nobody is steering, so a blinking light may take its time on a slow device.
    if (now - this.last < tier.pace && !this.moving && !this.from && !glides) { this.raf = requestAnimationFrame(this.frame); return; }
    let more = this.o.before?.(now) === true, turns = this.moving;
    if (this.from) {
      turns = true;
      const { a, b, t0, ms } = this.from, t = Math.min(1, (now - t0) / ms), e = 1 - (1 - t) ** 3, f = (p: number, q: number, k = e) => p + (q - p) * k;
      // While it zooms, the picture slides in step with the scale, so the point it zooms towards stands still.
      const zoom = a.zoom * (b.zoom / a.zoom) ** e, s = Math.abs(1 / a.zoom - 1 / b.zoom) > 1e-6 ? (1 / a.zoom - 1 / zoom) / (1 / a.zoom - 1 / b.zoom) : e;
      this.cam = { yaw: f(a.yaw, b.yaw), pitch: f(a.pitch, b.pitch), zoom, at: [f(a.at[0], b.at[0], s), f(a.at[1], b.at[1], s), f(a.at[2], b.at[2], s)] };
      if (t >= 1) this.from = null; else more = true;
    } else if (glides) {
      // With fewer pictures it turns as far in the same time.
      const s = this.spin, n = Math.max(1, Math.min(6, (now - this.last) / 16.7)), a = 0.92 ** n, b = 0.82 ** n;
      this.orbit((s.yaw * (1 - a)) / 0.08, (s.pitch * (1 - b)) / 0.18, true);
      this.spin = { yaw: s.yaw * a, pitch: s.pitch * b };
      more = turns = true;
    }
    const lively = more || this.moving;
    if (this.moving && this.steered && now - this.last < 1500) noteFrame(now - this.last);
    // Fewer pixels while the table turns, and all of them again at rest. Changes that follow each other closely belong to something that runs.
    const still = !lively && now - this.changed > SOON, dense = devicePixelRatio || 1, full = Math.min(dense, tier.rest);
    this.last = now;
    if (turns) this.turned = now;
    this.steered = this.moving;
    // Where a pixel is as large as a point there is not much to give away. And on a dense screen nobody can tell smooth strokes from smooth edges.
    this.paint(now, full, Math.min(full, Math.max(0.7, full * (turns ? tier.turn : still ? 1 : tier.run))), tier.smooth >= (still ? 1 : !turns && full < 2 ? 2 : 3) && full < 2.5, tier);
    clearTimeout(this.rest);
    if (!still) this.rest = setTimeout(() => this.wake(), SOON + 20);
    // Nobody sees the same picture being drawn again. It waits for a quiet moment, and for a table that is worth measuring.
    if (this.due && !lively && now - this.turned > 600 && !this.view.lost && this.bodies.reduce((n, b) => n + b.mesh.faces, 0) > 3000) { this.measure(Math.min(dense, 2)); }
    // One at most: whatever happened above may already have asked for the next picture, and two for every one soon choke the chip.
    if (lively) this.wake();
  };
  private measure(dpr: number) {
    this.due = false;
    rate(this.view.cost({ ...this.scene(), full: dpr, dpr, smooth: true, shadows: true, plain: 0 }));
    this.shown = null;
    this.wake();
  }
  private scene() { const look = this.o.look(); return { cam: this.cam, look, paper: paper(look.real), bodies: this.bodies, dots: this.dots, floor: this.floor, w: this.w, h: this.h }; }
  private paint(now: number, full: number, dpr: number, smooth: boolean, { shadows, plain }: Tier) {
    const f: Frame = { ...this.scene(), full, dpr, smooth, shadows, plain }, g = this.loupe, was = this.shown, same = was !== null && alike(f, was);
    if (!same) this.changed = now;
    // What is on show already stays, unless it can be sharper now.
    if (!same || was.full !== full || was.dpr < dpr || (smooth && !was.smooth)) {
      this.view.show(f, g ? { ...f, cam: { ...this.cam, zoom: g.zoom, at: g.at }, shadows: false, part: [g.x - g.size / 2, g.y - g.size / 2, g.size, g.size] } : undefined);
      this.shown = g ? null : f;
    }
    for (const [el, at] of this.pins) {
      const p = at();
      if (!p) { el.style.visibility = 'hidden'; continue; }
      const [x, y] = this.screen(p);
      el.style.visibility = '';
      el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    }
    this.after.forEach((f) => f(this));
  }
  forget(m: Mesh) { this.view.forget(m); }
  has(m: Mesh) { return this.view.has(m); }
  load(m: Mesh) { this.view.keep(m); }
  /** What is on the stage as a picture of another size, twice as fine, for the lab sheet. */
  picture(w: number, h: number): string {
    const s = Math.min(w / this.w, h / this.h);
    this.view.show({ ...this.scene(), cam: { ...this.cam, zoom: this.cam.zoom * s }, w, h, full: 2, dpr: 2, smooth: true, shadows: true, plain: 0 });
    const url = this.canvas.toDataURL('image/png');
    this.shown = null;
    this.wake();
    return url;
  }
}
