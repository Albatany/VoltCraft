import type { Machine } from './machine';
import type { Wait } from './sig';

/** A serial port: bytes in, bytes out, at the speed that was asked for. */
export class SerialPort {
  baud = 0;
  out = '';
  rx: number[] = [];
  private busy = 0;
  private timeout = 1000;
  /** Bytes since the last snapshot, for the TX and RX lamps. */
  sent = 0;
  got = 0;
  /** `if (Serial)` holds as soon as the port exists. */
  readonly ok = true;
  constructor(protected m: Machine) {}
  begin(baud: number) { this.baud = baud; }
  end() { this.baud = 0; }
  setTimeout(ms: number) { this.timeout = ms; }
  *print(s: string): Wait {
    if (!this.baud) return;
    this.out += s;
    this.sent += s.length;
    const each = 1e7 / this.baud;
    this.busy = Math.max(this.busy, this.m.us) + s.length * each;
    // The chip buffers 64 bytes, then print() blocks like the real one.
    if (this.busy - this.m.us > 64 * each) { this.m.us = this.busy - 64 * each; yield; }
  }
  println(s = ''): Wait { return this.print(s + '\n'); }
  printf(s: string): Wait { return this.print(s); }
  write(v: number | string): Wait { return this.print(typeof v === 'number' ? String.fromCharCode(v & 255) : v); }
  *flush(): Wait { if (this.busy > this.m.us) { this.m.us = this.busy; yield; } }
  available() { return this.rx.length; }
  read() { const c = this.rx.shift(); if (c !== undefined) this.got++; return c ?? -1; }
  peek() { return this.rx[0] ?? -1; }
  *readString(): Wait<string> { return yield* this.readStringUntil(-1); }
  *readStringUntil(end: number): Wait<string> {
    let s = '';
    let limit = this.m.us + this.timeout * 1000;
    while (this.m.us < limit) {
      const c = this.read();
      if (c === end && c >= 0) return s;
      if (c >= 0) { s += String.fromCharCode(c); limit = this.m.us + this.timeout * 1000; } else { this.m.us += 1000; yield; }
    }
    return s;
  }
  private *number(ok: RegExp): Wait<string> {
    let s = '';
    const limit = this.m.us + this.timeout * 1000;
    while (this.m.us < limit) {
      const c = this.peek();
      if (c < 0) { if (s) break; this.m.us += 1000; yield; continue; }
      const ch = String.fromCharCode(c);
      if (ok.test(ch) && (ch !== '-' || !s)) { s += ch; this.read(); } else if (s) break; else this.read();
    }
    return s;
  }
  *parseInt(): Wait<number> { return parseInt(yield* this.number(/[-0-9]/), 10) || 0; }
  *parseFloat(): Wait<number> { return parseFloat(yield* this.number(/[-.0-9]/)) || 0; }
}
