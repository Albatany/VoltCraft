import { L } from '../../i18n/types';
import { diodeFrom } from '../../physics/mnaSolver';
import { LED, LED_RTH } from '../../physics/ratings';
import { P } from '../../render/parts';
import type { V3 } from '../../solid/solid';
import { FRONT, LEG, leg as pin, mask, reach, thin, twoLegs, upright, type Lamp } from '../forms';
import { kind } from '../kinds';
import { def, rad, switched } from './kit';
import type { PartDef } from './types';

/** Infrared LED of 940 nm. */
export const IR = diodeFrom(1.2, 0.02, 1.6, 3);
const TEN = Array.from({ length: 10 }, (_, i) => i + 1);
const RING = 12;

export const LIGHT_PARTS: readonly PartDef[] = [
  {
    kind: kind('bar10', 'light', L('Bargraf LED 10 ruas', '10 segment LED bar'), 'dip', `${TEN.map((i) => `A${i}`).join(' ')} ${[...TEN].reverse().map((i) => `K${i}`).join(' ')}`, L('Sepuluh lampu berjajar, seperti penunjuk volume', 'Ten lamps in a row, like a volume meter'), L('Isinya sepuluh LED terpisah. Kaki A di satu sisi adalah positifnya, dan setiap LED tetap butuh resistor sendiri.', 'Holds ten separate LEDs. The A legs on one side are the positive ones, and every LED still needs a resistor of its own.'), [], 'bargraph led bar graph 10 segmen level meter volume baris'),
    legged: true,
    build: ({ D, leg }) => TEN.forEach((i) => D(String(i), leg(`A${i}`), leg(`K${i}`), LED.red.model)),
    age: ({ heat, watts, was }) => heat(110, TEN.reduce((t, i) => t + watts(String(i)), 0) + Math.max(...TEN.map((i) => watts(String(i)))) * 2, 1, 140, 'current', Math.max(...TEN.map((i) => Math.abs(was(String(i)))))),
    draw: () => ({
      foot: [-1.4, -9, 9 * P + 1.4, 1.4], tall: 8.4, grips: TEN.concat(TEN).map((_, i) => ({ at: i < 10 ? [i * P, 0.4, 0.9] as V3 : [(19 - i) * P, -8, 0.9] as V3, dir: i < 10 ? FRONT : [0, -1, 0] as V3 })),
      draw: (g) => { for (let i = 0; i < 10; i++) for (const y of [0, -7.62]) pin(g, i * P, y, -LEG, LEG + 0.6); g.box(-1.27, -8.9, 0.4, 25.4, 10.1, 7.6, 'white', { hatch: 6 }); g.fresh(); for (let i = 0; i < 10; i++) g.flat([[i * P - 0.8, -6.6], [i * P + 0.8, -6.6], [i * P + 0.8, -1.2], [i * P - 0.8, -1.2]], 8, { fill: '#7c3a35', stroke: 'ink', w: 0.7 }); },
      lamps: TEN.map((i): Lamp => ({ at: [(i - 1) * P, -3.8, 8.1], r: 1.3, hex: LED.red.hex, of: String(i) })),
    }),
    wish: `${'R '.repeat(10)}${'GND '.repeat(10)}`.trim(),
    sample: ({ pin: at, n, t }) => {
      const g = TEN.map((i) => at(`A${i}`, true)); if (g.some((x) => !x)) return null;
      const [N, v] = [n('BAR'), n('lit')];
      return { top: [`const byte ${N}[10] = {${g.join(', ')}};   // ${t('dari lampu pertama sampai kesepuluh', 'from the first lamp to the tenth')}`], setup: [`for (int i = 0; i < 10; i++) pinMode(${N}[i], OUTPUT);`], out: (on, level) => [`int ${v} = ${level ? `${level} / 10` : on ? `(${on}) ? 10 : 0` : 'millis() / 120 % 11'};`, `for (int i = 0; i < 10; i++) digitalWrite(${N}[i], i < ${v});`] };
    },
  },
  {
    kind: kind('ring', 'light', L('Cincin NeoPixel 12', '12 NeoPixel ring'), 'row', '5V DIN DOUT GND', L('Dua belas lampu warna yang melingkar', 'Twelve colour lights in a circle'), L('Sama seperti NeoPixel biasa, hanya disusun melingkar. Cocok untuk jam, lampu status, atau mata robot.', 'The same as other NeoPixels, only set in a circle. Good for a clock, a status light or the eyes of a robot.'), [], 'neopixel ring cincin ws2812 rgb lingkaran circle lampu warna jam clock'),
    most: 6.8,
    build: ({ R, leg, supply, hw, pin: at }) => { const g = at(leg('DIN')), all = supply > 3.3 && g !== null ? (hw.rgb[g] ?? []).slice(0, RING) : []; R('', leg('5V'), leg('GND'), 5 / (RING * 0.001 + all.reduce((t, c) => t + (0.018 * (((c >> 16) & 255) + ((c >> 8) & 255) + (c & 255))) / 255, 0))); },
    signals: ({ on, wiring }) => { const g = on('DIN'); if (g !== null) wiring.rgb = g; },
    draw: (_, s) => {
      const [cx, cy, z] = [1.5 * P, 21.5, 2.5], at = (i: number, r: number, h: number): V3 => [cx + Math.sin((i / RING) * 6.2832) * r, cy - Math.cos((i / RING) * 6.2832) * r, h], round = (r: number, h: number) => Array.from({ length: 40 }, (_, i): V3 => at((i / 40) * RING, r, h));
      return {
        foot: [cx - 18.4, s.table ? -LEG - 3 : -1.7, cx + 18.4, cy + 18.4], tall: 5.6, grips: s.table ? [0, 1, 2, 3].map((i) => ({ at: [i * P, -LEG - 1, 3.2] as V3, dir: [0, -1, 0] as V3 })) : [],
        draw: (g) => {
          if (s.table) { g.box(-P / 2, -1.7 - P, 1.9, 4 * P, P, 2.4, 'black', { hatch: 0, w: 1.1 }); for (let i = 0; i < 4; i++) g.box(i * P - 0.32, -LEG - 2.4, 2.9, 0.64, LEG - 1, 0.64, 'gold', { hatch: 0, w: 0.7 }); } else { g.box(-P / 2, -P / 2, 0, 4 * P, P, 2.5, 'black', { hatch: 4, w: 1.1 }); for (let i = 0; i < 4; i++) thin(g, i * P, 0, -LEG, LEG); }
          g.box(-1.7, -1.7, z, 4 * P + 0.8, 7, 1.6, mask.black, { hatch: 0, w: 1.1 });
          for (let i = 0; i < 36; i++) { const a = (i / 36) * RING, b = ((i + 1.02) / 36) * RING; g.prism([at(a, 11.7, 0), at(a, 18.4, 0), at(b, 18.4, 0), at(b, 11.7, 0)].map(([x, y]) => [x, y] as const), z, 1.6, mask.black, { hatch: 0, w: 0 }); }
          for (const r of [11.7, 18.4]) for (const h of [z, z + 1.6]) g.line(round(r, h).map((p) => g.p(...p)), { stroke: 'ink', w: 1.2 }, 0, true);
          g.fresh(0.02);
          ['5V', 'DI', 'DO', 'G'].forEach((t, i) => g.text(i * P, 2.4, z + 1.6, t, 1, { fill: 'laser' }));
          for (let i = 0; i < RING; i++) { const [x, y] = at(i, 15, 0); g.within(x, y, z + 1.6, rad(i * 30), () => { g.box(-2.5, -2.5, 0, 5, 5, 1.5, 'white', { hatch: 0, w: 1 }); g.disc(0, 0, 1.5, 1.9, { fill: 'lens', stroke: 'ink', w: 0.8 }); }); }
        },
        lamps: Array.from({ length: RING }, (_, i): Lamp => ({ at: at(i, 15, z + 3.2), r: 2.1, hex: '#ffffff', of: String(i) })),
      };
    },
    wish: '5V NEO - GND',
    sample: ({ pin: at, n, t }) => {
      const g = at('DIN'); if (!g) return null;
      const [o, v] = [n('ring'), n('head')];
      return { inc: ['#include <Adafruit_NeoPixel.h>'], top: [`Adafruit_NeoPixel ${o}(12, ${g}, NEO_GRB + NEO_KHZ800);`], setup: [`${o}.begin();`, `${o}.setBrightness(60);`], out: (on, level) => [`int ${v} = ${level ? `${level} * 12 / 100` : 'millis() / 90 % 12'};`, `for (int i = 0; i < 12; i++) ${o}.setPixelColor(i, ${level ? `i < ${v}` : `i == ${v}`} ? ${on ? `((${on}) ? ${o}.Color(255, 60, 20) : ${o}.Color(0, 160, 90))` : `${o}.Color(0, 150, 255)`} : 0);   // ${t('satu titik berlari melingkar', 'one dot runs around')}`, `${o}.show();`] };
    },
  },
  {
    kind: kind('laser', 'light', L('Modul laser KY-008', 'KY-008 laser module'), 'row', 'SIG~S X1~+ GND', L('Titik merah yang lurus dan jauh', 'A straight red dot that reaches far'), L('Dipakai untuk penunjuk atau alarm sinar yang terputus. Jangan pernah mengarahkannya ke mata.', 'Used as a pointer or for an alarm that trips when the beam is broken. Never aim it at an eye.'), [], 'laser ky-008 merah red dioda pointer alarm sinar beam'),
    build: ({ R, D, leg, inner }) => { R('r', leg('SIG'), inner('a'), 82); D('0', inner('a'), leg('GND'), LED.red.model); },
    age: ({ heat, watts, was }) => heat(220, watts('0') + watts('r'), 1, 140, 'volts', Math.abs(was('0'))),
    draw: (_, s) => upright('laser', s, { w: 15, h: 18.5, mat: mask.black, deep: 13, front: (g, f) => { g.rod(f.x + 7.5, 0.8, f.z + 11, 11, 3, 'y', 'gold'); g.rod(f.x + 7.5, 11.8, f.z + 11, 0.4, 1.4, 'y', 'black', { w: 0.8 }); g.box(f.x + 1.4, 0.8, f.z + 3, 3, 0.9, 1.6, 'black', { hatch: 0, w: 0.8 }); g.text(f.x + 11, 0.8, f.z + 3.2, 'KY-008', 1.3, { fill: 'laser', face: 'f' }); }, lamps: (f) => [{ at: [f.x + 7.5, 12.6, f.z + 11], r: 1.8, hex: '#ff3b2f', of: '0' }] }),
    wish: 'P - GND', sample: switched('SIG', 'LASER', 800),
  },
  {
    kind: { ...kind('irled', 'light', L('LED inframerah', 'Infrared LED'), 'free', 'A K', L('Lampu yang tidak terlihat mata', 'A lamp your eyes cannot see'), L('Isi dari setiap remote TV. Mata kita tidak melihat cahayanya, tetapi kamera HP biasanya bisa. Tetap butuh resistor seperti LED biasa.', 'The heart of every TV remote. Our eyes miss its light, though a phone camera usually sees it. It needs a resistor like any other LED.'), [], 'infrared inframerah ir led remote pemancar transmitter 940nm'), span: 1 },
    legged: true,
    build: ({ D, n }) => D('', n[0], n[1], IR),
    age: ({ heat, watts, was }) => heat(LED_RTH, watts(), 0.9, 140, 'current', Math.abs(was())),
    lamp: ({ was, hw, pin: at, leg }) => { const g = at(leg('A')), v = g === null ? undefined : hw.out[`nec${g}`], sends = Array.isArray(v) && hw.ms < v[1]; return { a: Math.min(0.5, Math.abs(was()) * 26) + (sends ? 0.4 : 0) }; },
    draw: (_, s) => { const x = s.span / 2, z = 3; return twoLegs(s.span, 3, z + 6.6, (g) => { reach(g, s.span, x - 1.1, x + 1.1, z); g.cyl(x, 0, z, 2.9, 1, '#3a3550', { w: 1.1, hatch: false }); g.cyl(x, 0, z + 1, 2.5, 3.2, '#4b4468', { dome: true, hatch: false, w: 1.3 }); }, { lamps: [{ at: [x, 0, z + 3.4], r: 2.4, hex: '#b48cff', of: '0' }] }); },
    wish: 'R GND',
    sample: ({ pin: at, n, t }) => { const g = at('A', true); if (!g) return null; const v = n('beamAt'); return { inc: ['#include <IRremote.h>'], vars: [`unsigned long ${v} = 0;`], setup: [`IrSender.begin(${g});`], out: (on) => [`if (${on ? `(${on}) && ` : ''}millis() - ${v} > 1500) {   // ${t('kode yang sama dengan tombol CH- di remote', 'the same code as the CH- button of the remote')}`, `  ${v} = millis();`, '  IrSender.sendNEC(0x00, 0x45, 0);', '}'] }; },
  },
  {
    kind: { ...kind('speaker', 'light', L('Speaker kecil 8 Ω', 'Small 8 Ω speaker'), 'free', '+ -', L('Pengeluar nada dan musik sederhana', 'Plays tones and simple tunes'), L('Kumparannya hanya 8 Ω, jadi kalau langsung ke pin arusnya terlalu besar. Pasang resistor 220 Ω di depannya, atau pakai transistor supaya lebih keras.', 'Its coil is only 8 Ω, so straight on a pin it draws too much current. Put a 220 Ω resistor in front, or use a transistor to make it louder.'), [], 'speaker pengeras suara musik music tone nada 8 ohm audio'), span: 4, aside: true },
    build: ({ R, n }) => R('', n[0], n[1], 8),
    age: ({ heat, watts, was }) => heat(160, watts(), 3, 150, 'current', Math.abs(was())),
    draw: (_, s) => { const x = s.span / 2; return twoLegs(s.span, 14, 9, (g) => { for (const [a, b, c] of [[0, -3, 'red.t'], [s.span, 3, 'black.l']] as const) g.wire([[a, 0, s.table ? 0.8 : -LEG], [a, 0, 1.6], [x + b, -3, 2.4]], 5, c); g.cyl(x, -17, 0.4, 14, 2.6, 'steel', {}); g.cyl(x, -17, 3, 12.6, 0.5, 'black', { hatch: false, w: 1.1 }); g.fresh(0.02); for (const r of [11.6, 9.6]) g.disc(x, -17, 3.5, r, { stroke: 'black.e', w: 1 }, 26); g.cyl(x, -17, 3.5, 5, 0.6, 'black', { dome: true, hatch: false, w: 1.1 }); }, { foot: [Math.min(-1, x - 14.2), -31.2, Math.max(s.span + 1, x + 14.2), 1.4] }); },
    wish: 'R GND',
    sample: ({ pin: at, n, t }) => { const g = at('+', true); if (!g) return null; const [N, T, v] = [n('SPEAKER'), n('TUNE'), n('note')]; return { top: [def(N, g), `const int ${T}[8] = {262, 294, 330, 349, 392, 440, 494, 523};   // ${t('do re mi fa sol la si do dalam hertz', 'do re mi fa sol la ti do in hertz')}`], setup: [`pinMode(${N}, OUTPUT);`], out: (on) => [`int ${v} = millis() / 250 % 16;`, `if (${on ? `(${on}) && ` : ''}${v} < 8) tone(${N}, ${T}[${v}]); else noTone(${N});`] }; },
  },
];
