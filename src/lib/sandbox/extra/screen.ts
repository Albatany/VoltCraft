import { toggle } from '../../curriculum/common';
import { L } from '../../i18n/types';
import { chip, P, qfn, soic } from '../../render/parts';
import { feet, holesFlat, level, mask, type Grip } from '../forms';
import { kind } from '../kinds';
import { i2c } from './kit';
import type { Ask, PartDef } from './types';

const onSpi = ({ p, trace, chip: c }: Ask, sck: string, mosi: string, miso: string | null) => trace.gpio(p, sck) === c.spi[0] && trace.gpio(p, mosi) === c.spi[1] && (!miso || trace.gpio(p, miso) === c.spi[2]);

export const SCREEN_PARTS: readonly PartDef[] = [
  {
    kind: kind('lcd20', 'screen', L('LCD 20×4 I2C', '20×4 I2C LCD'), 'table', 'GND VCC SDA SCL', L('Layar huruf dengan empat baris', 'A text screen with four lines'), L('Muat 80 huruf, jadi beberapa sensor bisa tampil sekaligus. Cara pakainya sama dengan LCD 16×2, hanya ukurannya ditulis `20, 4`.', 'It holds 80 characters, enough to show several sensors at once. You use it like a 16×2 LCD, only with `20, 4` as its size.'), [], 'lcd 2004 20x4 layar huruf teks text display i2c'),
    most: 7, build: ({ R, n }) => R('', n[1], n[0], 125), signals: ({ bus }) => bus(0x27, 3.9),
    draw: () => ({
      foot: [-4, 0, 98, 60], tall: 14, grips: [0, 1, 2, 3].map((i): Grip => ({ at: [-3.2, 12 + i * P, 2.4], dir: [-1, 0, 0] })),
      draw: (g) => {
        feet(g, [[3, 3], [95, 3], [3, 57], [95, 57]], 4); g.box(2, 9, 1.4, 42, 19, 1.6, 'black', { hatch: 0, w: 1.1 }); g.box(-1, 10.6, 1.4, 3, 10.4, 2.4, 'black', { hatch: 0, w: 1 });
        for (let i = 0; i < 4; i++) g.box(-4, 11.7 + i * P, 2.1, 3.4, 0.64, 0.64, 'gold', { hatch: 0, w: 0.6 });
        g.box(0, 0, 4, 98, 60, 1.6, mask.green, { hatch: 0, w: 1.4 }); g.fresh(0.02); for (let i = 0; i < 16; i++) g.disc(10 + i * P, 2.4, 5.6, 0.85, { fill: 'pad', stroke: 'ink', w: 0.6 });
        holesFlat(g, [[3, 3], [95, 3], [3, 57], [95, 57]], 5.6); g.box(0.6, 10, 5.6, 96.8, 40, 7.4, 'black', { hatch: 6 }); g.flat([[10, 15], [88, 15], [88, 45], [10, 45]], 13, { fill: '#26406b', stroke: 'ink', w: 1.1 });
      },
      glass: [{ at: [11, 16, 13.05], across: [76, 0, 0], down: [0, 28, 0], of: 'lcd', w: 20 * 6, h: 4 * 9 }], lamps: [{ at: [40, 12, 3.2], r: 1, hex: '#ff4a36', of: 'power' }],
    }),
    wish: 'GND 5V SDA SCL',
    sample: (a) => {
      if (!i2c(a)) return null;
      const [o, at] = [a.n('lcd'), a.n('shownAt')];
      return { inc: ['#include <Wire.h>', '#include <LiquidCrystal_I2C.h>'], top: [`LiquidCrystal_I2C ${o}(0x27, 20, 4);`], vars: [`unsigned long ${at} = 0;`], setup: [`${o}.init();`, `${o}.backlight();`],
        screen: (rows) => [`if (millis() - ${at} >= 300) {`, `  ${at} = millis();`, ...(rows.length ? rows.slice(0, 4) : [['VoltCraft', 'millis() / 1000'] as [string, string]]).flatMap(([k, e], i) => [`  ${o}.setCursor(0, ${i});`, `  ${o}.print("${k.slice(0, 11)} ");`, `  ${o}.print(${e});`, `  ${o}.print("   ");`]), '}'] };
    },
  },
  {
    kind: kind('tft', 'screen', L('Layar warna TFT 1,8 inci', '1.8 inch colour TFT'), 'row', 'LED SCK MOSI~SDA DC~A0 RST CS GND VCC', L('Layar kecil yang berwarna', 'A small screen in full colour'), L('Isinya 128×160 titik dan setiap titik bisa berwarna sendiri. Butuh lima pin, tetapi gambarnya jauh lebih hidup daripada OLED.', 'It has 128×160 dots and each one takes a colour of its own. It needs five pins, but the picture is far livelier than on an OLED.'), [], 'tft lcd st7735 warna color colour spi layar gambar 128x160'),
    most: 6, build: ({ R, leg }) => { R('', leg('VCC'), leg('GND'), 700); R('l', leg('LED'), leg('GND'), 100); },
    draw: (_, s) => level('tft', s, { w: 34, d: 56, mat: mask.red, tall: 3, top: (g, t) => { g.box(t.x + 0.2, t.y + 7.4, t.z, 33.6, 45, 2.6, 'white', { hatch: 0, w: 1.2 }); g.flat([[t.x + 2, t.y + 9.4], [t.x + 32, t.y + 9.4], [t.x + 32, t.y + 47.8], [t.x + 2, t.y + 47.8]], t.z + 2.6, { fill: '#0b0d10', stroke: 'ink', w: 1 }); holesFlat(g, [[t.x + 2.6, t.y + 2.8], [t.x + 31.4, t.y + 2.8], [t.x + 2.6, t.y + 54], [t.x + 31.4, t.y + 54]], t.z, 1.1); }, glass: (t) => [{ at: [t.x + 2.8, t.y + 10.2, t.z + 2.65], across: [28.4, 0, 0], down: [0, 36.4, 0], of: 'tft', w: 128, h: 160 }] }),
    wish: 'V SCK MOSI D D SS GND V',
    sample: (a) => {
      const [c, d, r] = [a.pin('CS'), a.pin('DC'), a.pin('RST')]; if (!c || !d || !onSpi(a, 'SCK', 'MOSI', null)) return null;
      const [o, at] = [a.n('tft'), a.n('paintAt')];
      return { inc: ['#include <SPI.h>', '#include <Adafruit_GFX.h>', '#include <Adafruit_ST7735.h>'], top: [`Adafruit_ST7735 ${o}(${c}, ${d}, ${r ?? -1});   // CS, DC, RST`], vars: [`unsigned long ${at} = 0;`],
        setup: [`${o}.initR(INITR_BLACKTAB);`, `${o}.setRotation(1);`, `${o}.fillScreen(ST77XX_BLACK);`, `${o}.setTextColor(ST77XX_YELLOW, ST77XX_BLACK);`, `${o}.setTextSize(2);`, `${o}.setCursor(6, 8);`, `${o}.print("VoltCraft");`, `${o}.drawFastHLine(0, 30, 160, ST77XX_ORANGE);`, `${o}.setTextColor(ST77XX_WHITE, ST77XX_BLACK);`],
        screen: (rows) => [`if (millis() - ${at} >= 300) {`, `  ${at} = millis();`, ...(rows.length ? rows.slice(0, 4) : [['time', 'millis() / 1000'] as [string, string]]).flatMap(([k, e], i) => [`  ${o}.setCursor(6, ${42 + i * 20});`, `  ${o}.print("${k.slice(0, 6)} ");`, `  ${o}.print(${e});`, `  ${o}.print("  ");`]), '}'] };
    },
  },
  {
    kind: kind('sdcard', 'screen', L('Modul kartu microSD', 'microSD card module'), 'row', 'GND VCC MISO MOSI SCK CS', L('Menyimpan catatan sensor ke kartu memori', 'Saves sensor logs to a memory card'), L('Catatannya tetap ada walaupun listriknya mati, lalu bisa dibuka di laptop. Modulnya butuh 5 V karena punya regulator sendiri.', 'The log stays when the power goes, and you can open it on a laptop later. The module wants 5 V because it has a regulator of its own.'), [toggle('card', L('Kartu terpasang', 'Card inserted'), true)], 'microsd sd card kartu memori memory data logger catatan simpan storage spi'),
    most: 6.4, build: ({ R, leg }) => R('', leg('VCC'), leg('GND'), 250),
    signals: ({ spi, supply, inputs, p }) => { const g = spi('SCK', 'MOSI', 'MISO', 'CS'); if (g !== null && supply > 4.2 && p.v.card) inputs[`sd${g}`] = 1; },
    draw: (_, s) => level('sdcard', s, { w: 24, d: 42, mat: mask.blue, tall: 3, top: (g, t) => { const x = t.x + 12; g.lift(t.z, () => { soic(g, x - 3, t.y + 12, 14, 1.27, 8.6, 3.9, '125', { size: 1.2 }); chip(g, x + 7, t.y + 11, 'y', 'c'); qfn(g, x + 7, t.y + 15.6, 2.4, 3, ['']); g.box(x - 7.4, t.y + 20, 0, 14.8, 15.4, 1.9, 'steel', { hatch: 4 }); }); holesFlat(g, [[t.x + 2.6, t.y + 6.6], [t.x + 21.4, t.y + 6.6], [t.x + 2.6, t.y + 38], [t.x + 21.4, t.y + 38]], t.z, 1.1); } }),
    poseKey: (v) => (v.card ? 'in' : null), pose: (g) => { const x = 2.5 * P; g.box(x - 5.5, 33.4, 4.4, 11, 5.6, 0.9, 'black', { hatch: 0, w: 1.1 }); g.text(x, 37.4, 5.35, '32 GB', 2, { fill: 'laser', weight: 700 }); },
    wish: 'GND 5V MISO MOSI SCK SS', world: ['card'],
    reads: ({ hw }) => (hw.out.sd === undefined ? [] : [[L('Isi kartu', 'On the card'), `${hw.out.sd} byte`]]),
    sample: (a) => {
      const c = a.pin('CS'); if (!c || !onSpi(a, 'SCK', 'MOSI', 'MISO')) return null;
      const [at, l] = [a.n('savedAt'), a.n('note')], { t } = a;
      return { inc: ['#include <SPI.h>', '#include <SD.h>'], vars: [`unsigned long ${at} = 0;`], setup: [`if (!SD.begin(${c})) Serial.println("${t('Kartunya tidak terbaca', 'The card does not answer')}");`],
        screen: (rows) => [`if (millis() - ${at} >= 1000) {   // ${t('satu baris setiap detik', 'one line every second')}`, `  ${at} = millis();`, `  File ${l} = SD.open("log.csv", FILE_WRITE);`, `  if (${l}) {`, `    ${l}.print(millis() / 1000);`, ...rows.slice(0, 5).flatMap(([, e]) => [`    ${l}.print(",");`, `    ${l}.print(${e});`]), `    ${l}.println();`, `    ${l}.close();`, '  }', '}'] };
    },
  },
];
