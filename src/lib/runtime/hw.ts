/** What a running sketch does to the outside. The machine itself lives in the worker and stays out of the page. */
/** 0 input, 1 output, 2 input with pull-up, 3 PWM or other timer output, 4 input with pull-down. */
export type PinMode = 0 | 1 | 2 | 3 | 4;
export interface Pin {
  m: PinMode;
  /** Average level, 0 to 1. */
  v: number;
  /** Timer frequency when `m` is 3. */
  hz: number;
}
/** What the bench sees of a running sketch. */
export interface Hw {
  ms: number;
  line: number;
  pins: Record<number, Pin>;
  servo: Record<number, number>;
  motor: [number, number] | null;
  brake: boolean;
  relay: boolean;
  step: { pos: number; micro: number; on: boolean };
  oled: { on: boolean; invert: boolean; px: Uint8Array } | null;
  lcd: { light: boolean; rows: string[] } | null;
  iot: Record<string, number | string>;
  online: boolean;
  rgb: Record<number, number[]>;
  /** Segments of number displays, by their clock and data pin. */
  seg: Record<string, number[]>;
  /** Rows of LED matrices, by their data, clock and select pin. */
  dots: Record<string, number[]>;
  /** What chips on the table were told, by the name of the chip or its address: outputs of a shift register, steps of a motor driver, volts of a DAC. */
  out: Record<string, number | string | readonly number[]>;
  /** Colour screen, one 16 bit colour per dot. */
  tft: { w: number; h: number; on: boolean; px: Uint16Array; /** Its select and data pins, and a number that grows with every change. */ key: string; rev: number } | null;
  /** SDA and SCL the sketch talks on, when it chose them itself. */
  bus?: readonly [number, number];
  baud: number;
  /** Bytes moved since the previous snapshot. */
  tx: number;
  rx: number;
  world: unknown;
}
/** Speed that stands for no cable at all: a program on a Raspberry Pi prints straight to its own screen. */
export const SCREEN = 4e6;
export const IDLE: Hw = {
  ms: 0, line: 0, pins: {}, servo: {}, motor: null, brake: false, relay: false, step: { pos: 0, micro: 1, on: true },
  oled: null, lcd: null, iot: {}, online: false, rgb: {}, seg: {}, dots: {}, out: {}, tft: null, baud: 0, tx: 0, rx: 0, world: null,
};
