import { FIGURE_IDS, type FigureId } from '../curriculum/ids';
import { clean, cleanBench, cleanSandbox, fresh, type ArenaSave, type BenchSave, type SandboxSave } from './workspace';

export interface Snapshot {
  figure: FigureId;
  bench: BenchSave;
  sandbox?: SandboxSave;
  arena?: ArenaSave;
}
/** A link must not be able to unpack into something that fills memory. */
const MAX = 256 * 1024;

const toB64 = (b: Uint8Array) => {
  let s = '';
  for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192));
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const fromB64 = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

async function pump(data: Uint8Array, t: { readable: ReadableStream<Uint8Array>; writable: WritableStream<BufferSource> }, limit: number): Promise<Uint8Array> {
  const w = t.writable.getWriter();
  // Failures surface on the reading side.
  w.write(data as Uint8Array<ArrayBuffer>).catch(() => {});
  w.close().catch(() => {});
  const r = t.readable.getReader();
  const parts: Uint8Array[] = [];
  let n = 0;
  for (;;) {
    const { done, value } = await r.read();
    if (done) break;
    n += value.length;
    if (n > limit) { await r.cancel(); throw new Error('too large'); }
    parts.push(value);
  }
  const out = new Uint8Array(n);
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}

/** `z` marks deflate, `j` plain JSON for browsers without CompressionStream. */
export async function pack(s: Snapshot): Promise<string> {
  const bytes = new TextEncoder().encode(JSON.stringify({ v: 1, f: s.figure, b: s.bench, s: s.sandbox, a: s.arena }));
  if (typeof CompressionStream === 'undefined') return `j${toB64(bytes)}`;
  return `z${toB64(await pump(bytes, new CompressionStream('deflate-raw') as never, MAX))}`;
}
/** Null for anything that is not a valid snapshot. Never throws. */
export async function unpack(code: string): Promise<Snapshot | null> {
  try {
    if (code.length > MAX) return null;
    const raw = fromB64(code.slice(1));
    const bytes = code[0] === 'z' ? await pump(raw, new DecompressionStream('deflate-raw') as never, MAX) : code[0] === 'j' ? raw : null;
    if (!bytes) return null;
    const o = JSON.parse(new TextDecoder().decode(bytes)) as Record<string, unknown>;
    if (o.v !== 1 || !FIGURE_IDS.includes(o.f as FigureId)) return null;
    const arena = o.a ? clean({ ...fresh(0), arena: o.a }, 0)?.arena : undefined;
    return { figure: o.f as FigureId, bench: cleanBench(o.b), ...(o.s ? { sandbox: cleanSandbox(o.s) } : {}), ...(arena ? { arena } : {}) };
  } catch {
    return null;
  }
}
