import { LEFT, RIGHT } from '../curriculum/boards/esp32';
import type { FigureId } from '../curriculum/ids';
import type { Use } from './pins';

/** Where a pin of the sketch meets the board on the bench, and what it is there for. */
export interface Spot {
  /** Print beside the pin. */
  name: string;
  /** Part that carries it, and which of its joints. Without a joint it is the part as a whole. */
  at: readonly [part: string, joint?: number];
  /** Parts that answer to it. */
  to: readonly string[];
  use: Use;
}
export interface PinMap {
  pins: Readonly<Record<number, Spot>>;
  /** Words of the sketch that move several pins at once. */
  words?: Readonly<Record<string, readonly number[]>>;
}
const spot = (name: string, at: Spot['at'], to: readonly string[], use: Use): Spot => ({ name, at, to, use });
const A0 = 14, SDA = 18, SCL = 19;
/** Both wires of the I2C bus of an Uno, on the header of a module. */
const bus = (part: string, sda: number | undefined, scl: number | undefined, to: readonly string[]) => ({ [SDA]: spot('SDA', [part, sda], to, 'in'), [SCL]: spot('SCL', [part, scl], to, 'in') });
/** Pins of the ESP32-S3 board. The headers are drawn from the USB end, and their names are listed from the antenna. */
const s3 = Object.fromEntries([['hL', LEFT], ['hR', RIGHT]].flatMap(([part, names]) => (names as readonly string[]).flatMap((n, i) => {
  const g = n === 'TX' ? 43 : n === 'RX' ? 44 : Number(n);
  return Number.isInteger(g) && !/^\D/.test(n) || n === 'TX' || n === 'RX' ? [[g, spot(/^\d/.test(n) ? `IO${n}` : n, [part as string, names.length - 1 - i], g === 48 ? ['rgb'] : g === 0 ? ['boot'] : g >= 43 && g <= 44 ? ['bridge'] : [], 'out')] as const] : [];
}))) as Record<number, Spot>;

export const PINMAP: Partial<Record<FigureId, PinMap>> = {
  uno: {
    pins: {
      ...Object.fromEntries([13, 12, 11, 10, 9, 8].map((g, i) => [g, spot(`D${g}`, ['hDig2', 4 + i], g === 13 ? ['ledL'] : [], 'out')])),
      ...Object.fromEntries([7, 6, 5, 4, 3, 2, 1, 0].map((g, i) => [g, spot(g > 1 ? `D${g}` : g ? 'TX' : 'RX', ['hDig1', i], g > 1 ? [] : ['ledTx'], g === 2 ? 'pull' : 'out')])),
      ...Object.fromEntries([0, 1, 2, 3, 4, 5].map((i) => [A0 + i, spot(`A${i}`, ['hAna', i], [], 'read')])),
    },
  },
  led: { pins: { 9: spot('D9', ['hdr', 0], ['led1'], 'dim'), 10: spot('D10', ['hdr', 1], [], 'out'), [A0]: spot('A0', ['hdr', 2], ['r1'], 'read') } },
  active: { pins: { 9: spot('D9', ['hdr', 0], ['q1', 'coil'], 'out'), 10: spot('D10', ['hdr', 1], ['q2'], 'dim'), [A0]: spot('A0', ['hdr', 2], ['d1'], 'read'), [A0 + 1]: spot('A1', ['hdr', 3], ['c1'], 'read') } },
  power: { pins: { 7: spot('D7', ['opto'], ['relay'], 'out'), [A0]: spot('A0', ['holder'], ['cell'], 'read'), ...bus('hv', 0, 1, ['bss']) } },
  esp32: { pins: s3 },
  tb6612: {
    pins: {
      3: spot('PWMA', ['hdr', 0], ['mA'], 'dim'), 4: spot('AI1', ['hdr', 2], ['mA'], 'out'), 5: spot('AI2', ['hdr', 1], ['mA'], 'out'), 6: spot('STBY', ['hdr', 3], ['u1'], 'out'),
      7: spot('BI1', ['hdr', 4], ['mB'], 'out'), 8: spot('BI2', ['hdr', 5], ['mB'], 'out'), 9: spot('PWMB', ['hdr', 6], ['mB'], 'dim'),
    },
    words: { motor: [3, 4, 5, 6, 7, 8, 9] },
  },
  l298n: {
    pins: { 5: spot('ENA', ['hdr', 0], ['outA'], 'dim'), 4: spot('IN1', ['hdr', 1], ['outA'], 'out'), 3: spot('IN2', ['hdr', 2], ['outA'], 'out'), 7: spot('IN3', ['hdr', 3], ['outB'], 'out'), 8: spot('IN4', ['hdr', 4], ['outB'], 'out'), 6: spot('ENB', ['hdr', 5], ['outB'], 'dim') },
    words: { motor: [5, 4, 3, 7, 8, 6] },
  },
  a4988: { pins: { 3: spot('STEP', ['hdr', 0], ['motor'], 'out'), 2: spot('DIR', ['hdr', 1], ['motor'], 'out') } },
  pca9685: { pins: bus('i2c', undefined, undefined, ['u1']), words: { servo: [SDA, SCL] } },
  mpu6050: { pins: bus('hdr', 3, 2, ['u1']) },
  sense: { pins: { 7: spot('TRIG', ['hdr', 5], ['sonar'], 'out'), 8: spot('ECHO', ['hdr', 6], ['sonar'], 'in'), ...Object.fromEntries([0, 1, 2, 3, 4].map((i) => [A0 + i, spot(`S${i + 1}`, ['hdr', i], [`s${i + 1}`], 'read')])) } },
  node: { pins: { 4: spot('IO4', ['hdr', 1], ['dht'], 'in'), 1: spot('IO1', ['hdr', 2], ['ldr'], 'read'), 5: spot('IO5', ['hdr', 3], ['relay'], 'out'), 6: spot('IO6', ['hdr', 4], ['buz'], 'out') }, words: { dht: [4], relay: [5] } },
  display: { pins: bus('hdr', 3, 2, ['oled', 'lcd']) },
};
