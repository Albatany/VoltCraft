import { range } from '../curriculum/common';
import { L } from '../i18n/types';
import { P } from '../render/parts';
import { LEG, leg as pin, onLegs } from '../sandbox/forms';
import { kind } from '../sandbox/kinds';
import type { PartDef } from '../sandbox/extra/types';

/** Parts of the second version. They stand last on the shelf, so the pictures of the others keep their place. */
export const V2_PARTS: readonly PartDef[] = [
  {
    kind: kind('dht22', 'climate', L('DHT22 polos berkaki empat', 'Bare four-leg DHT22'), 'row', 'VCC DATA NC GND', L('DHT22 tanpa papan kecil di belakangnya', 'A DHT22 without the little board behind it'), L('Isinya sama dengan modul DHT22, tetapi DATA masih harus ditarik ke VCC lewat resistor 10 kΩ buatanmu sendiri. Kaki ketiganya memang tidak dipakai.', 'The same sensor as the DHT22 module, but DATA still needs a 10 kΩ resistor of your own up to VCC. Its third leg is not used for anything.'), [range('temp', L('Suhu', 'Temperature'), -10, 60, 0.5, '°C', 29), range('hum', L('Kelembapan', 'Humidity'), 5, 99, 1, '%', 75)], 'dht22 am2302 polos bare suhu temperature humidity kelembapan pull-up 4 kaki leg'),
    legged: true, most: 6.2,
    build: ({ R, leg }) => R('', leg('VCC'), leg('GND'), 3300),
    // The sensor only ever pulls its line down, so something outside has to bring it back up.
    signals: ({ on, supply, inputs, num, lift }) => { const g = on('DATA'), up = lift('DATA'); inputs.dhts = 1; if (g === null || supply < 2.9 || up === null || up < 900 || up > 22e3) return; inputs[`dk${g}`] = 22; inputs[`dt${g}`] = num('temp', 29); inputs[`dh${g}`] = num('hum', 75); },
    draw: () => onLegs(4, [-4, -3.4, 11.6, 4.6], 32, (g) => {
      for (let i = 0; i < 4; i++) pin(g, i * P, 0, -LEG, LEG + 5);
      const x = 1.5 * P - 7.55;
      g.box(x, -2.6, 5, 15.1, 1.9, 25, 'white', { hatch: 0, w: 1.3 }); g.box(x, -0.7, 5, 15.1, 5.1, 25, 'white', { hatch: 7, w: 1.3 }); g.fresh(0.02);
      for (let r = 0; r < 6; r++) for (let c = 0; c < 4; c++) { const a = x + 1.8 + c * 3, b = 8.2 + r * 3; g.poly([g.p(a, 4.4, b), g.p(a + 2.1, 4.4, b), g.p(a + 2.1, 4.4, b + 1.5), g.p(a, 4.4, b + 1.5)], { fill: 'black.l' }); }
      g.text(1.5 * P, 4.4, 27.6, 'AM2302', 1.9, { fill: 'black.r', face: 'f', weight: 700 });
    }),
    wish: 'V D - GND', world: ['temp', 'hum'],
    weave: (l, p) => { const end = l.chain(l.ends(p)[1], 'res', { ohms: 10000 }); l.tie(end, l.power(l.low ? '3V3' : '5V', end), 'red'); },
    sample: ({ pin: at, n, t }) => {
      const g = at('DATA'); if (!g) return null;
      const [N, o, a, b, when] = [n('DHTPIN'), n('dht'), n('temperature'), n('humidity'), n('dhtAt')];
      return { inc: ['#include <DHT.h>'], top: [`const int ${N} = ${g};`, `DHT ${o}(${N}, DHT22);`], vars: [`float ${a} = 25;`, `float ${b} = 50;`, `unsigned long ${when} = 0;`], setup: [`${o}.begin();`], read: [`if (millis() - ${when} >= 2000) {   // ${t('DHT22 punya angka baru tiap 2 detik', 'a DHT22 has a new number every 2 seconds')}`, `  ${when} = millis();`, `  float t = ${o}.readTemperature();`, `  float h = ${o}.readHumidity();`, `  if (!isnan(t)) ${a} = t;`, `  if (!isnan(h)) ${b} = h;`, '}'], show: [[a, a], [b, b]], on: `${a} > 30`, why: ['suhunya di atas 30 °C', 'it is above 30 °C'] };
    },
  },
];
