import { L, type L10n } from './i18n/types';
import { MCU } from './physics/ratings';

/**
 * Every controller on the shelf, as data. The compiler, the virtual board, the circuit, the automatic wiring and the
 * examples all read it from here, so a new board is a new row and nothing else.
 */
export type ChipId = keyof typeof MCU;
export interface Rating {
  vcc: number; pinOhms: number; pinMax: number; pinSink: number; pinDesign: number; chipMax: number; adcBits: number; clock: number;
  brownout: number; vccMin: number; vccMax: number; /** Pull-up inside a pin. */ pull: number;
  /** Volts a pin survives. Without it, half a volt above the supply. */ pinAbsVolts?: number;
}
export const rating = (c: ChipId): Rating => MCU[c];

type Some = ReadonlySet<number>;
export interface Chip {
  id: ChipId;
  /** What messages call it. */
  name: string;
  lang: 'cpp' | 'py';
  /** An `int` has 16 bits and printf knows no floats. */
  short?: true;
  /** Volts at which a digital input reads LOW and HIGH. */
  low: number;
  high: number;
  /** Bits of analogRead when nobody asked for more, and the most it can give. */
  bits: number;
  most: number;
  /** Volts at the top of the analog scale. */
  top: number;
  /** Microseconds one analogRead takes, and the steps micros() counts in. */
  readUs: number;
  tick: number;
  /** Names the Arduino core knows. */
  consts: Readonly<Record<string, number>>;
  /** Pins that exist, and how to say so. */
  ok: (p: number, read: boolean) => boolean;
  range: L10n;
  /** Pins that read a voltage. `adc0` is A0, and the first `short0` numbers may be written without the A. */
  adc: Some;
  adc0: number;
  short0: number;
  analog: L10n;
  /** Pins that can dim. Left out when all of them can. */
  pwm?: Some;
  hz: (p: number) => number;
  /** Pins that only listen, and pins without a pull-up of their own. */
  readOnly?: Some;
  noPull?: Some;
  /** Pins that belong to the flash memory, decide how the chip starts, or carry USB. */
  flash?: Some;
  strap?: Some;
  usb?: Some;
  /** Analog pins that stop working while Wi-Fi is on, and the ones that go on. */
  adc2?: Some;
  adc1?: L10n;
  /** Pins that take an interrupt, when not all do, and the old numbers for them. */
  irq?: Some;
  irqOf?: Readonly<Record<number, number>>;
  /** Pins that take 5 V although the chip runs on 3.3 V. */
  tolerant?: Some;
  /** Pins that carry less than the others, in amps. */
  weak?: Readonly<Record<number, number>>;
  /** Pins are written by name, and a bare number means something else on the real board. */
  named?: true;
  /** SDA and SCL, then SCK, MOSI, MISO and SS. */
  i2c: readonly [number, number];
  spi: readonly [number, number, number, number];
  /** Extra serial ports, as RX and TX. */
  uart?: Readonly<Record<string, readonly [number, number]>>;
  /** Order in which automatic wiring hands out pins. */
  hand: Readonly<Record<'D' | 'P' | 'S' | 'T' | 'A' | 'SS', readonly number[]>>;
}
const span = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const set = (...l: (number | number[])[]): Some => new Set(l.flat());
const names = (p: string, from: number, n: number, first = 0) => Object.fromEntries(span(0, n - 1).map((i) => [`${p}${i + first}`, from + i]));
const AVR = { lang: 'cpp', short: true, low: 1.5, high: 3, bits: 10, most: 10, top: 5, readUs: 112, tick: 4 } as const;
/** Input with a pull-down, which every 3.3 V board has inside. */
const DOWN = { INPUT_PULLDOWN: 4 };
const V3 = { lang: 'cpp', low: 0.825, high: 2.475, bits: 12, most: 12, top: 3.3, readUs: 40, tick: 1, short0: 0, hz: () => 1000 } as const;

export const CHIP: Readonly<Record<ChipId, Chip>> = {
  uno: {
    ...AVR, id: 'uno', name: 'Uno', ok: (p, read) => p >= 0 && p <= (read ? 21 : 19), range: L('0 sampai 13 atau A0 sampai A5', '0 to 13 or A0 to A5'),
    adc: set(span(14, 21)), adc0: 14, short0: 8, analog: L('A0 sampai A5', 'A0 to A5'), pwm: set(3, 5, 6, 9, 10, 11), hz: (p) => (p === 5 || p === 6 ? 977 : 490),
    irq: set(2, 3), irqOf: { 0: 2, 1: 3 }, i2c: [18, 19], spi: [13, 11, 12, 10],
    consts: { LED_BUILTIN: 13, SDA: 18, SCL: 19, SS: 10, MOSI: 11, MISO: 12, SCK: 13, ...names('A', 14, 8) },
    hand: { D: [2, 3, 4, 7, 8, 12, 5, 6, 9, 10, 11, 13, 17, 16, 15, 14, 19, 18], P: [6, 5, 9, 10, 3, 11], S: [9, 10, 6, 5, 3, 11, 8, 7], T: [8, 7, 12, 4, 2], A: [14, 15, 16, 17, 20, 21, 18, 19], SS: [10, 9, 8, 7] },
  },
  mega: {
    ...AVR, id: 'mega', name: 'Mega', ok: (p) => p >= 0 && p <= 69, range: L('0 sampai 53 atau A0 sampai A15', '0 to 53 or A0 to A15'),
    adc: set(span(54, 69)), adc0: 54, short0: 16, analog: L('A0 sampai A15', 'A0 to A15'), pwm: set(span(2, 13), span(44, 46)), hz: (p) => (p === 4 || p === 13 ? 980 : 490),
    irq: set(2, 3, span(18, 21)), irqOf: { 0: 2, 1: 3, 2: 21, 3: 20, 4: 19, 5: 18 }, i2c: [20, 21], spi: [52, 51, 50, 53], uart: { Serial1: [19, 18], Serial2: [17, 16], Serial3: [15, 14] },
    consts: { LED_BUILTIN: 13, SDA: 20, SCL: 21, SS: 53, MOSI: 51, MISO: 50, SCK: 52, ...names('A', 54, 16) },
    hand: { D: [2, 3, 4, 7, 8, 12, 5, 6, 9, 10, 11, ...span(22, 49), 14, 15, 16, 17, 18, 19, 13], P: [6, 5, 9, 10, 3, 11, 7, 8, 12, 44, 45, 46, 2], S: [9, 10, 6, 5, 3, 11, 8, 7], T: [8, 7, 12, 4, 2], A: span(54, 69), SS: [53, 10, 9, 8, 7] },
  },
  esp32: {
    ...V3, id: 'esp32', name: 'ESP32-S3', ok: (p) => (p >= 0 && p <= 21) || (p >= 26 && p <= 48), range: L('0 sampai 21 atau 35 sampai 48', '0 to 21 or 35 to 48'),
    adc: set(span(1, 20)), adc0: 1, analog: L('GPIO 1 sampai 20', 'GPIO 1 to 20'), adc2: set(span(11, 20)), adc1: L('GPIO 1 sampai 10', 'GPIO 1 to 10'),
    flash: set(span(26, 34)), strap: set(0, 3, 45, 46), usb: set(19, 20), i2c: [8, 9], spi: [12, 11, 13, 10], uart: { Serial1: [15, 16], Serial2: [19, 20] },
    consts: { ...DOWN, LED_BUILTIN: 48, RGB_BUILTIN: 48, SDA: 8, SCL: 9, SS: 10, MOSI: 11, MISO: 13, SCK: 12, TX: 43, RX: 44, ...names('A', 1, 20), ...names('T', 1, 14, 1) },
    hand: { D: [4, 5, 6, 7, 15, 16, 17, 18, 21, 47, 42, 41, 40, 39, 38, 14, 2, 1, 13, 12, 11, 10, 9, 8], P: [5, 6, 7, 15, 16, 17, 18, 21, 4, 47], S: [18, 17, 16, 15, 7], T: [16, 15, 7, 6, 5], A: [1, 2, 4, 5, 6, 7, 10], SS: [10, 14, 21] },
  },
  /** ESP32 datasheet v5.3: GPIO 34 to 39 have no output and no pull-up, 6 to 11 lead to the flash. */
  esp32c: {
    ...V3, id: 'esp32c', name: 'ESP32', ok: (p) => p >= 0 && p <= 39 && ![20, 24, 28, 29, 30, 31].includes(p), range: L('0 sampai 5, 12 sampai 33, atau 34 sampai 39 untuk membaca', '0 to 5, 12 to 33, or 34 to 39 for reading'),
    adc: set(span(32, 39), 0, 2, 4, span(12, 15), 25, 26, 27), adc0: 36, analog: L('GPIO 32 sampai 39', 'GPIO 32 to 39'), adc2: set(0, 2, 4, span(12, 15), 25, 26, 27), adc1: L('GPIO 32 sampai 39', 'GPIO 32 to 39'),
    readOnly: set(span(34, 39)), noPull: set(span(34, 39)), flash: set(span(6, 11)), strap: set(0, 12), i2c: [21, 22], spi: [18, 23, 19, 5], uart: { Serial1: [26, 27], Serial2: [4, 25] },
    consts: { ...DOWN, LED_BUILTIN: 2, SDA: 21, SCL: 22, SS: 5, MOSI: 23, MISO: 19, SCK: 18, TX: 1, RX: 3, A0: 36, A3: 39, A4: 32, A5: 33, A6: 34, A7: 35, A10: 4, A11: 0, A12: 2, A13: 15, A14: 13, A15: 12, A16: 14, A17: 27, A18: 25, A19: 26, T0: 4, T1: 0, T2: 2, T3: 15, T4: 13, T5: 12, T6: 14, T7: 27, T8: 33, T9: 32, DAC1: 25, DAC2: 26 },
    hand: { D: [4, 16, 17, 13, 14, 27, 26, 25, 33, 32, 19, 18, 23, 5, 15, 2, 22, 21], P: [4, 16, 17, 13, 14, 27, 26, 25, 33, 32], S: [13, 14, 27, 26, 25], T: [4, 16, 17, 13], A: [34, 35, 32, 33, 36, 39], SS: [5, 4, 16] },
  },
  /** ESP8266EX datasheet v7.1 and the NodeMCU sheet: one analog pin, and GPIO 16 without a pull-up or an interrupt. */
  esp8266: {
    ...V3, id: 'esp8266', name: 'ESP8266', bits: 10, most: 10, readUs: 100, ok: (p, read) => (p >= 0 && p <= 16) || (read && p === 17), range: L('D0 sampai D8', 'D0 to D8'),
    adc: set(17), adc0: 17, short0: 1, analog: L('A0, satu-satunya pin analognya', 'A0, its only analog pin'), noPull: set(16), flash: set(span(6, 11)), strap: set(0, 15), irq: set(span(0, 15)), i2c: [4, 5], spi: [14, 13, 12, 15],
    consts: { LED_BUILTIN: 2, LED_BUILTIN_AUX: 16, D0: 16, D1: 5, D2: 4, D3: 0, D4: 2, D5: 14, D6: 12, D7: 13, D8: 15, D9: 3, D10: 1, A0: 17, SDA: 4, SCL: 5, SS: 15, MOSI: 13, MISO: 12, SCK: 14, TX: 1, RX: 3 },
    hand: { D: [14, 12, 13, 5, 4, 2, 16, 0, 15], P: [14, 12, 13, 5, 4], S: [14, 12, 13, 5], T: [14, 12, 13, 5], A: [17], SS: [15, 16, 2] },
  },
  /** RP2040 datasheet and the pin file of the arduino-pico core. */
  rp2040: {
    ...V3, id: 'rp2040', name: 'Pico', low: 0.8, high: 2, bits: 10, ok: (p) => p >= 0 && p <= 28 && p !== 23 && p !== 24, range: L('GP0 sampai GP22 atau GP26 sampai GP28', 'GP0 to GP22 or GP26 to GP28'),
    adc: set(26, 27, 28), adc0: 26, analog: L('GP26 sampai GP28', 'GP26 to GP28'), i2c: [4, 5], spi: [18, 19, 16, 17], uart: { Serial1: [1, 0], Serial2: [9, 8] },
    consts: { ...DOWN, LED_BUILTIN: 25, PIN_LED: 25, SDA: 4, SCL: 5, SS: 17, MOSI: 19, MISO: 16, SCK: 18, ...names('A', 26, 3) },
    hand: { D: [2, 3, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 20, 21, 22, 28, 27, 26, 0, 1, 16, 17, 18, 19, 5, 4], P: [15, 14, 13, 12, 11, 10, 9, 8], S: [15, 14, 13, 12], T: [15, 14, 13, 12], A: [26, 27, 28], SS: [17, 20, 21] },
  },
  /** STM32F103x8 datasheet: pins are counted here as PA0 to PA15, PB0 to PB15 and PC0 to PC15. */
  stm32: {
    ...V3, id: 'stm32', name: 'Blue Pill', low: 1.16, high: 1.83, bits: 10, named: true, ok: (p) => (p >= 0 && p <= 31) || (p >= 45 && p <= 47), range: L('PA0 sampai PA15, PB0 sampai PB15, atau PC13 sampai PC15', 'PA0 to PA15, PB0 to PB15 or PC13 to PC15'),
    adc: set(span(0, 7), 16, 17), adc0: 0, analog: L('PA0 sampai PA7, PB0, atau PB1', 'PA0 to PA7, PB0 or PB1'), pwm: set(span(0, 3), 6, 7, span(8, 11), 15, 16, 17, 19, 20, 21, span(22, 27), 29, 30, 31),
    usb: set(11, 12), tolerant: set(span(8, 15), 18, 19, 20, span(22, 31)), weak: { 45: 0.003, 46: 0.003, 47: 0.003 }, i2c: [23, 22], spi: [5, 7, 6, 4], uart: { Serial1: [10, 9], Serial2: [3, 2] },
    consts: { ...DOWN, LED_BUILTIN: 45, ...names('PA', 0, 16), ...names('PB', 16, 16), PC13: 45, PC14: 46, PC15: 47, ...names('A', 0, 8), A8: 16, A9: 17, SDA: 23, SCL: 22, SS: 4, MOSI: 7, MISO: 6, SCK: 5 },
    hand: { D: [28, 29, 30, 31, 8, 26, 27, 24, 25, 19, 20, 1, 2, 3, 16, 17, 15, 9, 10, 22, 23], P: [8, 0, 1, 2, 3, 16, 17, 24, 25], S: [8, 0, 1, 2], T: [8, 24, 25, 1], A: span(0, 7), SS: [4, 28, 29] },
  },
  /** BCM numbers, as every Python library counts them. */
  rpi: {
    ...V3, id: 'rpi', name: 'Raspberry Pi', lang: 'py', low: 0.8, high: 2, ok: (p) => p >= 0 && p <= 27, range: L('2 sampai 27, sesuai angka di belakang GPIO', '2 to 27, the number after GPIO'),
    adc: set(), adc0: 99, analog: L('chip MCP3008, karena Raspberry Pi tidak punya pin analog', 'an MCP3008 chip, because a Raspberry Pi has no analog pins'), hz: () => 100, i2c: [2, 3], spi: [11, 10, 9, 8], consts: {},
    hand: { D: [17, 27, 22, 23, 24, 5, 6, 13, 19, 26, 16, 20, 12, 21, 25, 18, 4], P: [18, 12, 13, 19, 17, 27, 22, 23], S: [18, 12, 13, 19], T: [18, 12, 13, 19], A: [], SS: [8, 7] },
  },
};

/** What a board puts around its chip. */
export interface Board {
  chip: ChipId;
  /** Leg whose voltage runs the chip and its pins. */
  rail: '5V' | '3V3';
  /** Amps it needs for itself, and what its cable gives before the fuse opens. */
  amps: number;
  feed: number;
  /** Ohms in the way to its 3.3 V pin. */
  low: number;
  /** It takes 7 to 12 V on VIN and makes its own 5 V. */
  vin?: true;
  /** Volts its 5 V pin survives, where the maker says so. */
  five?: number;
  /** Pin of the lamp on the board, and whether it lights on LOW. */
  led?: number;
  sinks?: true;
}
const USB_FEED = 1;
export const BOARDS: Readonly<Record<string, Board>> = {
  uno: { chip: 'uno', rail: '5V', amps: 0.045, feed: USB_FEED, low: 0.8, vin: true, led: 13 },
  nano: { chip: 'uno', rail: '5V', amps: 0.045, feed: USB_FEED, low: 0.8, vin: true, led: 13 },
  mega: { chip: 'mega', rail: '5V', amps: 0.07, feed: USB_FEED, low: 0.8, vin: true, led: 13 },
  esp32: { chip: 'esp32', rail: '3V3', amps: 0.08, feed: USB_FEED, low: 0.3, led: 48 },
  esp30: { chip: 'esp32c', rail: '3V3', amps: 0.08, feed: USB_FEED, low: 0.3, led: 2 },
  nodemcu: { chip: 'esp8266', rail: '3V3', amps: 0.075, feed: USB_FEED, low: 0.3, led: 2, sinks: true },
  d1mini: { chip: 'esp8266', rail: '3V3', amps: 0.075, feed: USB_FEED, low: 0.3, led: 2, sinks: true },
  pico: { chip: 'rp2040', rail: '3V3', amps: 0.03, feed: USB_FEED, low: 0.3, five: 5.5, led: 25 },
  bluepill: { chip: 'stm32', rail: '3V3', amps: 0.05, feed: USB_FEED, low: 0.3, led: 45, sinks: true },
  rpi4: { chip: 'rpi', rail: '3V3', amps: 0.6, feed: 3, low: 0.2, five: 6 },
};
export const isMcu = (kind: string) => Object.hasOwn(BOARDS, kind);
export const chipOf = (kind: string | undefined): ChipId => (kind !== undefined && isMcu(kind) ? BOARDS[kind].chip : 'uno');
/** GPIO number of a leg, or null for power, reset and second prints of the same pin. */
export function gpio(kind: string, leg: string): number | null {
  const m = /^(IO|D|A)(\d+)/.exec(leg);
  return m ? Number(m[2]) + (m[1] === 'A' ? CHIP[chipOf(kind)].adc0 : 0) : null;
}
const STM = (g: number) => `P${'ABC'[g >> 4]}${g & 15}`;
/** A pin the way a sketch for this chip writes it: 9 and A0 on an Uno, D1 on a NodeMCU, PB12 on a Blue Pill. */
export function pinCode(chip: ChipId, g: number): string {
  const c = CHIP[chip];
  if (chip === 'stm32') return STM(g);
  if (chip === 'esp8266') return Object.entries(c.consts).find(([k, v]) => v === g && /^(D[0-8]|A0)$/.test(k))?.[0] ?? String(g);
  return c.short && g >= c.adc0 ? `A${g - c.adc0}` : String(g);
}
/** Print of a pin on its board, for hints and tables. */
export function pinName(kind: string, g: number): string {
  const chip = chipOf(kind), code = pinCode(chip, g);
  return /^\d/.test(code) ? `${{ uno: 'D', mega: 'D', esp32: 'IO', esp32c: 'D', esp8266: 'GPIO', rp2040: 'GP', stm32: '', rpi: 'GPIO' }[chip]}${code}` : code;
}
