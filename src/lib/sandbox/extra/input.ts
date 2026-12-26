import { amount, range, toggle } from '../../curriculum/common';
import { L } from '../../i18n/types';
import { P } from '../../render/parts';
import type { V3 } from '../../solid/solid';
import { box3, BACK, FRONT, LEG, leg as pin, onLegs, type Grip } from '../forms';
import { kind, VALUE } from '../kinds';
import { clamp, much, rad, yes } from './kit';
import type { Making, PartDef } from './types';

const track = ({ R, n, num }: Making) => { const [o, w] = [num('ohms', 1e4), clamp(num('pos', 50) / 100, 0, 1)]; R('', n[0], n[1], o * (1 - w) + 2); R('b', n[1], n[2], o * w + 2); };
const turn = (name: string, v: string) => much('W', name, v, { read: ({ full }, N) => `map(analogRead(${N}), 0, ${full}, 0, 100)`, on: '> 50', why: ['knobnya lewat dari setengah', 'the knob is past half way'], level: (x) => x });
const OHMS = amount('ohms', VALUE, 100, 1e6, 'Ω', 1e4, [1e3, 1e4, 1e5], true);

export const INPUT_PARTS: readonly PartDef[] = [
  {
    kind: kind('trimmer', 'input', L('Trimpot', 'Trimmer potentiometer'), 'row', 'A W B', L('Potensiometer kecil yang diputar dengan obeng', 'A small potentiometer you turn with a screwdriver'), L('Dipakai untuk setelan yang jarang diubah, misalnya kontras layar atau batas sensor. Cara pasangnya sama dengan potensiometer.', 'Used for settings you rarely touch, such as the contrast of a screen or the threshold of a sensor. It connects like any potentiometer.'), [range('pos', L('Putaran', 'Turn'), 0, 100, 1, '%', 50), OHMS], 'trimpot trimmer potensiometer potentiometer 103 3362 obeng screwdriver'),
    legged: true, build: track, age: ({ heat, watts, was }) => heat(300, watts() + watts('b'), 2, 200, 'heat', Math.abs(was())),
    draw: () => onLegs(3, [-1.8, -4, 6.9, 3.2], 6, (g) => { for (let i = 0; i < 3; i++) pin(g, i * P, 0, -LEG, LEG + 0.4); g.box(P - 3.5, -3.6, 0.4, 7, 6.8, 4.8, 'blue', { hatch: 5 }); g.fresh(); g.disc(P, -0.4, 5.2, 2.6, { fill: 'white.t', stroke: 'ink', w: 1 }); g.text(P, 3.25, 2, '103', 1.6, { fill: 'laser', face: 'f' }); }, { knobs: [{ id: 'pos', box: box3(P - 4, -4.4, 0, 8, 8, 8) }] }),
    poseKey: (v) => String(Math.round(Number(v.pos) / 2) * 2),
    pose: (g, v) => g.within(P, -0.4, 5.25, rad(-135 + Math.round(Number(v.pos) / 2) * 5.4), () => { for (const [w, d] of [[0.7, 4], [2.4, 0.7]] as const) g.box(-w / 2, -d / 2, 0, w, d, 0.25, 'black', { hatch: 0, w: 0.7 }); g.flat([[-0.5, -2.4], [0.5, -2.4], [0, -1.6]], 0.3, { fill: 'red.t' }); }),
    wish: 'V A GND', world: ['pos'], sample: turn('TRIM', 'setting'),
  },
  {
    kind: kind('slide', 'input', L('Potensiometer geser', 'Slide potentiometer'), 'row', 'A W B', L('Tuas geser seperti di meja pengatur suara', 'A fader like the ones on a sound desk'), L('Menggeser tuasnya sama saja dengan memutar knob. Enak untuk mengatur kecepatan motor karena posisinya langsung terlihat.', 'Sliding the lever does the same as turning a knob. It suits motor speed because you can see its position at a glance.'), [range('pos', L('Geseran', 'Slide'), 0, 100, 1, '%', 30), OHMS], 'potensiometer geser slide fader potentiometer mixer volume'),
    legged: true, build: track, age: ({ heat, watts, was }) => heat(200, watts() + watts('b'), 2, 200, 'heat', Math.abs(was())),
    draw: () => onLegs(3, [-20, -9, 25.2, 1.6], 18, (g) => { for (let i = 0; i < 3; i++) pin(g, i * P, 0, -LEG, LEG + 0.4); g.box(-20, -8.6, 0.4, 45, 9, 6.6, 'steel', { hatch: 6 }); g.fresh(); g.flat([[-15.5, -5], [20.6, -5], [20.6, -3.2], [-15.5, -3.2]], 7, { fill: 'black.r', stroke: 'ink', w: 1 }); for (let i = 0; i <= 10; i++) g.line([g.p(-14 + i * 3.32, -7.6, 7), g.p(-14 + i * 3.32, i % 5 ? -6.8 : -6.2, 7)], { stroke: 'ink', w: 1 }); }, { knobs: [{ id: 'pos', box: box3(-20, -9, 0, 45, 10, 18) }] }),
    poseKey: (v) => String(Math.round(Number(v.pos))),
    pose: (g, v) => { const x = -14 + Math.round(Number(v.pos)) * 0.332; g.box(x - 0.7, -4.8, 7, 1.4, 1.4, 6, 'steel', { hatch: 0, w: 1 }); g.slab(x - 3.2, -8, 11, 6.4, 7.8, 5.4, 1, 'black', { hatch: 5, w: 1.3 }); g.flat([[x - 0.4, -8], [x + 0.4, -8], [x + 0.4, -0.2], [x - 0.4, -0.2]], 16.5, { fill: 'white.t' }); },
    wish: 'V A GND', world: ['pos'], sample: turn('SLIDER', 'slider'),
  },
  {
    kind: kind('dipsw', 'input', L('Sakelar DIP 4 kutub', '4 way DIP switch'), 'dip', '1 2 3 4 5 6 7 8', L('Empat sakelar kecil dalam satu kotak', 'Four tiny switches in one box'), L('Dipakai untuk memilih alamat atau mode alat tanpa mengubah kode. Empat sakelar berarti ada 16 pilihan.', 'Used to choose an address or a mode without touching the code. Four switches give 16 choices.'), [1, 2, 3, 4].map((i) => toggle(`s${i}`, L(`Sakelar ${i}`, `Switch ${i}`), i === 1)), 'dip switch sakelar kecil alamat address mode biner binary'),
    legged: true, looks: ['s1', 's2', 's3', 's4'],
    build: ({ R, n, p }) => { for (let i = 0; i < 4; i++) if (p.v[`s${i + 1}`]) R(`${i}`, n[i], n[7 - i], 0.05); },
    draw: (v) => ({ foot: [-1.6, -9, 9.3, 1.4], tall: 8, grips: Array.from({ length: 8 }, (_, i) => ({ at: i < 4 ? [i * P, 0.4, 0.9] as V3 : [(7 - i) * P, -8, 0.9] as V3, dir: i < 4 ? FRONT : BACK })), draw: (g) => { for (let i = 0; i < 4; i++) for (const y of [0, -7.62]) pin(g, i * P, y, -LEG, LEG + 0.6); g.box(-1.5, -8.6, 0.4, 10.6, 9.6, 5, 'red', { hatch: 6 }); g.fresh(); g.text(-0.2, -7, 5.4, 'ON', 1.3, { fill: 'laser', weight: 700 }); for (let i = 0; i < 4; i++) { const x = i * P, on = v[`s${i + 1}`] === true; g.flat([[x - 0.8, -5.9], [x + 0.8, -5.9], [x + 0.8, -1.9], [x - 0.8, -1.9]], 5.4, { fill: 'black.r', stroke: 'ink', w: 0.7 }); g.box(x - 0.7, on ? -5.8 : -3.8, 5.4, 1.4, 1.8, 1.1, 'white', { hatch: 0, w: 0.9 }); g.text(x, 0.2, 5.4, String(i + 1), 1.3, { fill: 'laser' }); } } }),
    wish: 'D D D D GND GND GND GND', world: ['s1', 's2', 's3', 's4'],
    sample: ({ pin: at, n, t }) => { const g = [1, 2, 3, 4].map((i) => at(String(i))); if (g.some((x) => !x)) return null; const [N, v] = [n('DIPS'), n('choice')]; return { top: [`const byte ${N}[4] = {${g.join(', ')}};`], vars: [`int ${v} = 0;`], setup: [`for (int i = 0; i < 4; i++) pinMode(${N}[i], INPUT_PULLUP);`], read: [`${v} = 0;`, `for (int i = 0; i < 4; i++) if (digitalRead(${N}[i]) == LOW) ${v} += 1 << i;   // ${t('sakelar 1 bernilai 1, lalu 2, 4, dan 8', 'switch 1 counts 1, then 2, 4 and 8')}`], show: [[v, v]], on: `${v} > 0`, why: ['ada sakelar yang menyala', 'one of the switches is on'] }; },
  },
  {
    kind: kind('limit', 'input', L('Sakelar batas', 'Limit switch'), 'row', 'COM NO NC', L('Memberi tahu kalau sesuatu sudah mentok', 'Says when something has reached the end'), L('Tuasnya tertekan saat ditabrak. Printer 3D dan pintu otomatis memakainya untuk tahu kapan harus berhenti.', 'Its lever is pushed in when something bumps it. 3D printers and automatic doors use one to know when to stop.'), [toggle('hit', L('Tuas tertekan', 'Lever pushed'), false)], 'limit switch microswitch endstop sakelar batas mentok printer 3d'),
    legged: true, build: ({ R, n, s }) => R('', n[0], s.on ? n[1] : n[2], 0.05), age: ({ s, p, held }) => { s.on = held || p.v.hit === true; },
    draw: () => onLegs(3, [-8, -4, 13, 3.4], 16, (g) => { for (let i = 0; i < 3; i++) pin(g, i * P, 0, -LEG, LEG + 0.6); g.box(-7.4, -3.2, 0.4, 20, 6.4, 10, 'black', { hatch: 6 }); for (const x of [-4.6, 9.8]) g.rod(x, 3.2, 3.4, 0.15, 1.5, 'y', 'white', { w: 0.9 }); g.text(2.6, 3.25, 5, 'KW12', 2, { fill: 'laser', face: 'f' }); }, { knobs: [{ id: 'press', box: box3(-8, -3.4, 0, 21, 6.8, 17) }] }),
    poseKey: (v, q) => (v.hit || q.down ? 'down' : 'up'),
    pose: (g, v, _s, q) => { const h = v.hit || q.down ? 11 : 14.4; g.box(-1, -1, 10.4, 2, 2, h - 10.6, 'red', { hatch: 0, w: 0.9 }); g.poly([g.p(-6.6, -2, 10.6), g.p(-6.6, 2, 10.6), g.p(12.6, 2, h), g.p(12.6, -2, h)], { fill: 'steel.t', stroke: 'ink', w: 1.2 }); g.rod(11.4, -2, h + 1.8, 4, 1.8, 'y', 'white', { w: 1.1 }); },
    wish: 'GND D -', push: { label: L('Tabrak tuasnya', 'Bump the lever') }, sample: yes('NO', 'LIMIT', 'hit', 'tuasnya tertekan', 'the lever is pushed', 'LOW', true),
  },
  {
    kind: kind('estop', 'input', L('Tombol darurat', 'Emergency stop'), 'table', '1 2', L('Tombol merah besar untuk menghentikan semuanya', 'The big red button that stops everything'), L('Kontaknya selalu tersambung dan putus saat ditekan. Karena itu, kabel yang copot pun ikut menghentikan mesin.', 'Its contact is always closed and opens when you hit it. That way a wire that comes loose also stops the machine.'), [toggle('hit', L('Tombol ditekan', 'Button hit'), false)], 'emergency stop tombol darurat merah besar mushroom nc keselamatan safety mesin machine'),
    roomy: true, build: ({ R, n, s }) => { if (!s.on) R('', n[0], n[1], 0.05); }, age: ({ s, p, held }) => { s.on = held || p.v.hit === true; },
    draw: () => ({ foot: [0, 0, 44, 48], tall: 46, grips: [14, 30].map((x): Grip => ({ at: [x, 47, 6], dir: FRONT })), draw: (g) => { g.slab(0, 0, 0, 44, 44, 26, 3, 'yellow', { hatch: 7 }); for (const x of [14, 30]) { g.rod(x, 44, 6, 3.4, 2.4, 'y', 'steel', { w: 1 }); } g.text(22, 44, 16, 'STOP', 7, { fill: 'ink', face: 'f', weight: 850 }); g.cyl(22, 21, 26, 11, 3, 'black', { hatch: false }); g.cyl(22, 21, 29, 6, 5, 'black', { hatch: false }); }, knobs: [{ id: 'press', box: box3(4, 3, 26, 36, 36, 22) }] }),
    poseKey: (v, q) => (v.hit || q.down ? 'down' : 'up'),
    pose: (g, v, _s, q) => { const z = v.hit || q.down ? 30.5 : 34; g.cyl(22, 21, z, 15, 5, 'red', { w: 1.4 }); g.cyl(22, 21, z + 5, 12.6, 1.6, 'red', { dome: true, hatch: false, w: 1.2 }); },
    wish: 'D GND', push: { label: L('Pukul tombolnya', 'Hit the button') }, sample: yes('1', 'STOP', 'stopped', 'tombol daruratnya ditekan', 'the emergency button is hit', 'HIGH', true),
  },
];
