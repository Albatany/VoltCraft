import { solve, type Element } from './mnaSolver';
import * as R from './ratings';

export const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** Steady temperature of a part that turns `watts` into heat. */
export const settle = (watts: number, rth: number, ambient = R.AMBIENT) => ambient + watts * rth;
/** One time step toward the steady temperature. */
export const warm = (now: number, target: number, dt: number, tau: number) => target + (now - target) * Math.exp(-dt / tau);

export interface LedRun {
  amps: number;
  vLed: number;
  vRes: number;
  wRes: number;
  wLed: number;
  tRes: number;
  tLed: number;
}
/** Source, series resistor and LED, solved together. `ohms` 0 means a bare wire. */
export function ledCircuit(volts: number, ohms: number, color: R.LedColor, o: { watts?: number; reversed?: boolean; source?: number } = {}): LedRun {
  const parts: Element[] = [
    { id: 'V', type: 'V', p: 'in', n: '0', volts },
    { id: 'S', type: 'R', a: 'in', b: 'a', ohms: o.source ?? 0.05 },
    { id: 'R', type: 'R', a: 'a', b: 'b', ohms: Math.max(ohms, 0.02) },
    { id: 'D', type: 'D', a: o.reversed ? '0' : 'b', k: o.reversed ? 'b' : '0', model: R.LED[color].model },
  ];
  const s = solve(parts);
  const amps = Math.abs(s.i.R);
  const wRes = s.p.R;
  const wLed = Math.abs(s.p.D);
  return { amps, vLed: s.v.b, vRes: s.v.a - s.v.b, wRes, wLed, tRes: settle(wRes, R.resistorRth(o.watts ?? 0.25)), tLed: settle(wLed, R.LED_RTH) };
}

export const adc = (volts: number, vref: number, bits: number) => Math.round(clamp(volts / vref, 0, 1) * (2 ** bits - 1));
export const divider = (vin: number, top: number, bottom: number) => (vin * bottom) / (top + bottom);
export const ldrOhms = (lux: number) => R.LDR.ohms10 * (Math.max(lux, 0.1) / 10) ** -R.LDR.gamma;

export function linear(kind: keyof typeof R.LINEAR, vin: number, amps: number, sink = false) {
  const r = R.LINEAR[kind];
  const regulated = vin - r.vout >= r.dropout;
  const vout = regulated ? r.vout : Math.max(0, vin - r.dropout);
  const heat = (vin - vout) * amps;
  const temp = settle(heat, sink ? r.rthSink : r.rth);
  return { vout, heat, temp, eff: vin > 0 ? vout / vin : 0, shutdown: temp >= r.shutdown, regulated };
}
export function buck(vin: number, vout: number, amps: number) {
  const pout = vout * amps;
  const heat = pout / R.BUCK.eff - pout;
  return { vout, heat, temp: settle(heat, R.BUCK.rth), eff: R.BUCK.eff, iin: vin > 0 ? pout / R.BUCK.eff / vin : 0 };
}

/** Bridge, motor and mechanical load. `load` 0 is free, 1 is stalled. */
export function motorDrive(kind: 'TB6612' | 'L298', vm: number, duty: number, load: number) {
  const m = R.TT_MOTOR;
  const r = kind === 'TB6612' ? R.TB6612.ohms : R.L298.ohms;
  const v0 = kind === 'TB6612' ? 0 : R.L298.v0;
  const stall = Math.max(0, (vm - v0) / (m.ohms + r));
  const free = Math.min(m.noLoad, stall);
  const amps = duty > 0 ? free + (stall - free) * clamp(load, 0, 1) : 0;
  const drop = amps > 0 ? v0 + amps * r : 0;
  const vMotor = Math.max(0, vm - drop);
  const heat = drop * amps * duty;
  const rpm = Math.max(0, (vMotor - amps * m.ohms) * m.rpmPerVolt) * duty;
  const rth = kind === 'TB6612' ? R.TB6612.rth : R.L298.rth;
  return { amps, avg: amps * duty, drop, vMotor, heat, rpm, eff: vm > 0 && amps > 0 ? vMotor / vm : 1, temp: settle(heat, rth), stall };
}

/** Peak coil current set by the reference trimmer. */
export const a4988Amps = (vref: number, rs: number = R.A4988.rs) => vref / (8 * rs);
/** Two coils at 90 degrees: the total heat is constant through the microstep. */
export const a4988Heat = (amps: number) => amps * amps * R.A4988.rds + 0.12;
/** Coil currents at an electrical angle, as a share of the peak. Full step rests at 45 degrees. */
export const coils = (pos: number, micro: number): [number, number] => {
  const a = ((pos / micro) * Math.PI) / 2 + (micro === 1 ? Math.PI / 4 : 0);
  return [Math.cos(a), Math.sin(a)];
};

export const servoUs = (deg: number) => R.SERVO.us0 + (clamp(deg, 0, 180) / 180) * (R.SERVO.us180 - R.SERVO.us0);
export const pcaCount = (us: number, hz = 50) => Math.round((us * hz * 4096) / 1e6);
/** What a shared 5 V rail is left with when a source of limited stiffness feeds servos. */
export const sag = (volts: number, ohms: number, amps: number) => Math.max(0, volts - ohms * amps);

export const echoUs = (cm: number) => cm * R.SONAR.usPerCm;
/** Reflection off a flat face: beyond the cone the echo leaves in another direction. */
export function sonar(cm: number, tilt: number) {
  const heard = Math.abs(tilt) <= R.SONAR.cone && cm >= R.SONAR.min && cm <= R.SONAR.max;
  return { heard, us: heard ? echoUs(cm) : 0 };
}
/** TCRT5000 style sensor: 0 is full reflection, 1 is none. Peak response at 2.5 mm. */
export function irReading(onBlack: number, heightMm: number) {
  const gain = heightMm <= 0.2 ? 0 : (heightMm / 2.5) * Math.exp(1 - heightMm / 2.5);
  return clamp(1 - gain * (0.95 - 0.87 * clamp(onBlack, 0, 1)), 0, 1);
}

/** One step of the complementary filter, angles in degrees. */
export const complementary = (angle: number, gyro: number, accel: number, dt: number, a: number) => a * (angle + gyro * dt) + (1 - a) * accel;

/** Bus rise time to 70 percent, the figure the I2C standard limits to 1000 ns at 100 kHz. */
export const i2cRise = (pullup: number, farads: number) => 0.8473 * pullup * farads;
