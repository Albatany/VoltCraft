import { DEVICES, metaOf } from '../curriculum/meta';
import type { FigureId } from '../curriculum/ids';
import { L, type L10n, type Lang } from '../i18n/types';
import { encode, parseValue, type Encoded } from '../physics/resistor';
import { KINDS } from '../sandbox/catalog';
import { KITS } from '../sandbox/kits';
import { BOX } from '../i18n/box';
import { TEMPLATES } from '../sandbox/recipes';
import { NAV } from '../site';
import { PUZZLES } from './puzzles';

export type Group = 'device' | 'command' | 'part' | 'project' | 'puzzle' | 'page';
/** Things that happen right where somebody is. */
export type Command = 'thermal' | 'exploded' | 'puzzles' | 'dark' | 'light' | 'english' | 'indonesia' | 'paper' | 'solder' | 'blocks' | 'meter' | 'scope' | 'run' | 'power' | 'sound' | 'projects';
export interface Entry { id: string; group: Group; name: L10n; hint: L10n; /** More words it answers to. */ find: string; /** Names that mean exactly this, so they always come first. */ alias?: string }

const command = (id: Command, name: L10n, hint: L10n, find: string): Entry => ({ id, group: 'command', name, hint, find });
const COMMANDS: readonly Entry[] = [
  command('thermal', L('Tampilan termal', 'Thermal view'), L('Lihat bagian mana yang panas', 'See which parts run hot'), 'thermal termal heat panas suhu x-ray inframerah'),
  command('exploded', L('Tampilan terurai', 'Exploded view'), L('Buka papannya lapis demi lapis', 'Open the board layer by layer'), 'exploded explode urai lapisan layer pcb dalam inside tembaga copper'),
  command('puzzles', L('Teka-teki rangkaian rusak', 'Broken circuit puzzles'), L('Sepuluh rangkaian minta diperbaiki', 'Ten circuits that want to be fixed'), 'debug challenge tantangan puzzle rusak broken fault'),
  command('dark', L('Mode gelap', 'Dark mode'), L('Kertas biru tua untuk malam hari', 'Midnight blueprint paper'), 'dark gelap malam midnight blueprint tema theme'),
  command('light', L('Mode terang', 'Light mode'), L('Kertas gambar yang terang', 'Bright drafting paper'), 'light terang siang drafting paper tema theme'),
  command('english', L('Ganti ke bahasa Inggris', 'Switch to English'), L('Semua tulisan berganti', 'Every word changes'), 'english inggris language bahasa en'),
  command('indonesia', L('Ganti ke bahasa Indonesia', 'Switch to Indonesian'), L('Semua tulisan berganti', 'Every word changes'), 'indonesia indonesian language bahasa id'),
  command('paper', L('Sertifikat lab', 'Lab certificate'), L('Lihat kemajuanmu dan unduh sertifikatnya', 'See your progress and download the certificate'), 'certificate sertifikat piagam blueprint progress kemajuan'),
  command('solder', L('Solder sendiri', 'Solder it yourself'), L('Kamu yang memegang soldernya', 'You hold the iron'), 'hold solder interactive iron timah menyolder manual'),
  command('blocks', L('Blok Visual', 'Visual blocks'), L('Susun kode tanpa mengetik', 'Build code without typing'), 'blok block visual scratch logika logic tanpa kode no code'),
  command('meter', L('Multimeter', 'Multimeter'), L('Ukur volt, ampere, atau ohm', 'Measure volts, amps or ohms'), 'multimeter voltmeter ukur measure volt ampere ohm tester avometer'),
  command('scope', L('Osiloskop', 'Oscilloscope'), L('Lihat bentuk sinyalnya', 'See the shape of a signal'), 'oscilloscope osiloskop sinyal signal gelombang wave'),
  command('run', L('Unggah dan jalankan', 'Upload and run'), L('Kirim kodemu ke papan', 'Send your code to the board'), 'upload run unggah jalankan compile kompilasi start'),
  command('power', L('Nyalakan atau matikan daya', 'Switch the power on or off'), L('Colok atau cabut USB', 'Plug the USB in or out'), 'power daya usb colok plug nyala mati'),
  command('sound', L('Efek suara', 'Sound effects'), L('Nyalakan atau matikan bunyinya', 'Switch the sounds on or off'), 'sound suara bunyi effects efek mute senyap'),
  command('projects', L('Proyek jadi', 'Finished projects'), L('Buka satu, lalu ubah sesukamu', 'Open one and change whatever you like'), 'template project proyek contoh example kit'),
];
/** Short names people type for a device, next to what it is called here. */
const ALSO: Partial<Record<FigureId, string>> = {
  uno: 'arduino atmega328p', led: 'resistor gelang warna band colour code ohm', active: 'diode dioda kapasitor capacitor transistor mosfet relay', power: 'divider pembagi tegangan level shifter regulator baterai battery', esp32: 'esp32 esp32s3 wifi iot wroom',
  tb6612: 'tb6612 tb6612fng driver motor dc', l298n: 'l298n l298 driver motor dc h-bridge', a4988: 'a4988 stepper nema 17 printer 3d', pca9685: 'pca9685 servo 16 channel kanal', mpu6050: 'mpu6050 gyro accelerometer imu', sense: 'hc-sr04 ultrasonic ultrasonik sonar line garis ir tcrt5000', node: 'dht22 ldr relay smart home rumah pintar', display: 'oled ssd1306 lcd 1602 layar screen display i2c',
  sandbox: 'breadboard meja table bench kosong empty rakit build', arena: 'arena line follower robot maze labirin lomba race pid',
};
/** What somebody types who wants to go straight there. */
const JUMP: Partial<Record<FigureId, string>> = { uno: 'uno arduino', esp32: 'esp32', l298n: 'l298n l298', tb6612: 'tb6612 tb6612fng', a4988: 'a4988', pca9685: 'pca9685', mpu6050: 'mpu6050', display: 'oled', node: 'dht22', sandbox: 'breadboard', arena: 'arena' };
/** Everything there is to find. The same list for both languages, because people mix them. */
export const entries = (): Entry[] => [
  ...COMMANDS,
  ...[metaOf('sandbox'), metaOf('arena'), ...DEVICES].map((m): Entry => ({ id: m.id, group: 'device', name: m.name, hint: m.track, find: ALSO[m.id] ?? '', alias: JUMP[m.id] })),
  { id: 'slab', group: 'part', name: BOX.slab, hint: BOX.slabText, find: 'breadboard papan lubang protoboard' },
  ...KINDS.filter((k) => k.id !== 'wire').map((k): Entry => ({ id: k.id, group: 'part', name: k.name, hint: k.plain, find: `${k.id} ${k.find}` })),
  ...[...TEMPLATES, ...KITS].map((t): Entry => ({ id: t.id, group: 'project', name: t.name, hint: t.text, find: 'proyek project' })),
  ...PUZZLES.map((p): Entry => ({ id: p.id, group: 'puzzle', name: p.name, hint: p.goal, find: 'teka-teki puzzle debug' })),
  ...NAV.filter((n) => n.href !== '/').map((n): Entry => ({ id: n.href, group: 'page', name: n.label, hint: n.hint ?? n.label, find: n.href.slice(1) })),
];

/** Letters and digits only count, so `HC SR04`, `hc-sr04` and `HCSR04` are one and the same. */
const flat = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const tight = (s: string) => flat(s).replace(/ /g, '');
const WEIGHT: Record<Group, number> = { device: 9, command: 8, part: 4, puzzle: 3, project: 2, page: 5 };
/** How well one word of the question fits one text, from 0 to 100. */
function fit(word: string, s: string): number {
  const words = flat(s).split(' '), all = tight(s);
  if (all === word) return 100;
  if (words.includes(word)) return 86;
  if (words.some((w) => w.startsWith(word))) return 66 - Math.min(20, words.findIndex((w) => w.startsWith(word)) * 3);
  if (all.startsWith(word)) return 60;
  return word.length > 2 && all.includes(word) ? 34 : 0;
}
/** The best answers first. Every word has to fit somewhere, and a name counts for more than a keyword. */
export function search(all: readonly Entry[], question: string, lang: Lang, most = 24): Entry[] {
  const words = flat(question).split(' ').filter(Boolean);
  if (!words.length) return [];
  // `esp 32` and `l298 n` are also looked up as one word.
  const whole = words.join(''), asks = [words, ...(words.length > 1 ? [[whole]] : [])], scored: { e: Entry; n: number }[] = [];
  for (const e of all) {
    let best = e.alias?.split(' ').includes(whole) ? 120 : 0;
    for (const ask of asks) {
      let n = 0, every = true;
      for (const w of ask) { const s = Math.max(fit(w, e.name[lang]), fit(w, e.name[lang === 'id' ? 'en' : 'id']) * 0.94, fit(w, e.find) * 0.9, fit(w, e.id) * 0.97, fit(w, e.hint[lang]) * 0.35); if (!s) { every = false; break; } n += s; }
      if (every) best = Math.max(best, n / ask.length);
    }
    if (best) scored.push({ e, n: best + WEIGHT[e.group] - Math.min(6, e.name[lang].length / 12) });
  }
  return scored.sort((a, b) => b.n - a.n).slice(0, most).map((x) => x.e);
}
export interface Value extends Encoded { /** What was typed, in ohms. */ asked: number }
/** A resistance, when that is what somebody typed: `220 ohm`, `4.7k`, `4k7`, `10 kΩ`, `1M`. */
export function resistance(question: string): Value | null {
  const s = question.trim();
  // A bare number needs an end like `220`, and words like `3 servo` are no resistance.
  if (!/^\d[\d.,\s]*\s*(k|m|r|g|ω|Ω|ohm|ohms|kohm|mohm|kiloohm|megaohm|kω|mω|kΩ|MΩ|kilo ohm|mega ohm)?\s*\d*\s*(ohm|ohms|ω|Ω)?$/i.test(s)) return null;
  const plain = s.replace(/\s+/g, '').replace(/(kilo|mega)?ohms?$/i, (_, p?: string) => (p ? (p[0].toLowerCase() === 'k' ? 'k' : 'M') : '')).replace(/[ωΩ]$/, '').replace(/^(\d+)[rR]$/, '$1').replace(/^(\d+)r(\d+)$/i, '$1.$2').replace(/^(\d+)k(\d+)$/i, '$1.$2k').replace(/^(\d+)m(\d+)$/i, '$1.$2M').replace(/m$/, 'M');
  const ohms = parseValue(plain, 'Ω');
  if (ohms === null || ohms < 0.1 || ohms > 1e9) return null;
  const c = encode(ohms, 4);
  return c && { ...c, asked: ohms };
}
