import { L } from '../../i18n/types';
import { chip, crystal, dcJack, jumperCap, P, pins, qfn, socket, sot223, sot23, tact, usbB, usbSmall, wroom } from '../../render/parts';
import type { Solid } from '../../solid/solid';
import { feet, holesFlat, mask, row, UP, type Grip, type Lamp } from '../forms';
import { kind } from '../kinds';
import { rad, stick } from './kit';
import type { PartDef } from './types';

/** Both sides of a board as they are printed, each read from the left: the front row, then the back row. */
const sides = (front: string, back: string) => `${front} ${back.split(' ').reverse().join(' ')}`;
const NODE = sides(
  'IO17~A0 X1~RSV X2~RSV IO10~SD3 IO9~SD2 IO8~SD1 IO11~CMD IO7~SD0 IO6~CLK GND 3V3 X3~EN RESET~RST GND~2 5V~VIN',
  'IO16~D0 IO5~D1 IO4~D2 IO0~D3 IO2~D4 3V3~2 GND~3 IO14~D5 IO12~D6 IO13~D7 IO15~D8 IO3~RX IO1~TX GND~4 3V3~3',
);
const MINI = sides('RESET~RST IO17~A0 IO16~D0 IO14~D5 IO12~D6 IO13~D7 IO15~D8 3V3', 'IO1~TX IO3~RX IO5~D1 IO4~D2 IO0~D3 IO2~D4 GND 5V');
const DEVKIT = sides('RESET~EN IO36~VP IO39~VN IO34~D34 IO35~D35 IO32~D32 IO33~D33 IO25~D25 IO26~D26 IO27~D27 IO14~D14 IO12~D12 IO13~D13 GND 5V~VIN', 'IO23~D23 IO22~D22 IO1~TX0 IO3~RX0 IO21~D21 IO19~D19 IO18~D18 IO5~D5 IO17~TX2 IO16~RX2 IO4~D4 IO2~D2 IO15~D15 GND~2 3V3');
const gp = (l: string) => l.split(' ').map((x) => (/^\d+$/.test(x) ? `IO${x}~GP${x}` : x)).join(' ');
const PICO = sides(gp('0 1 GND 2 3 4 5 GND~2 6 7 8 9 GND~3 10 11 12 13 GND~4 14 15'), gp('5V~VBUS 5V~VSYS GND~5 X1~3EN 3V3 X2~VREF 28 GND~6 27 26 RESET~RUN 22 GND~7 21 20 19 18 GND~8 17 16'));
/** Pins of an STM32 go by port and number. The chip table counts them through, 16 to a port. */
const st = (l: string) => l.split(' ').map((x) => (/^P[ABC]\d+$/.test(x) ? `IO${'ABC'.indexOf(x[1]) * 16 + Number(x.slice(2))}~${x}` : x)).join(' ');
const PILL = sides(st('PB12 PB13 PB14 PB15 PA8 PA9 PA10 PA11 PA12 PA15 PB3 PB4 PB5 PB6 PB7 PB8 PB9 5V GND 3V3'), st('GND~2 GND~3 3V3~2 RESET~R PB11 PB10 PB1 PB0 PA7 PA6 PA5 PA4 PA3 PA2 PA1 PA0 PC15 PC14 PC13 X1~VB'));
const count = (from: number, n: number, p = 'D') => Array.from({ length: n }, (_, i) => `${p}${from + i}`).join(' ');
const MEGA = `5V~IOREF RESET 3V3 5V GND GND~2 VIN ${count(0, 16, 'A')} D21~SCL D20~SDA AREF GND~3 D13 D12 D11 D10 D9 D8 D7 D6 D5 D4 D3 D2 D1 D0 ${count(14, 8)} 5V~2 5V~3 ${count(22, 32)} GND~4 GND~5`;

/** The 40 pin header, counted in pairs from the corner like on the real board. */
const PI = '3V3 5V 2 5V~2 3 GND 4 14 GND~2 15 17 18 27 GND~3 22 23 3V3~2 24 10 GND~4 9 25 11 8 GND~5 7 0 1 5 GND~6 6 12 13 GND~7 19 16 26 20 GND~8 21'.split(' ').map((x) => (/^\d+$/.test(x) ? `IO${x}~GPIO${x}` : x)).join(' ');

const own = (x: number, y: number, hex: string) => (z: number): Lamp[] => [{ at: [x, y, z + 0.8], r: 1.3, hex, of: 'D13' }];
/** The Wi-Fi module of a small board with its antenna to the left. */
const radio = (g: Solid, x: number, y: number, l: number, w: number, label: string[]) => g.within(x + l, y + w / 2, 0, Math.PI, () => wroom(g, 0, -w / 2, l, w, label));
const TOP = 4 + 1.6 + 8.5;

export const BOARD_PARTS: readonly PartDef[] = [
  {
    kind: kind('mega', 'board', L('Arduino Mega 2560', 'Arduino Mega 2560'), 'table', MEGA, L('Uno yang pinnya jauh lebih banyak', 'An Uno with far more pins'), L('Punya 54 pin digital, 16 pin analog, dan empat port serial. Pakai papan ini kalau robotmu punya banyak sensor dan pin Uno sudah habis.', 'It has 54 digital pins, 16 analog pins and four serial ports. Use it when your robot has many sensors and an Uno runs out of pins.'), [], 'arduino mega 2560 atmega2560 mikrokontroler microcontroller otak papan besar'),
    draw: () => ({
      foot: [-6.2, 0, 101.5, 53.4], tall: 16.4,
      grips: [...row(27.94 + P, 50.8, 7, TOP), ...row(50.8, 50.8, 8, TOP), ...row(73.66, 50.8, 8, TOP), ...row(18.796, 2.54, 10, TOP), ...row(45.72, 2.54, 8, TOP), ...row(68.58, 2.54, 8, TOP), ...Array.from({ length: 36 }, (_, i): Grip => ({ at: [93.98 + (i % 2) * P, 5.08 + (i >> 1) * P, TOP], dir: UP }))],
      draw: (g) => {
        feet(g, [[5, 48], [15.24, 48], [90, 48], [96.5, 2], [14, 5]], 4);
        g.box(0, 0, 4, 101.5, 53.34, 1.6, 'mask', { hatch: 7, w: 2, top: 'mask.t' });
        g.fresh(0.012);
        holesFlat(g, [[13.97, 2.54], [15.24, 50.8], [66.04, 7.62], [66.04, 35.56], [90.17, 50.8], [96.52, 2.2]], 5.6, 1.5);
        g.text(56, 20, 5.6, 'MEGA', 5, { weight: 800 }); g.text(56, 24.6, 5.6, '2560', 3.2, { weight: 700 });
        g.lift(5.6, () => {
          usbB(g, -6.2, 15.6); dcJack(g, -1.9, 45.1); tact(g, 52, 43.6, { cap: 'red' }); crystal(g, 33, 16, 'x', '16.000');
          qfn(g, 38, 31, 14, 25, ['ATMEGA', '2560'], { size: 2.2, h: 1.2 }); qfn(g, 22.5, 17.3, 5, 8, ['ATMEGA', '16U2']); sot223(g, 15, 34, '5.0');
          for (const [x, y] of [[27, 40], [48, 36], [48, 28], [28, 24]] as const) chip(g, x, y, 'y', 'c');
          chip(g, 27, 11, 'x', 'led'); chip(g, 60, 11, 'x', 'led');
          socket(g, 27.94, 50.8, 8, 'x'); socket(g, 50.8, 50.8, 8, 'x'); socket(g, 73.66, 50.8, 8, 'x'); socket(g, 18.796, 2.54, 10, 'x'); socket(g, 45.72, 2.54, 8, 'x'); socket(g, 68.58, 2.54, 8, 'x'); socket(g, 93.98, 5.08, 18, 'y', { rows: 2 });
        });
      },
      lamps: [{ at: [27, 11, 6.4], r: 1.4, hex: '#ffc22e', of: 'D13' }, { at: [60, 11, 6.4], r: 1.4, hex: '#55e06a', of: 'power' }],
    }),
  },
  {
    kind: kind('esp30', 'board', L('ESP32 DevKit V1', 'ESP32 DevKit V1'), 'table', DEVKIT, L('ESP32 yang paling banyak dijual', 'The ESP32 most shops sell'), L('Wi-Fi dan Bluetooth sudah ada di dalam chipnya. Pin D34, D35, VP, dan VN hanya bisa membaca, jadi jangan pakai untuk LED.', 'Wi-Fi and Bluetooth are built into the chip. Pins D34, D35, VP and VN can only read, so do not use them for an LED.'), [], 'esp32 devkit v1 doit wroom 30 pin wifi bluetooth iot mikrokontroler microcontroller'),
    draw: (_, s) => stick('esp30', { ...s, table: true }, {
      n: 15, gap: 25.4, over: [7.9, 7.9], edge: 1.46, mat: mask.black, size: 0.86,
      top: (g) => { radio(g, -7.4, -21.7, 25.5, 18, ['ESP32', 'WROOM-32']); usbSmall(g, 38.4, -12.7, { w: 5.6, d: 7.6, h: 2.7, flip: true }); tact(g, 40, -21, { s: 3.4 }); tact(g, 40, -4.4, { s: 3.4 }); sot223(g, 26, -17, '3.3'); g.within(33, -8, 0, rad(45), () => qfn(g, 0, 0, 4.6, 7, ['CP', '2102'])); chip(g, 24.4, -5.4, 'x', 'led'); chip(g, 28.4, -5.4, 'x', 'led'); },
      lamps: (z) => [{ at: [24.4, -5.4, z + 0.8], r: 1.3, hex: '#ff4a36', of: 'power' }, { at: [28.4, -5.4, z + 0.8], r: 1.3, hex: '#4a8dff', of: 'D13' }],
    }),
  },
  {
    kind: { ...kind('nodemcu', 'board', L('NodeMCU ESP8266', 'NodeMCU ESP8266'), 'wide', NODE, L('Papan Wi-Fi murah untuk alat rumah pintar', 'A cheap Wi-Fi board for smart home gadgets'), L('Tulisan di papannya berbeda dari nomor GPIO chipnya, jadi di kode tulis `D1` dan bukan angka 1. Logikanya 3,3 V dan pin analognya cuma satu.', 'The print on the board differs from the GPIO numbers of the chip, so write `D1` in your code and not the number 1. Its logic runs at 3.3 V and it has a single analog pin.'), [], 'nodemcu esp8266 esp8226 esp12e wifi iot smart home mikrokontroler microcontroller lolin amica'), rows: ['b', 'i'] as const, aside: true },
    draw: (_, s) => stick('nodemcu', s, {
      n: 15, gap: 22.86, over: [6.4, 6.4], edge: 1.4, mat: mask.black, size: 0.86,
      top: (g) => { radio(g, -5.8, -19.4, 24, 16, ['ESP-12E', 'ESP8266']); usbSmall(g, 36.6, -11.43, { w: 5.6, d: 7.6, h: 2.7, flip: true }); tact(g, 38.6, -18.8, { s: 3.4 }); tact(g, 38.6, -4, { s: 3.4 }); qfn(g, 30, -11.4, 5, 7, ['CP', '2102']); sot223(g, 23.4, -15, '3.3'); chip(g, 20.4, -5.2, 'x', 'led'); g.text(28, -4.6, 0, 'NodeMCU', 1.8, { fill: 'laser', weight: 800 }); },
      lamps: own(20.4, -5.2, '#4a8dff'),
    }),
  },
  {
    kind: { ...kind('d1mini', 'board', L('Wemos D1 mini', 'Wemos D1 mini'), 'wide', MINI, L('NodeMCU dalam ukuran mungil', 'A NodeMCU in a tiny size'), L('Chipnya sama dengan NodeMCU, tetapi papannya hanya sebesar korek api. LED birunya menyala saat D4 bernilai LOW.', 'It has the same chip as the NodeMCU on a board the size of a matchbox. Its blue LED lights when D4 is LOW.'), [], 'wemos d1 mini esp8266 lolin wifi iot kecil small mikrokontroler microcontroller'), rows: ['b', 'i'] as const, aside: true },
    draw: (_, s) => stick('d1mini', s, {
      n: 8, gap: 22.86, over: [8.2, 8.2], edge: 1.37, mat: mask.blue, size: 0.9,
      top: (g) => { radio(g, -7.6, -19.4, 24, 16, ['ESP-12F', 'ESP8266']); usbSmall(g, 20.6, -11.43, { w: 5.6, d: 7.6, h: 2.7, flip: true }); tact(g, 23, -3.6, { s: 3.2 }); sot23(g, 18.6, -15.6, { five: true, text: 'S2QG' }); chip(g, 18.4, -5.2, 'x', 'led'); g.text(23, -18, 0, 'D1', 2, { fill: 'laser', weight: 800 }); },
      lamps: own(18.4, -5.2, '#4a8dff'),
    }),
  },
  {
    kind: { ...kind('pico', 'board', L('Raspberry Pi Pico', 'Raspberry Pi Pico'), 'wide', PICO, L('Papan kecil dengan dua inti prosesor', 'A small board with two processor cores'), L('Buatan Raspberry Pi dengan chip RP2040. Pinnya bekerja di 3,3 V, dan LED di papannya tersambung ke GP25.', 'Made by Raspberry Pi around the RP2040 chip. Its pins work at 3.3 V, and the LED on the board hangs on GP25.'), [], 'raspberry pi pico rp2040 mikrokontroler microcontroller dual core'), rows: ['c', 'h'] as const },
    draw: (_, s) => stick('pico', s, {
      n: 20, gap: 17.78, over: [1.4, 1.4], edge: 1.6, mat: mask.green, size: 0.86,
      top: (g) => { usbSmall(g, -2.6, -8.89, { w: 5.6, d: 7.6, h: 2.7 }); qfn(g, 25, -8.89, 7, 14, ['RP2040']); g.box(13.4, -12, 0, 5, 6, 0.9, 'black', { hatch: 0, w: 1 }); g.box(9.4, -13.6, 0, 3.4, 4.2, 1.6, 'steel', { hatch: 0, w: 1 }); g.cyl(11.1, -11.5, 1.6, 1.1, 0.5, 'white', { hatch: false, w: 0.8 }); crystal(g, 33, -8.89, 'y', '12', 0.6, 3.4, 2.6); chip(g, 6.2, -4, 'y', 'led'); g.text(41, -8.2, 0, 'Pico', 2.6, { fill: 'laser', weight: 800 }); },
      lamps: own(6.2, -4, '#55e06a'),
    }),
  },
  {
    kind: { ...kind('bluepill', 'board', L('STM32 Blue Pill', 'STM32 Blue Pill'), 'wide', PILL, L('Papan kecil yang cepat untuk robot dan drone', 'A small, quick board for robots and drones'), L('Berisi STM32F103 yang berjalan di 72 MHz. Pinnya ditulis dengan nama seperti `PB12`, dan lebih dari separuhnya tahan 5 V walaupun logikanya 3,3 V.', 'Holds an STM32F103 that runs at 72 MHz. Its pins are written by name, such as `PB12`, and more than half of them stand 5 V although its logic runs at 3.3 V.'), [], 'stm32 f103 blue pill bluepill arm cortex mikrokontroler microcontroller drone'), rows: ['d', 'h'] as const },
    draw: (_, s) => stick('bluepill', s, {
      n: 20, gap: 15.24, over: [2.37, 2.37], edge: 3.88, mat: mask.blue, size: 0.74,
      top: (g) => { usbSmall(g, -3.2, -7.62, { w: 5.6, d: 7.6, h: 2.7 }); g.within(24, -7.62, 0, rad(45), () => qfn(g, 0, 0, 7, 12, ['STM32', 'F103'])); crystal(g, 14.4, -7.62, 'y', '8.000', 1.6, 7.6, 3); pins(g, 36, -8.89, 3, 'x', { rows: 2, h: 7 }); jumperCap(g, 36, -8.89, 'x', 2.5, 'yellow'); jumperCap(g, 36, -6.35, 'x', 2.5, 'yellow'); tact(g, 45.4, -7.62, { s: 4 }); chip(g, 7.4, -4.4, 'y', 'led'); chip(g, 7.4, -10.6, 'y', 'led'); },
      lamps: (z) => [{ at: [7.4, -4.4, z + 0.8], r: 1.3, hex: '#ff4a36', of: 'power' }, { at: [7.4, -10.6, z + 0.8], r: 1.3, hex: '#55e06a', of: 'D13' }],
    }),
  },
  {
    kind: kind('rpi4', 'board', L('Raspberry Pi 4', 'Raspberry Pi 4'), 'table', PI, L('Komputer utuh sebesar kartu, diprogram dengan Python', 'A whole computer the size of a card, programmed in Python'), L('Beda dari Arduino, papan ini menjalankan Linux dan kodenya ditulis dengan Python. Pinnya bekerja di 3,3 V dan rusak kalau diberi 5 V, dan pin analognya tidak ada, jadi sensor analog dibaca lewat MCP3008.', 'Unlike an Arduino it runs Linux, and you write its code in Python. Its pins work at 3.3 V and break when they get 5 V, and it has no analog pins, so analog sensors go through an MCP3008.'), [], 'raspberry pi 4 model b raspi rpi python linux gpiozero komputer computer gpio bcm2711'),
    draw: () => ({
      foot: [-2.6, 0, 88, 57.2], tall: 21.6,
      grips: Array.from({ length: 40 }, (_, i): Grip => ({ at: [8.37 + (i >> 1) * P, i % 2 ? 2.23 : 4.77, 14.1], dir: UP })),
      draw: (g) => {
        feet(g, [[3.5, 3.5], [61.5, 3.5], [3.5, 52.5], [61.5, 52.5]], 4);
        g.slab(-2.5, 22, 3, 15, 11.6, 0.9, 0.6, 'black', { hatch: 0, w: 1 });
        g.slab(0, 0, 4, 85, 56, 1.6, 3, mask.green, { hatch: 0, w: 1.8 });
        g.fresh(0.012);
        holesFlat(g, [[3.5, 3.5], [61.5, 3.5], [3.5, 52.5], [61.5, 52.5]], 5.6, 1.35);
        g.text(33, 8.9, 5.6, 'Raspberry Pi 4', 2.5, { fill: 'laser', weight: 800 }); g.text(33, 12, 5.6, 'Model B', 1.7, { fill: 'laser', weight: 700 });
        g.lift(5.6, () => {
          pins(g, 8.37, 2.23, 20, 'x', { rows: 2 });
          g.slab(6.4, 9.4, 0, 12, 10, 1.5, 0.8, 'steel', { hatch: 4 });
          g.slab(21.6, 17.4, 0, 15, 15, 1.1, 0.6, mask.green, { hatch: 0, w: 1.1 }); g.slab(22.6, 18.4, 1.1, 13, 13, 1, 0.8, 'steel', { hatch: 4 }); g.text(29.1, 25.6, 2.1, 'BCM2711', 1.7, { weight: 800 });
          g.box(41, 16.4, 0, 10, 15, 1, 'black', { hatch: 0, w: 1.1 }); g.text(46, 24.6, 1, 'RAM', 1.8, { fill: 'laser', weight: 700 });
          qfn(g, 59.6, 25.4, 7, 9, ['USB'], { size: 1.4 }); qfn(g, 57.8, 13.4, 5.4, 7, ['LAN'], { size: 1.1 }); qfn(g, 13.4, 41.6, 5, 7, ['PMIC'], { size: 0.9 });
          g.box(2.2, 17.4, 0, 2.6, 22, 5.4, 'white', { hatch: 5, w: 1 }); g.box(45.2, 33.6, 0, 2.6, 22, 5.4, 'white', { hatch: 5, w: 1 });
          usbSmall(g, 11.2, 49.7, { w: 7.4, d: 9, h: 3.2, along: 'y', flip: true }); usbSmall(g, 26, 49.4, { w: 7.8, d: 6.5, h: 3, along: 'y', flip: true }); usbSmall(g, 39.5, 49.4, { w: 7.8, d: 6.5, h: 3, along: 'y', flip: true });
          g.slab(50.4, 43.6, 0, 7.2, 12.4, 5.8, 0.5, 'black', { hatch: 5 }); g.within(54, 56, 0, 0, () => g.box(-2.6, 0, 0.6, 5.2, 1.6, 4.6, 'black', { hatch: 0, w: 1 }));
          for (const y of [29, 47]) { g.box(70, y - 6.6, 0, 17.2, 13.2, 15.6, 'steel', { hatch: 5 }); for (const z of [2, 9.2]) g.poly([g.p(87.2, y - 5.4, z), g.p(87.2, y + 5.4, z), g.p(87.2, y + 5.4, z + 4.6), g.p(87.2, y - 5.4, z + 4.6)], { fill: y < 40 ? 'blue.t' : 'black.r', stroke: 'ink', w: 1 }); }
          g.box(66, 2.3, 0, 21.2, 15.9, 13.5, 'steel', { hatch: 5 }); g.poly([g.p(87.2, 4.4, 1.6), g.p(87.2, 16.1, 1.6), g.p(87.2, 16.1, 11), g.p(87.2, 4.4, 11)], { fill: 'black.r', stroke: 'ink', w: 1 });
          chip(g, 1.9, 44.4, 'y', 'led'); chip(g, 1.9, 48.2, 'y', 'led');
        });
      },
      lamps: [{ at: [1.9, 48.2, 6.4], r: 1.2, hex: '#ff4a36', of: 'power' }, { at: [1.9, 44.4, 6.4], r: 1.2, hex: '#55e06a', of: 'RUN' }],
    }),
  },
];
