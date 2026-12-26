import { amount, pick, toggle } from '../../curriculum/common';
import { L } from '../../i18n/types';
import { DIODE } from '../../physics/ratings';
import { axialD, dip, P, to220, to92 } from '../../render/parts';
import type { V3 } from '../../solid/solid';
import { BACK, chipShape, FRONT, LEG, leg as pin, onLegs, twoLegs, type Shape } from '../forms';
import { kind, VALUE } from '../kinds';
import { clamp, switched } from './kit';
import { IR } from './light';
import type { PartDef } from './types';

const FLIP = toggle('flip', L('Balik arah kaki', 'Reverse the legs'), false);
/** Eight legs, two amplifiers or comparators. The names follow the sheets of both chips, which share them. */
const DUAL = 'OUT1 IN1- IN1+ GND IN2+ IN2- OUT2 VCC';
const tall = (v: Readonly<Record<string, unknown>>, label: string): Shape => onLegs(3, [-3, -2, 8, 4], 20, (g) => { for (let i = 0; i < 3; i++) pin(g, i * P, 0.2, -LEG, LEG); g.within(P, 0, 0, v.flip ? Math.PI : 0, () => to220(g, 0, 0, label)); });

export const BASIC_PARTS: readonly PartDef[] = [
  {
    kind: { ...kind('zener', 'basic', L('Dioda zener', 'Zener diode'), 'free', 'A K', L('Penjaga supaya tegangan tidak kelewat tinggi', 'A guard that keeps voltage from getting too high'), L('Dipasang terbalik dengan garisnya ke positif, lalu menahan tegangan di angka yang kamu pilih. Selalu beri resistor di depannya.', 'Fitted backwards, with its stripe toward positive, it holds the voltage at the value you pick. Always put a resistor in front of it.'), [pick('volts', L('Tegangan zener', 'Zener voltage'), [[3.3, '3.3 V'], [4.3, '4.3 V'], [5.1, '5.1 V'], [9.1, '9.1 V'], [12, '12 V']], 5.1)], 'zener dioda diode 1n47 pelindung protection regulator tegangan'), span: 4 },
    legged: true, build: ({ D, V, n, inner, num }) => { D('', n[0], n[1], DIODE['1N4148'].model); D('b', n[1], inner('z'), DIODE['1N4007'].model); V('z', inner('z'), n[0], num('volts', 5.1) - 0.6); },
    age: ({ heat, watts, was }) => heat(96, Math.abs(watts()) + Math.abs(watts('b')) + Math.abs(watts('z')), 1.8, 200, 'heat', Math.max(Math.abs(was()), Math.abs(was('b')))),
    draw: (_, s) => twoLegs(s.span, 1.6, 3.4, (g) => { for (const x of [0, s.span]) pin(g, x, 0, -LEG, LEG); axialD(g, s.span / 2, 0, 'x', { span: s.span, len: Math.min(4.6, Math.max(2.6, s.span - 2)), r: 1.25, mat: 'orange' }); }),
    reads: ({ over }) => [[L('Tegangan K ke A', 'Voltage K to A'), `${over('K', 'A').toFixed(2)} V`]],
  },
  {
    kind: kind('pnp', 'basic', L('Transistor PNP BC557', 'BC557 PNP transistor'), 'row', 'C B E', L('Kebalikan dari transistor NPN', 'An NPN transistor turned upside down'), L('Menyala saat basisnya ditarik ke ground, jadi cocok dipasang di sisi positif. Sanggup 100 mA, cukup untuk LED atau buzzer.', 'It switches on when its base is pulled to ground, so it suits the positive side. It handles 100 mA, enough for LEDs or a buzzer.'), [FLIP], 'transistor pnp bc557 high side sisi positif'),
    legged: true, looks: ['flip'], build: ({ Q, n, p }) => { const [C, B, E] = p.v.flip ? [n[2], n[1], n[0]] : n; Q('', C, B, E, 250, true); },
    age: ({ heat, watts, was, s, dt, fail }) => { heat(200, watts(), 1.4, 150, 'heat', Math.abs(was())); s.stress = Math.abs(was()) > 0.2 ? s.stress + dt : 0; if (s.stress > 1.2) fail('current', Math.abs(was())); },
    draw: (v) => onLegs(3, [-1.4, -3, 6.6, 3], 8, (g) => { for (let i = 0; i < 3; i++) pin(g, i * P, 0, -LEG, LEG); g.within(P, 0, 0, v.flip ? Math.PI : 0, () => to92(g, 0, 0, 'BC557')); }),
    sample: ({ pin: at, n, t }) => { const g = at('B', true); if (!g) return null; const N = n('SWITCH_LOW'); return { top: [`const int ${N} = ${g};`], setup: [`pinMode(${N}, OUTPUT);`], out: (on) => [`digitalWrite(${N}, (${on ?? 'millis() / 1000 % 2 == 0'}) ? LOW : HIGH);   // ${t('PNP menyala saat basisnya LOW', 'a PNP switches on when its base is LOW')}`] }; },
  },
  {
    kind: kind('tip120', 'basic', L('Transistor Darlington TIP120', 'TIP120 Darlington transistor'), 'row', 'B C E', L('Penguat arus untuk motor yang lebih besar', 'A current booster for bigger motors'), L('Berisi dua transistor bertumpuk, jadi arus 1 mA di basis sudah bisa membuka lebih dari 1 A. Sekitar 1 sampai 2 V hilang menjadi panas di dalamnya.', 'It stacks two transistors, so 1 mA into the base already opens more than 1 A. About 1 to 2 V turns into heat inside it.'), [FLIP], 'tip120 darlington transistor npn motor besar daya power'),
    legged: true, looks: ['flip'], build: ({ Q, R, D, n, inner, p }) => { const [B, C, E] = p.v.flip ? [n[2], n[1], n[0]] : n, m = inner('m'); Q('a', C, B, m, 50); Q('', C, m, E, 40); R('1', B, m, 8000); R('2', m, E, 120); D('d', E, C, DIODE['1N4007'].model); },
    age: ({ heat, watts, was }) => heat(62, watts() + watts('a'), 3, 150, 'heat', Math.abs(was())), draw: (v) => tall(v, 'TIP120'), sample: switched('B', 'DRIVER'),
  },
  {
    kind: kind('pmos', 'basic', L('MOSFET kanal P IRF9540', 'IRF9540 P-channel MOSFET'), 'row', 'G D S', L('Sakelar di jalur positif', 'A switch for the positive line'), L('Terbuka saat G lebih rendah dari S. Sering dipakai supaya baterai tidak pernah tersambung terbalik.', 'It opens when G sits lower than S. People often use one so that a battery can never be connected the wrong way round.'), [FLIP], 'mosfet pmos irf9540 p channel high side pelindung baterai terbalik reverse polarity'),
    legged: true, looks: ['flip'], build: ({ M, R, n, p }) => { const [G, D, S] = p.v.flip ? [n[2], n[1], n[0]] : n; M('', D, G, S, 3, 0.714, true); R('g', G, S, 1e7); },
    age: ({ heat, watts, was }) => heat(62, watts(), 3, 175, 'heat', Math.abs(was())), draw: (v) => tall(v, 'IRF9540'),
  },
  {
    kind: { ...kind('coil', 'basic', L('Induktor', 'Inductor'), 'free', '1 2', L('Kumparan yang menyimpan arus sebentar', 'A coil that stores current for a moment'), L('Menahan perubahan arus yang mendadak. Saat diputus tiba-tiba, tegangannya melonjak, dan itulah yang dimanfaatkan modul penaik tegangan.', 'It resists sudden changes in current. Cut off at once, its voltage jumps, and that is exactly what a boost converter makes use of.'), [amount('henries', VALUE, 1e-6, 0.1, 'H', 1e-3, [1e-5, 1e-4, 1e-3, 1e-2], true)], 'induktor inductor kumparan coil lilitan choke filter henry'), span: 3 },
    legged: true, moving: true, build: ({ L: coil, R, n, inner, num }) => { coil('', n[0], inner('m'), num('henries', 1e-3)); R('r', inner('m'), n[1], 0.4); },
    age: ({ heat, watts, was }) => heat(70, watts('r'), 4, 150, 'heat', Math.abs(was())),
    draw: (_, s) => { const x = s.span / 2; return twoLegs(s.span, 4.6, 10, (g) => { for (const a of [0, s.span]) g.wire([[a, 0, -LEG], [a, 0, 0.6], [x + (a < x ? -3 : 3), 0, 1.4]], 1.8, 'copper.t', { smooth: false }); g.cyl(x, 0, 0.8, 4.4, 1.2, 'black', { hatch: false, w: 1.1 }); for (let i = 0; i < 6; i++) g.cyl(x, 0, 2 + i * 0.95, 3.7, 0.86, 'copper', { hatch: false, w: 0.8 }); g.cyl(x, 0, 7.7, 4.4, 1.2, 'black', { hatch: false, w: 1.1 }); g.cyl(x, 0, 8.9, 1.6, 0.4, 'black', { hatch: false, w: 0.8 }); }); },
  },
  {
    kind: kind('opto', 'basic', L('Optokopler PC817', 'PC817 optocoupler'), 'dip', 'A K E C', L('Meneruskan sinyal lewat cahaya', 'Passes a signal on as light'), L('LED di satu sisi menyinari transistor di sisi lain, jadi kedua rangkaian tidak bersentuhan sama sekali. LED di kaki A dan K tetap butuh resistor.', 'An LED on one side shines onto a transistor on the other, so the two circuits never touch. The LED on legs A and K still needs a resistor.'), [], 'optocoupler optokopler pc817 isolasi isolation galvanic'),
    legged: true, build: ({ D, Q, I, n, inner, was }) => { D('', n[0], n[1], IR); Q('q', n[3], inner('b'), n[2], 100); I('p', n[2], inner('b'), clamp(was(), 0, 0.05) / 100); },
    age: ({ heat, watts, was }) => heat(300, watts() + watts('q'), 1.2, 125, 'current', Math.abs(was())),
    draw: () => ({ foot: [-1.4, -8.6, 3.9, 1], tall: 5, grips: [0, 1, 2, 3].map((i) => ({ at: (i < 2 ? [i * P, 0.4, 0.9] : [(3 - i) * P, -8, 0.9]) as V3, dir: i < 2 ? FRONT : BACK })), draw: (g) => { for (let i = 0; i < 2; i++) for (const y of [0, -7.62]) pin(g, i * P, y, -LEG, LEG); dip(g, P / 2, -3.81, 4, 7.62, 0, '817', { lift: 0.6 }); } }),
    wish: 'R GND - -', sample: switched('A', 'OPTO', 1000, false),
  },
  {
    kind: kind('opamp', 'basic', L('Op-amp LM358', 'LM358 op-amp'), 'dip', DUAL, L('Penguat untuk sinyal yang kecil', 'An amplifier for small signals'), L('Satu chip berisi dua penguat. Sambungkan OUT ke IN- untuk membuat pengikut tegangan, atau pakai dua resistor supaya sinyalnya membesar. Keluarannya paling tinggi 1,5 V di bawah VCC.', 'One chip holds two amplifiers. Join OUT to IN- for a voltage follower, or add two resistors to make the signal bigger. Its output stops 1.5 V below VCC.'), [], 'op amp opamp lm358 penguat amplifier komparator operational'),
    legged: true, most: 34, build: ({ A, R, leg, supply }) => { R('', leg('VCC'), leg('GND'), 1e4); if (supply > 2.8) for (const i of [1, 2]) A(String(i), leg(`IN${i}+`), leg(`IN${i}-`), leg(`OUT${i}`), leg('GND'), 0.005, Math.max(0.01, supply - 1.5)); },
    age: ({ heat, watts, was }) => heat(120, watts() + watts('1') + watts('2'), 4, 150, 'heat', Math.max(Math.abs(was('1')), Math.abs(was('2')))), draw: () => chipShape(8, 'LM358'),
    wish: '- - - GND - - - 5V', reads: ({ over }) => [1, 2].map((i) => [{ id: `OUT${i}`, en: `OUT${i}` }, `${over(`OUT${i}`).toFixed(2)} V`] as const),
  },
  {
    kind: kind('comp', 'basic', L('Komparator LM393', 'LM393 comparator'), 'dip', DUAL, L('Membandingkan dua tegangan', 'Compares two voltages'), L('OUT turun ke ground saat IN- lebih tinggi dari IN+. Keluarannya tidak bisa mendorong ke atas, jadi pasang resistor 10 kΩ dari OUT ke VCC.', 'OUT drops to ground when IN- is higher than IN+. It cannot push upward by itself, so add a 10 kΩ resistor from OUT to VCC.'), [], 'komparator comparator lm393 bandingkan ambang threshold open collector'),
    legged: true, most: 37, build: ({ R, leg, gate, supply }) => { R('', leg('VCC'), leg('GND'), 1e4); if (supply > 1.9) for (const i of [1, 2]) if (!gate(String(i))) R(`o${i}`, leg(`OUT${i}`), leg('GND'), 60); },
    think: ({ at, latch, gate }) => { for (const i of [1, 2]) { const d = at(`IN${i}+`) - at(`IN${i}-`); latch(String(i), d > (gate(String(i)) ? -0.003 : 0.003)); } },
    age: ({ heat, watts }) => heat(120, watts() + watts('o1') + watts('o2'), 4, 150, 'heat'), draw: () => chipShape(8, 'LM393'),
    wish: '- - - GND - - - 5V', reads: ({ gate }) => [1, 2].map((i) => [{ id: `OUT${i}`, en: `OUT${i}` }, gate(String(i)) ? 'HIGH' : 'LOW'] as const),
  },
];
