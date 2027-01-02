import type { PcbColor, Theme } from '../render/palette';
import { CAST_FS, CAST_VS, DOT_FS, DOT_VS, EDGE_FS, EDGE_VS, FACE_FS, FACE_VS, FLOOR_FS, FLOOR_VS, SCREEN_FS, SCREEN_VS, TEXT_FS, TEXT_VS } from './glsl';
import { METAL, paletteRow, paintsNow } from './paints';
import { EDGE, FACE, type Mesh, type Txt, type V3 } from './solid';

export interface Cam {
  /** Radians. Pitch 0 looks along the table, a quarter turn looks straight down. */
  yaw: number;
  pitch: number;
  /** Screen pixels per millimetre. */
  zoom: number;
  /** The point in the middle of the screen. */
  at: V3;
}
export interface Look { theme: Theme; pcb: PcbColor; /** Wobble, 0 to 1. */ k: number; real: boolean }
export type Rgb = readonly [number, number, number];
/** One thing in the scene: shared geometry with a place of its own. */
export interface Body {
  mesh: Mesh;
  x: number;
  y: number;
  z: number;
  /** Radians, clockwise as seen from above. */
  turn: number;
  tint?: readonly [number, number, number, number];
  /** Outline in the colour of a selection: 1 when selected, less when only pointed at. */
  mark?: number;
  /** Drawn as a screen of dots, for things that are not really there yet. */
  ghost?: boolean;
  shade?: boolean;
  /** Pictures on the thing itself, such as a display. */
  screens?: readonly Screen[];
}
export interface Screen { id: string; at: V3; across: V3; down: V3; pic: HTMLCanvasElement; /** Grows whenever the picture changes. */ rev: number }
const DOTS = ['glow', 'bead', 'ring', 'face', 'burst'] as const;
/** Something that always faces the viewer. `min` is its smallest size on screen, in pixels, and a glow below 3.5 has no rays. For a burst `a` is how far it has got, from 0 to 1. */
export interface Dot { x: number; y: number; z: number; r: number; rgb: Rgb; a: number; kind: (typeof DOTS)[number]; min?: number }
export interface Paper { sheet: Rgb; thin: Rgb; bold: Rgb; mark: Rgb }
export interface Frame {
  cam: Cam; look: Look; paper: Paper; bodies: readonly Body[]; dots: readonly Dot[]; floor: number | null; w: number; h: number;
  /** Canvas pixels per CSS pixel, and how many of them are drawn. The rest is filled in when there are fewer. */
  full: number; dpr: number;
  /** The graphics chip smooths every edge. Otherwise only the strokes are smooth, which costs next to nothing. */
  smooth: boolean;
  shadows: boolean;
  /** What is left out, see `Tier`. */
  plain: 0 | 1 | 2;
  /** Part of the canvas to draw into, in CSS pixels from the top left. */
  part?: readonly [number, number, number, number];
}

export interface Lens { right: V3; up: V3; eye: V3 }
/** The camera's own axes, in a world whose y points away from the viewer. */
export function lens({ yaw, pitch }: Pick<Cam, 'yaw' | 'pitch'>): Lens {
  const [ca, sa, ce, se] = [Math.cos(yaw), Math.sin(yaw), Math.cos(pitch), Math.sin(pitch)];
  return { right: [ca, sa, 0], up: [-sa * se, ca * se, ce], eye: [sa * ce, -ca * ce, se] };
}
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const flip = (p: V3): V3 => [p[0], -p[1], p[2]];
/** Table point to CSS pixels, measured from the middle of the view. */
export function project(c: Cam, p: V3): [x: number, y: number, depth: number] {
  const l = lens(c), d = flip([p[0] - c.at[0], p[1] - c.at[1], p[2] - c.at[2]]);
  return [dot(l.right, d) * c.zoom, -dot(l.up, d) * c.zoom, dot(l.eye, d)];
}
export interface Ray { from: V3; dir: V3 }
/** The line of sight through a point on screen, in table millimetres. */
export function sight(c: Cam, x: number, y: number): Ray {
  const l = lens(c), u = x / c.zoom, v = -y / c.zoom;
  const p = [0, 1, 2].map((i) => l.right[i] * u + l.up[i] * v + l.eye[i] * 1000) as unknown as V3;
  const f = flip(p);
  return { from: [f[0] + c.at[0], f[1] + c.at[1], f[2] + c.at[2]], dir: flip([-l.eye[0], -l.eye[1], -l.eye[2]]) };
}
/** Where a line of sight meets a level plane. Null when it runs along it. */
export function onPlane(r: Ray, z: number): V3 | null {
  if (Math.abs(r.dir[2]) < 0.02) return null;
  const t = (z - r.from[2]) / r.dir[2];
  return [r.from[0] + r.dir[0] * t, r.from[1] + r.dir[1] * t, z];
}

type Gl = WebGL2RenderingContext;
interface Prog { p: WebGLProgram; u: Record<string, WebGLUniformLocation | null> }
interface Kept { face: WebGLVertexArrayObject; edge: WebGLVertexArrayObject; /** The edges too short to waver, which come last. */ short: WebGLVertexArrayObject; text: WebGLVertexArrayObject | null; bufs: WebGLBuffer[]; faces: number; edges: number; long: number; glyphs: number; rev: number; seen: number }
/** A sheet beside the canvas with four samples for every pixel, which the graphics chip turns into smooth edges. */
interface Sheet { fb: WebGLFramebuffer; bufs: WebGLRenderbuffer[]; w: number; h: number }

/** Hands the source over at once and asks for the outcome later, so the driver can work on several of them together. */
function program(gl: Gl, vs: string, fs: string): () => Prog {
  const p = gl.createProgram()!;
  const make = (type: number, src: string) => { const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); return s; };
  const [v, f] = [make(gl.VERTEX_SHADER, vs), make(gl.FRAGMENT_SHADER, fs)];
  gl.linkProgram(p);
  return () => {
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(v) || gl.getShaderInfoLog(f) || gl.getProgramInfoLog(p) || 'shader');
    const u: Prog['u'] = {};
    for (let i = 0; i < (gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) as number); i++) { const n = gl.getActiveUniform(p, i)!.name; u[n] = gl.getUniformLocation(p, n); }
    return { p, u };
  };
}
const SHADERS = [[FACE_VS, FACE_FS], [CAST_VS, CAST_FS], [EDGE_VS, EDGE_FS], [TEXT_VS, TEXT_FS], [FLOOR_VS, FLOOR_FS], [DOT_VS, DOT_FS], [SCREEN_VS, SCREEN_FS]] as const;
/** Keeps every corner once and lists the corners of the triangles, because most of them meet others that are exactly the same. */
export function weld(buf: ArrayBuffer): { corners: Uint32Array; list: Uint32Array } {
  const all = new Uint32Array(buf), n = all.length / FACE, mask = (1 << (33 - Math.clz32(Math.max(8, n)))) - 1, table = new Int32Array(mask + 1).fill(-1), corners = new Uint32Array(all.length), list = new Uint32Array(n);
  let kept = 0;
  for (let i = 0; i < n; i++) {
    const at = i * FACE;
    let h = 0;
    for (let k = 0; k < FACE; k++) { h = Math.imul(h ^ all[at + k], 0x9e3779b1); h ^= h >>> 15; }
    for (let s = h & mask; ; s = (s + 1) & mask) {
      const j = table[s];
      if (j < 0) { table[s] = list[i] = kept; for (let k = 0; k < FACE; k++) corners[kept * FACE + k] = all[at + k]; kept++; break; }
      let same = true;
      for (let k = 0; k < FACE && same; k++) same = corners[j * FACE + k] === all[at + k];
      if (same) { list[i] = j; break; }
    }
  }
  return { corners: corners.slice(0, kept * FACE), list };
}
/** Millimetres from which an edge may waver where somebody can see it. */
const WAVE = 2.5;
/** The same edges with the long ones first, otherwise in the order they were drawn in. */
export function longFirst(buf: ArrayBuffer): { edges: Uint32Array; long: number } {
  const f = new Float32Array(buf), u = new Uint32Array(buf), edges = new Uint32Array(u.length), far = Array.from({ length: u.length / EDGE }, (_, i) => { const o = i * EDGE; return Math.hypot(f[o] - f[o + 3], f[o + 1] - f[o + 4], f[o + 2] - f[o + 5]) > WAVE; }), long = far.filter(Boolean).length;
  let a = 0, b = long;
  far.forEach((is, i) => edges.set(u.subarray(i * EDGE, (i + 1) * EDGE), (is ? a++ : b++) * EDGE));
  return { edges, long };
}
/** Steps along each edge, so a long one can waver like a pen stroke. */
const SEG = 8;
const PX = 44, ROW = 58, WIDE = 2048;

/** All lettering of the site on one sheet, which every table puts on its own graphics card. Grows downwards, and is drawn again once the real font has arrived. */
class Letters {
  readonly c = document.createElement('canvas');
  private g = this.c.getContext('2d')!;
  private at = new Map<string, readonly [x: number, y: number, w: number]>();
  private x = 2;
  private y = 0;
  /** Grows when everything has to be laid out again, and whenever something is added. */
  rev = 0;
  prints = 0;
  private real = false;
  constructor(private font: string) { this.c.width = WIDE; this.c.height = 512; }
  /** Starts over when the letters so far were drawn with another font, or before this one had arrived. */
  use(font: string) {
    if (this.real && font === this.font) return;
    this.real = document.fonts.status === 'loaded';
    this.font = font; this.at.clear(); this.x = 2; this.y = 0; this.g.clearRect(0, 0, WIDE, this.c.height); this.rev++; this.prints++;
  }
  spot(t: Txt) {
    const key = `${t.weight} ${t.s}`;
    let s = this.at.get(key);
    if (!s) {
      const { g } = this;
      g.font = `${t.weight} ${PX}px ${this.font}`;
      const w = Math.min(WIDE - 8, Math.ceil(g.measureText(t.s).width) + 6);
      if (this.x + w > WIDE) { this.x = 2; this.y += ROW; }
      if (this.y + ROW > this.c.height) {
        const old = document.createElement('canvas');
        old.width = WIDE; old.height = this.c.height; old.getContext('2d')!.drawImage(this.c, 0, 0);
        this.c.height *= 2; g.drawImage(old, 0, 0);
      }
      s = [this.x, this.y, w];
      this.at.set(key, s);
      this.x += w + 4;
      g.font = `${t.weight} ${PX}px ${this.font}`; g.fillStyle = '#fff'; g.textBaseline = 'alphabetic';
      g.fillText(t.s, s[0] + 3, s[1] + 43);
      this.prints++;
    }
    return s;
  }
}
let letters: Letters | null = null;
/** The shaders have worked on this device. Only the first table waits to be sure, because whoever makes it has a flat drawing to fall back on. */
let proven = false;

export class View {
  private gl!: Gl;
  private face!: Prog; private cast!: Prog; private edge!: Prog; private text!: Prog; private floor!: Prog; private dots!: Prog; private screen!: Prog;
  private strip!: WebGLBuffer; /** The ends and the middle of a stroke, for devices that cannot draw all of it. */ private brief!: WebGLBuffer; private corner!: WebGLBuffer; private ground!: WebGLVertexArrayObject; private quad!: WebGLVertexArrayObject; private swarm!: WebGLVertexArrayObject; private bees!: WebGLBuffer;
  private pal!: WebGLTexture; private atlas!: WebGLTexture;
  private kept = new Map<Mesh, Kept>();
  private pics = new Map<string, { t: WebGLTexture; rev: number; seen: number }>();
  private sheet: Sheet | null = null;
  /** Whether this browser can put a picture smoothed by the chip on the canvas. Null until it has been tried. */
  private smooths: boolean | null = null;
  private painted = '';
  private tick = 0;
  private letters: Letters;
  private printed = -1;
  private programs: Prog[] = [];
  lost = false;

  /** Throws when the device has no WebGL 2, so the caller can fall back to the flat drawing. */
  constructor(readonly canvas: HTMLCanvasElement, font: string) {
    this.letters = letters ??= new Letters(font);
    canvas.style.transformOrigin = '0 100%';
    this.start();
  }
  private start() {
    const gl = this.canvas.getContext('webgl2', { antialias: false, stencil: true, powerPreference: 'default', failIfMajorPerformanceCaveat: false });
    if (!gl) throw new Error('webgl2');
    this.gl = gl;
    this.programs = proven ? [] : SHADERS.map(([v, f]) => program(gl, v, f)).map((take) => take());
    proven = true;
    const still = (d: number[]) => { const b = gl.createBuffer()!; gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(d), gl.STATIC_DRAW); return b; };
    const flat = (d: number[]) => { const v = gl.createVertexArray()!; gl.bindVertexArray(v); const b = still(d); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); return [v, b] as const; };
    this.ground = flat([-1500, -1500, 1500, -1500, -1500, 1500, 1500, 1500])[0];
    this.quad = flat([0, 0, 1, 0, 0, 1, 1, 1])[0];
    [this.swarm, this.corner] = flat([-1, -1, 1, -1, -1, 1, 1, 1]);
    this.bees = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.bees);
    [[1, 4, 0], [2, 4, 16], [3, 2, 32]].forEach(([i, n, o]) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 40, o); gl.vertexAttribDivisor(i, 1); });
    const s: number[] = [];
    for (let i = 0; i <= SEG; i++) s.push(i / SEG, -1, i / SEG, 1);
    this.strip = still(s);
    gl.bindVertexArray(null);
    this.brief = gl.createBuffer()!;
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.brief); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint8Array([0, 1, SEG, SEG + 1, 2 * SEG, 2 * SEG + 1, 0, 1, 2 * SEG, 2 * SEG + 1]), gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, null);
    this.pal = gl.createTexture()!; this.atlas = gl.createTexture()!;
    this.painted = '';
    this.printed = -1;
  }
  /** Nothing can be drawn before the shaders are there. Firefox takes up to fifty milliseconds for all of them, so a page that goes on meanwhile gets one or two at a time. */
  get ready(): boolean {
    for (const end = performance.now() + 5; this.programs.length < SHADERS.length && performance.now() < end; ) { const [v, f] = SHADERS[this.programs.length]; this.programs.push(program(this.gl, v, f)()); }
    [this.face, this.cast, this.edge, this.text, this.floor, this.dots, this.screen] = this.programs;
    return this.programs.length === SHADERS.length;
  }
  /** The phone took the graphics card away and has given it back. */
  restore() { this.kept.clear(); this.pics.clear(); this.sheet = null; this.lost = false; this.start(); }
  setFont(font: string) { this.letters.use(font); }

  /** Whether the graphics card has a shape already. Handing it over takes a moment. */
  has(m: Mesh) { return this.kept.has(m); }
  keep(m: Mesh): Kept {
    const { gl, letters } = this;
    let k = this.kept.get(m);
    if (!k) {
      const load = (d: Uint32Array, to: number = gl.ARRAY_BUFFER) => { const b = gl.createBuffer()!; gl.bindBuffer(to, b); gl.bufferData(to, d, gl.STATIC_DRAW); return b; };
      const { corners, list } = weld(m.face), { edges, long } = longFirst(m.edge);
      const on = (i: number) => gl.enableVertexAttribArray(i);
      const face = gl.createVertexArray()!;
      gl.bindVertexArray(face);
      const fb = load(corners), ib = load(list, gl.ELEMENT_ARRAY_BUFFER), F = FACE * 4;
      for (let i = 0; i < 5; i++) on(i);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, F, 0); gl.vertexAttribPointer(1, 4, gl.BYTE, true, F, 12); gl.vertexAttribPointer(2, 2, gl.FLOAT, false, F, 16); gl.vertexAttribIPointer(3, 2, gl.UNSIGNED_SHORT, F, 24); gl.vertexAttribPointer(4, 1, gl.FLOAT, false, F, 28);
      const eb = load(edges), E = EDGE * 4;
      const strokes = (first: number) => {
        const v = gl.createVertexArray()!, o = first * E;
        gl.bindVertexArray(v);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.brief); gl.bindBuffer(gl.ARRAY_BUFFER, this.strip); on(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
        gl.bindBuffer(gl.ARRAY_BUFFER, eb);
        for (let i = 1; i < 8; i++) { on(i); gl.vertexAttribDivisor(i, 1); }
        gl.vertexAttribPointer(1, 3, gl.FLOAT, false, E, o); gl.vertexAttribPointer(2, 3, gl.FLOAT, false, E, o + 12); gl.vertexAttribPointer(3, 4, gl.BYTE, true, E, o + 24); gl.vertexAttribPointer(4, 4, gl.BYTE, true, E, o + 28);
        gl.vertexAttribIPointer(5, 2, gl.UNSIGNED_SHORT, E, o + 32); gl.vertexAttribIPointer(6, 4, gl.UNSIGNED_BYTE, E, o + 36); gl.vertexAttribPointer(7, 1, gl.FLOAT, false, E, o + 40);
        return v;
      };
      k = { face, edge: strokes(0), short: strokes(long), text: null, bufs: [fb, ib, eb], faces: m.faces, edges: m.edges, long, glyphs: 0, rev: -1, seen: 0 };
      this.kept.set(m, k);
    }
    if (k.rev !== letters.rev && m.text.length) {
      const v: number[] = [];
      for (const t of m.text) {
        const [x, y, w] = letters.spot(t), s = t.size / PX, l = (w - 6) * s, from = t.anchor === 'middle' ? -l / 2 : t.anchor === 'end' ? -l : 0;
        const put = (a: number, b: number, tx: number, ty: number) => v.push(t.p[0] + t.u[0] * a + t.v[0] * b, t.p[1] + t.u[1] * a + t.v[1] * b, t.p[2] + t.u[2] * a + t.v[2] * b, tx, ty, t.fill, t.bias);
        const [l0, l1, t0, t1] = [from - 3 * s, from + l + 3 * s, -43 * s, (ROW - 43) * s];
        put(l0, t0, x, y); put(l1, t0, x + w, y); put(l1, t1, x + w, y + ROW); put(l0, t0, x, y); put(l1, t1, x + w, y + ROW); put(l0, t1, x, y + ROW);
      }
      if (!k.text) { k.text = gl.createVertexArray()!; k.bufs.push(gl.createBuffer()!); }
      gl.bindVertexArray(k.text);
      gl.bindBuffer(gl.ARRAY_BUFFER, k.bufs[3]);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 28, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 28, 12);
      k.glyphs = v.length / 7;
      k.rev = letters.rev;
    }
    k.seen = this.tick;
    return k;
  }
  /** Gives memory back for things that left the scene a while ago. */
  private sweep() {
    const { gl } = this;
    for (const [m, k] of this.kept) if (this.tick - k.seen > 240) this.forget(m);
    for (const [id, p] of this.pics) if (this.tick - p.seen > 240) { gl.deleteTexture(p.t); this.pics.delete(id); }
  }
  private picture(s: Screen): WebGLTexture {
    const { gl } = this;
    let p = this.pics.get(s.id);
    if (!p) this.pics.set(s.id, (p = { t: gl.createTexture()!, rev: -1, seen: 0 }));
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, p.t);
    if (p.rev !== s.rev) {
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, s.pic);
      for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b);
      p.rev = s.rev;
    }
    p.seen = this.tick;
    return p.t;
  }

  private sheetOf(w: number, h: number): WebGLFramebuffer {
    const { gl, sheet: had } = this;
    if (had?.w === w && had.h === h) return had.fb;
    if (had) { gl.deleteFramebuffer(had.fb); had.bufs.forEach((b) => gl.deleteRenderbuffer(b)); }
    const fb = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    const bufs = ([[gl.RGBA8, gl.COLOR_ATTACHMENT0], [gl.DEPTH24_STENCIL8, gl.DEPTH_STENCIL_ATTACHMENT]] as const).map(([format, to]) => { const b = gl.createRenderbuffer()!; gl.bindRenderbuffer(gl.RENDERBUFFER, b); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, 4, format, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, to, gl.RENDERBUFFER, b); return b; });
    this.sheet = { fb, bufs, w, h };
    return fb;
  }
  /** Puts a picture of the table on the canvas, and over it what the magnifier sees. */
  show(f: Frame, glass?: Frame) {
    const { gl, canvas } = this, size = (v: number, d: number) => Math.max(1, Math.round(v * d));
    if (gl.isContextLost()) return;
    const [W, H, w, h] = [size(f.w, f.full), size(f.h, f.full), size(f.w, f.dpr), size(f.h, f.dpr)], smooth = f.smooth && f.dpr === f.full && this.smooths !== false;
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
    // A smaller picture lies in the corner, and the browser stretches it over the stage while it puts the page together. That costs nothing, and the canvas keeps its size.
    const wide = w === W && h === H ? '' : `scale(${W / w}, ${H / h})`;
    if (canvas.style.transform !== wide) canvas.style.transform = wide;
    const sheet = smooth ? this.sheetOf(W, H) : null;
    gl.bindFramebuffer(gl.FRAMEBUFFER, sheet);
    this.draw({ ...f, smooth }, h);
    if (glass) this.draw({ ...glass, smooth }, h);
    if (!sheet) return;
    const first = this.smooths === null;
    if (first) gl.getError();
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
    gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_STENCIL_ATTACHMENT]);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    if (!first) return;
    this.smooths = gl.getError() === gl.NO_ERROR;
    if (!this.smooths) this.show(f, glass);
  }
  /** Milliseconds the graphics chip needs for a picture. It draws the same one a few times, because a chip that has been idle first has to wake up. */
  cost(f: Frame): number {
    const { gl } = this, dot = new Uint8Array(4), done = () => { gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, dot); return performance.now(); };
    let t = done(), best = Infinity;
    for (const end = t + 50; t < end && !gl.isContextLost(); ) { this.show(f); const now = done(); best = Math.min(best, now - t); t = now; }
    return best;
  }
  private draw(f: Frame, H: number) {
    const { gl } = this;
    this.tick++;
    const [px, py, pw, ph] = f.part ?? [0, 0, f.w, f.h];
    const clip = [px * f.dpr, H - (py + ph) * f.dpr, pw * f.dpr, ph * f.dpr].map(Math.round) as [number, number, number, number];
    gl.viewport(...clip);
    if (f.part) { gl.enable(gl.SCISSOR_TEST); gl.scissor(...clip); }

    // Textures first, because laying out text may add to them.
    const kept = f.bodies.map((b) => this.keep(b.mesh));
    const { theme, pcb, k, real } = f.look;
    const paint = `${real ? 'light' : theme} ${pcb} ${paintsNow()}`;
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.pal);
    if (paint !== this.painted) {
      this.painted = paint;
      const row = paletteRow(real ? 'light' : theme, pcb);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, row.length / 4, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, row);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    }
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.atlas);
    if (this.printed !== this.letters.prints) {
      this.printed = this.letters.prints;
      // White letters times how much of a pixel they cover is all there is to know, and takes a quarter of the memory.
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, this.letters.c);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    }

    const { right, up, eye } = lens(f.cam), c = flip(f.cam.at), D = 2400, sx = (2 * f.cam.zoom) / pw, sy = (2 * f.cam.zoom) / ph;
    const M = [right[0] * sx, up[0] * sy, -eye[0] / D, 0, right[1] * sx, up[1] * sy, -eye[1] / D, 0, right[2] * sx, up[2] * sy, -eye[2] / D, 0, -dot(right, c) * sx, -dot(up, c) * sy, dot(eye, c) / D, 1];
    const pen = Math.max(0.6, Math.min(1.5, (f.cam.zoom / 9.8) ** 0.55));
    const pick = ({ p, u }: Prog) => {
      gl.useProgram(p);
      gl.uniformMatrix4fv(u.cam, false, M); gl.uniform3f(u.eye, ...eye); gl.uniform3f(u.right, ...right); gl.uniform2f(u.view, pw, ph); gl.uniform1f(u.zoom, f.cam.zoom); gl.uniform1f(u.k, k); gl.uniform1f(u.pen, pen); gl.uniform1i(u.real, real ? 1 : 0); gl.uniform1i(u.plain, f.plain);
      gl.uniform1i(u.pal, 0); gl.uniform1i(u.atlas, 1); gl.uniform1i(u.pic, 2);
      return u;
    };
    const solid = (q: Kept) => { gl.bindVertexArray(q.face); gl.drawElements(gl.TRIANGLES, q.faces, gl.UNSIGNED_INT, 0); };
    const place = (u: Prog['u'], b: Body) => { gl.uniform3f(u.pos, b.x, b.y, b.z); gl.uniform2f(u.spin, Math.cos(b.turn), Math.sin(b.turn)); };

    const { sheet, thin, bold, mark } = f.paper;
    gl.clearColor(...sheet, 1); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.disable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const above = f.cam.pitch > 0.015;
    if (f.floor !== null && above) {
      let u = pick(this.floor);
      gl.uniform1f(u.z, f.floor); gl.uniform3f(u.paper, ...sheet); gl.uniform3f(u.thin, ...thin); gl.uniform3f(u.bold, ...bold); gl.uniform2f(u.mid, f.cam.at[0], f.cam.at[1]); gl.uniform1f(u.wide, (Math.max(pw, ph) / f.cam.zoom) * (real ? 0.75 : 1.3));
      gl.depthMask(false); gl.bindVertexArray(this.ground); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      if (f.shadows) {
        u = pick(this.cast);
        gl.enable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.enable(gl.STENCIL_TEST); gl.stencilOp(gl.KEEP, gl.KEEP, gl.INCR); gl.stencilFunc(gl.EQUAL, 0, 255);
        gl.uniform1f(u.flatZ, f.floor);
        // Lit scenes get a soft edge from a few lamps close together.
        const lamps = real && !f.plain ? 5 : 1;
        for (let i = 0; i < lamps; i++) {
          if (i) gl.clear(gl.STENCIL_BUFFER_BIT);
          const a = i * 2.4, r = Math.sqrt(i / lamps) * 0.24;
          gl.uniform2f(u.sun, 0.5 + Math.cos(a) * r, 0.55 + Math.sin(a) * r);
          gl.uniform4f(u.shadow, 0, 0, real ? 0 : 0.02, (theme === 'dark' ? (real ? 0.62 : 0.42) : real ? 0.36 : 0.13) / lamps);
          f.bodies.forEach((b, n) => { if (b.shade === false || b.ghost) return; place(u, b); solid(kept[n]); });
        }
        gl.disable(gl.STENCIL_TEST); gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
      }
      gl.depthMask(true);
    }
    let u = pick(this.face);
    gl.uniform4i(u.metal, METAL[0], METAL[1], METAL[2], METAL[3]);
    f.bodies.forEach((b, i) => { place(u, b); const t = b.tint; gl.uniform4f(u.tint, t?.[0] ?? 0, t?.[1] ?? 0, t?.[2] ?? 0, t?.[3] ?? 0); gl.uniform1f(u.fade, b.ghost ? 0.5 : 1); solid(kept[i]); });
    u = pick(this.edge);
    // Strokes that smooth themselves lie over the faces like watercolour, and while the table moves nobody sees that the shortest are straight.
    const own = !f.smooth, straight = own && f.cam.zoom * WAVE < 30;
    gl.uniform1f(u.fine, own ? f.dpr : 0);
    if (own) { gl.enable(gl.BLEND); gl.depthMask(false); }
    const stroke = (v: WebGLVertexArrayObject, n: number) => { if (!n) return; gl.bindVertexArray(v); if (f.plain) gl.drawElementsInstanced(gl.TRIANGLE_STRIP, 6, gl.UNSIGNED_BYTE, 0, n); else gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, (SEG + 1) * 2, n); };
    f.bodies.forEach((b, i) => {
      const q = kept[i];
      if (!q.edges) return;
      place(u, b); gl.uniform1f(u.fade, b.ghost ? 0.5 : 1); gl.uniform4f(u.mark, ...mark, b.mark ?? 0);
      if (!straight) { stroke(q.edge, q.edges); return; }
      stroke(q.edge, q.long);
      if (q.edges > q.long) { gl.bindVertexArray(q.short); gl.drawElementsInstanced(gl.TRIANGLE_STRIP, 4, gl.UNSIGNED_BYTE, 6, q.edges - q.long); }
    });
    if (own) { gl.disable(gl.BLEND); gl.depthMask(true); }
    if (f.bodies.some((b) => b.screens?.length)) {
      u = pick(this.screen);
      gl.bindVertexArray(this.quad);
      for (const b of f.bodies) for (const s of b.screens ?? []) { place(u, b); this.picture(s); gl.uniform3f(u.org, ...s.at); gl.uniform3f(u.across, ...s.across); gl.uniform3f(u.down, ...s.down); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
    }
    gl.enable(gl.BLEND); gl.depthMask(false);
    u = pick(this.text);
    gl.uniform2f(u.sheet, WIDE, this.letters.c.height);
    f.bodies.forEach((b, i) => { const q = kept[i]; if (!q.glyphs || !q.text) return; place(u, b); const t = b.tint; gl.uniform4f(u.tint, t?.[0] ?? 0, t?.[1] ?? 0, t?.[2] ?? 0, t?.[3] ?? 0); gl.uniform1f(u.fade, b.ghost ? 0.5 : 1); gl.bindVertexArray(q.text); gl.drawArrays(gl.TRIANGLES, 0, q.glyphs); });
    if (f.dots.length) {
      u = pick(this.dots);
      const d = new Float32Array(f.dots.length * 10);
      f.dots.forEach((q, i) => d.set([q.x, q.y, q.z, q.r, ...q.rgb, q.a, DOTS.indexOf(q.kind), q.min ?? 0], i * 10));
      gl.bindVertexArray(this.swarm); gl.bindBuffer(gl.ARRAY_BUFFER, this.bees); gl.bufferData(gl.ARRAY_BUFFER, d, gl.DYNAMIC_DRAW);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, f.dots.length);
    }
    gl.depthMask(true); gl.disable(gl.BLEND); gl.bindVertexArray(null);
    if (f.part) gl.disable(gl.SCISSOR_TEST);
    if (this.tick % 120 === 0) this.sweep();
  }
  /** Gives back the memory of a shape that will not come back, such as last moment's turn of a wheel. */
  forget(m: Mesh) {
    const k = this.kept.get(m), { gl } = this;
    if (!k) return;
    gl.deleteVertexArray(k.face); gl.deleteVertexArray(k.edge); gl.deleteVertexArray(k.short); if (k.text) gl.deleteVertexArray(k.text); k.bufs.forEach((b) => gl.deleteBuffer(b));
    this.kept.delete(m);
  }
  free() { this.gl.getExtension('WEBGL_lose_context')?.loseContext(); this.kept.clear(); this.pics.clear(); }
}
