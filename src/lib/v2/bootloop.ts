import { Circuit } from '../sandbox/circuit';
import { isMcu } from '../sandbox/catalog';
import type { SandboxPart } from '../storage/workspace';

/**
 * A classic ESP32 reads GPIO12 (MTDI) as it comes out of reset. High means a memory chip of 1.8 V, and the 3.3 V one
 * on nearly every module cannot start on that, so the watchdog resets the chip and the same thing happens again.
 */
export function bootLoops(parts: readonly SandboxPart[]): boolean {
  const m = parts.find((p) => isMcu(p.kind));
  if (m?.kind !== 'esp30') return false;
  const c = new Circuit();
  // Out of reset every pin is an input, so only the wiring decides the level.
  c.parts = parts; c.usb = true;
  for (let i = 0; i < 4; i++) c.step(33);
  const at = c.leg(m, 'IO12');
  return !c.floating(at) && c.volts(at) - c.volts(c.zero) > 0.75 * 3.3;
}
/** What its serial port says each time. `boot:0x33` is the usual 0x13 with 0x20 added for GPIO12. */
export const BOOTLOG = `ets Jun  8 2016 00:22:57

rst:0x10 (RTCWDT_RTC_RESET),boot:0x33 (SPI_FAST_FLASH_BOOT)
flash read err, 1000
ets_main.c 371
`;
