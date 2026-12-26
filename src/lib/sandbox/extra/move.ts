import { range } from '../../curriculum/common';
import { L } from '../../i18n/types';
import { diodeFrom } from '../../physics/mnaSolver';
import { SERVO } from '../../physics/ratings';
import { chip, heatsink, nema17, P, pins, qfn, terminal } from '../../render/parts';
import type { Solid } from '../../solid/solid';
import { chipShape, FRONT, LEG, mask, row, thin, twoLegs, UP, type Grip, type Seat, type Shape } from '../forms';
import { kind } from '../kinds';
import { clamp, def, facing, i2c, rad, stick } from './kit';
import type { Making, PartDef } from './types';

/** Two leads that run from the holes to something lying behind them. */
const leads = (g: Solid, s: Seat, x: number, y: number, z: number, gap = 4) => { for (const [a, b, c] of [[0, -gap, 'red.t'], [s.span, gap, 'black.l']] as const) g.wire([[a, 0, s.table ? 0.8 : -LEG], [a, 0, 2], [a * 0.6 + (x + b) * 0.4, y * 0.3, z], [x + b, y, z]], 5, c); };
const lying = (s: Seat, w: number, d: number, tall: number, draw: (g: Solid, x: number) => void): Shape => { const x = s.span / 2; return twoLegs(s.span, w / 2, tall, (g) => draw(g, x), { foot: [Math.min(-1, x - w / 2), -d, Math.max(s.span + 1, x + w / 2), 2] }); };
/** Loss of an L293D: about 1.4 V on the high side and 1.2 V on the low one at 600 mA. */
const DROP = diodeFrom(1.2, 0.5, 1.6, 0.2);
/** Full steps in one turn of a NEMA 17, and how many a second it can follow from a standstill. */
const TURN = 200, QUICK = 1500;
/** Microsteps an A4988 makes of one step, by the levels on MS1, MS2 and MS3. */
const MICRO: Readonly<Record<string, number>> = { '000': 1, '100': 2, '010': 4, '110': 8, '111': 16 };
export const SPIN = { slow: 100, volts: 4.8 } as const;
/** What each side of a TB6612 does: true to the motor supply, false to ground, null lets go. */
const bridge = (one: boolean, two: boolean, pwm: boolean): [boolean | null, boolean | null] => (one && two ? [false, false] : !one && !two ? [null, null] : pwm ? [one, two] : [false, false]);
const half = ({ R, leg }: Making, key: string, out: string, vm: string, on: boolean | null, ohms: number) => { if (on !== null) R(key, on ? leg(vm) : leg(out), on ? leg(out) : leg('GND'), ohms); };
/** Two motors side by side: forward, stop, backward, or forward as long as a sensor says yes. */
const go = (t: (id: string, en: string) => string, v: string, on: string | null) => (on ? `int ${v} = (${on}) ? 1 : 0;` : `int ${v} = 1 - millis() / 2000 % 3;   // ${t('maju, berhenti, lalu mundur', 'forward, stop, then backward')}`);

const micro = (s: Seat, text: string): Shape => {
  const z = s.table ? 0 : 2.6;
  return {
    foot: [-12, s.table ? -18 : -16, 17, s.table ? 7 : 2], tall: z + 32, grips: s.table ? row(0, 6, 3, 1.6, FRONT) : [],
    draw: (g) => {
      if (s.table) { g.box(-1.3, -2, 0.3, 7.7, 6.4, 2.6, 'black', { hatch: 0, w: 1 }); for (let i = 0; i < 3; i++) g.box(i * P - 0.32, 4.4, 1.3, 0.64, 2.6, 0.64, 'gold', { hatch: 0, w: 0.6 }); } else { g.box(-1.3, -1.3, 0, 7.7, 2.6, 6, 'black', { hatch: 4, w: 1 }); for (let i = 0; i < 3; i++) thin(g, i * P, 0, -LEG, LEG); }
      ['brown.t', 'red.t', 'orange.t'].forEach((c, i) => g.wire(s.table ? [[i * P, -2, 1.6], [i * P, -4, 1.8], [2.5 + (i - 1), -6, 2.2]] : [[i * P, 0, 6], [i * P, -1, 8], [2.5 + (i - 1), -3, 8]], 5, c));
      g.lift(z, () => { g.box(-14, -16, 15.8, 5, 12.2, 2.5, 'black', { hatch: 0 }); g.box(-9, -16, 0, 22.8, 12.2, 22.7, 'black', { hatch: 6 }); g.box(13.8, -16, 15.8, 5, 12.2, 2.5, 'black', { hatch: 0 }); g.cyl(-2.6, -9.9, 22.7, 5.9, 4, 'black', { w: 1.3 }); g.cyl(-2.6, -9.9, 26.7, 2.4, 2.4, 'white', { w: 1.1, hatch: false }); g.text(3, -3.8, 11, text, 3.4, { fill: 'laser', face: 'f', weight: 700 }); });
    },
  };
};

export const MOVE_PARTS: readonly PartDef[] = [
  {
    kind: { ...kind('servo360', 'move', L('Servo putar terus FS90R', 'FS90R continuous servo'), 'row', 'GND V+ SIG', L('Servo yang berputar terus seperti roda', 'A servo that keeps turning like a wheel'), L('Di sini `write(90)` artinya berhenti, 180 maju penuh, dan 0 mundur penuh. Tinggal dipasangi roda, jadilah robot sederhana tanpa driver motor.', 'Here `write(90)` means stop, 180 full speed ahead and 0 full speed back. Add wheels and you have a simple robot without a motor driver.'), [], 'servo 360 continuous fs90r putar terus roda wheel robot motor') },
    most: 7.6, build: ({ R, n, s }) => R('', n[1], n[0], 5 / (s.on ? SERVO.move : SERVO.idle)),
    age: ({ told, supply, s, dt }) => { const want = supply < 4 ? null : told(), v = want === null || Math.abs(want - 90) < 3 ? 0 : clamp((want - 90) / 60, -1, 1); s.on = v !== 0; s.rpm += (v * SPIN.slow * (supply / SPIN.volts) - s.rpm) * Math.min(1, dt / 0.08); if (Math.abs(s.rpm) < 0.5 && !v) s.rpm = 0; s.angle += s.rpm * 6 * dt; },
    signals: ({ on, wiring }) => { const g = on('SIG'); if (g !== null) wiring.servo = g; },
    draw: (_, s) => micro(s, 'FS90R'), poseKey: (_v, q) => facing(q.angle, 9),
    pose: (g, _v, s, q) => g.within(-2.6, -9.9, (s.table ? 0 : 2.6) + 29.1, rad(Math.round(q.angle / 9) * 9), () => { g.cyl(0, 0, 0, 13, 5, 'rubber', { hatch: false, w: 1.3 }); g.disc(0, 0, 5, 10.4, { fill: 'white.t', stroke: 'ink', w: 1.1 }, 26); for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.2832; g.disc(Math.cos(a) * 6, Math.sin(a) * 6, 5, 2, { fill: i ? 'black.l' : 'red.t', stroke: 'ink', w: 0.8 }, 12); } g.cyl(0, 0, 5, 1.8, 0.8, 'steel', { hatch: false, w: 0.8 }); }),
    wish: 'GND 5V S', reads: ({ s }) => [[L('Putaran', 'Speed'), `${Math.round(s.rpm)} rpm`]],
    sample: ({ pin, n, t }) => { const g = pin('SIG'); if (!g) return null; const o = n('wheel'); return { inc: ['#include <Servo.h>'], top: [`Servo ${o};`], setup: [`${o}.attach(${g});`], out: (on, level) => [level ? `${o}.write(map(${level}, 0, 100, 0, 180));   // ${t('50 persen berarti berhenti', '50 percent means stop')}` : on ? `${o}.write(${on} ? 180 : 90);   // ${t('90 berarti berhenti', '90 means stop')}` : `${o}.write(90 + 90 * (1 - millis() / 2000 % 3));   // ${t('maju, berhenti, lalu mundur', 'forward, stop, then backward')}`] }; },
  },
  {
    kind: { ...kind('vibro', 'move', L('Motor getar', 'Vibration motor'), 'free', '+ -', L('Getaran di dalam HP-mu', 'The buzz inside your phone'), L('Sebesar koin dan berputar sekitar 11.000 rpm di 5 V. Menarik 100 mA, jadi pasang lewat transistor dan jangan langsung ke pin.', 'The size of a coin, it spins at about 11,000 rpm on 5 V. It draws 100 mA, so run it through a transistor and never straight from a pin.'), [], 'motor getar vibration vibrator haptic koin coin hp phone'), span: 3, aside: true },
    build: ({ R, n }) => R('', n[0], n[1], 50),
    age: ({ s, over, heat, watts, was, dt }) => { s.rpm = 2200 * Math.abs(over('+', '-')); if (s.rpm < 2600) s.rpm = 0; s.angle += s.rpm * 6 * dt; heat(70, watts(), 6, 110, 'volts', Math.abs(was())); },
    draw: (_, s) => lying(s, 11, 19, 4, (g, x) => leads(g, s, x, -9, 1.6, 1.6)),
    poseKey: (_v, q) => (q.rpm > 100 ? `on${Math.floor(q.angle / 130) % 3}` : 'off'),
    pose: (g, _v, s, q) => { const x = s.span / 2, k = q.rpm > 100 ? Math.floor(q.angle / 130) % 3 : 0; g.within(x + [0, 0.35, -0.35][k], -13 + [0, -0.3, 0.3][k], 0.3, 0, () => { g.cyl(0, 0, 0, 5, 2.7, 'steel', { w: 1.3 }); g.disc(0, 0, 2.7, 3.6, { stroke: 'steel.e', w: 1 }, 20); }); },
    wish: '* *', weave: 'motor', reads: ({ s }) => [[L('Putaran', 'Speed'), `${Math.round(s.rpm / 100) * 100} rpm`]],
  },
  {
    kind: { ...kind('fan', 'move', L('Kipas pendingin 5 V', '5 V cooling fan'), 'free', '+ -', L('Kipas kecil untuk mendinginkan alat', 'A small fan that keeps things cool'), L('Hanya berputar kalau kabel merahnya di positif. Nyalakan lewat transistor supaya kodemu bisa menghidupkannya saat panas.', 'It only turns with its red wire on positive. Switch it through a transistor so your code can start it when things get hot.'), [], 'fan kipas pendingin cooling 5v 4010 dingin'), span: 3, aside: true },
    build: ({ R, D, n, inner }) => { D('d', n[0], inner('m'), diodeFrom(0.3, 0.15, 1, 0.1)); R('', inner('m'), n[1], 31); },
    age: ({ s, was, dt, heat, watts }) => { const want = 32000 * Math.max(0, was()); s.rpm += ((want < 900 ? 0 : want) - s.rpm) * Math.min(1, dt / 0.35); s.angle += s.rpm * 6 * dt; heat(38, watts(), 8, 110, 'volts', Math.abs(was())); },
    draw: (_, s) => lying(s, 40, 46, 11, (g, x) => { leads(g, s, x, -6, 3, 3); g.slab(x - 20, -46, 0, 40, 40, 10, 3, 'black', { hatch: 6 }); g.fresh(); g.disc(x, -26, 10, 18.4, { fill: 'black.r', stroke: 'ink', w: 1.2 }, 36); for (const [a, b] of [[-16.5, -42.5], [16.5, -42.5], [-16.5, -9.5], [16.5, -9.5]] as const) g.disc(x + a, b, 10, 1.7, { fill: 'hole', stroke: 'ink', w: 0.8 }); }),
    poseKey: (_v, q) => facing(q.angle, 8),
    pose: (g, _v, s, q) => g.within(s.span / 2, -26, 10.05, rad(Math.round(q.angle / 8) * 8), () => { for (let i = 0; i < 7; i++) { const a = (i / 7) * 6.2832, at = (r: number, t: number, z: number) => g.p(Math.cos(a + t) * r, Math.sin(a + t) * r, z); g.poly([at(7, -0.1, 0.2), at(17.2, 0.12, 0.2), at(17.2, 0.62, 0.9), at(7, 0.7, 0.9)], { fill: i ? 'black.l' : 'blue.t', stroke: 'ink', w: 0.9 }); } g.cyl(0, 0, 0, 7.6, 1.4, 'black', { hatch: false, w: 1.1 }); g.disc(0, 0, 1.4, 6, { fill: 'white.t', stroke: 'ink', w: 0.9 }, 20); }),
    wish: '* *', weave: 'motor', reads: ({ s }) => [[L('Putaran', 'Speed'), `${Math.round(s.rpm / 10) * 10} rpm`]],
  },
  {
    kind: { ...kind('pump', 'move', L('Pompa air mini', 'Mini water pump'), 'free', '+ -', L('Memompa air untuk menyiram tanaman', 'Pumps water to feed your plants'), L('Harus terendam air saat menyala, karena air juga yang mendinginkannya. Menarik 100 mA di 3 V, jadi pasang lewat transistor atau relay.', 'It has to sit under water while it runs, because the water keeps it cool. It draws 100 mA at 3 V, so run it through a transistor or a relay.'), [], 'pompa pump air water siram tanaman plant submersible celup'), span: 3, aside: true },
    build: ({ R, n }) => R('', n[0], n[1], 30),
    age: ({ s, over, heat, watts, was, dt }) => { const v = Math.abs(over('+', '-')); s.on = v > 1.8; s.level = s.on ? v / 3 : 0; s.angle += (s.on ? 1 : 0) * 300 * dt; heat(42, watts(), 10, 110, 'volts', Math.abs(was())); },
    draw: (_, s) => lying(s, 26, 58, 26, (g, x) => { leads(g, s, x, -9, 4, 3); g.rod(x, -52, 12, 42, 12, 'y', 'white'); g.rod(x, -56, 12, 4, 8, 'y', 'black', { w: 1.1 }); g.cyl(x, -46, 22, 3.6, 7, 'white', { w: 1.1 }); g.cyl(x, -46, 29, 2.6, 0.3, 'black', { hatch: false, w: 0.8 }); }),
    poseKey: (_v, q) => (q.on ? `on${Math.floor(q.angle / 60) % 4}` : null),
    pose: (g, _v, s, q) => { const x = s.span / 2, k = Math.floor(q.angle / 60) % 4; for (let i = 0; i < 5; i++) { const t = (i + k / 4) / 5, r = t * 9; for (const d of [-1, 0, 1]) g.cyl(x + d * r, -46 - d * r * 0.4, 30 + 15 * t * (1 - t) * 4 * 0.8, 1 - t * 0.4, 1.4, 'blue', { dome: true, hatch: false, w: 0.8 }); } },
    wish: '* *', weave: 'motor',
  },
  {
    kind: { ...kind('lock', 'move', L('Kunci pintu solenoid', 'Solenoid door lock'), 'free', '+ -', L('Kunci laci yang dibuka oleh listrik', 'A drawer lock that opens with electricity'), L('Batangnya tertarik masuk selama diberi 9 sampai 12 V. Jangan dinyalakan lebih dari 10 detik, karena kumparannya cepat sekali panas.', 'Its bolt pulls in for as long as it gets 9 to 12 V. Do not keep it on for more than 10 seconds, because the coil heats up very fast.'), [], 'solenoid lock kunci pintu door laci loker 12v'), span: 4, aside: true },
    build: ({ R, n }) => R('', n[0], n[1], 18.5),
    age: ({ s, over, heat, watts, was }) => { const v = Math.abs(over('+', '-')); s.on = v > (s.on ? 4 : 7.4); heat(42, watts(), 28, 150, 'heat', Math.abs(was())); },
    draw: (_, s) => lying(s, 56, 40, 28, (g, x) => { leads(g, s, x - 10, -8, 5, 3); g.box(x - 28, -38, 0, 54, 28, 2, 'steel', { hatch: 0, w: 1.2 }); g.box(x - 28, -38, 2, 54, 2, 24, 'steel', { hatch: 5 }); g.box(x - 22, -34, 3, 30, 20, 20, 'black', { hatch: 6 }); g.box(x - 22, -31, 23, 30, 14, 1.2, 'white', { hatch: 0, w: 1 }); g.text(x - 7, -22.4, 24.2, '12V DC', 4, { fill: 'ink', weight: 700 }); g.box(x + 12, -34, 2, 3, 20, 22, 'steel', { hatch: 5 }); }),
    poseKey: (_v, q) => (q.on ? 'open' : 'shut'),
    pose: (g, _v, s, q) => { const x = s.span / 2 + (q.on ? 9 : 18); g.box(x - 4, -29, 8, 12, 10, 10, 'steel', { hatch: 5 }); g.prism([[x + 8, -29], [x + 17, -29], [x + 17, -25], [x + 8, -19]], 8, 10, 'steel', { hatch: 5 }); },
    wish: '* *', weave: 'lock',
  },
  {
    kind: kind('nema', 'move', L('Motor stepper NEMA 17', 'NEMA 17 stepper motor'), 'table', '1B 1A 2A 2B', L('Motor kuat yang berputar selangkah demi selangkah', 'A strong motor that turns step by step'), L('Satu putaran berisi 200 langkah, jadi posisinya bisa diatur tepat. Ada di printer 3D dan mesin CNC, dan selalu butuh driver seperti A4988.', 'One turn is made of 200 steps, so you can place it exactly. You find it in 3D printers and CNC machines, and it always needs a driver such as the A4988.'), [], 'nema17 stepper motor langkah step printer 3d cnc 17hs'),
    build: ({ R, leg }) => { R('', leg('1A'), leg('1B'), 1.65); R('b', leg('2A'), leg('2B'), 1.65); },
    age: ({ peer, s, watts, heat }) => {
      const on = (a: string, b: string) => peer('a4988', a, b), way = (k: string) => (on(`${k}A`, `${k}A`) && on(`${k}B`, `${k}B`) ? 1 : on(`${k}A`, `${k}B`) && on(`${k}B`, `${k}A`) ? -1 : 0), drv = on('1A', '1A') ?? on('1A', '1B');
      if (drv && s.on) s.angle += (drv.angle - s.level) * way('1') * way('2');
      s.on = drv !== null;
      if (drv) s.level = drv.angle;
      heat(9, watts() + watts('b'), 60, 130, 'heat');
    },
    draw: () => ({ foot: [0, 0, 44, 60], tall: 62, grips: row(17.2, 58.6, 4, 2.8, FRONT), draw: (g) => { nema17(g, 1, 1, 0); g.text(22, 43.3, 17, '17HS4401', 4.4, { fill: 'laser', face: 'f', weight: 700 }); g.box(15.4, 50, 0.4, 13.2, 7, 5, 'black', { hatch: 5 }); (['black.l', 'green.t', 'blue.t', 'red.t'] as const).forEach((c, i) => { g.wire([[18 + i * 2.6, 42.6, 4], [18 + i * 2.6, 46, 3.4], [17.2 + i * P, 50.4, 3]], 5, c); g.box(17.2 + i * P - 0.32, 57, 2.4, 0.64, 2.4, 0.64, 'gold', { hatch: 0, w: 0.6 }); }); } }),
    poseKey: (_v, q) => facing(q.angle, 1.8 * 2),
    pose: (g, _v, _s, q) => g.within(22, 22, 40, rad(Math.round(q.angle / 3.6) * 3.6), () => { g.cyl(0, 0, 0, 2.5, 20, 'steel', { w: 1.1 }); g.cyl(0, 0, 4, 8, 8, 'gold', { w: 1.3 }); g.box(-0.9, -8.2, 12, 1.8, 7, 1, 'red', { hatch: 0, w: 0.9 }); }),
    wish: '* * * *', weave: 'nema', reads: ({ s }) => [[L('Sudut poros', 'Shaft angle'), `${(((s.angle % 360) + 360) % 360).toFixed(1)}°`]],
  },
  {
    kind: { ...kind('a4988', 'move', L('Driver stepper A4988', 'A4988 stepper driver'), 'wide', 'EN MS1 MS2 MS3 RST SLP STEP DIR GND VCC~VDD 1B 1A 2A 2B GND~2 VMOT', L('Pengemudi motor NEMA 17', 'The driver of a NEMA 17 motor'), L('Satu pulsa di STEP berarti satu langkah, dan DIR menentukan arahnya. RST harus disambung ke SLP, dan arusnya diatur lewat sekrup kecil di modul.', 'One pulse on STEP makes one step, and DIR picks the way. RST has to be joined to SLP, and a tiny screw on the module sets the current.'), [range('amps', L('Batas arus', 'Current limit'), 0.2, 2, 0.1, 'A', 0.8)], 'a4988 driver stepper nema motor printer 3d cnc drv8825 stepstick'), rows: ['d', 'g'] as const },
    most: 6.4,
    build: (c) => {
      const { R, drive, leg, gate, num, s, over } = c, vm = over('VMOT', 'GND~2'), amps = num('amps', 0.8);
      R('', leg('VCC'), leg('GND'), 1000); R('en', leg('EN'), leg('GND'), 1e5); R('sl', leg('SLP'), leg('VCC'), 1e5);
      if (!gate('on') || vm < 6) return;
      // It chops its supply so that each coil gets its share of the limit, whatever the voltage.
      const a = rad((s.angle / 360) * TURN * 90 + 45), put = (k: string, one: string, two: string, v: number) => { drive(`${k}1`, Math.max(0, v), leg('GND'), leg(one), 0.3); drive(`${k}2`, Math.max(0, -v), leg('GND'), leg(two), 0.3); };
      put('a', '1A', '1B', amps * Math.cos(a) * 2.25); put('b', '2A', '2B', amps * Math.sin(a) * 2.25);
      R('m', leg('VMOT'), leg('GND~2'), (vm * vm) / (amps * amps * 2.25 + 0.1));
    },
    think: ({ at, latch, s }) => { const v = at('VCC'); latch('on', v > 2.8 && at('EN') < v * 0.4 && at('RST') > v * 0.6 && at('SLP') > v * 0.6 && s.temp < 165); },
    age: ({ s, gate, hw, p, over, num, heat, fail, dt }) => {
      const n = Number(hw.out[`turn:${p.id}`] ?? 0), made = n - s.level, v = over('VCC'), size = MICRO[['MS1', 'MS2', 'MS3'].map((l) => (over(l) > v * 0.6 ? 1 : 0)).join('')] ?? 1, vm = over('VMOT', 'GND~2');
      s.level = n; s.on = gate('on') && vm > 7.5;
      // A sketch that starts again counts from zero, and a motor cannot follow just any speed.
      if (s.on && n !== 0 && Math.abs(made) / size < QUICK * Math.max(dt, 0.02)) s.angle += (made * 360) / (TURN * size);
      if (vm > 38) fail('volts');
      s.temp = Math.min(s.temp, 166); heat(62, s.on ? 1.28 * num('amps', 0.8) ** 2 : 0, 14, 1e3, 'heat');
    },
    signals: ({ on, wiring, p }) => { const step = on('STEP'); if (step !== null) (wiring.drivers ??= []).push({ id: p.id, step, dir: on('DIR') }); },
    draw: (_, s) => stick('a4988', s, { n: 8, gap: 12.7, over: [1.3, 1.3], edge: 1.3, mat: mask.red, size: 0.8, top: (g) => { qfn(g, 9.6, -6.35, 5, 7, ['A4988']); heatsink(g, 5.4, -10.4, 1, 8.4, 8.2, 6, 5, 'y', 'blue'); g.cyl(16.2, -6.35, 0, 1.6, 1.2, 'steel', { hatch: false, w: 0.9 }); g.line([g.p(15.2, -6.35, 1.2), g.p(17.2, -6.35, 1.2)], { stroke: 'ink', w: 1.4 }); chip(g, 2.4, -6, 'y', 'r', { text: 'R10' }); } }),
    wish: 'GND - - - * * D D GND V - - - - * *', weave: 'a4988',
    reads: ({ s }) => [[L('Suhu driver', 'Driver temperature'), `${Math.round(s.temp)} °C`]],
    sample: ({ pin, n, t }) => { const [a, b] = [pin('STEP'), pin('DIR')]; if (!a) return null; const [S, D] = [n('STEP'), n('DIR')]; return { top: [def(S, a), ...(b ? [def(D, b)] : [])], setup: [`pinMode(${S}, OUTPUT);`, ...(b ? [`pinMode(${D}, OUTPUT);`] : [])], out: (on) => [...(b ? [`digitalWrite(${D}, ${on ? 'HIGH' : 'millis() / 3000 % 2'});   // ${t('arah putaran', 'which way it turns')}`] : []), `for (int i = 0; i < 8${on ? ` && (${on})` : ''}; i++) {   // ${t('delapan langkah kecil', 'eight small steps')}`, `  digitalWrite(${S}, HIGH);`, '  delayMicroseconds(800);', `  digitalWrite(${S}, LOW);`, '  delayMicroseconds(800);', '}'] }; },
  },
  {
    kind: { ...kind('tb6612', 'move', L('Driver motor TB6612', 'TB6612 motor driver'), 'wide', 'PWMA AIN2 AIN1 STBY BIN1 BIN2 PWMB GND GND~2 BO1 BO2 AO2 AO1 GND~3 VCC VM', L('Pengemudi dua motor yang kecil dan dingin', 'A small, cool driver for two motors'), L('Tugasnya sama dengan L298N, tetapi hampir tidak memakan tegangan sehingga motornya lebih bertenaga. STBY harus HIGH supaya mau bekerja.', 'It does the job of an L298N but wastes almost no voltage, so the motors get more punch. STBY has to be HIGH before it does anything.'), [], 'tb6612 tb6612fng driver motor dc dua two robot h bridge'), rows: ['d', 'h'] as const },
    most: 6.2,
    build: (c) => { const { R, leg, gate, over } = c; R('', leg('VCC'), leg('GND'), 3000); for (const x of ['A', 'B']) for (const l of [`${x}IN1`, `${x}IN2`, `PWM${x}`]) R(`d${l}`, leg(l), leg('GND'), 2e5); if (over('VM') < 2.4 || !gate('STBY')) return; for (const x of ['A', 'B']) { const [one, two] = bridge(gate(`${x}IN1`), gate(`${x}IN2`), gate(`PWM${x}`)); half(c, `${x}1`, `${x}O1`, 'VM', one, 0.25); half(c, `${x}2`, `${x}O2`, 'VM', two, 0.25); } },
    think: ({ at, latch }) => { const v = at('VCC'); for (const l of ['STBY', 'PWMA', 'AIN1', 'AIN2', 'PWMB', 'BIN1', 'BIN2']) latch(l, v > 2.5 && at(l) > v * 0.6); },
    age: ({ over, was, watts, heat, fail }) => { const all = ['A1', 'A2', 'B1', 'B2']; if (over('VM') > 16) fail('volts'); heat(90, all.reduce((t, k) => t + watts(k), 0), 5, 150, 'heat', Math.max(...all.map((k) => Math.abs(was(k))))); },
    draw: (_, s) => stick('tb6612', s, { n: 8, gap: 15.24, over: [1.3, 1.3], edge: 2.5, mat: mask.red, size: 0.72, top: (g) => { qfn(g, 8.9, -7.62, 6, 7, ['TB', '6612']); g.cyl(2.6, -7.62, 0, 1.9, 2, 'steel', { w: 0.9 }); chip(g, 15.4, -7.6, 'y', 'c'); } }),
    wish: 'P D D V D D P GND - - - - - - V *', weave: 'tb6612',
    sample: ({ pin, n, t }) => {
      const side = (x: string) => { const g = [`${x}IN1`, `${x}IN2`, `PWM${x}`].map((l) => pin(l)); return g.every(Boolean) ? { g: g as string[], N: g.map((_, i) => n(`${x === 'A' ? 'LEFT' : 'RIGHT'}_${['1', '2', 'PWM'][i]}`)) } : null; }, list = ['A', 'B'].flatMap((x) => side(x) ?? []), v = n('go');
      if (!list.length) return null;
      return { top: list.flatMap(({ g, N }) => N.map((x, i) => def(x, g[i]))), setup: list.flatMap(({ N }) => N.map((x) => `pinMode(${x}, OUTPUT);`)), out: (on) => [go(t, v, on), ...list.flatMap(({ N }) => [`digitalWrite(${N[0]}, ${v} > 0);`, `digitalWrite(${N[1]}, ${v} < 0);`, `analogWrite(${N[2]}, 200);`])] };
    },
  },
  {
    kind: kind('l293d', 'move', L('Chip driver motor L293D', 'L293D motor driver chip'), 'dip', 'EN12 1A 1Y GND GND~2 2Y 2A VS EN34 3A 3Y GND~3 GND~4 4Y 4A VCC', L('Driver dua motor dalam satu chip', 'A driver for two motors in one chip'), L('Sanggup 600 mA untuk setiap motor dan dioda pelindungnya sudah ada di dalam. VS untuk motor, sedangkan VCC di kaki 16 harus diberi 5 V.', 'It handles 600 mA per motor and has the protection diodes inside. VS feeds the motors, while VCC on leg 16 needs 5 V.'), [], 'l293d driver motor chip ic dip16 h bridge jembatan'),
    legged: true, most: 38,
    build: ({ R, D, leg, inner, gate, over }) => { R('', leg('VCC'), leg('GND'), 200); if (over('VCC') < 4.2 || over('VS') < 4) return; for (const i of [1, 2, 3, 4]) if (gate(i < 3 ? 'EN12' : 'EN34')) { const on = gate(`${i}A`), m = inner(String(i)); D(`q${i}`, on ? leg('VS') : leg(`${i}Y`), m, DROP); R(`o${i}`, m, on ? leg(`${i}Y`) : leg('GND'), 0.3); } },
    think: ({ at, latch }) => { for (const l of ['EN12', 'EN34', '1A', '2A', '3A', '4A']) latch(l, at(l) > 2.2); },
    age: ({ watts, was, heat }) => { const all = [1, 2, 3, 4]; heat(52, all.reduce((t, i) => t + watts(`q${i}`) + watts(`o${i}`), 0), 7, 160, 'heat', Math.max(...all.map((i) => Math.abs(was(`q${i}`))))); },
    draw: () => chipShape(16, 'L293D'),
    wish: 'V D - GND - - D * V D - - - - D 5V', weave: 'l293d',
    sample: ({ pin, n, t }) => { const list = [['1A', '2A'], ['3A', '4A']].map((q) => q.map((l) => pin(l))).filter((q) => q.every(Boolean)) as string[][]; if (!list.length) return null; const N = list.map((_, i) => [n(i ? 'RIGHT_A' : 'LEFT_A'), n(i ? 'RIGHT_B' : 'LEFT_B')]), v = n('go'); return { top: list.flatMap((q, i) => q.map((g, k) => def(N[i][k], g))), setup: N.flat().map((x) => `pinMode(${x}, OUTPUT);`), out: (on) => [go(t, v, on), ...N.flatMap(([a, b]) => [`digitalWrite(${a}, ${v} > 0);`, `digitalWrite(${b}, ${v} < 0);`])] }; },
  },
  {
    kind: kind('pca', 'move', L('Pengatur 16 servo PCA9685', 'PCA9685 servo board'), 'table', `GND OE SCL SDA VCC V+ ${Array.from({ length: 16 }, (_, i) => `P${i}`).join(' ')} V+~2 GND~2`, L('Menggerakkan 16 servo hanya dengan dua kabel', 'Runs 16 servos over just two wires'), L('Semua servo diatur lewat I2C, jadi pin papanmu tetap kosong. Beri V+ sumber 5 V tersendiri kalau servonya banyak.', 'All servos are set over I2C, so the pins of your board stay free. Give V+ a 5 V supply of its own when you run many of them.'), [], 'pca9685 servo driver 16 channel pwm i2c lengan robot arm hexapod'),
    most: 6.2, roomy: true,
    build: (c) => { const { R, drive, leg, supply, hw } = c, vcc = leg('VCC'); R('', vcc, leg('GND'), 500); R('a', vcc, leg('SCL'), 1e4); R('b', vcc, leg('SDA'), 1e4); if (supply > 2.3 && c.talks()) for (let i = 0; i < 16; i++) { const d = Number(hw.out[`pca${i}`] ?? 0); if (d > 0) drive(`c${i}`, supply * d, leg('GND'), leg(`P${i}`), 220); } },
    signals: ({ bus }) => bus(0x40, 2.3),
    draw: () => ({
      foot: [-3.4, 0, 62.5, 26], tall: 14,
      grips: [...[0, 1, 2, 3, 4, 5].map((i): Grip => ({ at: [-2.6, 5.6 + i * P, 5.2], dir: [-1, 0, 0] })), ...Array.from({ length: 16 }, (_, i): Grip => ({ at: [7 + i * P + (i >> 2) * 3, 16.2, 12.1], dir: UP })), { at: [58.6, 18.74, 12.1], dir: UP }, { at: [58.6, 21.28, 12.1], dir: UP }],
      draw: (g) => {
        for (const [x, y] of [[3, 3], [59.5, 3], [3, 23], [59.5, 23]] as const) g.cyl(x, y, 0, 1.6, 2, 'white', { hatch: false, w: 0.9 });
        g.lift(2, () => { g.box(0, 0, 0, 62.5, 25.4, 1.6, mask.blue, { hatch: 0, w: 1.4 }); g.fresh(0.02); g.lift(1.6, () => { g.box(1.4, 4.3, 0, 2.6, 15.3, 2.5, 'black', { hatch: 0, w: 1 }); for (let i = 0; i < 6; i++) g.box(-3.4, 5.3 + i * P, 1.3, 6, 0.64, 0.64, 'gold', { hatch: 0, w: 0.6 }); for (let k = 0; k < 4; k++) pins(g, 7 + k * (4 * P + 3), 16.2, 4, 'x', { rows: 3, h: 8.5 }); pins(g, 58.6, 18.74, 2, 'y', { h: 8.5 }); terminal(g, 26, 0.6, 2, 'x', { mat: 'blue' }); qfn(g, 14, 7.4, 4.6, 7, ['PCA', '9685']); chip(g, 45, 7, 'x', 'led'); }); ['GND', 'OE', 'SCL', 'SDA', 'VCC', 'V+'].forEach((t, i) => g.text(4.6, 6 + i * P, 1.6, t, 1.1, { fill: 'laser', anchor: 'start' })); for (let i = 0; i < 16; i += 5) g.text(7 + i * P + (i >> 2) * 3, 14.2, 1.6, String(i), 1.3, { fill: 'laser' }); g.text(58.6, 16.2, 1.6, 'V+ G', 1.1, { fill: 'laser' }); });
      },
      lamps: [{ at: [45, 7, 4.3], r: 1.3, hex: '#ff4a36', of: 'power' }],
    }),
    wish: `GND - SCL SDA V 5V${' -'.repeat(18)}`,
    sample: (a) => { if (!i2c(a)) return null; const { n, t, trace, p } = a, o = n('arm16'), used = Array.from({ length: 16 }, (_, c) => c).filter((c) => trace.on(trace.leg(p, `P${c}`)).some((q) => q.p !== p)), first = used[0] ?? 0, [v] = [n('pose')]; return { inc: ['#include <Wire.h>', '#include <Adafruit_PWMServoDriver.h>'], top: [`Adafruit_PWMServoDriver ${o};`], setup: [`${o}.begin();`, `${o}.setPWMFreq(50);   // ${t('servo minta 50 pulsa per detik', 'servos want 50 pulses a second')}`], out: (on, level) => [`int ${v} = ${level ? `map(${level}, 0, 100, 500, 2400)` : on ? `(${on}) ? 2400 : 500` : '1450 + 900 * sin(millis() / 700.0)'};`, ...(used.length > 1 ? used.slice(0, 6) : [first]).map((c) => `${o}.writeMicroseconds(${c}, ${v});`)] }; },
  },
];
