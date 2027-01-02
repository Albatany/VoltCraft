import { BOARDS, CHIP } from '../chips';
import { LED, type LedColor } from '../physics/ratings';
import { boardId, DEEP, HIGH, holes, isTerm, label, net, railHoles, slabOf, split, spot, wide, type Hole, type Slab } from '../sandbox/board';
import { defaults, KIND } from '../sandbox/catalog';
import type { Circuit } from '../sandbox/circuit';
import { drawBoard, drawPose, lifted, poseKey, shapeKey, type Lamp, type Pose } from '../sandbox/shapes';
import { EXTRA } from '../sandbox/extra';
import { extent, gripOf, outward, over, placeOf, terms, type Bench, type Place } from '../sandbox/table';
import { topVolts } from '../sandbox/volts';
import type { SandboxPart } from '../storage/workspace';
import { dropGlass, screensOf } from './glass';
import { along, drawLead, lead, type Lead } from './leads';
import { Solid, type Box3, type Mesh, type V3 } from './solid';
import { calmly, paper, Space, type Pad } from './space';
import { ease, heat, rgbOf } from './tint';
import type { Body, Dot, Look, Rgb, Screen } from './view';

/** What a body on the table stands for. */
export type Slot = { part: SandboxPart } | { wire: SandboxPart } | { board: Slab } | null;
/** Everything one picture of the table is made of. The bench reads it from its stores, the guide makes up its own. */
export interface Scene {
  bench: Pick<Bench, 'parts' | 'boards'>;
  rig: Circuit;
  thermal?: boolean;
  /** The boards are see-through and show the metal under the holes. */
  open?: boolean;
  sel?: string | null;
  over?: string | null;
  /** What has just arrived, in the order it falls. */
  fresh?: readonly string[];
  booms?: readonly { id: string; t: number }[];
  /** In somebody's hand, so it is missing from its old place. */
  carried?: string;
  /** Holes the part in hand would go into. */
  seat?: { at: readonly Hole[]; ok: boolean } | null;
  /** The thing in hand, drawn where it would land. */
  ghost?: { part: SandboxPart; ok: boolean } | { board: Slab; ok: boolean } | null;
  /** A wire that is still being pulled. */
  pull?: { from: Hole; to: Hole | V3 | null; color: string } | null;
  /** Hole whose whole strip lights up. */
  lit?: Hole | null;
  /** Where the next tap would go. */
  aim?: V3 | null;
  loupe?: Space['loupe'];
  probes?: readonly { h: Hole; rgb: Rgb }[];
}
const FALL = 420;
/** Rings around holes that are taken. */
const NOT: Rgb = [0.82, 0.2, 0.16];
const HOT: Rgb = [0.145, 0.157, 0.176];
/** Burnt resistors keep glowing while the power is on, so words made of them can be read. */
const EMBER = [1, 0.36, 0.08, 0.86] as const;
/** White light would vanish on white paper, so there it is drawn like a bulb. */
const WARM: Rgb = [1, 0.76, 0.18];
export const START = { yaw: -0.52, pitch: 0.86 };
/** The eye sees a tenth of the current as almost half the light. */
const bright = (amps: number) => (amps < 2e-4 ? 0 : Math.round(Math.min(1, (amps / 0.018) ** 0.45) * 12) / 12);
const hue = (n: number): Rgb => [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
/** Where the mesh of a board stands so that it turns around its own middle. */
const seatOfBoard = (s: Slab): Partial<Body> => { const [cx, cy] = [wide(s.cols) / 2, DEEP / 2], a = (s.turn * Math.PI) / 2, [c, d] = [Math.round(Math.cos(a)), Math.round(Math.sin(a))]; return { x: s.x + cx - (cx * c - cy * d), y: s.y + cy - (cx * d + cy * c), turn: a }; };
type Add = (mesh: Mesh | null, slot: Slot, o?: Partial<Body>) => void;
/** Shapes that have been built, for the bench and every table of the guide alike. */
const SLABS = new Map<string, Mesh>(), SHAPES = new Map<string, Mesh>(), POSES = new Map<string, Mesh>();
/** Milliseconds of one picture that may go into shapes it has not shown before. The others follow in the next pictures, so a full table never stops the page. */
const BUILD = 8;

/** The table in 3D, drawn from whatever `read` says and moving with the circuit. */
export abstract class Tabletop {
  readonly space: Space;
  protected slots: Slot[] = [];
  /** When this picture has had its share of new shapes, how many there were, and whether one is still missing because of it. */
  private until = 0;
  private news = 0;
  private waits = false;
  /** One new shape always fits, or a slow phone would never get any further. */
  private get room() { return this.news === 0 || performance.now() < this.until; }
  private wires = new Map<string, { key: string; mesh: Mesh; lead: Lead }>();
  private places = new WeakMap<SandboxPart, { boards: readonly Slab[]; at: Place | null }>();
  private born = new Map<string, number>();
  private known: ReadonlySet<string> | null = null;
  private last: Scene['bench'] | null = null;
  private clips: { key: string; mesh: Mesh } | null = null;
  private loose: Mesh | null = null;
  /** Where the thing in hand is drawn. It glides from seat to seat instead of jumping. */
  private held: { x: number; y: number; z: number; turn: number; t: number } | null = null;

  /** Whoever extends this calls `home` once it has something to read. */
  constructor(readonly el: HTMLElement, readonly canvas: HTMLCanvasElement, font: string, protected pad: () => Partial<Pad>, look: () => Look, still = false) {
    this.space = new Space(el, canvas, { font, look, still, start: START, pitch: [0.06, Math.PI / 2], before: (now) => this.step(now) });
    this.space.floor = 0;
  }
  /** What to draw. Asked before every frame. */
  protected abstract read(): Scene;
  /** Runs before the picture is put together. True keeps the frames coming. */
  protected stir(now: number): boolean { return now < 0; }
  destroy() { this.space.destroy(); }
  private ids(b: Scene['bench']) { return new Set([...b.parts.map((p) => p.id), ...b.boards.map((s) => boardId(s.n))]); }
  /** Everything on the table, from the corner it is easiest to read from. */
  home(ms = 420) {
    // Remembered, so whatever arrives before the first frame still makes the camera step back.
    this.last = this.read().bench;
    this.space.fit(extent(this.last), { ms, most: 12, ...START, pad: this.pad() });
  }

  /** The room on the stage changed: the picture moves into what is left, seen from the same side. */
  settle() { if (this.last) this.space.fit(extent(this.last), { ms: 360, most: 12, pad: this.pad() }); }

  place(p: SandboxPart, boards = this.read().bench.boards): Place | null {
    const had = this.places.get(p);
    if (had && had.boards === boards) return had.at;
    const at = placeOf(p, boards);
    this.places.set(p, { boards, at });
    return at;
  }

  // Meshes ---------------------------------------------------------------------
  private mesh(store: Map<string, Mesh>, key: string, most: number, draw: (g: Solid) => void): Mesh | null {
    let m = store.get(key);
    if (!m && !this.room) { this.waits = true; return null; }
    if (!m) { this.news++; const g = new Solid(1); draw(g); m = g.mesh(); store.set(key, m); if (store.size > most) { const [k, old] = store.entries().next().value!; store.delete(k); this.space.forget(old); } }
    return m;
  }
  private boardMesh(cols: number) { return this.mesh(SLABS, String(cols), 8, (g) => drawBoard(g, cols)); }
  /** Builds what nearly everybody puts down first while nobody is doing anything, so their first tap does not have to wait for it. */
  protected prepare() {
    const uno = placeOf({ kind: 'uno', v: defaults(KIND.uno), at: [], on: [0, 0, 0] }, []), soon = (f: () => void) => (window.requestIdleCallback ?? ((g: () => void) => setTimeout(g, 2000)))(() => { this.until = Infinity; f(); });
    soon(() => { this.boardMesh(30); if (uno) soon(() => this.mesh(SHAPES, shapeKey('uno', defaults(KIND.uno), uno.seat), 160, uno.shape.draw)); });
  }
  private leadOf(w: SandboxPart, b: Scene['bench']): { mesh: Mesh; lead: Lead } | null {
    const [a, c] = w.at.map((h) => gripOf(h, b));
    if (!a || !c) return null;
    const key = [...a.at, ...a.dir, ...c.at, ...c.dir].map((n) => n.toFixed(1)).join() + String(w.v.color), had = this.wires.get(w.id);
    if (had?.key === key) return had;
    if (had) this.space.forget(had.mesh);
    const l = lead(a, c, Number(/\d+$/.exec(w.id)?.[0] ?? 0)), g = new Solid(1);
    drawLead(g, a, c, l, String(w.v.color));
    const next = { key, mesh: g.mesh(), lead: l };
    this.wires.set(w.id, next);
    return next;
  }
  /** Metal clips under the holes, each in the colour of its voltage. */
  private clipMesh({ bench: b, rig }: Scene): Mesh {
    const top = topVolts(rig), step = (h: Hole) => (rig.usb ? Math.round((Math.max(0, Math.min(1, (rig.volts(h) - rig.volts(rig.zero)) / top))) * 10) : -1);
    const nets = b.boards.flatMap((s) => [...Array.from({ length: s.cols }, (_, i) => [`a${i + 1}`, `e${i + 1}`]), ...Array.from({ length: s.cols }, (_, i) => [`f${i + 1}`, `j${i + 1}`]), ...['L+', 'L-', 'R+', 'R-'].map((r) => [`${r}1`, `${r}${railHoles(s.cols)}`])].map(([x, y]) => { const n = s.n > 1 ? s.n : ''; return [`${n}${x}`, `${n}${y}`] as const; }));
    const key = nets.map(([h]) => step(h)).join() + b.boards.map((s) => [s.x, s.y, s.cols, s.turn].join()).join(';');
    if (this.clips?.key === key) return this.clips.mesh;
    const g = new Solid(1);
    for (const [h, q] of nets) {
      const p = spot(h, b.boards)!, e = spot(q, b.boards)!, k = step(h), mat = k < 0 ? 'steel' : VOLT[k];
      g.within(p[0], p[1], 2.2, Math.atan2(e[1] - p[1], e[0] - p[0]), () => { const l = Math.hypot(e[0] - p[0], e[1] - p[1]); for (const s of [-0.75, 0.45]) g.box(-0.9, s, 0, l + 1.8, 0.3, 4.6, mat as 'steel', { hatch: 0, w: 0.7 }); g.box(-0.9, -0.75, 0, l + 1.8, 1.5, 0.3, mat as 'steel', { hatch: 0, w: 0.6 }); });
    }
    if (this.clips) this.space.forget(this.clips.mesh);
    this.clips = { key, mesh: g.mesh() };
    return this.clips.mesh;
  }

  // Light and screens ----------------------------------------------------------
  private lampLevel(rig: Circuit, p: SandboxPart, l: Lamp, i: number): { rgb: Rgb; a: number } | null {
    const amps = (k: string) => Math.abs(rig.sol.i[k] ?? 0), s = rig.of(p.id), on = rig.usb && !s.burnt;
    if (!on) return null;
    const plain = (a: number) => (a > 0.03 ? { rgb: rgbOf(l.hex), a } : null);
    switch (l.of) {
      case 'power': return plain(rig.supply(p) > 2.4 || (p.kind === 'l298' && rig.between(p, 2, 3) > 4) ? 0.85 : 0);
      case 'signal': return plain(s.on && rig.supply(p) > 2 ? 0.9 : 0);
      case 'D13': { const { led, sinks } = BOARDS[p.kind], q = rig.hw.pins[led!]; return plain(q?.m === 1 || q?.m === 3 ? (sinks ? 1 - q.v : q.v) * 0.9 : 0); }
      case 'IO48': { const c = rig.hw.rgb[48]?.[0] ?? 0; return c ? { rgb: hue(c), a: 0.95 } : null; }
      case 'mix': { const [r, g, b] = [0, 1, 2].map((k) => bright(amps(`${p.id}.${k}`))), top = Math.max(r, g, b); return top > 0.03 ? { rgb: [r / top, g / top, b / top], a: top } : null; }
      case 'R': case 'Y': case 'G': return plain(bright(amps(`${p.id}.${i + 1}`)));
      default:
    }
    const own = EXTRA[p.kind]?.lamp?.({ ...rig.common(p), of: l.of });
    if (own) return own.a > 0.03 ? { rgb: own.rgb === undefined ? rgbOf(l.hex) : hue(own.rgb), a: Math.min(1, own.a) } : null;
    if (p.kind === 'neo' || p.kind === 'ring') { const c = rig.pixels(p)[Number(l.of)] ?? 0, top = Math.max((c >> 16) & 255, (c >> 8) & 255, c & 255); return top ? { rgb: hue(c).map((v) => (v * 255) / top) as unknown as Rgb, a: Math.min(1, (top / 255) ** 0.5) } : null; }
    if (p.kind === 'lamp') return plain(Math.min(1, s.level ** 1.6));
    if (p.kind === 'stepper') return plain(rig.supply(p) > 3 && amps(`${p.id}.c${i}`) > 0.02 ? 0.9 : 0);
    if (p.kind === 'led') return { rgb: rgbOf((LED[p.v.color as LedColor] ?? LED.red).hex), a: bright(amps(p.id)) };
    return EXTRA[p.kind] ? plain(bright(amps(`${p.id}.${l.of}`))) : null;
  }
  private shown(rig: Circuit, p: SandboxPart) {
    const on = rig.usb && !rig.of(p.id).burnt && rig.supply(p) > 2.7, bus = on && !!rig.mcu && KIND[p.kind].legs.includes('SDA') && rig.talks(p);
    if (p.kind === 'oled') return { on, oled: bus ? rig.hw.oled : null };
    if (p.kind === 'lcd' || p.kind === 'lcd20') return { on: on && bus, lcd: bus ? rig.hw.lcd : null };
    if (p.kind === 'tft') { const t = rig.hw.tft, [, mosi, , ] = CHIP[rig.chip].spi, pin = (l: string) => rig.driver(rig.leg(p, l)); return { on, tft: on && t && t.key === `${pin('CS')}.${pin('DC')}` && pin('MOSI') === mosi && pin('SCK') === CHIP[rig.chip].spi[0] ? t : null }; }
    if (p.kind === 'matrix') return { on, dots: rig.usb ? rig.dots(p) : [] };
    return { on, digits: rig.usb ? rig.digits(p) : [] };
  }

  // One frame ------------------------------------------------------------------
  private step(now: number): boolean {
    let busy = this.stir(now);
    this.until = performance.now() + BUILD; this.news = 0; this.waits = false;
    const scene = this.read(), { bench: b, rig, sel, open, thermal, fresh = [] } = scene, still = calmly(), dark = document.documentElement.dataset.theme === 'dark';
    const bodies: Body[] = [], slots: Slot[] = [], dots: Dot[] = [];
    const add: Add = (mesh, slot, o = {}) => { if (!mesh) return; if (!this.space.has(mesh)) { if (!this.room) { this.waits = true; return; } this.news++; this.space.load(mesh); } bodies.push({ mesh, x: 0, y: 0, z: 0, turn: 0, ...o }); slots.push(slot); };

    // Things that were not there a moment ago fall into place.
    const ids = this.ids(b);
    this.known ??= ids;
    for (const id of ids) if (!this.known.has(id)) { const k = fresh.indexOf(id); if (k >= 0 && !still) this.born.set(id, now + (fresh.length > 3 ? Math.min(900, k * 26) : 0)); }
    for (const id of this.known) if (!ids.has(id)) { dropGlass(id); const l = this.wires.get(id); if (l) { this.space.forget(l.mesh); this.wires.delete(id); } }
    this.known = ids;
    const fall = (id: string): number | null => { const t0 = this.born.get(id); if (t0 === undefined) return 0; const t = (now - t0) / FALL; if (t >= 1) { this.born.delete(id); return 0; } busy = true; return t < 0 ? null : (1 - ease(t)) * 30; };
    if (this.last && this.last !== b && (this.last.parts.length !== b.parts.length || this.last.boards !== b.boards)) this.grown(extent(b));
    this.last = b;

    for (const sl of b.boards) {
      const id = boardId(sl.n), z = fall(id);
      if (z === null || id === scene.carried) continue;
      add(this.boardMesh(sl.cols), { board: sl }, { ...seatOfBoard(sl), z, mark: sel === id ? 1 : undefined, ghost: open, tint: thermal ? heat(25) : undefined });
    }
    if (open && b.boards.length) add(this.clipMesh(scene), null);

    for (const p of b.parts) {
      const st = rig.state.get(p.id), z = fall(p.id);
      if (z === null || p.id === scene.carried) continue;
      const mark = sel === p.id ? 1 : scene.over === p.id ? 0.35 : undefined;
      const tint = thermal ? heat(st?.temp ?? 25) : st?.burnt ? (p.kind === 'res' && rig.usb ? EMBER : [...HOT, 0.78] as const) : undefined;
      if (p.kind === 'wire') {
        if (!this.wires.has(p.id) && !this.room) { this.waits = true; continue; }
        const l = this.leadOf(p, b);
        if (!l) continue;
        add(l.mesh, { wire: p }, { z, mark, tint, ghost: open });
        const amps = rig.usb && !st?.burnt ? (rig.sol.i[p.id] ?? 0) : 0, size = Math.abs(amps);
        if (size > 6e-4 && !still && !thermal && dots.length < 420) {
          const len = l.lead.run.at(-1)!, speed = size > 0.2 ? 52 : size > 0.02 ? 26 : 12, gap = 8, off = ((now / 1000) * speed) % gap;
          for (let d = amps > 0 ? off : gap - off; d < len; d += gap) { const [x, y, h] = along(l.lead, d); dots.push({ x, y, z: h + 0.5, r: 0.62, min: 1.5, rgb: dark ? [1, 0.86, 0.45] : [1, 0.97, 0.86], a: 0.95, kind: 'bead' }); }
        }
        continue;
      }
      const at = this.place(p, b.boards);
      if (!at) continue;
      const [x, y, h] = [at.x, at.y, at.z + z], o = { x, y, z: h, turn: at.angle, mark, tint, ghost: open && !p.on };
      const pose: Pose = { angle: st?.angle ?? (p.kind === 'servo' ? 90 : 0), rpm: st?.rpm ?? 0, on: st?.on ?? false, down: rig.pressed.has(p.id), step: p.kind === 'stepper' ? rig.hw.step.pos : 0 };
      const screens = at.shape.glass && screensOf(p.id, at.shape.glass, this.shown(rig, p));
      add(this.mesh(SHAPES, shapeKey(p.kind, p.v, at.seat), 160, at.shape.draw), { part: p }, { ...o, screens: screens as readonly Screen[] | undefined });
      const k = poseKey(p.kind, p.v, pose);
      if (k !== null) add(this.mesh(POSES, `${p.kind}|${at.seat.table}|${at.seat.span.toFixed(1)}|${k}`, 90, (g) => drawPose(g, p.kind, p.v, at.seat, pose)), { part: p }, { ...o, z: h + lifted(p.kind, at.seat) });
      if (!thermal) at.shape.lamps?.forEach((l, i) => { const g = this.lampLevel(rig, p, l, i); if (g && g.a > 0.02) { const [a, c, d] = outward({ ...at, z: h }, l.at); dots.push({ x: a, y: c, z: d, r: l.r * (p.kind === 'neo' ? 1.7 : 2.9), min: p.kind === 'neo' ? 3 : l.r < 1.7 ? 4 : 15, rgb: !dark && Math.min(...g.rgb) > 0.7 ? WARM : g.rgb, a: g.a, kind: 'glow' }); } });
      if (st?.burnt) { const [a, c, d] = outward({ ...at, z: h }, middleOf(at)); const r = faceOf(at); dots.push({ x: a, y: c, z: d, r, min: Math.min(13, r * 2.6), rgb: HOT, a: 1, kind: 'face' }); }
    }
    // What just blew up.
    for (const x of scene.booms ?? []) {
      const t = (performance.now() - x.t) / 1500, p = t < 1 ? b.parts.find((r) => r.id === x.id) : undefined;
      if (!p) continue;
      busy = true;
      const at = p.kind === 'wire' ? null : this.place(p, b.boards), m = at ? outward(at, middleOf(at)) : (gripOf(p.at[0], b)?.at ?? [0, 0, 0]);
      const r = at ? faceOf(at) * 2.7 : 12;
      if (!still) dots.push({ x: m[0], y: m[1], z: m[2] + 2, r, min: Math.min(30, r * 2.2), rgb: [1, 0.77, 0.3], a: Math.max(0.001, t), kind: 'burst' });
    }
    this.marks(scene, dots);
    if (this.inHand(scene, add, now, still)) busy = true;
    this.slots = slots;
    this.space.bodies = bodies;
    this.space.dots = dots;
    this.space.loupe = scene.loupe ?? null;
    return busy || this.waits;
  }
  /** Runs when the table holds more or less than a moment ago. */
  protected grown(box: Box3) { this.space.reframe(box, { pad: this.pad(), most: 12 }); }
  /** Rings on what is joined, on the probes and on the next tap. */
  private marks({ bench: b, lit, aim, probes = [], pull, seat }: Scene, dots: Dot[]) {
    const act = paper(false).mark, ring = (at: V3, r: number, a: number, min = 4) => dots.push({ x: at[0], y: at[1], z: at[2] + 0.2, r, min, rgb: act, a, kind: 'ring' });
    const from = pull?.from ?? lit;
    if (from) {
      const n = net(from);
      if (!isTerm(from)) { const s = slabOf(split(from)[2], b.boards); if (s) for (const h of holes([s])) if (net(h) === n) { const at = spot(h, b.boards); if (at) ring(at, 0.95, 0.75, 3); } } else for (const h of terms(b.parts)) if (net(h) === n) { const g = gripOf(h, b); if (g) ring(g.at, 0.95, 0.75, 3); }
      const g = gripOf(from, b);
      if (g) ring(g.at, 1.7, 1, 7);
    }
    if (aim) ring(aim, 1.6, 1, 8);
    for (const h of seat?.at ?? []) { const at = spot(h, b.boards); if (at) dots.push({ x: at[0], y: at[1], z: at[2] + 0.3, r: 1.2, min: 5, rgb: seat!.ok ? act : NOT, a: 1, kind: 'ring' }); }
    for (const { h, rgb } of probes) { const g = gripOf(h, b); if (g) dots.push({ x: g.at[0], y: g.at[1], z: g.at[2] + 0.4, r: 1.3, min: 6, rgb, a: 1, kind: 'bead' }); }
  }
  /** One step of the glide towards where the thing in hand belongs. */
  private near(to: { x: number; y: number; z: number; turn: number }, now: number, still: boolean): { x: number; y: number; z: number; turn: number; busy: boolean } {
    const h = this.held, dt = h ? now - h.t : 0, k = !h || still || dt > 250 ? 1 : 1 - Math.exp(-dt / 42);
    const from = h ?? to, swing = Math.atan2(Math.sin(to.turn - from.turn), Math.cos(to.turn - from.turn)), mix = (a: number, c: number) => a + (c - a) * k;
    const at = { x: mix(from.x, to.x), y: mix(from.y, to.y), z: mix(from.z, to.z), turn: from.turn + swing * k }, busy = Math.hypot(at.x - to.x, at.y - to.y, at.z - to.z) > 0.05 || Math.abs(swing) * (1 - k) > 0.01;
    this.held = busy ? { ...at, t: now } : { ...to, t: now };
    return { ...(busy ? at : to), busy };
  }
  private inHand({ bench: b, ghost, pull }: Scene, add: Add, now: number, still: boolean): boolean {
    if (ghost) {
      const look = { ghost: true, tint: ghost.ok ? undefined : ([0.86, 0.2, 0.16, 0.55] as const), mark: 1, shade: true };
      if ('board' in ghost) { this.held = null; add(this.boardMesh(ghost.board.cols), null, { ...seatOfBoard(ghost.board), z: 3, ...look }); return false; }
      const { part: p } = ghost, at = placeOf(p, b.boards);
      if (!at) return false;
      const { busy, ...q } = this.near({ x: at.x, y: at.y, z: at.z + 3 + (p.on && over(at.x, at.y, b.boards, 4) ? HIGH : 0), turn: at.angle }, now, still);
      add(this.mesh(SHAPES, shapeKey(p.kind, p.v, at.seat), 160, at.shape.draw), null, { ...q, ...look });
      return busy;
    }
    this.held = null;
    if (!pull?.to) return false;
    const a = gripOf(pull.from, b), end = typeof pull.to === 'string' ? gripOf(pull.to, b) : { at: pull.to, dir: [0, 0, 1] as V3 };
    if (!a || !end) return false;
    const g = new Solid(1);
    drawLead(g, a, end, lead(a, end), pull.color);
    if (this.loose) this.space.forget(this.loose);
    this.loose = g.mesh();
    add(this.loose, null, { shade: true });
    return false;
  }

  // Places for words -------------------------------------------------------------
  /** Where a label for a part or a board belongs. */
  tip(id: string): V3 | null {
    const b = this.read().bench, sl = b.boards.find((s) => boardId(s.n) === id), p = b.parts.find((x) => x.id === id);
    if (sl) return [sl.x + wide(sl.cols) / 2, sl.y + DEEP / 2, HIGH + 2];
    if (!p) return null;
    if (p.kind === 'wire') { const l = this.leadOf(p, b); return l && along(l.lead, l.lead.run.at(-1)! / 2); }
    const at = this.place(p, b.boards);
    return at && outward(at, [(at.shape.foot[0] + at.shape.foot[2]) / 2, (at.shape.foot[1] + at.shape.foot[3]) / 2, at.shape.tall]);
  }
  /** Names and places of a part's legs, for the tags that show while it is selected. */
  legs(id: string): { name: string; at: V3 }[] {
    const b = this.read().bench, p = b.parts.find((x) => x.id === id);
    if (!p || p.kind === 'wire') return [];
    return KIND[p.kind].legs.flatMap((l, i) => { const g = gripOf(p.on ? `${p.id}.${l}` : p.at[i], b); return g ? [{ name: label(l), at: g.at }] : []; });
  }
  /** Where the names of the metal parts point while the boards are open: a rail, a strip, and the gap between them. */
  layers(): (V3 | undefined)[] {
    const { boards } = this.read().bench, s = boards[0];
    if (!s) return [];
    const q = (h: string) => { const p = spot(`${s.n > 1 ? s.n : ''}${h}`, boards)!; return [p[0], p[1], 5] as V3; }, end = s.cols, mid = q(`e${end}`), up = q(`f${end}`);
    return [q(`L+${railHoles(end)}`), q(`c${end}`), [(mid[0] + up[0]) / 2, (mid[1] + up[1]) / 2, HIGH]];
  }
}
/** Blue at 0 V to red at the highest voltage on the table. */
const VOLT = ['#3d6fb5', '#4f7fae', '#648fa4', '#7d9b93', '#98a27c', '#b3a463', '#c99f50', '#d78f46', '#dc7a42', '#d8623e', '#c94a3a'] as const;
const middleOf = (at: Place): V3 => { const [x0, y0, x1, y1] = at.shape.foot; return [(x0 + x1) / 2, (y0 + y1) / 2, at.shape.tall * 0.7]; };
/** Radius of a sooty face: as wide as the part, so letters made of small resistors stay readable. */
const faceOf = (at: Place): number => { const [x0, y0, x1, y1] = at.shape.foot; const slim = Math.min(x1 - x0, y1 - y0); return slim < 4 ? 1.9 : Math.max(5, Math.min(9, slim)); };
