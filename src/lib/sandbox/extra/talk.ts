import type { Ask } from './types';

/**
 * How a sketch opens a second serial port on the pins a module hangs on. A Mega has real ports on fixed pins,
 * an ESP32 can lead one to any pin, and the rest let the processor do the work with SoftwareSerial.
 * `rx` and `tx` are the pins of the controller, so they are wired to the opposite legs of the module.
 */
export function serialOf(a: Ask, name: string): { inc: string[]; top: string[]; setup: string[]; port: string } | null {
  const rx = a.trace.gpio(a.p, 'TX', true), tx = a.trace.gpio(a.p, 'RX', true), RX = a.pin('TX', true), TX = a.pin('RX', true);
  if (rx === null || tx === null) return null;
  const own = Object.entries(a.chip.uart ?? {}).find(([, [r, t]]) => r === rx && t === tx)?.[0];
  if (own) return { inc: [], top: [], setup: [`${own}.begin(9600);`], port: own };
  if (a.chip.id === 'esp32' || a.chip.id === 'esp32c') { const port = a.n('uart') === 'uart' ? 'Serial1' : 'Serial2'; return { inc: [], top: [], setup: [`${port}.begin(9600, SERIAL_8N1, ${RX}, ${TX});`], port }; }
  const port = a.n(`${name}Serial`);
  return { inc: ['#include <SoftwareSerial.h>'], top: [`SoftwareSerial ${port}(${RX}, ${TX});   // RX, TX`], setup: [`${port}.begin(9600);`], port };
}
