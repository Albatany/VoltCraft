import { range } from '../../curriculum/common';
import { L, type L10n } from '../../i18n/types';
import { P, soic, terminal } from '../../render/parts';
import { compare, duo, FRONT, level, mask, reach, smd, twoLegs, upright } from '../forms';
import { kind, trim } from '../kinds';
import { around, breakout, facing, i2c, much, onBus, rad } from './kit';
import type { PartDef } from './types';

/** NTC of 10 kΩ at 25 °C with B = 3950. */
export const ntc = (c: number) => 1e4 * Math.exp(3950 * (1 / (c + 273.15) - 1 / 298.15));
/** The gas sensors of the MQ family differ in what their skin reacts to. The board around them is the same. */
const mq = (id: string, no: string, heater: number, name: L10n, plain: L10n, text: L10n, gas: L10n, find: string, v: string, why: [string, string]): PartDef => ({
  kind: kind(id, 'climate', name, 'row', 'VCC GND DO AO', plain, text, [range('ppm', gas, 0, 100, 1, '%', 5), trim], find),
  most: 6.8, build: ({ R, share, flag, leg, num, s }) => { R('', leg('VCC'), leg('GND'), heater); share(0.06 + (0.86 * num('ppm', 5)) / 100, leg('VCC'), leg('GND'), leg('AO')); flag(!s.on, leg('VCC'), leg('GND'), leg('DO')); },
  age: ({ s, supply, num }) => { s.on = supply > 4 && num('ppm', 5) > num('trim', 50); },
  draw: (_, s) => upright(id, s, { w: 20, h: 32, mat: mask.blue, deep: 17, front: (g, f) => { compare(g, f, f.z + 4); g.rod(f.x + 10, 0.8, f.z + 22, 3, 9, 'y', 'white'); g.rod(f.x + 10, 3.8, f.z + 22, 10, 8, 'y', 'steel'); g.tip(f.x + 10, 13.8, f.z + 22, () => { for (let i = -5; i <= 5; i += 2.5) { const w = Math.sqrt(49 - i * i); g.line([g.p(-w, i, 0.05), g.p(w, i, 0.05)], { stroke: 'steel.e', w: 0.8 }); g.line([g.p(i, -w, 0.05), g.p(i, w, 0.05)], { stroke: 'steel.e', w: 0.8 }); } }); g.text(f.x + 4, 0.8, f.z + 30, no, 1.6, { fill: 'laser', face: 'f', weight: 700 }); }, lamps: (f) => duo(f.x + 3.2, f.z + 12.8) }),
  wish: '5V GND - ~A', world: ['ppm'],
  sample: much('AO', no.replace('-', ''), v, { res: true, read: ({ full, chip }, N) => `constrain(map(analogRead(${N}), ${Math.round(full * (chip.top < 5 ? 0.05 : 0.06))}, ${Math.round(full * (chip.top < 5 ? 0.8 : 0.92))}, 0, 100), 0, 100)`, on: '> 40', why }),
});

export const CLIMATE_PARTS: readonly PartDef[] = [
  {
    kind: kind('dht11', 'climate', L('Suhu dan lembap DHT11', 'DHT11 temperature and humidity'), 'row', 'VCC DATA GND', L('Versi biru yang lebih murah dari DHT22', 'The cheaper blue sibling of the DHT22'), L('Mengukur 0 sampai 50 °C dengan selisih sampai 2 derajat, sekali setiap detik. Di kode, tulis jenisnya DHT11 karena cara bacanya berbeda dari DHT22.', 'Measures 0 to 50 °C within 2 degrees, once a second. Name the type DHT11 in your code, because it is read differently from a DHT22.'), [range('temp', L('Suhu', 'Temperature'), 0, 50, 1, '°C', 29), range('hum', L('Kelembapan', 'Humidity'), 20, 80, 1, '%', 70)], 'dht11 suhu temperature humidity kelembapan cuaca weather murah'),
    most: 6.2, build: ({ R, leg }) => { R('', leg('VCC'), leg('GND'), 2000); R('p', leg('VCC'), leg('DATA'), 1e4); },
    draw: (_, s) => upright('dht11', s, { w: 13, h: 27, mat: mask.black, deep: 7, front: (g, f) => { g.box(f.x + 0.4, 0.8, f.z + 8, 12.2, 5.5, 15.6, 'blue', { hatch: 7 }); for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) { const a = f.x + 1.7 + c * 2.5, b = f.z + 10 + r * 3; g.poly([g.p(a, 6.3, b), g.p(a + 1.7, 6.3, b), g.p(a + 1.7, 6.3, b + 1.6), g.p(a, 6.3, b + 1.6)], { fill: 'black.l' }); } g.text(f.x + 6.5, 0.8, f.z + 24.6, 'DHT11', 1.6, { fill: 'laser', face: 'f', weight: 700 }); smd(g, f.x + 10.4, f.z + 5, 2, 1.2, 'black'); } }),
    wish: 'V D GND', world: ['temp', 'hum'],
    sample: ({ pin, n, t }) => { const g = pin('DATA'); if (!g) return null; const [N, o, a, b, at] = [n('DHTPIN'), n('dht'), n('temperature'), n('humidity'), n('dhtAt')]; return { inc: ['#include <DHT.h>'], top: [`const int ${N} = ${g};`, `DHT ${o}(${N}, DHT11);`], vars: [`float ${a} = 25;`, `float ${b} = 50;`, `unsigned long ${at} = 0;`], setup: [`${o}.begin();`], read: [`if (millis() - ${at} >= 1000) {   // ${t('DHT11 punya angka baru tiap detik', 'a DHT11 has a new number every second')}`, `  ${at} = millis();`, `  float t = ${o}.readTemperature();`, `  float h = ${o}.readHumidity();`, `  if (!isnan(t)) ${a} = t;`, `  if (!isnan(h)) ${b} = h;`, '}'], show: [[a, a], [b, b]], on: `${a} > 30`, why: ['suhunya di atas 30 °C', 'it is above 30 °C'] }; },
  },
  {
    kind: { ...kind('ntc', 'climate', L('Termistor NTC 10 kΩ', '10 kΩ NTC thermistor'), 'free', '1 2', L('Butiran kecil yang peka panas', 'A tiny bead that feels heat'), L('Hambatannya 10 kΩ di 25 °C dan turun saat panas. Ada di dalam baterai laptop, printer 3D, dan penanak nasi.', 'It measures 10 kΩ at 25 °C and drops as it warms up. You find it in laptop batteries, 3D printers and rice cookers.'), [range('temp', L('Suhu', 'Temperature'), -20, 120, 1, '°C', 28)], 'ntc termistor thermistor suhu temperature 10k 3950 printer 3d'), span: 2 },
    legged: true, build: ({ R, n, num }) => R('', n[0], n[1], ntc(num('temp', 25))), age: ({ heat, watts, was }) => heat(400, watts(), 2, 180, 'heat', Math.abs(was())),
    draw: (_, s) => twoLegs(s.span, 2.2, 8, (g) => { const x = s.span / 2; reach(g, s.span, x - 0.7, x + 0.7, 5); g.cyl(x, 0, 4.4, 1.7, 1.2, 'black', { dome: true, hatch: false, w: 1.1 }); }),
    wish: 'V A', weave: 'ldr', world: ['temp'],
    sample: much('2', 'NTC', 'temperature', { ty: 'float', read: ({ full }, N) => `1 / (log(${full}.0 / analogRead(${N}) - 1) / 3950 + 1 / 298.15) - 273.15`, note: ['hambatan diubah menjadi derajat', 'from resistance to degrees'], on: '> 30', why: ['suhunya di atas 30 °C', 'it is above 30 °C'] }),
  },
  {
    kind: kind('mlx', 'climate', L('Termometer inframerah GY-906', 'GY-906 infrared thermometer'), 'row', 'VCC~VIN GND SCL SDA', L('Mengukur suhu tanpa menyentuh', 'Takes a temperature without touching'), L('Berisi MLX90614 yang membaca panas dari jauh, seperti termometer dahi. Makin jauh bendanya, makin luas daerah yang ikut terbaca.', 'Holds an MLX90614 that reads heat from a distance, like a forehead thermometer. The further away you hold it, the wider the area it takes in.'), [range('obj', L('Suhu benda', 'Object temperature'), -20, 300, 1, '°C', 36), range('room', L('Suhu ruangan', 'Room temperature'), 0, 50, 1, '°C', 28)], 'mlx90614 gy-906 termometer thermometer inframerah infrared dahi tanpa sentuh contactless'),
    most: 6, build: onBus(2200), signals: ({ bus, inputs, num }) => { bus(0x5a, 2.5); inputs.irObj = num('obj', 36); inputs.irAmb = num('room', 28); },
    draw: (_, s) => breakout('mlx', s, { w: 11.4, d: 17, mat: mask.purple, name: 'GY-906', tall: 5, more: (g, t, x, y) => { g.cyl(x, y, t.z, 4.6, 0.8, 'steel', { hatch: false, w: 1 }); g.cyl(x, y, t.z + 0.8, 4.1, 3.4, 'steel', { w: 1.2 }); g.disc(x, y, t.z + 4.2, 1.7, { fill: 'black.r', stroke: 'ink', w: 0.9 }); } }),
    wish: 'V GND SCL SDA', world: ['obj'],
    sample: (a) => { if (!i2c(a)) return null; const [o, v] = [a.n('mlx'), a.n('object')]; return { inc: ['#include <Wire.h>', '#include <Adafruit_MLX90614.h>'], top: [`Adafruit_MLX90614 ${o};`], vars: [`float ${v} = 0;`], setup: [`${o}.begin();`], read: [`${v} = ${o}.readObjectTempC();`], show: [[v, v]], on: `${v} > 37.5`, why: ['bendanya lebih panas dari 37,5 °C', 'the object is hotter than 37.5 °C'] }; },
  },
  {
    kind: kind('ktype', 'climate', L('Termokopel MAX6675', 'MAX6675 thermocouple'), 'row', 'GND VCC SCK CS SO', L('Termometer untuk oven dan api', 'A thermometer for ovens and flames'), L('Ujung kawatnya tahan sampai ratusan derajat, dan chip MAX6675 mengubah tegangannya yang sangat kecil menjadi angka 0 sampai 1024 °C', 'The tip of its wire takes hundreds of degrees, and the MAX6675 chip turns its tiny voltage into a number from 0 to 1024 °C'), [range('heat', L('Suhu ujung kawat', 'Temperature at the tip'), 0, 1000, 5, '°C', 180)], 'max6675 termokopel thermocouple tipe k oven tungku api kiln furnace suhu tinggi'),
    most: 6.2, build: ({ R, leg }) => R('', leg('VCC'), leg('GND'), 3300),
    signals: ({ on, supply, inputs, num }) => { const g = ['SCK', 'CS', 'SO'].map(on); if (supply > 2.8 && g.every((x) => x !== null)) inputs[`ktc${g.join('.')}`] = num('heat', 180); },
    draw: (_, s) => around(level('ktype', s, { w: 15.4, d: 28, mat: mask.blue, tall: 10, top: (g, t) => { const x = t.x + 7.7; g.lift(t.z, () => { soic(g, x, t.y + 9.6, 8, 1.27, 4.9, 3.9, '6675', { size: 1 }); terminal(g, x - 5.08, t.y + 19, 2, 'x', { mat: 'blue', flip: true }); }); g.wire([[x - 2.5, t.y + 27, t.z + 3], [x - 2.5, t.y + 31, t.z + 2], [x + 4, t.y + 34.4, 2]], 5, 'red.t'); g.wire([[x + 2.5, t.y + 27, t.z + 3], [x + 2.5, t.y + 30, t.z + 2], [x + 5, t.y + 32.8, 2]], 5, 'white.t'); g.rod(x + 4, t.y + 33.6, 2, 18, 1.4, 'x', 'steel'); g.rod(x + 22, t.y + 33.6, 2, 3, 0.7, 'x', 'steel', { w: 0.9 }); g.text(x, t.y + 15.4, t.z, 'MAX6675', 1.3, { fill: 'laser', weight: 700 }); } }), 0, 0, 18, 8),
    wish: 'GND V D D D', world: ['heat'],
    sample: ({ pin, n, t }) => { const [k, c, o] = [pin('SCK'), pin('CS'), pin('SO')]; if (!k || !c || !o) return null; const [N, v, at] = [n('oven'), n('heat'), n('heatAt')]; return { inc: ['#include <max6675.h>'], top: [`MAX6675 ${N}(${k}, ${c}, ${o});   // SCK, CS, SO`], vars: [`float ${v} = 0;`, `unsigned long ${at} = 0;`], read: [`if (millis() - ${at} >= 250) {   // ${t('chipnya butuh 0,22 detik untuk satu bacaan', 'the chip needs 0.22 seconds for each reading')}`, `  ${at} = millis();`, `  ${v} = ${N}.readCelsius();`, '}'], show: [[v, v]], on: `${v} > 200`, why: ['ujungnya lebih panas dari 200 °C', 'the tip is hotter than 200 °C'] }; },
  },
  mq('mq135', 'MQ-135', 30, L('Sensor kualitas udara MQ-135', 'MQ-135 air quality sensor'), L('Mencium udara yang kotor', 'Smells stale and dirty air'), L('Bereaksi pada amonia, uap benzena, dan asap. Angkanya menunjukkan udara membaik atau memburuk, bukan kadar pasti dari satu gas.', 'Reacts to ammonia, benzene vapour and smoke. Its number tells you whether the air gets better or worse, not the exact amount of one gas.'), L('Udara kotor', 'Dirty air'), 'mq-135 kualitas udara air quality polusi amonia benzena asap', 'dirt', ['udaranya kotor', 'the air is dirty']),
  mq('mq3', 'MQ-3', 33, L('Sensor alkohol MQ-3', 'MQ-3 alcohol sensor'), L('Mencium uap alkohol dari napas', 'Smells alcohol on someone\'s breath'), L('Dipakai untuk membuat alat uji napas sederhana. Hasilnya hanya perkiraan, jadi jangan dipakai untuk memutuskan siapa yang boleh menyetir.', 'Used to build a simple breath tester. It only gives a rough idea, so never let it decide who may drive.'), L('Uap alkohol', 'Alcohol vapour'), 'mq-3 alkohol alcohol napas breath etanol ethanol', 'alcohol', ['ada uap alkohol', 'there is alcohol vapour']),
  {
    kind: kind('flow', 'climate', L('Sensor aliran air YF-S201', 'YF-S201 water flow sensor'), 'table', 'VCC GND OUT', L('Menghitung air yang lewat di pipa', 'Counts the water running through a pipe'), L('Kincir kecil di dalamnya berputar terdorong air. Setiap liter menghasilkan sekitar 450 pulsa, jadi kamu bisa menghitung berapa liter yang sudah terpakai.', 'A little wheel inside is pushed around by the water. Every litre gives about 450 pulses, so you can add up how much was used.'), [range('litres', L('Aliran air', 'Water flow'), 0, 30, 0.5, 'L/min', 6)], 'yf-s201 flow meter aliran air water pipa debit liter'),
    most: 20, build: ({ R, flag, leg }) => { R('', leg('VCC'), leg('GND'), 333); flag(true, leg('VCC'), leg('GND'), leg('OUT')); },
    age: ({ s, supply, num, dt }) => { s.on = supply > 4.2; s.rpm = num('litres', 6) * 20; s.angle += s.rpm * 6 * dt; },
    signals: ({ on, s, inputs, num }) => { const g = on('OUT'); if (g !== null && s.on) inputs[`hz${g}`] = 7.5 * num('litres', 6); },
    draw: () => ({
      foot: [-34, -46, 39, 6], tall: 24, grips: [0, 1, 2].map((i) => ({ at: [i * P, 5, 2.8] as const, dir: FRONT })),
      draw: (g) => {
        g.box(-1.4, -6, 0.4, 7.9, 8, 5, 'black', { hatch: 5 });
        (['red.t', 'black.l', 'yellow.t'] as const).forEach((c, i) => { g.wire([[2.5 + (i - 1) * 1.6, -10, 8], [2.5 + (i - 1) * 2, -8, 5], [i * P, -5.6, 3]], 5, c); g.box(i * P - 0.32, 2, 2.4, 0.64, 3.4, 0.64, 'gold', { hatch: 0, w: 0.6 }); });
        g.rod(-30, -26, 10.4, 65, 8.8, 'x', 'black'); g.rod(-34, -26, 10.4, 9, 10.2, 'x', 'black', { w: 1.2 }); g.rod(30, -26, 10.4, 9, 10.2, 'x', 'black', { w: 1.2 });
        g.cyl(2.5, -26, 0, 17, 20, 'black', {}); for (let i = 0; i < 4; i++) { const a = 0.8 + i * 1.5708; g.cyl(2.5 + Math.cos(a) * 14, -26 + Math.sin(a) * 14, 20, 1.5, 0.6, 'steel', { hatch: false, w: 0.8 }); }
        g.fresh(); g.disc(2.5, -26, 20, 10.4, { fill: 'blue.l', stroke: 'ink', w: 1.3 }, 26); g.text(2.5, -9.6, 14, 'YF-S201', 4, { fill: 'laser', face: 'f', weight: 700 });
      },
    }),
    poseKey: (_v, q) => facing(q.angle, 15),
    pose: (g, _v, _s, q) => g.within(2.5, -26, 20.1, rad(Math.round(q.angle / 15) * 15), () => { for (let i = 0; i < 6; i++) { const t = (i / 6) * 6.2832, at = (r: number, d: number) => g.p(Math.cos(t + d) * r, Math.sin(t + d) * r, 0.05); g.poly([at(1.6, -0.5), at(9.4, -0.1), at(9.4, 0.12), at(1.6, 0.5)], { fill: i ? 'white.t' : 'orange.t', stroke: 'ink', w: 0.8 }); } g.disc(0, 0, 0.06, 2, { fill: 'steel.t', stroke: 'ink', w: 0.8 }); }),
    wish: '5V GND D', world: ['litres'],
    sample: ({ pin, n, t }) => { const g = pin('OUT'); if (!g) return null; const [N, v, h] = [n('FLOW'), n('flow'), n('pulse')]; return { top: [`const int ${N} = ${g};`], vars: [`float ${v} = 0;`], setup: [`pinMode(${N}, INPUT_PULLUP);`], read: [`unsigned long ${h} = pulseIn(${N}, HIGH, 200000);`, `${v} = ${h} > 0 ? 66667.0 / ${h} : 0;   // ${t('liter per menit, 7,5 pulsa per detik untuk setiap liternya', 'litres a minute, 7.5 pulses a second for each of them')}`], show: [[v, v]], on: `${v} > 10`, why: ['airnya mengalir lebih dari 10 liter per menit', 'more than 10 litres a minute run through'] }; },
  },
];
