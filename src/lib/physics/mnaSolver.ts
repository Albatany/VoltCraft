/**
 * Modified Nodal Analysis for DC operating points, with Newton-Raphson for
 * diodes and transistors and backward Euler for capacitors and inductors.
 */
export type NodeId = string;

export type Element =
  | { id: string; type: 'R'; a: NodeId; b: NodeId; ohms: number }
  | { id: string; type: 'V'; p: NodeId; n: NodeId; volts: number }
  | { id: string; type: 'I'; from: NodeId; to: NodeId; amps: number }
  | { id: string; type: 'D'; a: NodeId; k: NodeId; model: DiodeModel }
  | { id: string; type: 'Q'; c: NodeId; b: NodeId; e: NodeId; beta: number; /** PNP: every voltage and current the other way round. */ pnp?: true }
  | { id: string; type: 'M'; d: NodeId; g: NodeId; s: NodeId; vth: number; k: number; /** P channel, the mirror image of an N channel. */ p?: true }
  /** Operational amplifier: `out` follows the gap between its inputs, between `lo` and `hi` volts above `gnd`. */
  | { id: string; type: 'A'; plus: NodeId; minus: NodeId; out: NodeId; gnd: NodeId; lo: number; hi: number; ohms: number }
  | { id: string; type: 'C'; a: NodeId; b: NodeId; farads: number }
  | { id: string; type: 'L'; a: NodeId; b: NodeId; henries: number };

export interface DiodeModel {
  /** Saturation current, amps. */
  is: number;
  /** Emission coefficient. */
  n: number;
  /** Series resistance, ohms. */
  rs: number;
}
export interface Solution {
  /** False when Newton did not settle or the matrix is singular. */
  ok: boolean;
  v: Record<NodeId, number>;
  /** Current through each element: a to b, anode to cathode, collector, drain, or out of a source's + terminal. */
  i: Record<string, number>;
  /** Power turned into heat in each element. Negative for a source that delivers. */
  p: Record<string, number>;
  iterations: number;
}
/** What the previous step left in capacitors (volts) and inductors (amps). */
export type Memory = Record<string, number>;
export interface Step {
  dt: number;
  memory: Memory;
  /** Node voltages of the step before. A running circuit settles in a few rounds from there. */
  last?: Record<NodeId, number>;
  /** Kept by the caller between steps, filled here. */
  plans?: Plans;
}

const VT = 0.02585;
const GMIN = 1e-12;
/** Leak from every node to ground, so a node behind closed junctions still has one voltage. */
const SHUNT = 1e-11;
const ROUNDS = 80;

/** Diode constants from one datasheet point. */
export function diodeFrom(vf: number, at: number, n: number, rs: number): DiodeModel {
  return { is: at / (Math.exp((vf - at * rs) / (n * VT)) - 1), n, rs };
}

const limitedExp = (x: number) => (x > 80 ? Math.exp(80) * (1 + x - 80) : Math.exp(x));

/** Slope of the device evaluated last. Returning a pair would allocate on every call. */
let slope = 0;
/**
 * Junction and series resistance as one device. `w + ln w = l` is the Lambert form
 * of the diode equation, so the current is exact and its slope never exceeds 1 / rs.
 */
function diode(v: number, is: number, nvt: number, rs: number): number {
  if (v <= 0) {
    const e = Math.exp(v / nvt);
    slope = (is * e) / nvt + GMIN;
    return is * (e - 1) + GMIN * v;
  }
  const k = rs * is;
  const l = Math.log(k / nvt) + (v + k) / nvt;
  let w = l > 1 ? l - Math.log(l) : Math.exp(l);
  for (let n = 0; n < 6; n++) {
    const next = (w * (1 + l - Math.log(w))) / (1 + w);
    const done = Math.abs(next - w) <= 1e-14 * next;
    w = next;
    if (done) break;
  }
  slope = w / (rs * (1 + w)) + GMIN;
  return (nvt * w) / rs - is + GMIN * v;
}
/** Bare junction of a bipolar transistor. */
function junction(v: number, is: number): number {
  const e = limitedExp(v / VT);
  slope = (is * e) / VT + GMIN;
  return is * (e - 1) + GMIN * v;
}
const Q_IS = 1e-14;
/** -1 for the kinds that are mirror images. The same curves serve both. */
const way = (e: Element) => ((e.type === 'Q' && e.pnp) || (e.type === 'M' && e.p) ? -1 : 1);
/** Resistance of the base layer. It is what keeps a transistor across a supply at amps instead of infinity. */
const Q_RB = 10;
const Q_CRIT = VT * Math.log(VT / (Math.SQRT2 * Q_IS));
/** Keeps a junction from jumping up its own exponential between rounds. */
function pnjlim(vNew: number, vOld: number): number {
  if (vNew > Q_CRIT && Math.abs(vNew - vOld) > 2 * VT) {
    if (vOld > 0) {
      const a = 1 + (vNew - vOld) / VT;
      return a > 0 ? vOld + VT * Math.log(a) : Q_CRIT;
    }
    return VT * Math.log(Math.max(vNew / VT, 1e-9));
  }
  return vNew;
}
/** Every power MOSFET carries a diode from source to drain. */
const BODY = { is: 1e-12, nvt: 1.2 * VT, rs: 0.01 };
let gmOut = 0;
/** Channel current, square law. */
function channel(vgs: number, vds: number, vth: number, k: number): number {
  const ov = vgs - vth;
  gmOut = 0;
  slope = GMIN;
  if (ov <= 0) return GMIN * vds;
  if (vds < 0) { slope = k * ov; gmOut = k * vds; return slope * vds; }
  if (vds < ov) { gmOut = k * vds; slope = k * (ov - vds) + 1e-9; return k * (ov * vds - (vds * vds) / 2) + 1e-9 * vds; }
  gmOut = k * ov; slope = 1e-6;
  return (k / 2) * ov * ov + 1e-6 * (vds - ov) + 1e-9 * ov;
}

/**
 * The order in which one circuit's matrix is eliminated, and which cells can ever hold a number.
 * It only depends on the wiring, so it is worked out once and used until the wiring changes.
 */
interface Plan {
  key: Int32Array;
  /** Pivot row of each column. */
  row: Int32Array;
  /** Rows below and columns beside each pivot: `list[from[c]]` up to `list[from[c + 1]]`. */
  rows: Int32Array; rowsFrom: Int32Array;
  cols: Int32Array; colsFrom: Int32Array;
  /** Every cell that is not always zero. */
  cells: Int32Array;
}
/** Plans of the circuits solved lately. PWM alternates between a few wirings, so one is not enough. */
export type Plans = Plan[];

/** Chooses pivots from the numbers in `A`, which it uses up. `S` marks the cells a part can write to. */
function plan(A: Float64Array, S: Uint8Array, n: number, key: Int32Array): Plan | null {
  const row = new Int32Array(n);
  const free = Array.from({ length: n }, (_, r) => r);
  const rows: number[] = [], cols: number[] = [];
  const rowsFrom = new Int32Array(n + 1), colsFrom = new Int32Array(n + 1);
  for (let c = 0; c < n; c++) {
    // The diagonal keeps the matrix sparse, so it only gives way to a clearly larger entry.
    let pick = free.indexOf(c);
    let bar = pick < 0 ? 0 : Math.abs(A[c * n + c]) * 8;
    for (let i = 0; i < free.length; i++) { const a = Math.abs(A[free[i] * n + c]); if (a > bar) { bar = a; pick = i; } }
    if (pick < 0) return null;
    const at = free[pick] * n;
    if (Math.abs(A[at + c]) < 1e-15) return null;
    row[c] = free[pick];
    free[pick] = free[free.length - 1];
    free.pop();
    const from = cols.length;
    for (let k = c + 1; k < n; k++) if (S[at + k]) cols.push(k);
    for (const r of free) {
      const to = r * n;
      if (!S[to + c]) continue;
      rows.push(r);
      const f = A[to + c] / A[at + c];
      for (let j = from; j < cols.length; j++) { S[to + cols[j]] = 1; A[to + cols[j]] -= f * A[at + cols[j]]; }
    }
    rowsFrom[c + 1] = rows.length; colsFrom[c + 1] = cols.length;
  }
  const cells: number[] = [];
  for (let i = 0; i < n * n; i++) if (S[i]) cells.push(i);
  return { key, row, rows: Int32Array.from(rows), rowsFrom, cols: Int32Array.from(cols), colsFrom, cells: Int32Array.from(cells) };
}
/** Solves `A x = z` along a plan. False when a pivot has become too small for the plan to stay accurate. */
function eliminate(A: Float64Array, z: Float64Array, n: number, { row, rows, rowsFrom, cols, colsFrom }: Plan, x: Float64Array): boolean {
  for (let c = 0; c < n; c++) {
    const pr = row[c];
    const at = pr * n;
    const pivot = A[at + c];
    if (Math.abs(pivot) < 1e-15) return false;
    const k0 = colsFrom[c], k1 = colsFrom[c + 1];
    for (let i = rowsFrom[c]; i < rowsFrom[c + 1]; i++) {
      const to = rows[i] * n;
      const a = A[to + c];
      if (a === 0) continue;
      const f = a / pivot;
      if (f > 1e4 || f < -1e4) return false;
      for (let j = k0; j < k1; j++) A[to + cols[j]] -= f * A[at + cols[j]];
      z[rows[i]] -= f * z[pr];
    }
  }
  for (let c = n - 1; c >= 0; c--) {
    const at = row[c] * n;
    let s = z[row[c]];
    for (let j = colsFrom[c]; j < colsFrom[c + 1]; j++) s -= A[at + cols[j]] * x[cols[j]];
    x[c] = s / A[at + c];
  }
  return true;
}

/** Marks a node inside a part, which no one outside can name or read. */
const HIDDEN = '\u0000b';
/** Open loop gain of an op-amp. Real ones have more, but a hundredth of a millivolt is close enough. */
const GAIN = 1e5;
const ends = (e: Element): NodeId[] => {
  switch (e.type) {
    case 'V': return [e.p, e.n];
    case 'I': return [e.from, e.to];
    case 'D': return [e.a, e.k];
    case 'Q': return [e.c, e.b, e.e];
    case 'M': return [e.d, e.s, e.g];
    case 'A': return [e.out, e.gnd, e.plus, e.minus];
    default: return [e.a, e.b];
  }
};

export function solve(elements: readonly Element[], ground: NodeId = '0', step?: Step): Solution {
  const dt = step?.dt ?? 0;
  const mem = step?.memory ?? {};

  // Number the nodes and find out which of them hang together. Ground is number 0.
  const index = new Map<NodeId, number>([[ground, 0]]);
  const up = [0];
  const links = [0];
  const node = (n: NodeId) => { let i = index.get(n); if (i === undefined) { index.set(n, (i = up.length)); up.push(i); links.push(0); } links[i]++; return i; };
  const root = (i: number) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
  const tie = (a: number, b: number) => { const [x, y] = [root(a), root(b)]; up[Math.max(x, y)] = Math.min(x, y); };
  const branch = new Map<string, number>();
  const pins = elements.map((e) => {
    const t = ends(e).map(node);
    if (e.type === 'Q') t.push(node(`${e.id}${HIDDEN}`));
    if (e.type === 'V') branch.set(e.id, branch.size);
    // Nothing passes an open capacitor or a MOSFET gate, so neither ties its ends together.
    if (e.type !== 'C' || dt > 0) for (let k = 1; k < (e.type === 'M' || e.type === 'A' ? 2 : t.length); k++) tie(t[0], t[k]);
    return t;
  });
  const nv = up.length - 1;
  const n = nv + branch.size;
  // Nodes with few links go first, which keeps the elimination sparse.
  const order = Array.from({ length: nv }, (_, i) => i + 1).sort((a, b) => links[a] - links[b]);
  const pos = new Int32Array(nv + 1).fill(-1);
  order.forEach((i, r) => { pos[i] = r; });
  const T = pins.map((t) => t.map((i) => pos[i]));

  const G = new Float64Array(n * n);
  const Z = new Float64Array(n);
  let A = G;
  let z = Z;
  const g = (a: number, b: number, s: number) => {
    if (a >= 0) A[a * n + a] += s;
    if (b >= 0) A[b * n + b] += s;
    if (a >= 0 && b >= 0) { A[a * n + b] -= s; A[b * n + a] -= s; }
  };
  const src = (from: number, to: number, amps: number) => { if (from >= 0) z[from] -= amps; if (to >= 0) z[to] += amps; };
  const put = (r: number, c: number, s: number) => { if (r >= 0 && c >= 0) A[r * n + c] += s; };
  /** Current `s * (V(c) - V(d))` flowing from a to b. */
  const gm = (a: number, b: number, c: number, d: number, s: number) => { put(a, c, s); put(a, d, -s); put(b, c, -s); put(b, d, s); };

  // Everything linear is written once and copied for each round.
  for (let i = 0; i < nv; i++) G[i * n + i] += SHUNT;
  // An island with no path to ground gets one. No current can flow through a single tie.
  for (let i = 1; i <= nv; i++) if (root(i) === i) G[pos[i] * n + pos[i]] += 1;
  const curved: number[] = [];
  elements.forEach((e, k) => {
    const [a, b] = T[k];
    switch (e.type) {
      case 'R': g(a, b, 1 / Math.max(e.ohms, 1e-6)); break;
      case 'I': src(a, b, e.amps); break;
      case 'V': { const r = nv + branch.get(e.id)!; put(a, r, 1); put(r, a, 1); put(b, r, -1); put(r, b, -1); Z[r] = e.volts; break; }
      case 'C': if (dt > 0) { g(a, b, e.farads / dt); src(b, a, (e.farads / dt) * (mem[e.id] ?? 0)); } break;
      case 'L': if (dt > 0) { g(a, b, dt / e.henries); src(a, b, mem[e.id] ?? 0); } else g(a, b, 1e6); break;
      case 'Q': g(b, T[k][3], 1 / Q_RB); curved.push(k); break;
      default: curved.push(k);
    }
  });

  // Same wiring as before, same plan. Otherwise mark the cells each part can write to and make a new one.
  const plans = step?.plans ?? [];
  const key = Int32Array.from([n, dt > 0 ? 1 : 0, ...elements.flatMap((e, k) => [e.type.charCodeAt(0), ...pins[k]])]);
  let route = plans.find((q) => q.key.length === key.length && q.key.every((c, i) => c === key[i])) ?? null;
  const makePlan = (M: Float64Array): boolean => {
    const S = new Uint8Array(n * n);
    const mark = (rows: number[], cols: number[]) => { for (const r of rows) for (const c of cols) if (r >= 0 && c >= 0) S[r * n + c] = 1; };
    for (let i = 0; i < nv; i++) S[i * n + i] = 1;
    elements.forEach((e, k) => {
      const t = T[k];
      if (e.type === 'V') { const r = [nv + branch.get(e.id)!]; mark(r, t); mark(t, r); }
      else if (e.type === 'Q') { mark([t[1], t[3]], [t[1], t[3]]); mark([t[0], t[2], t[3]], [t[0], t[2], t[3]]); }
      else if (e.type === 'M' || e.type === 'A') mark([t[0], t[1]], t);
      else if (e.type !== 'I') mark(t, t);
    });
    const old = route ? plans.indexOf(route) : -1;
    if (old >= 0) plans.splice(old, 1);
    route = plan(M, S, n, key);
    if (route) { plans.unshift(route); if (plans.length > 10) plans.pop(); }
    return route !== null;
  };

  const x = new Float64Array(n);
  const V = (i: number) => (i < 0 ? 0 : x[i]);
  let ok = false;
  let it = 0;
  A = new Float64Array(n * n);
  z = new Float64Array(n);
  /** Writes the linear part back before the devices are added to it. */
  const reset = (leak: number) => {
    if (route) { const c = route.cells; for (let i = 0; i < c.length; i++) A[c[i]] = G[c[i]]; } else A.set(G);
    z.set(Z);
    if (leak) for (let i = 0; i < nv; i++) A[i * n + i] += leak;
  };
  /** Solves the matrix as it stands. When the old plan has gone stale, `again` writes it anew for a fresh one. */
  const linear = (out: Float64Array, again: () => void): boolean => {
    if (route && eliminate(A, z, n, route, out)) return true;
    if (route) again();
    if (!makePlan(A.slice())) return false;
    return eliminate(A, z, n, route!, out);
  };
  if (!curved.length) {
    reset(0);
    ok = linear(x, () => reset(0));
    it = 1;
  } else {
    const next = new Float64Array(n);
    // Two junctions per transistor: the voltage held back last round, and the line each device was replaced with.
    const held = new Float64Array(elements.length * 2);
    const line = new Float64Array(elements.length * 5);
    /** Newton-Raphson from the voltages in `x`. `leak` ties every node to ground a little more firmly. */
    const settle = (leak: number): boolean => {
      for (const k of curved) if (elements[k].type === 'A') held[k * 2] = 0; else if (elements[k].type === 'Q') { const [c, , m, b] = T[k], w = way(elements[k]); held[k * 2] = w * (V(b) - V(m)); held[k * 2 + 1] = w * (V(b) - V(c)); }
      let fresh = true;
      /** Puts every device's straight line in the matrix. True when the lines of the round before already told the truth. */
      const stamp = (): boolean => {
        reset(leak);
        let settled = !fresh;
        const far = (now: number, was: number) => { if (Math.abs(now - was) > 1e-10 + 1e-7 * Math.abs(now)) settled = false; };
        for (const k of curved) {
          const e = elements[k];
          const t = T[k];
          const at = k * 5;
          if (e.type === 'D') {
            const v = V(t[0]) - V(t[1]);
            const i = diode(v, e.model.is, e.model.n * VT, e.model.rs);
            if (settled) far(i, line[at] * v + line[at + 1]);
            line[at] = slope; line[at + 1] = i - slope * v;
          } else if (e.type === 'Q') {
            const [c, , m, b] = t, w = way(e);
            const pn = (j: number, raw: number) => {
              const v = pnjlim(raw, held[k * 2 + j]);
              const i = junction(v, Q_IS);
              if (settled) far(i, line[at + j * 2] * raw + line[at + j * 2 + 1]);
              if (Math.abs(v - raw) > 1e-6) settled = false;
              held[k * 2 + j] = v; line[at + j * 2] = slope; line[at + j * 2 + 1] = i - slope * v;
            };
            pn(0, w * (V(b) - V(m))); pn(1, w * (V(b) - V(c)));
          } else if (e.type === 'A') {
            // Three straight pieces. It steps from one to the next, never across, so feedback settles instead of ringing.
            const [, , p, m] = t, want = GAIN * (V(p) - V(m)), was = held[k * 2];
            const now = was > 0 ? (want < e.hi ? 0 : 1) : was < 0 ? (want > e.lo ? 0 : -1) : want > e.hi + 1e-6 ? 1 : want < e.lo - 1e-6 ? -1 : 0;
            if (now !== was) settled = false;
            held[k * 2] = now;
          } else if (e.type === 'M') {
            const [d, s, q] = t;
            const w = way(e), vgs = w * (V(q) - V(s)), vds = w * (V(d) - V(s));
            const i = channel(vgs, vds, e.vth, e.k);
            if (settled) far(i, line[at] * vgs + line[at + 1] * vds + line[at + 2]);
            line[at] = gmOut; line[at + 1] = slope; line[at + 2] = i - gmOut * vgs - slope * vds;
            const body = diode(-vds, BODY.is, BODY.nvt, BODY.rs);
            if (settled) far(body, line[at + 3] * -vds + line[at + 4]);
            line[at + 3] = slope; line[at + 4] = body + slope * vds;
          }
        }
        if (!settled) lines();
        return settled;
      };
      const lines = () => {
        for (const k of curved) {
          const e = elements[k];
          const t = T[k];
          const at = k * 5;
          if (e.type === 'D') { g(t[0], t[1], line[at]); src(t[0], t[1], line[at + 1]); }
          else if (e.type === 'Q') {
            // Ebers-Moll transport form, reverse gain 1.
            const [c, , m, b] = t, w = way(e);
            const [gf, jf, gr, jr] = [line[at], w * line[at + 1], line[at + 2], w * line[at + 3]];
            g(b, m, gf / e.beta); src(b, m, jf / e.beta);
            g(b, c, gr); src(b, c, jr);
            gm(c, m, b, m, gf); src(c, m, jf);
            gm(c, m, b, c, -gr); src(c, m, -jr);
          } else if (e.type === 'A') {
            const [o, z0, p, m] = t, rail = held[k * 2];
            g(o, z0, 1 / e.ohms);
            if (rail) src(z0, o, (rail > 0 ? e.hi : e.lo) / e.ohms); else gm(z0, o, p, m, GAIN / e.ohms);
          } else if (e.type === 'M') {
            const [d, s, q] = t, w = way(e);
            gm(d, s, q, s, line[at]); g(d, s, line[at + 1]); src(d, s, w * line[at + 2]);
            g(s, d, line[at + 3]); src(s, d, w * line[at + 4]);
          }
        }
      };
      for (let round = 0; round < ROUNDS; round++) {
        // Settled once every device agrees with the straight line that stood in for it.
        if (stamp()) return true;
        it++;
        if (!linear(next, () => { reset(leak); lines(); })) return false;
        // Damp late rounds so a MOSFET cannot flip between regions forever. A damped round leaves the straight lines, so it proves nothing.
        let worst = 0;
        for (let i = 0; i < nv; i++) worst = Math.max(worst, Math.abs(next[i] - x[i]));
        const pull = worst < 1e-3 || round <= 20 ? 1 : round <= 50 ? 0.6 : 0.25;
        for (let i = 0; i < n; i++) x[i] += (next[i] - x[i]) * pull;
        fresh = pull < 1;
      }
      return false;
    };
    const start = (from: Record<NodeId, number> | undefined) => { x.fill(0); if (from) for (const [name, i] of index) if (i) x[pos[i]] = from[name] ?? 0; };
    if (step?.last) { start(step.last); ok = settle(0); }
    if (!ok) { start(undefined); ok = settle(0); }
    // A stubborn circuit is solved with a strong leak first, which is then taken away step by step.
    if (!ok) { start(undefined); ok = true; for (let leak = 1; ok && leak > 1e-10; leak /= 10) ok = settle(leak); ok &&= settle(0); }
    if (!ok) return { ok, v: {}, i: {}, p: {}, iterations: it };
  }

  const v: Record<NodeId, number> = {};
  for (const [name, i] of index) if (!name.endsWith(HIDDEN)) v[name] = i ? x[pos[i]] : 0;
  const i: Record<string, number> = {};
  const p: Record<string, number> = {};
  elements.forEach((e, k) => {
    const [a, b, c] = T[k];
    const va = V(a) - V(b);
    switch (e.type) {
      case 'R': i[e.id] = va / Math.max(e.ohms, 1e-6); p[e.id] = i[e.id] * va; break;
      case 'I': i[e.id] = e.amps; p[e.id] = e.amps * va; break;
      case 'V': i[e.id] = -x[nv + branch.get(e.id)!]; p[e.id] = -i[e.id] * e.volts; break;
      case 'C': i[e.id] = dt > 0 ? (e.farads / dt) * (va - (mem[e.id] ?? 0)) : 0; p[e.id] = 0; break;
      case 'L': i[e.id] = dt > 0 ? (mem[e.id] ?? 0) + (dt / e.henries) * va : va * 1e6; p[e.id] = 0; break;
      case 'D': i[e.id] = diode(va, e.model.is, e.model.n * VT, e.model.rs); p[e.id] = i[e.id] * va; break;
      case 'Q': {
        // Pins are collector, base, emitter and the inside of the base.
        const q = V(T[k][3]), w = way(e);
        const f = junction(w * (q - V(c)), Q_IS), r = junction(w * (q - V(a)), Q_IS);
        const ic = w * (f - r - r), ib = w * (f / e.beta + r);
        i[e.id] = ic;
        i[`${e.id}.b`] = ib;
        p[e.id] = ic * (V(a) - V(c)) + ib * (V(b) - V(c));
        break;
      }
      case 'A': { const want = Math.max(e.lo, Math.min(e.hi, GAIN * (V(T[k][2]) - V(T[k][3])))); i[e.id] = (want - va) / e.ohms; p[e.id] = i[e.id] ** 2 * e.ohms; break; }
      case 'M': {
        // Pins are drain, source, gate.
        const w = way(e);
        i[e.id] = w * (channel(w * (V(c) - V(b)), w * va, e.vth, e.k) - diode(-w * va, BODY.is, BODY.nvt, BODY.rs));
        p[e.id] = i[e.id] * va;
      }
    }
  });
  return { ok, v, i, p, iterations: it };
}

/** State to hand to the next transient step. */
export function remember(elements: readonly Element[], s: Solution): Memory {
  const m: Memory = {};
  for (const e of elements) {
    if (e.type === 'C') m[e.id] = s.v[e.a] - s.v[e.b];
    if (e.type === 'L') m[e.id] = s.i[e.id];
  }
  return m;
}
