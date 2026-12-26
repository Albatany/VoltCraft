import { pick } from '../../curriculum/common';
import { L, type L10n } from '../../i18n/types';
import { chip, soic } from '../../render/parts';
import { chipShape, level, mask, type Top } from '../forms';
import { kind, type Cat } from '../kinds';
import { breakout, clamp, def, every, i2c, onBus, stick } from './kit';
import { serialOf } from './talk';
import type { PartDef } from './types';

const ohms = 50;
/** A chip across the channel with 0.6 mm legs: everything but its behaviour. */
const dipKind = (id: string, cat: Cat, name: L10n, legs: string, plain: L10n, text: L10n, find: string) => kind(id, cat, name, 'dip', legs, plain, text, [], find);
const gates = (id: string, no: string, word: string, legs: string, plain: L10n, id_: string, en: string, f: (a: boolean, b: boolean) => boolean): PartDef => ({
  kind: dipKind(id, 'logic', L(`Gerbang ${word} (${no})`, `${word} gate (${no})`), legs, plain, L(id_, en), `gerbang logika logic gate ${word.toLowerCase()} ${no.toLowerCase()}`),
  legged: true, most: 7,
  build: ({ R, leg, gate, s }) => { R('', leg('VCC'), leg('GND'), 2e5); if (s.on) for (const k of [1, 2, 3, 4]) R(`y${k}`, gate(String(k)) ? leg('VCC') : leg('GND'), leg(`${k}Y`), 35); },
  think: ({ at, latch, s }) => { const v = at('VCC'); s.on = v > 1.8 && !s.burnt; if (s.on) for (const k of [1, 2, 3, 4]) latch(String(k), f(at(`${k}A`) > v / 2, at(`${k}B`) > v / 2)); },
  draw: () => chipShape(14, no), wish: legs.split(' ').map((l) => (l === 'GND' ? 'GND' : l === 'VCC' ? 'V' : '-')).join(' '),
});
const row = (from: number, n: number, p = 'Q') => Array.from({ length: n }, (_, i) => `${p}${from + i}`);

export const LOGIC_PARTS: readonly PartDef[] = [
  gates('nand', '74HC00', 'NAND', '1A 1B 1Y 2A 2B 2Y GND 3Y 3A 3B 4Y 4A 4B VCC', L('Mati hanya kalau keduanya menyala', 'Off only when both are on'), 'Kebalikan dari gerbang AND. Semua rangkaian digital sebenarnya bisa dibuat hanya dari gerbang ini.', 'The opposite of an AND gate. In fact every digital circuit can be built from this one alone.', (a, b) => !(a && b)),
  gates('nor', '74HC02', 'NOR', '1Y 1A 1B 2Y 2A 2B GND 3A 3B 3Y 4A 4B 4Y VCC', L('Menyala hanya kalau keduanya mati', 'On only when both are off'), 'Kebalikan dari gerbang OR, dan komputer pesawat Apollo dulu dibuat dari gerbang ini. Awas, urutan kakinya berbeda dari chip gerbang lain.', 'The opposite of an OR gate, and the Apollo spacecraft computer was built from these. Mind that its legs are in a different order from the other gate chips.', (a, b) => !(a || b)),
  {
    kind: dipKind('sr595', 'logic', L('Register geser 74HC595', '74HC595 shift register'), 'Q1 Q2 Q3 Q4 Q5 Q6 Q7 GND Q7S MR SH_CP ST_CP OE DS Q0 VCC', L('Menambah 8 keluaran dengan 3 pin saja', 'Adds 8 outputs for only 3 pins'), L('Datanya masuk satu per satu lewat DS, lalu tampil bersamaan saat ST_CP naik. Bisa disambung beruntun lewat Q7S untuk 16, 24, atau lebih banyak lampu.', 'Data walks in one bit at a time through DS and shows up all together when ST_CP rises. Chain more of them through Q7S for 16, 24 or even more lamps.'), '74hc595 shift register register geser tambah output led expander'),
    legged: true, most: 7,
    build: ({ R, leg, hw, p, s }) => { R('', leg('VCC'), leg('GND'), 1e5); if (!s.on) return; const bits = Number(hw.out[`shift:${p.id}`] ?? 0); for (let i = 0; i < 8; i++) R(`q${i}`, (bits >> i) & 1 ? leg('VCC') : leg('GND'), leg(`Q${i}`), ohms); },
    think: ({ at, latch, s }) => { const v = at('VCC'); s.on = v > 1.9 && at('OE') < v / 2 && at('MR') > v / 2 && !s.burnt; latch('on', s.on); },
    age: ({ was, heat, watts }) => { const all = row(0, 8, 'q'); heat(110, all.reduce((t, k) => t + watts(k), 0), 4, 150, 'current', all.reduce((t, k) => t + Math.abs(was(k)), 0)); },
    signals: ({ on, wiring, p, before }) => { const [c, l] = [on('SH_CP'), on('ST_CP')], d = on('DS') ?? before('sr595', 'DS', 'Q7S'); if (c !== null && l !== null && d !== null) (wiring.shift ??= []).push({ id: p.id, data: d, clock: c, latch: l }); },
    draw: () => chipShape(16, '74HC595'), wish: '- - - - - - - GND - V D D GND D - V',
    sample: ({ pin, n, t }) => { const [d, c, l] = [pin('DS'), pin('SH_CP'), pin('ST_CP')]; if (!d || !c || !l) return null; const [D, C, S, v] = [n('DATA'), n('CLOCK'), n('LATCH'), n('lamps')]; return { top: [def(D, d), def(C, c), def(S, l)], setup: [D, C, S].map((x) => `pinMode(${x}, OUTPUT);`), out: (on, level_) => [`byte ${v} = ${level_ ? `(1 << (${level_} * 9 / 101)) - 1` : on ? `(${on}) ? B11111111 : B00000000` : '1 << millis() / 150 % 8'};   // ${t('satu bit untuk setiap lampu', 'one bit for each lamp')}`, `digitalWrite(${S}, LOW);`, `shiftOut(${D}, ${C}, MSBFIRST, ${v});`, `digitalWrite(${S}, HIGH);`] }; },
  },
  {
    kind: dipKind('cd4017', 'logic', L('Pencacah CD4017', 'CD4017 counter'), 'Q5 Q1 Q0 Q2 Q6 Q7 Q3 GND Q8 Q4 Q9 CO CKE CLK RST VCC', L('Menyalakan sepuluh keluaran bergiliran', 'Lights ten outputs one after another'), L('Setiap pulsa di CLK memindahkan nyala ke keluaran berikutnya. Berdua dengan 555, jadilah lampu berjalan tanpa mikrokontroler.', 'Every pulse on CLK moves the light on to the next output. Together with a 555 it makes a running light without any microcontroller.'), 'cd4017 counter pencacah lampu berjalan running light knight rider decade dadu'),
    legged: true, most: 18, moving: true,
    build: ({ R, leg, s, supply }) => { R('', leg('VCC'), leg('GND'), 1e6); if (supply < 2.6) return; for (let i = 0; i < 10; i++) R(`q${i}`, s.level === i ? leg('VCC') : leg('GND'), leg(`Q${i}`), 350); R('co', s.level < 5 ? leg('VCC') : leg('GND'), leg('CO'), 350); },
    think: ({ at, edges, s, latch }) => { const v = at('VCC'), was = s.level, up = edges('CLK', v / 2); if (v < 2.6) s.level = 0; else if (at('RST') > v / 2) s.level = 0; else if (at('CKE') < v / 2 && up) s.level = (s.level + up) % 10; if (s.level !== was) { latch('flip', s.level % 2 === 1); latch('five', s.level >= 5); } },
    draw: () => chipShape(16, 'CD4017'), wish: '- - - - - - - GND - - - - GND D GND V', reads: ({ s }) => [[L('Keluaran yang menyala', 'Output that is on'), `Q${s.level}`]],
    sample: ({ pin, n, t }) => { const g = pin('CLK'); if (!g) return null; const N = n('STEP_CLOCK'); return { top: [def(N, g)], setup: [`pinMode(${N}, OUTPUT);`], out: (on) => [`digitalWrite(${N}, ${on ? `(${on}) && ` : ''}${every(100)});   // ${t('setiap pulsa memindahkan nyala', 'every pulse moves the light on')}`] }; },
  },
  {
    kind: dipKind('dff', 'logic', L('Flip-flop 74HC74', '74HC74 flip-flop'), '1CLR 1D 1CLK 1PRE 1Q 1QN GND 2QN 2Q 2PRE 2CLK 2D 2CLR VCC', L('Mengingat satu bit', 'Remembers a single bit'), L('Nilai di D disimpan ke Q tepat saat CLK naik, lalu diingat sampai pulsa berikutnya. Sambungkan QN ke D, dan satu tombol bisa menyalakan lalu mematikan lampu.', 'It copies D to Q at the moment CLK rises and keeps it until the next pulse. Join QN to D and one button turns a lamp on and off.'), '74hc74 flip flop d latch memori memory ingat toggle tombol'),
    legged: true, most: 7, moving: true,
    build: ({ R, leg, gate, supply }) => { R('', leg('VCC'), leg('GND'), 2e5); if (supply > 1.9) for (const k of [1, 2]) { const q = gate(`q${k}`); R(`a${k}`, q ? leg('VCC') : leg('GND'), leg(`${k}Q`), 40); R(`b${k}`, q ? leg('GND') : leg('VCC'), leg(`${k}QN`), 40); } },
    think: ({ at, gate, latch, edges }) => { const v = at('VCC'); for (const k of [1, 2]) { const up = edges(`${k}CLK`, v / 2), low = (l: string) => at(`${k}${l}`) < v * 0.3; latch(`q${k}`, v < 1.9 || low('CLR') ? false : low('PRE') ? true : up ? at(`${k}D`) > v / 2 : gate(`q${k}`)); } },
    draw: () => chipShape(14, '74HC74'), wish: 'V - - V - - GND - - V - - V V', reads: ({ gate }) => [1, 2].map((k) => [{ id: `${k}Q`, en: `${k}Q` }, gate(`q${k}`) ? 'HIGH' : 'LOW'] as const),
  },
];

const small = (t: Top) => [{ at: [t.x + t.w - 3, t.y + 5, t.z + 0.6] as const, r: 1, hex: '#55e06a', of: 'power' }];
const CH = [0, 1, 2, 3];
export const LINK_PARTS: readonly PartDef[] = [
  {
    kind: kind('shifter', 'link', L('Pengubah level 3,3 V dan 5 V', '3.3 V to 5 V level shifter'), 'wide', 'LV1 LV2 LV GND LV3 LV4 HV4 HV3 GND~2 HV HV2 HV1', L('Penerjemah antara papan 3,3 V dan alat 5 V', 'A translator between 3.3 V boards and 5 V parts'), L('Sisi LV untuk ESP32 atau Raspberry Pi, sisi HV untuk alat 5 V. Sinyalnya bisa lewat dua arah, jadi aman juga untuk I2C.', 'The LV side is for an ESP32 or a Raspberry Pi, the HV side for 5 V parts. Signals pass both ways, so it is safe for I2C too.'), [], 'level shifter logic converter bss138 pengubah level 3.3v 5v i2c'),
    build: ({ R, M, leg }) => { for (const i of [1, 2, 3, 4]) { R(`l${i}`, leg('LV'), leg(`LV${i}`), 1e4); R(`h${i}`, leg('HV'), leg(`HV${i}`), 1e4); M(`m${i}`, leg(`HV${i}`), leg('LV'), leg(`LV${i}`), 1.3, 0.2); } },
    pass: [1, 2, 3, 4].map((i) => [`LV${i}`, `HV${i}`] as const),
    draw: (_, s) => stick('shifter', s, { n: 6, gap: 12.7, over: [1.6, 1.6], edge: 1.3, mat: mask.red, size: 0.8, top: (g) => { for (const x of [0.6, 4.4, 8.6, 12.4]) { g.box(x - 1.45, -7.2, 0, 2.9, 1.6, 1.1, 'black', { hatch: 0, w: 0.9 }); chip(g, x, -9, 'x', 'r', { text: '103' }); chip(g, x, -3.8, 'x', 'r', { text: '103' }); } } }),
    wish: '- - 3V3 GND - - - - - 5V - -',
  },
  {
    kind: kind('ads', 'link', L('Pembaca analog ADS1115', 'ADS1115 analog reader'), 'row', 'VCC~VDD GND SCL SDA ADDR ALRT AIN0~A0 AIN1~A1 AIN2~A2 AIN3~A3', L('Empat pin analog yang jauh lebih teliti', 'Four analog pins with far more detail'), L('Memberi 16 bit lewat I2C, sampai beda 0,2 milivolt pun kelihatan. Penolong untuk ESP8266 yang pin analognya cuma satu.', 'It gives 16 bits over I2C, enough to see a difference of 0.2 millivolts. A lifesaver for the ESP8266 with its single analog pin.'), [], 'ads1115 adc analog 16 bit i2c pembaca presisi'),
    most: 6, build: (c) => { onBus(3e4)(c); for (const i of CH) c.R(`i${i}`, c.leg(`AIN${i}`), c.leg('GND'), 6e6); },
    signals: ({ bus, inputs, over }) => { bus(0x48, 1.9); for (const i of CH) inputs[`ads72.${i}`] = over(`AIN${i}`); },
    draw: (_, s) => breakout('ads', s, { w: 28, d: 17.4, mat: mask.blue, name: 'ADS1115', ic: ['ADS', '1115'], size: 3.2, lamps: (t) => small(t) }),
    wish: 'V GND SCL SDA - - - - - -', reads: ({ over }) => CH.map((i) => [{ id: `A${i}`, en: `A${i}` }, `${over(`AIN${i}`).toFixed(3)} V`] as const),
    sample: (a) => { if (!i2c(a)) return null; const { trace, p, n, t } = a, used = CH.filter((i) => trace.on(trace.leg(p, `AIN${i}`)).some((q) => q.p !== p)), o = n('ads'), list = (used.length ? used : [0]).map((i) => [i, n(`volt${i}`)] as const); return { inc: ['#include <Wire.h>', '#include <Adafruit_ADS1X15.h>'], top: [`Adafruit_ADS1115 ${o};`], vars: list.map(([, v]) => `float ${v} = 0;`), setup: [`${o}.begin();`], read: list.map(([i, v]) => `${v} = ${o}.computeVolts(${o}.readADC_SingleEnded(${i}));   // ${t('langsung dalam volt', 'already in volts')}`), show: list.map(([, v]) => [v, `${v}, 3`]), on: `${list[0][1]} > 1`, why: [`tegangan di A${list[0][0]} lebih dari 1 V`, `A${list[0][0]} is above 1 V`] }; },
  },
  {
    kind: kind('dac', 'link', L('Pembuat tegangan MCP4725', 'MCP4725 voltage maker'), 'row', 'VCC~VDD GND SCL SDA ADR~A0 OUT', L('Mengubah angka menjadi tegangan sungguhan', 'Turns a number into a real voltage'), L('Berbeda dari `analogWrite` yang hanya berkedip cepat, OUT benar-benar diam di tegangan yang kamu minta, dengan 4096 tingkat', 'Unlike `analogWrite`, which only blinks fast, OUT truly rests at the voltage you ask for, in 4096 steps'), [], 'mcp4725 dac tegangan voltage analog output gelombang sinus sine wave i2c'),
    most: 6, build: (c) => { onBus(2e4)(c); if (c.supply > 2.5) c.drive('o', (c.supply * clamp(Number(c.hw.out.dac98 ?? 0), 0, 4095)) / 4096, c.leg('GND'), c.leg('OUT'), 25); },
    signals: ({ bus }) => bus(0x62, 2.5), draw: (_, s) => breakout('dac', s, { w: 15.4, d: 15.4, mat: mask.red, name: 'MCP4725', ic: ['4725'], size: 2.6 }),
    wish: 'V GND SCL SDA - -', reads: ({ over }) => [[{ id: 'OUT', en: 'OUT' }, `${over('OUT').toFixed(2)} V`]],
    sample: (a) => { if (!i2c(a)) return null; const o = a.n('dac'), { t } = a; return { inc: ['#include <Wire.h>', '#include <Adafruit_MCP4725.h>'], top: [`Adafruit_MCP4725 ${o};`], setup: [`${o}.begin(0x62);`], out: (on, l) => [`${o}.setVoltage(${l ? `map(${l}, 0, 100, 0, 4095)` : on ? `(${on}) ? 4095 : 0` : '2048 + 2047 * sin(millis() / 400.0)'}, false);   // ${t('0 sampai 4095', '0 to 4095')}`] }; },
  },
  {
    kind: kind('pcf', 'link', L('Penambah pin PCF8574', 'PCF8574 pin expander'), 'row', `GND VCC SDA SCL ${row(0, 8, 'P').join(' ')} INT`, L('Delapan pin tambahan lewat dua kabel', 'Eight more pins over two wires'), L('Setiap pin bisa membaca tombol atau menyalakan LED. Pinnya kuat menarik ke ground tetapi lemah mendorong, jadi pasang LED dari VCC ke pinnya.', 'Each pin can read a button or light an LED. They pull down hard but push up weakly, so run an LED from VCC into the pin.'), [], 'pcf8574 expander i2c tambah pin gpio lcd backpack'),
    most: 6.4, build: (c) => { onBus(5e4)(c); const bits = Number(c.hw.out.pcf32 ?? 255); if (c.supply > 2.4) for (let i = 0; i < 8; i++) { if ((bits >> i) & 1) c.R(`u${i}`, c.leg('VCC'), c.leg(`P${i}`), 5e4); else c.R(`q${i}`, c.leg(`P${i}`), c.leg('GND'), 40); } },
    age: ({ was, heat, watts }) => heat(130, row(0, 8, 'q').reduce((t, k) => t + watts(k), 0), 4, 150, 'current', Math.max(...row(0, 8, 'q').map((k) => Math.abs(was(k))))),
    signals: ({ bus, inputs, over, supply }) => { bus(0x20, 2.4); inputs.pcf32 = row(0, 8, 'P').reduce((t, l, i) => t | (over(l) > supply / 2 ? 1 << i : 0), 0); },
    draw: (_, s) => level('pcf', s, { w: 36, d: 16, mat: mask.blue, tall: 3, top: (g, t) => { g.lift(t.z, () => { soic(g, t.x + 18, t.y + 9.4, 16, 1.27, 10.3, 7.4, 'PCF8574', { size: 1.4, h: 2.3 }); chip(g, t.x + 7, t.y + 9.4, 'y', 'r'); }); } }),
    wish: `GND V SDA SCL${' -'.repeat(9)}`,
    sample: (a) => { if (!i2c(a)) return null; const { n, t } = a, o = n('extra'); return { inc: ['#include <Wire.h>', '#include <PCF8574.h>'], top: [`PCF8574 ${o}(0x20);`], setup: ['Wire.begin();', `${o}.begin();`], out: (on) => [`for (int i = 0; i < 8; i++) ${o}.write(i, ${on ? `(${on}) ? LOW : HIGH` : 'i == millis() / 200 % 8 ? LOW : HIGH'});   // ${t('LOW menyalakan LED yang tersambung ke VCC', 'LOW lights an LED that comes from VCC')}`] }; },
  },
  {
    kind: kind('mcp3008', 'link', L('Pembaca analog MCP3008', 'MCP3008 analog reader'), 'dip', `${row(0, 8, 'CH').join(' ')} GND CS DIN DOUT CLK GND~2 VREF VCC~VDD`, L('Delapan pin analog untuk Raspberry Pi', 'Eight analog pins for a Raspberry Pi'), L('Raspberry Pi tidak bisa membaca tegangan sendiri, jadi chip ini yang membacakannya lewat SPI dengan angka 0 sampai 1023', 'A Raspberry Pi cannot read a voltage by itself, so this chip does it over SPI and answers with 0 to 1023'), [], 'mcp3008 adc analog raspberry pi spi 10 bit pembaca'),
    legged: true, most: 6, build: ({ R, leg }) => { R('', leg('VCC'), leg('GND'), 1e4); for (let i = 0; i < 8; i++) R(`i${i}`, leg(`CH${i}`), leg('GND'), 5e6); },
    signals: ({ on, supply, inputs, over }) => { const g = ['CLK', 'DIN', 'DOUT', 'CS'].map(on), ref = over('VREF'); if (supply > 2.6 && ref > 0.3 && g.every((x) => x !== null)) for (let i = 0; i < 8; i++) inputs[`mcp${g.join('.')}.${i}`] = clamp(over(`CH${i}`) / ref, 0, 1); },
    draw: () => chipShape(16, 'MCP3008'), wish: '- - - - - - - - GND SS MOSI MISO SCK GND V V',
    reads: ({ over }) => row(0, 8, 'CH').filter((l) => over(l) > 0.02).slice(0, 4).map((l) => [{ id: l, en: l }, `${over(l).toFixed(2)} V`] as const),
    sample: ({ pin, n, trace, p, t }) => { const [k, d, q, c] = [pin('CLK'), pin('DIN'), pin('DOUT'), pin('CS')]; if (!k || !d || !q || !c) return null; const used = row(0, 8, 'CH').findIndex((l) => trace.on(trace.leg(p, l)).some((x) => x.p !== p)), ch = Math.max(0, used), [o, v] = [n('adc'), n('channel')]; return { inc: ['#include <SPI.h>', '#include <Adafruit_MCP3008.h>'], top: [`Adafruit_MCP3008 ${o};`], vars: [`int ${v} = 0;`], setup: [`${o}.begin(${k}, ${d}, ${q}, ${c});   // CLK, DIN, DOUT, CS`], read: [`${v} = ${o}.readADC(${ch});   // ${t('0 sampai 1023', '0 to 1023')}`], show: [[v, v]], on: `${v} > 512`, why: ['tegangannya lewat dari setengah', 'the voltage is past half way'] }; },
  },
  {
    kind: kind('bt', 'link', L('Bluetooth HC-05', 'HC-05 Bluetooth'), 'row', 'STATE RX TX GND VCC EN', L('Mengendalikan alat dari HP', 'Controls your build from a phone'), L('Huruf yang kamu kirim dari HP langsung keluar di TX sebagai data serial 9600. Sandi awalnya 1234 atau 0000.', 'Letters you send from your phone come straight out of TX as serial data at 9600. Its first PIN is 1234 or 0000.'), [pick('say', L('Huruf dari HP', 'Letter from the phone'), ['1', '0', 'A', 'B', 'C'].map((c) => [c, c] as const), '1')], 'hc-05 hc05 bluetooth hp phone wireless nirkabel serial remote robot'),
    most: 6.6, build: ({ R, leg }) => { R('', leg('VCC'), leg('GND'), 165); }, age: ({ s, held, supply }) => { s.on = held && supply > 3.4; },
    signals: ({ on, s, supply, inputs, p }) => { const g = on('TX'); if (g !== null && supply > 3.4) { inputs[`baud${g}`] = 9600; inputs[`say${g}`] = s.on ? String(p.v.say).charCodeAt(0) : 0; } },
    lamp: ({ supply, hw }) => ({ a: supply > 3.4 ? (hw.ms % 2000 < 120 || (hw.ms % 2000 > 260 && hw.ms % 2000 < 380) ? 0.9 : 0.05) : 0 }),
    draw: (_, s) => level('bt', s, { w: 15.4, d: 37, mat: mask.blue, tall: 3, top: (g, t) => { const x = t.x + 7.7; g.box(x - 6.4, t.y + 9, t.z, 12.8, 26.6, 0.8, 'green', { hatch: 0, w: 1.1 }); g.fresh(); g.line(Array.from({ length: 9 }, (_, i) => g.p(x + (i % 2 ? 4.6 : -4.6), t.y + 28.4 + Math.floor(i / 2) * 1.6 + (i % 2 ? 0.8 : 0), t.z + 0.8)), { stroke: 'gold.t', w: 2 }); g.lift(t.z + 0.8, () => { g.box(x - 3.4, t.y + 12, 0, 6.8, 6.8, 1, 'black', { hatch: 0, w: 1 }); g.text(x, t.y + 16, 1, 'BC417', 1.4, { fill: 'laser' }); g.box(x - 3, t.y + 20.6, 0, 6, 4.4, 0.9, 'black', { hatch: 0, w: 1 }); }); g.text(x, t.y + 7.6, t.z, 'HC-05', 1.7, { fill: 'laser', weight: 700 }); }, lamps: (t) => [{ at: [t.x + 13.6, t.y + 6.6, t.z + 0.6], r: 1.1, hex: '#ff4a36', of: '0' }] }),
    wish: '- TX RX GND 5V -', push: { label: L('Kirim dari HP', 'Send from the phone') },
    reads: ({ hw, pin, leg }) => { const g = pin(leg('RX')), s = g === null ? '' : String(hw.out[`tx${g}`] ?? '').trim().split('\n').at(-1)!; return s ? [[L('Terbaca di HP', 'Shown on the phone'), s.slice(-24)]] : []; },
    sample: (a) => { const u = serialOf(a, 'phone'); if (!u) return null; const [c, v] = [a.n('letter'), a.n('phoneOn')], { t } = a; return { inc: u.inc, top: u.top, vars: [`bool ${v} = false;`], setup: u.setup, read: [`if (${u.port}.available()) {   // ${t('kirim 1 untuk menyalakan, 0 untuk mematikan', 'send 1 to switch on, 0 to switch off')}`, `  char ${c} = ${u.port}.read();`, `  if (${c} == '1') ${v} = true;`, `  if (${c} == '0') ${v} = false;`, `  ${u.port}.print("${t('diterima ', 'got ')}");`, `  ${u.port}.println(${c});`, '}'], show: [[v, v]], on: v, why: ['HP mengirim angka 1', 'the phone sends a 1'] }; },
  },
  {
    kind: kind('rtc', 'link', L('Jam DS3231', 'DS3231 clock'), 'row', '32K SQW SCL SDA VCC GND', L('Jam yang terus berjalan walaupun listrik mati', 'A clock that keeps going when the power is out'), L('Punya baterai kecil di baliknya dan meleset paling banyak sekitar satu menit setahun. Cocok untuk pemberi makan ikan atau alarm.', 'It has a small battery on its back and drifts by about a minute a year at most. Good for a fish feeder or an alarm.'), [], 'rtc ds3231 jam clock waktu time tanggal date alarm jadwal schedule i2c'),
    most: 6, build: onBus(2e4), signals: ({ bus, inputs }) => { bus(0x68, 2.2); inputs.rtcT = 28; },
    draw: (_, s) => level('rtc', s, { w: 22, d: 38, mat: mask.blue, tall: 7, top: (g, t) => { const x = t.x + 11; g.lift(t.z, () => { soic(g, x, t.y + 10, 16, 1.27, 10.3, 7.4, 'DS3231', { size: 1.5, h: 2.3 }); g.cyl(x, t.y + 26.6, 0, 10.4, 1.4, 'steel', { hatch: false, w: 1.1 }); g.cyl(x, t.y + 26.6, 1.4, 10, 3.2, 'steel', { w: 1.3 }); }); g.text(x, t.y + 26, t.z + 4.6, 'CR2032', 2.8, { fill: 'ink', weight: 700 }); g.text(x, t.y + 30, t.z + 4.6, '+', 4, { fill: 'ink', weight: 700 }); } }),
    wish: '- - SCL SDA V GND',
    sample: (a) => { if (!i2c(a)) return null; const { n, t } = a, [o, h, m, s] = [n('rtc'), n('hour'), n('minute'), n('second')]; return { inc: ['#include <Wire.h>', '#include <RTClib.h>'], top: [`RTC_DS3231 ${o};`], vars: [`int ${h} = 0;`, `int ${m} = 0;`, `int ${s} = 0;`], setup: [`${o}.begin();`, `if (${o}.lostPower()) ${o}.adjust(DateTime(F(__DATE__), F(__TIME__)));   // ${t('sekali saja, saat baterainya baru dipasang', 'only once, after a new battery')}`], read: [`DateTime now = ${o}.now();`, `${h} = now.hour();`, `${m} = now.minute();`, `${s} = now.second();`], show: [[h, h], [m, m], [s, s]], on: `${h} >= 18 || ${h} < 6`, why: ['hari sudah malam', 'it is night'] }; },
  },
];
