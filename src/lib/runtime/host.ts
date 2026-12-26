import type { Frame, Start, ToWorker } from './sketch.worker';

export type { Frame, Start };

/** Owns the worker a sketch runs in. Stopping kills the thread, so no loop can outlive the button. */
export class Host {
  private w: Worker | null = null;
  start(o: Start, on: (f: Frame) => void, failed: () => void) {
    this.stop();
    const w = new Worker(new URL('./sketch.worker.ts', import.meta.url), { type: 'module' });
    this.w = w;
    /** The colour screen as it was last sent. The worker leaves its dots out as long as nothing changed. */
    let seen: Uint16Array | null = null;
    w.onmessage = (e: MessageEvent<Frame>) => {
      const t = e.data.hw.tft;
      if (t?.px.length) seen = t.px; else if (t && seen) t.px = seen;
      if (this.w === w) on(e.data);
    };
    w.onerror = () => { if (this.w === w) { this.stop(); failed(); } };
    this.send({ type: 'start', ...o });
  }
  send(m: ToWorker) { this.w?.postMessage(m); }
  stop() { this.w?.terminate(); this.w = null; }
}
