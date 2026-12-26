import { pick, range, toggle } from '../../curriculum/common';
import { L } from '../../i18n/types';
import { chip, soic } from '../../render/parts';
import { duo, holesUp, level, mask, smd, upright } from '../forms';
import { kind } from '../kinds';
import { breakout, facing, i2c, idle, middle, much, onBus, rad, yes } from './kit';
import { serialOf } from './talk';
import type { PartDef } from './types';

/** Output of a GP2Y0A21 in volts. It climbs until about 7 cm and falls off beyond, so anything closer reads as if it were further away. */
export const sharp = (cm: number) => (cm < 7 ? (3.1 * cm) / 7 : (27.728 / cm) ** (1 / 1.2045));
/** Where a GPS receiver can be put down. */
export const PLACES: Readonly<Record<string, { name: string; at: readonly [number, number] }>> = {
  jambi: { name: 'Jambi', at: [-1.6117, 103.5206] }, jakarta: { name: 'Jakarta', at: [-6.1754, 106.8272] }, bandung: { name: 'Bandung', at: [-6.9025, 107.6188] }, jogja: { name: 'Yogyakarta', at: [-7.7828, 110.3671] },
};
const SLOTS = 20;

export const SENSE_PARTS: readonly PartDef[] = [
  {
    kind: kind('tof', 'sense', L('Sensor jarak laser VL53L0X', 'VL53L0X laser distance sensor'), 'row', 'VCC~VIN GND SCL SDA X1~GPIO X2~XSHUT', L('Mengukur jarak dengan cahaya yang tidak terlihat', 'Measures distance with invisible light'), L('Menghitung waktu tempuh cahaya sampai 2 meter. Lebih teliti daripada sensor suara dan tidak terganggu benda miring.', 'Times how long light takes, up to 2 metres. It is finer than a sound sensor and does not mind tilted surfaces.'), [range('dist', L('Jarak benda', 'Distance'), 3, 220, 1, 'cm', 40)], 'vl53l0x tof laser lidar jarak distance time of flight i2c'),
    most: 6, build: onBus(250), signals: ({ bus, inputs, num }) => { bus(0x29, 2.5); inputs.tof = num('dist', 40) * 10; },
    draw: (_, s) => breakout('tof', s, { w: 25, d: 11.5, mat: mask.black, name: 'VL53L0X', more: (g, t, x, y) => { g.box(x - 2.3, y - 1.3, t.z, 4.6, 2.6, 1.1, 'black', { hatch: 0, w: 1 }); for (const q of [-1.3, 1.1]) g.disc(x + q, y, t.z + 1.1, 0.5, { fill: 'glass.t', stroke: 'ink', w: 0.6 }, 10); chip(g, t.x + 5, y, 'y', 'c', { z: t.z }); chip(g, t.x + 20, y, 'y', 'r', { z: t.z }); } }),
    wish: 'V GND SCL SDA - -', world: ['dist'],
    sample: (a) => { if (!i2c(a)) return null; const [o, v] = [a.n('tof'), a.n('distance')]; return { inc: ['#include <Wire.h>', '#include <VL53L0X.h>'], top: [`VL53L0X ${o};`], vars: [`float ${v} = 0;`], setup: ['Wire.begin();', `${o}.setTimeout(500);`, `${o}.init();`, `${o}.startContinuous();`], read: [`${v} = ${o}.readRangeContinuousMillimeters() / 10.0;   // cm`], show: [[v, v]], on: `${v} < 20`, why: ['ada benda lebih dekat dari 20 cm', 'something is closer than 20 cm'] }; },
  },
  {
    kind: kind('sharp', 'sense', L('Sensor jarak Sharp GP2Y0A21', 'Sharp GP2Y0A21 distance sensor'), 'row', 'AO~Vo GND VCC', L('Mengukur jarak 10 sampai 80 cm', 'Measures distances from 10 to 80 cm'), L('Makin dekat bendanya, makin tinggi tegangannya. Di bawah 10 cm angkanya berbalik turun, jadi pasang agak masuk ke dalam badan robot.', 'The closer the object, the higher its voltage. Below 10 cm the reading turns back down, so mount it a little inside the body of your robot.'), [range('dist', L('Jarak benda', 'Distance'), 3, 90, 1, 'cm', 40)], 'sharp gp2y0a21 inframerah infrared jarak distance analog'),
    most: 7, build: ({ R, drive, leg, supply, num }) => { R('', leg('VCC'), leg('GND'), 167); drive('o', supply > 4 ? sharp(num('dist', 40)) : 0, leg('GND'), leg('AO'), 100); },
    draw: (_, s) => upright('sharp', s, { w: 29.5, h: 13, mat: mask.black, deep: 13, front: (g, f) => { g.box(f.x, 0.8, f.z, 29.5, 8, 13, 'black', { hatch: 6 }); for (const [x, r] of [[7, 4.2], [21, 5]] as const) { g.rod(f.x + x, 8.8, f.z + 6.5, 3, r, 'y', 'black', { w: 1.2 }); g.tip(f.x + x, 11.8, f.z + 6.5, () => g.cyl(0, 0, 0, r - 1, 0.3, '#5a2e33', { dome: true, hatch: false, w: 0.9 })); } g.text(f.x + 14, 8.8, f.z + 1.2, '2Y0A21', 1.5, { fill: 'laser', face: 'f' }); } }),
    wish: 'A GND 5V', world: ['dist'],
    sample: much('AO', 'SHARP', 'distance', { ty: 'float', read: ({ volts, full }, N) => `27.73 * pow(analogRead(${N}) * ${volts} / ${full}, -1.2045)`, note: ['cm, rumus dari kurva di datasheet', 'cm, fitted to the curve in the datasheet'], on: '< 20', why: ['ada benda lebih dekat dari 20 cm', 'something is closer than 20 cm'] }),
  },
  {
    kind: kind('radar', 'sense', L('Radar gerak RCWL-0516', 'RCWL-0516 motion radar'), 'row', 'X1~3V3 GND OUT VCC~VIN X2~CDS', L('Merasakan gerakan dengan gelombang radio', 'Feels movement with radio waves'), L('Bisa dipasang di balik penutup plastik karena gelombangnya tembus. OUT menjadi HIGH selama 2 detik setiap kali ada yang bergerak.', 'It works from behind a plastic cover because its waves pass through. OUT goes HIGH for 2 seconds whenever something moves.'), [toggle('move', L('Ada yang bergerak', 'Something moves'), false)], 'rcwl-0516 radar microwave gelombang mikro gerak motion doppler'),
    most: 30, build: ({ R, drive, leg, s }) => { R('', leg('VCC'), leg('GND'), 1800); drive('o', s.on ? 3.3 : 0, leg('GND'), leg('OUT'), 1000); },
    age: ({ p, s, supply, dt }) => { s.level = supply < 3.6 ? 0 : p.v.move ? 2 : Math.max(0, s.level - dt); s.on = s.level > 0; },
    draw: (_, s) => level('radar', s, { w: 17.3, d: 35.9, mat: mask.green, tall: 2, top: (g, t) => { const m = t.x + 8.65; g.line(Array.from({ length: 13 }, (_, i) => g.p(m + (i % 2 ? 5.6 : -5.6), t.y + 21 + i * 1.05, t.z)), { stroke: 'pad', w: 3 }); g.lift(t.z, () => { soic(g, m, t.y + 9.6, 16, 1.27, 10, 4, 'RCWL-9196', { size: 0.9 }); chip(g, m - 5.6, t.y + 14.6, 'y', 'c'); chip(g, m + 5.6, t.y + 14.6, 'y', 'r'); g.box(m - 1.5, t.y + 15, 0, 3, 2.6, 1, 'black', { hatch: 0, w: 0.9 }); }); } }),
    wish: '- GND D 5V -', world: ['move'],
    sample: yes('OUT', 'RADAR', 'motion', 'ada yang bergerak', 'something moves'),
  },
  {
    kind: kind('hall', 'sense', L('Sensor magnet KY-003', 'KY-003 magnet sensor'), 'row', 'OUT~S VCC GND', L('Tahu kalau ada magnet di dekatnya', 'Knows when a magnet is near'), L('Berisi sensor Hall A3144 yang tidak punya bagian bergerak. OUT turun ke LOW saat magnet mendekat, jadi bagus untuk menghitung putaran roda.', 'Holds an A3144 Hall sensor with no moving parts. OUT falls to LOW when a magnet comes close, which makes it good for counting wheel turns.'), [toggle('near', L('Magnet didekatkan', 'Magnet close by'), false)], 'hall a3144 ky-003 magnet putaran rpm roda wheel'),
    most: 26, build: ({ R, flag, leg, s }) => { R('', leg('VCC'), leg('GND'), 900); flag(!s.on, leg('VCC'), leg('GND'), leg('OUT')); },
    age: ({ p, s, supply }) => { s.on = supply > 2.8 && p.v.near === true; },
    draw: (_, s) => upright('hall', s, { w: 15, h: 18.5, mat: mask.black, deep: 9, front: (g, f) => { g.box(f.x + 5.2, 0.8, f.z + 11, 4.6, 3, 4, 'black', { hatch: 5 }); g.text(f.x + 7.5, 3.8, f.z + 12.4, '3144', 1.3, { fill: 'laser', face: 'f' }); smd(g, f.x + 3, f.z + 6, 2, 1.2, 'black'); smd(g, f.x + 12, f.z + 6, 2, 1.2, 'black'); }, lamps: (f) => [{ at: [f.x + 12, 1.7, f.z + 9], r: 1.1, hex: '#ff4a36', of: 'signal' }] }),
    poseKey: (v) => (v.near ? 'near' : null),
    pose: (g, _v, s) => { const x = middle('hall'); if (s.table) { g.box(x - 9, -24, 0, 9, 6, 6, 'red', { hatch: 5 }); g.box(x, -24, 0, 9, 6, 6, 'blue', { hatch: 5 }); } else { g.box(x - 9, 9, 10, 9, 6, 6, 'red', { hatch: 5 }); g.box(x, 9, 10, 9, 6, 6, 'blue', { hatch: 5 }); } },
    wish: 'D V GND', world: ['near'],
    sample: yes('OUT', 'HALL', 'magnet', 'ada magnet di dekatnya', 'a magnet is near', 'LOW'),
  },
  {
    kind: kind('slot', 'sense', L('Sensor putaran LM393', 'LM393 speed sensor'), 'row', 'VCC GND DO AO', L('Menghitung seberapa cepat roda berputar', 'Counts how fast a wheel turns'), L('Cahaya menembus piringan berlubang 20, lalu terputus setiap kali jerujinya lewat. Setiap lubang menjadi satu pulsa di DO.', 'Light passes through a disc with 20 slots and is cut off by every spoke. Each slot becomes one pulse on DO.'), [range('rpm', L('Putaran roda', 'Wheel speed'), 0, 300, 5, 'rpm', 60)], 'lm393 speed sensor encoder putaran rpm kecepatan roda wheel optocoupler hc-020k'),
    most: 6.5, build: ({ R, flag, leg }) => { R('', leg('VCC'), leg('GND'), 330); flag(true, leg('VCC'), leg('GND'), leg('DO')); },
    age: ({ s, num, supply, dt }) => { s.on = supply > 2.8; s.rpm = num('rpm', 60); s.angle += s.rpm * 6 * dt; },
    signals: ({ on, s, inputs, num }) => { const g = on('DO'); if (g !== null && s.on) inputs[`hz${g}`] = (num('rpm', 60) / 60) * SLOTS; },
    draw: (_, s) => upright('slot', s, { w: 14, h: 32, mat: mask.blue, deep: 14, front: (g, f) => { g.box(f.x + 2, 0.8, f.z + 20, 3.4, 11, 10, 'black', { hatch: 5 }); g.box(f.x + 8.6, 0.8, f.z + 20, 3.4, 11, 10, 'black', { hatch: 5 }); g.box(f.x + 2, 0.8, f.z + 20, 10, 3, 10, 'black', { hatch: 5 }); smd(g, f.x + 4.6, f.z + 9, 3, 4.4, 'black', 1.3); smd(g, f.x + 10.6, f.z + 9, 1.2, 2, 'brown'); holesUp(g, [[f.x + 7, f.z + 15]], 1.4); }, lamps: (f) => duo(f.x + 5, f.z + 3) }),
    poseKey: (_v, q) => facing(q.angle, 6),
    pose: (g, _v, s, q) => {
      const x = middle('slot'), a = rad(Math.round(q.angle / 6) * 6), C = s.table ? [x, -41, 9.5] : [x, 9, 41], at = (r: number, t: number) => (s.table ? g.p(x, C[1] + Math.cos(t) * r, C[2] + Math.sin(t) * r) : g.p(x, C[1] + Math.cos(t) * r, C[2] + Math.sin(t) * r));
      g.curve(Array.from({ length: 30 }, (_, i) => at(12.5, (i / 30) * 6.2832)), { fill: 'black.l', stroke: 'ink', w: 1.2 });
      for (let i = 0; i < SLOTS; i++) { const t = a + (i / SLOTS) * 6.2832; g.poly([at(7.6, t - 0.07), at(11.6, t - 0.07), at(11.6, t + 0.07), at(7.6, t + 0.07)], { fill: i ? 'white.t' : 'red.t' }); }
      g.curve(Array.from({ length: 12 }, (_, i) => at(2.4, (i / 12) * 6.2832)), { fill: 'yellow.t', stroke: 'ink', w: 1 });
    },
    wish: 'V GND D -', world: ['rpm'],
    sample: ({ pin, n, t }) => { const g = pin('DO'); if (!g) return null; const [N, v, h] = [n('SLOT'), n('rpm'), n('gap')]; return { top: [`const int ${N} = ${g};`], vars: [`float ${v} = 0;`], setup: [`pinMode(${N}, INPUT);`], read: [`unsigned long ${h} = pulseIn(${N}, HIGH, 200000);   // ${t('lama cahaya menembus satu lubang', 'how long light shines through one slot')}`, `${v} = ${h} > 0 ? 1500000.0 / ${h} : 0;   // ${t('satu putaran berisi 20 lubang', 'one turn has 20 slots')}`], show: [[v, v]], on: `${v} > 120`, why: ['rodanya berputar lebih dari 120 rpm', 'the wheel turns faster than 120 rpm'] }; },
  },
  {
    kind: kind('compass', 'sense', L('Kompas digital GY-271', 'GY-271 digital compass'), 'row', 'VCC GND SCL SDA DRDY', L('Tahu robotmu menghadap ke mana', 'Knows which way your robot faces'), L('Membaca medan magnet bumi lewat I2C. Jauhkan dari motor dan speaker, karena magnetnya membuat arahnya meleset.', 'Reads the magnetic field of the earth over I2C. Keep it away from motors and speakers, whose magnets throw it off.'), [range('north', L('Arah hadap', 'Heading'), 0, 359, 1, '°', 90)], 'kompas compass magnetometer qmc5883l hmc5883l gy-271 arah heading utara north'),
    most: 6, build: onBus(5000), signals: ({ bus, inputs, num }) => { bus(0x0d, 2.6); inputs.north = num('north', 90); },
    draw: (_, s) => breakout('compass', s, { w: 14.4, d: 14, mat: mask.blue, name: 'GY-271', ic: ['5883'], size: 3, more: (g, t) => { const [x, y] = [t.x + 2.6, t.y + t.d - 3.6]; g.line([g.p(x, y + 1.6, t.z), g.p(x, y - 1.6, t.z)], { stroke: 'laser', w: 1.4 }); g.line([g.p(x - 0.8, y - 0.7, t.z), g.p(x, y - 1.6, t.z), g.p(x + 0.8, y - 0.7, t.z)], { stroke: 'laser', w: 1.4 }); } }),
    wish: 'V GND SCL SDA -', world: ['north'],
    sample: (a) => { if (!i2c(a)) return null; const [o, v] = [a.n('compass'), a.n('heading')]; return { inc: ['#include <Wire.h>', '#include <QMC5883LCompass.h>'], top: [`QMC5883LCompass ${o};`], vars: [`int ${v} = 0;`], setup: [`${o}.init();`], read: [`${o}.read();`, `${v} = ${o}.getAzimuth();   // ${a.t('0 utara, 90 timur, 180 selatan, 270 barat', '0 north, 90 east, 180 south, 270 west')}`], show: [[v, v]], on: `${v} > 315 || ${v} < 45`, why: ['robotnya menghadap ke utara', 'the robot faces north'] }; },
  },
  {
    kind: kind('gps', 'sense', L('GPS NEO-6M', 'NEO-6M GPS'), 'row', 'VCC RX TX GND', L('Tahu letaknya di permukaan bumi', 'Knows where on earth it is'), L('Mendengarkan satelit lalu mengirim posisinya sebagai teks sekali per detik. Butuh paling sedikit 4 satelit, jadi di dalam rumah sering tidak dapat posisi.', 'Listens to satellites and sends its position as text once a second. It needs at least 4 of them, so indoors it often finds nothing.'), [pick('place', L('Tempat', 'Place'), Object.entries(PLACES).map(([v, q]) => [v, q.name] as const), 'jambi'), range('sats', L('Satelit yang terlihat', 'Satellites in view'), 0, 12, 1, '', 8), range('kmh', L('Kecepatan', 'Speed'), 0, 120, 1, 'km/h', 0)], 'gps neo-6m ublox posisi lokasi location satelit satellite peta map gnss'),
    most: 6, build: idle(110),
    signals: ({ on, supply, inputs, p, num }) => { const g = on('TX'), [lat, lon] = (PLACES[String(p.v.place)] ?? PLACES.jambi).at; if (g !== null && supply > 2.9) { inputs[`gps${g}`] = 1; Object.assign(inputs, { lat, lon, sats: num('sats', 8), kmh: num('kmh', 0), high: 20 }); } },
    lamp: ({ supply, num, hw }) => ({ a: supply > 2.9 && num('sats', 8) >= 4 ? (hw.ms % 1000 < 120 ? 0.9 : 0) : 0 }),
    draw: (_, s) => level('gps', s, { w: 26, d: 56, mat: mask.blue, tall: 8, top: (g, t) => { const x = t.x + 13; g.box(x - 8, t.y + 7, t.z, 16, 12.2, 2.4, 'steel', { hatch: 4 }); g.text(x, t.y + 14, t.z + 2.4, 'NEO-6M', 2.2, { fill: 'ink', weight: 700 }); g.box(t.x + 0.6, t.y + 29, t.z, 25, 25, 1.6, 'black', { hatch: 0, w: 1.1 }); g.box(t.x + 1.1, t.y + 29.5, t.z + 1.6, 24, 24, 4, 'beige', { hatch: 6 }); g.fresh(); g.flat([[t.x + 5, t.y + 33.4], [t.x + 21.2, t.y + 33.4], [t.x + 21.2, t.y + 49.6], [t.x + 5, t.y + 49.6]], t.z + 5.6, { fill: 'steel.t', stroke: 'ink', w: 0.9 }); g.disc(x, t.y + 41.5, t.z + 5.6, 1, { fill: 'gold.t', stroke: 'ink', w: 0.7 }); g.text(x, t.y + 24, t.z, 'GY-GPS6MV2', 1.5, { fill: 'laser' }); }, lamps: (t) => [{ at: [t.x + 3, t.y + 22.6, t.z + 0.6], r: 1.2, hex: '#4a8dff', of: '0' }] }),
    wish: 'V TX RX GND', world: ['sats', 'kmh'],
    sample: (a) => {
      const u = serialOf(a, 'gps'); if (!u) return null;
      const [o, x, y, z] = [a.n('gps'), a.n('lat'), a.n('lng'), a.n('sats')];
      return { inc: [...u.inc, '#include <TinyGPSPlus.h>'], top: [...u.top, `TinyGPSPlus ${o};`], vars: [`float ${x} = 0;`, `float ${y} = 0;`, `int ${z} = 0;`], setup: u.setup, read: [`while (${u.port}.available()) ${o}.encode(${u.port}.read());   // ${a.t('kumpulkan huruf demi huruf', 'gather it letter by letter')}`, `if (${o}.location.isUpdated()) {`, `  ${x} = ${o}.location.lat();`, `  ${y} = ${o}.location.lng();`, '}', `${z} = ${o}.satellites.value();`], show: [[x, `${x}, 5`], [y, `${y}, 5`], [z, z]], on: `${z} >= 4`, why: ['posisinya sudah ketemu', 'it knows where it is'] };
    },
  },
];
