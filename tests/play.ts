import { compile } from '@/lib/runtime/compile';
import { Machine } from '@/lib/runtime/machine';
import { Runner } from '@/lib/runtime/runner';
import { Circuit } from '@/lib/sandbox/circuit';
import type { LabValue, SandboxPart } from '@/lib/storage/workspace';

/** A sketch and its circuit running together, the way the page runs them. */
export function play(parts: readonly SandboxPart[], code: string) {
  const c = new Circuit();
  c.parts = parts; c.usb = true;
  for (let i = 0; i < 6; i++) c.step(33);
  const k = compile(code, c.chip);
  const sig = c.signals();
  const run = new Runner(new Machine(c.chip, sig.wiring, sig.inputs), k.js);
  let t = 0;
  return {
    c, run, diags: k.diags,
    set(kind: string, v: Record<string, LabValue>) { c.parts = c.parts.map((p) => (p.kind === kind ? { ...p, v: { ...p.v, ...v } } : p)); },
    /** Runs on, and calls `see` after every frame of 33 ms. */
    go(seconds: number, see?: (c: Circuit) => void) {
      for (let i = 0; i < Math.round(seconds / 0.033); i++) {
        const s = c.signals();
        run.m.inputs = s.inputs; Object.assign(run.m.wiring, s.wiring);
        run.run((t += 33000), 1e5);
        c.hw = run.m.snapshot();
        c.step(33);
        see?.(c);
      }
      return this;
    },
  };
}
