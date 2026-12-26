import { diodeFrom, type DiodeModel } from './mnaSolver';

/** Every datasheet number the bench relies on. Nothing else in the project hard-codes one. */
export const AMBIENT = 25;

export const MCU = {
  /** ATmega328P, Atmel 7810D table 28: 40 mA and VCC + 0.5 V per pin, 200 mA through the chip, 6.0 V at most. It resets below 2.7 V and needs 4.5 V for its 16 MHz. */
  uno: { vcc: 5, pinOhms: 25, pinMax: 0.04, pinSink: 0.04, pinDesign: 0.02, chipMax: 0.2, adcBits: 10, clock: 16e6, brownout: 2.7, vccMin: 4.5, vccMax: 6, pull: 35e3 },
  /** ATmega2560: the same pins and the same limits, only more of them. */
  mega: { vcc: 5, pinOhms: 25, pinMax: 0.04, pinSink: 0.04, pinDesign: 0.02, chipMax: 0.2, adcBits: 10, clock: 16e6, brownout: 2.7, vccMin: 4.5, vccMax: 6, pull: 35e3 },
  /** ESP32-S3 datasheet v2.2: a pin sources 40 mA and sinks 28 mA, all pins together 1.5 A, 3.6 V at most. The brown-out detector is set to 2.44 V in ESP-IDF. */
  esp32: { vcc: 3.3, pinOhms: 40, pinMax: 0.04, pinSink: 0.028, pinDesign: 0.02, chipMax: 1.5, adcBits: 12, clock: 240e6, pinAbsVolts: 3.6, brownout: 2.44, vccMin: 3, vccMax: 3.6, wifiPeak: 0.34, pull: 45e3 },
  /** ESP32 datasheet v5.3, tables 5-1 and 5-3: a pin gives 40 mA and takes 28 mA, all together 1.2 A, 3.6 V at most. */
  esp32c: { vcc: 3.3, pinOhms: 40, pinMax: 0.04, pinSink: 0.028, pinDesign: 0.02, chipMax: 1.2, adcBits: 12, clock: 240e6, pinAbsVolts: 3.6, brownout: 2.44, vccMin: 3, vccMax: 3.6, pull: 45e3 },
  /** ESP8266EX datasheet v7.1, table 5-1: 12 mA per pin, 2.5 to 3.6 V. */
  esp8266: { vcc: 3.3, pinOhms: 27, pinMax: 0.012, pinSink: 0.012, pinDesign: 0.012, chipMax: 0.2, adcBits: 10, clock: 80e6, pinAbsVolts: 3.6, brownout: 2.5, vccMin: 2.5, vccMax: 3.6, pull: 45e3 },
  /** RP2040 datasheet, section 5.5.3: up to 12 mA per pin, 50 mA for all of them, half a volt above the supply at most. */
  rp2040: { vcc: 3.3, pinOhms: 50, pinMax: 0.012, pinSink: 0.012, pinDesign: 0.012, chipMax: 0.05, adcBits: 12, clock: 133e6, pinAbsVolts: 3.8, brownout: 1.8, vccMin: 1.8, vccMax: 3.63, pull: 65e3 },
  /** STM32F103x8 datasheet, tables 6 to 8: 25 mA per pin, 150 mA in total, 4.0 V at most on pins that are not marked FT. */
  stm32: { vcc: 3.3, pinOhms: 40, pinMax: 0.025, pinSink: 0.025, pinDesign: 0.008, chipMax: 0.15, adcBits: 12, clock: 72e6, pinAbsVolts: 4, brownout: 2, vccMin: 2, vccMax: 3.6, pull: 40e3 },
  /** Raspberry Pi 4 datasheet and hardware documentation: 16 mA per pin, 50 mA for all of them, never more than 3.3 V on a pin. */
  rpi: { vcc: 3.3, pinOhms: 50, pinMax: 0.016, pinSink: 0.016, pinDesign: 0.008, chipMax: 0.05, adcBits: 0, clock: 1.5e9, pinAbsVolts: 3.6, brownout: 2.9, vccMin: 3.1, vccMax: 3.6, pull: 47e3 },
} as const;

export type LedColor = 'red' | 'yellow' | 'green' | 'blue' | 'white';
/** 5 mm indicator LEDs: forward voltage at 20 mA, 30 mA absolute maximum continuous. */
export const LED: Record<LedColor, { vf: number; model: DiodeModel; hex: string }> = {
  red: { vf: 1.9, model: diodeFrom(1.9, 0.02, 1.8, 6), hex: '#ff4a36' },
  yellow: { vf: 2.0, model: diodeFrom(2.0, 0.02, 1.9, 6), hex: '#ffc22e' },
  green: { vf: 2.1, model: diodeFrom(2.1, 0.02, 1.9, 8), hex: '#55e06a' },
  blue: { vf: 3.1, model: diodeFrom(3.1, 0.02, 2.6, 12), hex: '#4a8dff' },
  white: { vf: 3.1, model: diodeFrom(3.1, 0.02, 2.6, 12), hex: '#fff3d1' },
};
export const LED_MAX = 0.03;
export const LED_RTH = 300;

export const DIODE = {
  '1N4007': { model: diodeFrom(0.93, 1, 1.7, 0.04), amps: 1, volts: 1000, rth: 65 },
  '1N4148': { model: diodeFrom(0.72, 0.01, 1.8, 0.6), amps: 0.2, volts: 100, rth: 350 },
  SS34: { model: diodeFrom(0.45, 3, 1.05, 0.03), amps: 3, volts: 40, rth: 55 },
} as const;

/** Film resistor: full power to 70 C, nothing left at 155 C. */
export const resistorRth = (watts: number) => (155 - 70) / watts;
export const RESISTOR_MAX_C = 155;

export const BJT = { name: '2N2222A', beta: 160, amps: 0.6, watts: 0.5, rth: 300, vceMax: 40 } as const;
/** `k` puts 25 milliohm in the channel at a 5 V gate. */
export const NMOS = { name: 'IRLZ44N', vth: 1.6, k: 1 / (0.025 * (5 - 1.6)), rds: 0.025, volts: 55, rth: 62 } as const;
/** The standard version only opens fully at 10 V on the gate, which is why 3.3 V logic struggles with it. */
export const NMOS_STD = { name: 'IRFZ44N', vth: 3, k: 1 / (0.0175 * (10 - 3)), rds: 0.0175, volts: 55, rth: 62 } as const;

export const RELAY = { coil: 70, pullIn: 3.75, name: 'SRD-05VDC-SL-C', contact: 10 } as const;
export const RELAY12 = { coil: 400, pullIn: 9, name: 'SRD-12VDC-SL-C', contact: 10 } as const;
export const LINEAR = {
  7805: { vout: 5, dropout: 2, amps: 1.5, rth: 50, rthSink: 18, shutdown: 150 },
  AMS1117: { vout: 3.3, dropout: 1.2, amps: 0.8, rth: 90, rthSink: 90, shutdown: 165 },
} as const;
export const BUCK = { name: 'LM2596', eff: 0.8, amps: 3, rth: 30 } as const;
export const CELL = { full: 4.2, nominal: 3.7, cutoff: 3.0, dead: 2.5, ohms: 0.05 } as const;

export const TB6612 = { ohms: 0.5, avg: 1.2, peak: 3.2, vmMax: 13.5, rth: 90 } as const;
/** Saturation drop of both Darlington stages, fitted to 2.55 V at 1 A and 3.7 V at 2 A. */
export const L298 = { v0: 1.4, ohms: 1.15, avg: 2, peak: 3, rth: 13, rthBare: 35, regMax: 12 } as const;
export const A4988 = { rs: 0.1, fullStep: 0.7071, bare: 1, cooled: 2, volts: 35, rds: 0.64, rth: 32 } as const;
export const PCA9685 = { bits: 12, clock: 25e6, address: 0x40, channel: 0.025 } as const;
export const SERVO = { idle: 0.01, move: 0.18, stall: 0.65, us0: 500, us180: 2400 } as const;
/** Yellow TT gear motor. */
export const TT_MOTOR = { ohms: 4.6, noLoad: 0.12, rpmPerVolt: 38 } as const;
export const NEMA17 = { ohms: 1.5, amps: 1.7, steps: 200 } as const;

export const MPU = { lsbG: 16384, lsbDps: 131, address: 0x68 } as const;
export const SONAR = { usPerCm: 58.3, min: 2, max: 400, cone: 15 } as const;
export const DHT22 = { period: 2000, pullup: 10e3 } as const;
/** GL5528: 14 kOhm at 10 lux, slope 0.7. */
export const LDR = { ohms10: 14e3, gamma: 0.7 } as const;
/** HC-SR501: 4.5 to 20 V in, 3.3 V out while it sees movement. */
export const PIR = { min: 4.5, max: 20, out: 3.3, amps: 0.00005 } as const;
/** Capacitive probe v1.2: about 2.5 V in dry soil and 1.0 V in water. */
export const SOIL = { dry: 2.5, wet: 1.0, amps: 0.005 } as const;
/** MQ-2: the heater alone draws about 150 mA at 5 V. */
export const GAS = { heater: 33, load: 5000 } as const;
/** Bench supply on the breadboard: series resistance of its leads and output stage. */
export const PSU = { ohms: 0.12, volts: 30, amps: 5 } as const;
/** Small filament bulbs. */
export const LAMP: Readonly<Record<string, { volts: number; amps: number }>> = { 3: { volts: 2.5, amps: 0.3 }, 6: { volts: 6, amps: 0.3 }, 12: { volts: 12, amps: 0.25 } };
/** Open voltage and inner resistance of common batteries. */
export const BATT: Readonly<Record<string, { name: string; volts: number; ohms: number; hot: number }>> = {
  aa2: { name: '2 × AA, 3 V', volts: 3, ohms: 0.35, hot: 6 }, aa4: { name: '4 × AA, 6 V', volts: 6, ohms: 0.7, hot: 6 }, '9v': { name: '9 V', volts: 9, ohms: 1.7, hot: 9 },
  li1: { name: 'Li-ion 3.7 V', volts: 3.7, ohms: 0.08, hot: 14 }, li2: { name: 'Li-ion 7.4 V', volts: 7.4, ohms: 0.12, hot: 12 },
};
export const FUSES = [0.1, 0.25, 0.5, 1, 2, 5] as const;
/** LM35: 10 mV per degree. */
export const LM35 = { perDeg: 0.01, min: 4 } as const;
/** 28BYJ-48 with its 64:1 gearbox, full steps. */
export const BYJ = { steps: 2048, ohms: 50 } as const;
export const USB = { volts: 5, amps: 0.5, ohms: 0.25 } as const;
