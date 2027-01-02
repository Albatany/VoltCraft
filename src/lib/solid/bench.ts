import { play } from '../audio/engine';
import { boardId, HIGH, DEEP, holes, isTerm, label, LIMIT, nearest, PITCH, spot, unterm, wide, type Hole } from '../sandbox/board';
import { KIND } from '../sandbox/catalog';
import { moved } from '../sandbox/seat';
import { adjust, boardOf, booms, box, cancel, landing, nudge, rig, saved, settle, tap, type Landing, type Tool } from '../sandbox/session';
import { gripOf, outward, over, terms } from '../sandbox/table';
import type { SandboxPart } from '../storage/workspace';
import { live, session, ws } from '../workbench/state';
import { lookNow } from './look';
import { into, meshHit, pickBody } from './pick';
import type { V3 } from './solid';
import type { Pad, Touch } from './space';
import { Tabletop, type Scene, type Slot } from './tabletop';
import { onPlane, type Ray, type Rgb } from './view';

/** A hole or a terminal close to the pointer. */
export interface Aim { h: Hole; at: V3 }
const RED: Rgb = [0.8, 0.2, 0.16], BLACK: Rgb = [0.1, 0.11, 0.13];
/** Pixels from hole to hole that a mouse and a finger can hit without effort. */
const ROOM = { mouse: 16, finger: 18 } as const;
const CHANNEL: readonly Rgb[] = [[0.12, 0.31, 0.64], [0.66, 0.28, 0.04], [0.17, 0.4, 0.22], [0.48, 0.18, 0.49]];
/** The table people work on: shows what is saved, and turns fingers into actions. */
export class BenchScene extends Tabletop {
  private off: (() => void)[];
  /** Last place of the pointer on the stage, and whether it is a finger. */
  private pointer: { x: number; y: number; finger: boolean; /** How far above a finger the part hangs. */ lift: number } | null = null;
  private down: [number, number] = [0, 0];
  /** Part or wire under the mouse. */
  over: string | null = null;
  private hand: { kind: 'carry'; id: string; from: [number, number]; gap: [number, number]; moved: boolean } | { kind: 'aim' } | { kind: 'drop' } | { kind: 'knob'; p: SandboxPart; id: string; from: [number, number]; v: number[]; moved: boolean } | null = null;
  /** Where the next tap would go. */
  aim: Aim | null = null;
  /** Where the part in hand would land, kept so a trembling hand does not change it. */
  private land: Landing | null = null;
  /** How fast the pointer moves in pixels per millisecond, and for how long it has been slow. */
  private pace = { x: 0, y: 0, t: 0, v: 0, slow: 0, last: 0 };
  /** Part the camera came closer for because it is being moved with the arrows. */
  private close: string | null = null;
  private plan: { key: string; from: readonly SandboxPart[]; parts: SandboxPart[] } | null = null;

  constructor(el: HTMLElement, canvas: HTMLCanvasElement, font: string, pad: () => Partial<Pad>) {
    super(el, canvas, font, pad, lookNow);
    this.space.hands = { grab: (t) => this.grab(t), hold: (t) => this.hold(t), drag: (t) => this.drag(t), drop: (t) => this.drop(t), tap: (t) => this.tapped(t), hover: (t) => this.hover(t) };
    this.off = [ws, session, live, box, booms].map((s) => s.sub(() => this.space.wake()));
    this.home(0);
    this.prepare();
  }
  destroy() { this.off.forEach((f) => f()); super.destroy(); }
  protected read(): Scene {
    const s = session.get(), w = ws.get(), q = box.get(), { tool } = q, p = this.pointer, aim = this.aim;
    const wire = tool?.id === 'wire' && tool.from ? tool : null, to = tool && (tool.id === 'place' || tool.id === 'board') ? this.landingNow(tool) : null;
    if (!to) this.land = null;
    const aims = tool?.id === 'wire' || tool?.id === 'red' || tool?.id === 'black' || tool?.id === 'ch';
    return {
      bench: this.planned(tool, to), rig, thermal: w.thermal, open: s.exploded, sel: s.sel, over: this.over, fresh: s.fresh, booms: booms.get().list,
      carried: tool?.id === 'place' ? tool.part : tool?.id === 'board' && tool.n ? boardId(tool.n) : undefined,
      ghost: !to || !tool ? null : tool.id === 'board' ? { board: to.slab!, ok: to.ok } : tool.id === 'place' ? { part: { id: 'x', kind: tool.kind, v: tool.v, at: to.at ?? [], ...(to.at ? {} : { on: to.on! }) }, ok: to.ok } : null,
      pull: wire && { from: wire.from!, to: aim ? aim.h : p ? (this.ground(p.x, p.y) ?? [0, 0, 0]) : null, color: wire.color === 'auto' ? 'yellow' : wire.color },
      lit: q.pin, aim: aim?.at, seat: to?.at ? { at: to.at, ok: to.ok } : null,
      // The magnifier follows a finger that is looking for a hole, and a mouse where the holes are small.
      loupe: p && (p.finger ? this.hand?.kind === 'aim' : aims && this.tight(p.x, p.y)) ? { ...this.beside(p), size: 128, at: aim?.at ?? this.ground(p.x, p.y) ?? [0, 0, 0], zoom: Math.max(13, this.space.cam.zoom * 2.3) } : null,
      probes: [...(q.meter ? [[q.red, RED], [q.black, BLACK]] as const : []), ...(q.scope ? q.probes.map((h, i) => [h, CHANNEL[i]] as const) : [])].flatMap(([h, rgb]) => (h ? [{ h, rgb }] : [])),
    };
  }
  /** Over a breadboard whose holes are too small to tell apart comfortably. */
  private tight(x: number, y: number) { const g = this.space.cam.zoom * PITCH < 9 && this.ground(x, y); return g && over(g[0], g[1], saved().boards, 4) !== null; }
  /** The table with the part in hand already where it would land, so its wires show the way. */
  private planned(tool: Tool | null, to: Landing | null): Scene['bench'] {
    const b = saved(), p = tool?.id === 'place' && tool.part && to?.ok && (to.at || to.on) ? b.parts.find((x) => x.id === tool.part) : undefined;
    if (!p) { this.plan = null; return b; }
    const key = `${p.id} ${to!.at?.join() ?? 'table'}`;
    if (this.plan?.key !== key || this.plan.from !== b.parts || !to!.at) this.plan = { key, from: b.parts, parts: moved(p, { at: to!.at ?? [], on: to!.on }, b) };
    return { boards: b.boards, parts: this.plan.parts };
  }
  /** Legs of the part in hand, over the holes they would go into. */
  target(): { name: string; at: V3 }[] {
    const { tool } = box.get(), at = this.land?.at, { boards } = saved();
    if (tool?.id !== 'place' || !at) return [];
    return at.flatMap((h, i) => { const p = spot(h, boards); return p ? [{ name: label(KIND[tool.kind].legs[i]), at: p }] : []; });
  }
  /** Runs before every picture: comes closer when a part is being aimed at a breadboard, and follows it at the edges. */
  protected stir(now: number): boolean {
    const { tool } = box.get(), q = this.pointer, sp = this.space, c = this.pace, dt = Math.min(48, now - c.last);
    c.last = now;
    if (this.close && session.get().sel !== this.close) this.close = null;
    if (tool?.id !== 'place') { c.slow = 0; if (sp.near && !this.close) sp.relax(); return false; }
    if (!q || !this.land) return false;
    if (!sp.near) {
      // Only a hand that slows down over the holes is looking for one. The others are still on their way.
      c.slow = this.land.at && (now - c.t > 90 || c.v < 0.22) ? c.slow + dt : 0;
      if (c.slow > 110) sp.focus(ROOM[q.finger ? 'finger' : 'mouse'] / PITCH, q.x, q.y - q.lift);
      return this.land.at !== undefined && c.slow <= 110;
    }
    const zone = q.finger ? 46 : 38, y = q.y - q.lift, push = (v: number, most: number) => (v < 0 || v > most ? 0 : v < zone ? 1 - v / zone : v > most - zone ? (most - v) / zone - 1 : 0), [px, py] = [push(q.x, sp.w), push(y, sp.h)];
    if (!px && !py) return false;
    sp.pan(px * dt * 0.42, py * dt * 0.42);
    const m = sp.onTable(sp.w / 2, sp.h / 2);
    if (!m || Math.abs(m[0]) > LIMIT.x || Math.abs(m[1]) > LIMIT.y) { sp.pan(-px * dt * 0.42, -py * dt * 0.42); return false; }
    return true;
  }
  private track(x: number, y: number) {
    const c = this.pace, now = performance.now(), dt = now - c.t, v = dt > 160 ? 0 : Math.hypot(x - c.x, y - c.y) / Math.max(1, dt);
    Object.assign(c, { x, y, t: now, v: c.v * 0.55 + v * 0.45 });
  }
  /** One step for what is selected, in the direction that looks like left, right, back or front from here. */
  nudge(sx: number, sy: number): boolean {
    const id = session.get().sel, sp = this.space, p = id && this.tip(id);
    if (!id || !p) return false;
    const [x, y] = sp.screen(p, sp.goal), ways = ([[1, 0], [-1, 0], [0, 1], [0, -1]] as const).map(([dx, dy]) => { const [a, c] = sp.screen([p[0] + dx * 10, p[1] + dy * 10, p[2]], sp.goal); return { dx, dy, fit: ((a - x) * sx + (c - y) * sy) / (Math.hypot(a - x, c - y) || 1) }; });
    const way = ways.reduce((a, c) => (c.fit > a.fit ? c : a)), done = nudge(id, way.dx, way.dy), at = this.tip(id);
    if (at && !boardOf(id)) { this.close = id; sp.focusOn(at, ROOM.mouse / PITCH); }
    return done;
  }
  /** The magnifier stays above the finger, or next to it where the bar at the top is in the way. */
  private beside({ x, y, finger }: { x: number; y: number; finger: boolean }) {
    if (!finger) { const { w: W, h: H } = this.space; return { x: x < W - 180 ? x + 96 : x - 96, y: Math.max(74, Math.min(H - 74, y - 70)) }; }
    const { w } = this.space, top = (this.el.querySelector<HTMLElement>('.aim')?.offsetHeight ?? 0) + 116, side = y - 104 < top;
    return { x: Math.max(74, Math.min(w - 74, side ? x + (x < w / 2 ? 112 : -112) : x)), y: Math.max(top, y - 104) };
  }
  // Finding things -------------------------------------------------------------
  /** The part, wire or board under a line of sight. */
  private under(r: Ray, grow: number): { slot: Slot; t: number; i: number } | null {
    const hit = pickBody(r, this.space.bodies, (i) => this.slots[i] !== null && !('board' in this.slots[i]!), grow);
    if (hit) return { slot: this.slots[hit.i], t: hit.t, i: hit.i };
    let best: { slot: Slot; t: number; i: number } | null = null;
    this.space.bodies.forEach((b, i) => { const s = this.slots[i]; if (!s || !('board' in s)) return; const t = meshHit(into(r, b), b); if (t !== null && (!best || t < best.t)) best = { slot: s, t, i }; });
    return best;
  }
  /** Hole or terminal nearest to a point of the stage. */
  spotAt(x: number, y: number, finger: boolean): Aim | null {
    const b = saved(), sp = this.space, reach = finger ? 26 : 11, ray = sp.ray(x, y);
    let best: Aim | null = null, d = reach;
    for (const h of terms(b.parts)) { const g = gripOf(h, b); if (!g) continue; const [a, c] = sp.screen(g.at), e = Math.hypot(a - x, c - y); if (e < d) { d = e; best = { h, at: g.at }; } }
    const p = onPlane(ray, HIGH);
    if (p) {
      const h = nearest(p[0], p[1], b.boards, Math.min(4, reach / sp.cam.zoom)), at = h && spot(h, b.boards);
      if (h && at) { const [a, c] = sp.screen(at), e = Math.hypot(a - x, c - y); if (e < d) best = { h, at }; }
    }
    if (!best) return null;
    // A module in front of a hole hides it, but a wire does not.
    const front = pickBody(ray, sp.bodies, (i) => { const s = this.slots[i]; return !!s && 'part' in s; });
    if (front) { const s = this.slots[front.i] as { part: SandboxPart }, own = isTerm(best.h) && unterm(best.h)[0] === s.part.id, far = (best.at[0] - ray.from[0]) * ray.dir[0] + (best.at[1] - ray.from[1]) * ray.dir[1] + (best.at[2] - ray.from[2]) * ray.dir[2]; if (!own && front.t < far - 2.5) return null; }
    return best;
  }
  /** Point of the table under the pointer, at the height of a board where there is one. */
  private ground(x: number, y: number): V3 | null { const r = this.space.ray(x, y), top = onPlane(r, HIGH); return top && over(top[0], top[1], saved().boards) ? top : onPlane(r, 0); }
  private knobAt(t: Touch): { p: SandboxPart; id: string } | null {
    if (!rig.usb) return null;
    const hit = this.under(t.ray, 0);
    if (!hit?.slot || !('part' in hit.slot)) return null;
    const { part } = hit.slot, at = this.place(part);
    if (!at) return null;
    const c = Math.cos(at.angle), s = Math.sin(at.angle), q = [0, 1, 2].map((k) => t.ray.from[k] + t.ray.dir[k] * hit.t), [dx, dy, dz] = [q[0] - at.x, q[1] - at.y, q[2] - at.z], [x, y] = [dx * c + dy * s, dy * c - dx * s];
    const k = at.shape.knobs?.find(({ box: { lo, hi } }) => x > lo[0] - 0.6 && x < hi[0] + 0.6 && y > lo[1] - 0.6 && y < hi[1] + 0.6 && dz > lo[2] - 2);
    if (k) return { p: part, id: k.id };
    return ['vib', 'mic', 'pir', 'reed', 'tilt'].includes(part.kind) ? { p: part, id: part.kind } : null;
  }

  // Hands ------------------------------------------------------------------------
  private hover(t: Touch | null) {
    this.pointer = t && { x: t.x, y: t.y, finger: false, lift: 0 };
    if (t) this.track(t.x, t.y);
    const { tool } = box.get();
    this.aim = t && tool?.id !== 'place' && tool?.id !== 'board' ? this.spotAt(t.x, t.y, false) : null;
    if ((this.aim?.h ?? null) !== box.get().hole) box.set({ hole: this.aim?.h ?? null });
    const hit = t && !this.aim && !tool ? this.under(t.ray, 0) : null, s = hit?.slot;
    this.over = s ? ('part' in s ? s.part.id : 'wire' in s ? s.wire.id : null) : null;
    this.canvas.style.cursor = this.aim || (t && this.over && this.knobAt(t)) ? 'pointer' : tool ? 'grabbing' : this.over ? 'move' : '';
    this.space.wake();
  }
  private grab(t: Touch): boolean {
    const finger = t.type !== 'mouse';
    this.pointer = { x: t.x, y: t.y, finger, lift: 0 };
    this.track(t.x, t.y);
    this.down = [t.x, t.y];
    const { tool } = box.get();
    if (tool?.id === 'place' || tool?.id === 'board') { this.hand = { kind: 'drop' }; this.space.wake(); return true; }
    if (tool) { this.hand = { kind: 'aim' }; this.point(t); return true; }
    const knob = this.knobAt(t);
    if (knob) return this.turnKnob(knob, t);
    if (!finger) {
      const spotted = this.spotAt(t.x, t.y, false);
      // Pressing on a hole starts a wire, which can be dragged or finished with a second click.
      if (spotted) { this.hand = { kind: 'aim' }; box.set({ tool: { id: 'wire', color: 'auto', from: null }, pin: null }); tap(spotted.h); if (box.get().tool?.id === 'wire' && !(box.get().tool as { from: Hole | null }).from) box.set({ tool: null }); this.aim = spotted; return true; }
    }
    const hit = this.under(t.ray, finger ? 1.5 : 0), s = hit?.slot;
    if (!s) return false;
    const id = 'part' in s ? s.part.id : 'board' in s ? boardId(s.board.n) : null;
    if (!id) return false;
    // A finger turns the table unless it lies on what is selected, and boards always want to be selected first.
    if ((finger || 'board' in s) && session.get().sel !== id) return false;
    return this.lift(id, t);
  }
  private lift(id: string, t: Touch): boolean {
    const b = saved(), slab = boardOf(id), p = b.parts.find((x) => x.id === id);
    const g = this.ground(t.x, t.y);
    if (!g || (!slab && !p)) return false;
    let mid: V3;
    if (slab) { const [w, d] = [wide(slab.cols), DEEP]; mid = [slab.x + w / 2, slab.y + d / 2, 0]; } else {
      const at = this.place(p!)!, [x0, y0, x1, y1] = at.shape.foot;
      mid = p!.on ? [p!.on[0], p!.on[1], 0] : p!.at.length ? (() => { const all = p!.at.map((h) => spot(h, b.boards)!), n = all.length; return [all.reduce((s, q) => s + q[0], 0) / n, all.reduce((s, q) => s + q[1], 0) / n, HIGH] as V3; })() : outward(at, [(x0 + x1) / 2, (y0 + y1) / 2, 0]);
    }
    const seen = onPlane(this.space.ray(t.x, t.y), mid[2]) ?? g;
    this.hand = { kind: 'carry', id, from: [t.x, t.y], gap: [mid[0] - seen[0], mid[1] - seen[1]], moved: false };
    return true;
  }
  /** Finger held still: picks up whatever lies under it. */
  private hold(t: Touch): boolean {
    const s = this.under(t.ray, 1.5)?.slot;
    if (box.get().tool || !s || 'wire' in s) return false;
    const id = 'part' in s ? s.part.id : boardId(s.board.n);
    session.set({ sel: id });
    if (!this.lift(id, t)) return false;
    (this.hand as { moved: boolean }).moved = true;
    this.carry(id);
    navigator.vibrate?.(12);
    play('lift');
    return true;
  }
  private carry(id: string) {
    const b = saved(), slab = boardOf(id), p = b.parts.find((x) => x.id === id);
    const tool: Tool | null = slab ? { id: 'board', cols: slab.cols, turn: slab.turn, n: slab.n } : p ? { id: 'place', kind: p.kind, v: p.v, turn: p.on?.[2] ?? 0, part: p.id } : null;
    // It starts from where it is, so nothing moves until the hand has really moved.
    this.land = p?.at.length ? { ok: true, at: p.at } : null;
    box.set({ tool, pin: null });
  }
  private point(t: { x: number; y: number; type?: string }) {
    const finger = t.type !== 'mouse';
    this.pointer = { x: t.x, y: t.y, finger, lift: 0 };
    this.aim = this.spotAt(t.x, t.y, finger);
    if ((this.aim?.h ?? null) !== box.get().hole) box.set({ hole: this.aim?.h ?? null });
    this.space.wake();
  }
  private drag(t: Touch) {
    const h = this.hand;
    const finger = t.type !== 'mouse';
    this.track(t.x, t.y);
    // A new part rises as the finger moves, so a short tap still lands where it touched. One that is already there stays under the finger, or it would wander off by itself.
    this.pointer = { x: t.x, y: t.y, finger, lift: finger && h?.kind !== 'carry' ? Math.max(this.pointer?.lift ?? 0, Math.min(44, Math.hypot(t.x - this.down[0], t.y - this.down[1]) * 1.4)) : 0 };
    if (!h) return;
    if (h.kind === 'aim') { this.point(t); return; }
    if (h.kind === 'knob') { this.twist(h, t); return; }
    if (h.kind === 'carry' && !h.moved) {
      if (Math.hypot(t.x - h.from[0], t.y - h.from[1]) < (t.type === 'mouse' ? 5 : 9)) return;
      h.moved = true;
      session.set({ sel: h.id });
      this.carry(h.id);
      play('lift');
    }
    this.space.wake();
  }
  private drop(t: Touch | null) {
    const h = this.hand;
    this.hand = null;
    if (!h) return;
    if (h.kind === 'knob') { this.release(h, t); return; }
    if (h.kind === 'aim') {
      const aim = t && this.spotAt(t.x, t.y, t.type !== 'mouse'), { tool } = box.get();
      if (aim && !(tool?.id === 'wire' && tool.from === aim.h && t!.type === 'mouse')) tap(aim.h);
      if (t && t.type !== 'mouse') { this.pointer = null; this.aim = null; box.set({ hole: null }); }
      this.space.wake();
      return;
    }
    if (h.kind === 'carry' && !h.moved) { this.select(h.id); return; }
    const { tool } = box.get();
    if (tool && t && (tool.id === 'place' || tool.id === 'board')) { this.space.wake(); const to = this.landingNow(tool, h); if (to && settle(tool, to)) box.set({ tool: null }); else if (h.kind === 'carry') box.set({ tool: null }); } else if (h.kind === 'carry') box.set({ tool: null });
    this.pointer = t && t.type === 'mouse' ? { x: t.x, y: t.y, finger: false, lift: 0 } : null;
  }
  private select(id: string | null) { session.set({ sel: session.get().sel === id ? null : id, layer: null }); box.set({ pin: null }); play('tick'); }
  private tapped(t: Touch) {
    const finger = t.type !== 'mouse', s = this.under(t.ray, finger ? 1.8 : 0.8)?.slot, spotted = this.spotAt(t.x, t.y, finger);
    if (s && 'part' in s) { if (rig.of(s.part.id).burnt) void import('../workbench/egg').then((m) => m.tease('poke')); this.select(s.part.id); } else if (s && 'wire' in s) this.select(s.wire.id); else if (spotted) tap(spotted.h); else if (s && 'board' in s) this.select(boardId(s.board.n)); else if (session.get().sel || box.get().pin) cancel();
  }
  /** Follows something that is being dragged in from outside the stage. */
  bring(x: number, y: number, finger: boolean) { this.pointer = { x, y, finger, lift: finger ? 44 : 0 }; this.track(x, y); if (box.get().tool?.id === 'wire') this.point({ x, y, type: finger ? 'touch' : 'mouse' }); this.space.wake(); }
  away() { this.pointer = null; this.aim = null; this.space.wake(); }
  /** Lets go of it. True when it found a place. */
  letGo(): boolean {
    const { tool } = box.get(), aim = this.aim, to = tool && this.landingNow(tool);
    this.pointer = null;
    this.space.wake();
    if (tool?.id === 'wire') { this.aim = null; if (aim) tap(aim.h); return true; }
    if (!tool || !to || !settle(tool, to)) return false;
    box.set({ tool: null });
    return true;
  }
  /** Moves what is in hand with the arrow keys: from hole to hole, or across the table. */
  travel(dx: number, dy: number) {
    const sp = this.space, b = saved(), { tool } = box.get();
    if (tool?.id === 'place' || tool?.id === 'board') { const p = this.pointer ?? { x: sp.w / 2, y: sp.h / 2 }; this.pointer = { x: Math.max(0, Math.min(sp.w, p.x + dx * 14)), y: Math.max(0, Math.min(sp.h, p.y + dy * 14)), finger: false, lift: 0 }; sp.wake(); return; }
    const from = this.aim ? sp.screen(this.aim.at) : null;
    let best: Aim | null = null, d = Infinity;
    const look = (h: Hole, at: V3 | null | undefined) => {
      if (!at) return;
      const [x, y] = sp.screen(at), [u, v] = from ? [(x - from[0]) * dx + (y - from[1]) * dy, Math.abs((x - from[0]) * dy - (y - from[1]) * dx)] : [Math.abs(x - sp.w / 2), Math.abs(y - sp.h / 2)], e = u + v * 2.6;
      if ((!from || u > 1.5) && e < d) { d = e; best = { h, at }; }
    };
    for (const h of terms(b.parts)) look(h, gripOf(h, b)?.at);
    for (const h of holes(b.boards)) look(h, spot(h, b.boards));
    if (!best) return;
    this.aimAt((best as Aim).h);
    sp.show(this.aim!.at, 46);
  }
  /** Enter on the keyboard: does what a click at the marked place would do. */
  act() { const { tool } = box.get(); if (tool?.id === 'place' || tool?.id === 'board') { if (this.pointer) this.letGo(); } else if (this.aim) tap(this.aim.h); }

  // Buttons, knobs and sensors that can be operated on the table
  private turnKnob({ p, id }: { p: SandboxPart; id: string }, t: Touch): boolean {
    const n = (k: string) => Number(p.v[k]) || 0;
    this.hand = { kind: 'knob', p, id, from: [t.x, t.y], v: [n('pos'), n('x'), n('y')], moved: false };
    if (id === 'press') rig.pressed.add(p.id);
    else if (id === 'on') rig.pressed.add(p.id);
    else if (id.startsWith('key:')) rig.pressed.add(`${p.id}:${id.slice(4)}`);
    else if (id === 'vib') adjust(p.id, { shake: 90 });
    else if (id === 'mic') adjust(p.id, { loud: 95 });
    if (['press', 'on'].includes(id) || id.startsWith('key:')) play('tick');
    live.set({}); this.space.wake();
    return true;
  }
  private twist(h: Extract<BenchScene['hand'], { kind: 'knob' }>, t: Touch) {
    const [dx, dy] = [t.x - h.from[0], t.y - h.from[1]], hold = (v: number, m: number) => Math.max(-m, Math.min(m, Math.round(v)));
    if (Math.hypot(dx, dy) < 5 && !h.moved) return;
    h.moved = true;
    if (h.id === 'pos') adjust(h.p.id, { pos: Math.max(0, Math.min(100, Math.round(h.v[0] + (dx - dy) * 0.45))) });
    else if (h.id === 'turn') adjust(h.p.id, { pos: hold(h.v[0] + (dx - dy) / 14, 60) });
    else if (h.id === 'stick') adjust(h.p.id, { x: hold(dx * 1.8, 100), y: hold(-dy * 1.8, 100) });
  }
  private release(h: Extract<BenchScene['hand'], { kind: 'knob' }>, t: Touch | null) {
    const { p, id } = h, now = saved().parts.find((q) => q.id === p.id) ?? p;
    rig.pressed.delete(p.id);
    for (const k of [...rig.pressed]) if (k.startsWith(`${p.id}:`)) rig.pressed.delete(k);
    if (id === 'vib') adjust(p.id, { shake: 0 });
    if (id === 'mic') adjust(p.id, { loud: 10 });
    if (id === 'stick') adjust(p.id, { x: 0, y: 0 });
    if (!h.moved && t) {
      if (id === 'right') { adjust(p.id, { right: now.v.right !== true }); play('snap'); }
      if (id === 'pir') adjust(p.id, { move: now.v.move !== true });
      if (id === 'reed') adjust(p.id, { near: now.v.near !== true });
      if (id === 'tilt') adjust(p.id, { over: now.v.over !== true });
      if (id === 'card') { adjust(p.id, { card: now.v.card === '' ? 'white' : now.v.card === 'white' ? 'blue' : '' }); play('snap'); }
      if (id === 'stick' || id === 'turn') { rig.pressed.add(p.id); setTimeout(() => rig.pressed.delete(p.id), 160); }
      session.set({ sel: p.id, layer: null });
    }
    this.space.wake();
  }
  /** `h` is the grip on the part, which counts until the moment it is let go. */
  private landingNow(tool: Tool, h = this.hand): Landing | null {
    const q = this.pointer;
    if (!q) return null;
    const gap = h?.kind === 'carry' ? h.gap : [0, 0];
    const g = this.ground(q.x, q.y - q.lift), was = this.land, to = g && landing(tool, g[0] + gap[0], g[1] + gap[1], was);
    // A tick in the finger for every hole that goes by.
    if (q.finger && was?.at && to?.at && was.at[0] !== to.at[0]) navigator.vibrate?.(5);
    this.land = to;
    return to;
  }
  /** Moves the aim with the arrow keys while something wants a hole. */
  aimAt(h: Hole) { const g = gripOf(h, saved()); this.aim = g && { h, at: g.at }; box.set({ hole: h }); this.space.wake(); }
}
