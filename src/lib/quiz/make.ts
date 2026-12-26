import { si } from '../format';
import { LAB } from '../i18n/labs';
import { fill, L, type L10n } from '../i18n/types';
import { encode } from '../physics/resistor';
import { compile } from '../runtime/compile';
import type { Board } from '../runtime/diag';
import { Machine } from '../runtime/machine';
import { compilePython } from '../runtime/python';
import { Runner } from '../runtime/runner';
import { KINDS } from '../sandbox/catalog';
import type { Cat, Kind } from '../sandbox/kinds';
import type { Card } from './bank';
import type { Dice } from './dice';
import type { Choice, Level, Option } from './types';

/** A number the way each language writes it. */
export const local = (s: string): L10n => L(s.replace(/(\d)\.(\d)/g, '$1,$2'), s);
const val = (v: number, unit: string, digits = 3) => local(si(v, unit, digits));
const plain = (v: number, unit = '') => local(`${Number(v.toPrecision(3))}${unit}`);

type Making = Omit<Choice, 'type' | 'options' | 'right' | 'level'>;
/** Shuffles one right and three wrong answers. Wrong ones that look like the right one or like each other drop out, and the next one takes their place. */
export function ask(dice: Dice, level: Level, q: Making, right: Option, wrong: readonly Option[]): Choice {
  const face = (o: Option) => o.part ?? o.text!.en, seen = new Set([face(right)]), rest: Option[] = [];
  for (const o of wrong) if (rest.length < 3 && !seen.has(face(o))) { seen.add(face(o)); rest.push(o); }
  const options = dice.mix([right, ...rest]);
  return { ...q, type: 'choice', level, options, right: options.indexOf(right) };
}
const say = (t: L10n): Option => ({ text: t });
export const fromCard = (dice: Dice, level: Level, c: Card): Choice => ask(dice, level, c, say(c.options[0]), c.options.slice(1).map(say));

// Parts ------------------------------------------------------------------------
const EASY: readonly Cat[] = ['light', 'sense', 'climate', 'input', 'move', 'screen'], RARE: readonly Cat[] = ['meter', 'basic', 'power', 'logic', 'link', 'board'];
/** Kinds whose one line says enough to tell them apart. Boards and rare chips come later. */
export const known = (level: 1 | 2): readonly Kind[] => KINDS.filter((k) => (level === 1 ? EASY : RARE).includes(k.cat) && k.id !== 'wire' && k.id !== 'res');
/** The same line in the middle of a sentence. */
export const soft = (t: L10n): L10n => { const f = (s: string) => (/^.[A-Z\d]/.test(s) ? s : s[0].toLowerCase() + s.slice(1)); return { id: f(t.id), en: f(t.en) }; };
const MEET = L('Kenal komponen', 'Know your parts');
/** The first sentence, which is enough for a hint. */
const opening = (t: L10n): L10n => { const f = (s: string) => s.split(/\. (?=[A-Z\d])/)[0].replace(/\.$/, ''); return { id: f(t.id), en: f(t.en) }; };
/** Which part does this, or what does this part do. The others come from other shelves, so only one can be right. */
export function part(dice: Dice, level: 1 | 2, k: Kind): Choice {
  const others = dice.mix(KINDS.filter((x) => x.cat !== k.cat && x.cat !== 'basic' && x.id !== 'wire')).filter((x, i, all) => all.findIndex((y) => y.cat === x.cat) === i).slice(0, 3);
  const base = { id: `part.${k.id}`, topic: MEET, hint: opening(k.text), why: fill(L('Ini {name}. {text}.', 'This is the {name}. {text}.'), { name: k.name, text: { id: k.text.id.replace(/\.$/, ''), en: k.text.en.replace(/\.$/, '') } }), more: `/?part=${k.id}` };
  if (dice.below(2)) return ask(dice, level, { ...base, ask: fill(L('Alat mana yang cocok dengan ini: {plain}?', 'Which part fits this line: {plain}?'), { plain: soft(k.plain) }) }, { part: k.id }, others.map((o) => ({ part: o.id })));
  return ask(dice, level, { ...base, id: `job.${k.id}`, ask: L('Apa tugas alat ini?', 'What does this part do?'), pic: { part: k.id } }, say(k.plain), others.map((o) => say(o.plain)));
}

// Sums ----------------------------------------------------------------------------
type Sum = (d: Dice) => Making & { right: L10n; wrong: L10n[] };
const [BASIC, LED, POWER, SENSE, MOVE, PINS] = [L('Hitungan dasar', 'Basic sums'), L('LED', 'LEDs'), L('Daya', 'Power'), L('Sensor', 'Sensors'), L('Motor', 'Motors'), L('Pin', 'Pins')];
const E12 = [10, 12, 15, 18, 22, 27, 33, 39, 47, 56, 68, 82];
const id = <T extends string>(n: T, v: object) => `${n}.${Object.values(v).join('.')}`;

const SUMS: Readonly<Record<Level, readonly Sum[]>> = {
  1: [
    function bands(d) {
      const m = d.pick(E12), e = 1 + d.below(4), ohms = m * 10 ** e, b = encode(ohms, 4)!.bands;
      return { id: id('bands', { ohms }), topic: L('Kode warna', 'Colour code'), ask: L('Berapa nilai resistor ini?', 'What is the value of this resistor?'), pic: { bands: b }, right: val(ohms, 'Ω'), wrong: d.mix([ohms * 10, ohms / 10, (Math.floor(m / 10) + (m % 10) * 10) * 10 ** e, ohms * 100].filter((x) => x >= 1)).map((x) => val(x, 'Ω')),
        hint: L('Dua gelang pertama adalah angka, dan gelang ketiga adalah jumlah nol di belakangnya', 'The first two bands are digits, and the third is the number of zeros after them'),
        why: fill(L('{a} berarti {x}, {b} berarti {y}, dan {c} menambahkan {z} nol di belakangnya', e === 1 ? '{a} means {x}, {b} means {y}, and {c} adds one zero' : '{a} means {x}, {b} means {y}, and {c} adds {z} zeros'), { a: up(LAB.hues[b[0]]), b: LAB.hues[b[1]], c: LAB.hues[b[2]], x: Math.floor(m / 10), y: m % 10, z: e }), more: '/learn#bands' };
    },
    function ohm(d) {
      const v = d.pick([3, 5, 9, 12]), r = d.pick([100, 220, 330, 470, 1000, 2200, 4700, 10000]), i = v / r;
      return { id: id('ohm', { v, r }), topic: BASIC, ask: fill(L('Resistor {r} dipasang di antara kutub sumber {v} V. Berapa arus yang mengalir?', 'A {r} resistor sits across a {v} V supply. How much current flows?'), { r: val(r, 'Ω'), v }), right: val(i, 'A'), wrong: d.mix([i * 10, i / 10, i * 2, i / 2]).map((x) => val(x, 'A')),
        hint: L('Arus sama dengan tegangan dibagi hambatan', 'Current is voltage divided by resistance'), why: fill(L('{v} dibagi {r} sama dengan {i}', '{v} divided by {r} makes {i}'), { v, r, i: val(i, 'A') }), more: '/learn#laws' };
    },
    function row(d) {
      const [a, b] = d.some([100, 220, 330, 470, 680, 1000, 2200], 2);
      return { id: id('row', { a: Math.min(a, b), b: Math.max(a, b) }), topic: BASIC, ask: fill(L('Resistor {a} dan {b} dipasang berderet. Berapa hambatan totalnya?', 'A {a} and a {b} resistor sit in a row. What is their total resistance?'), { a: val(a, 'Ω'), b: val(b, 'Ω') }), right: val(a + b, 'Ω'), wrong: d.mix([(a * b) / (a + b), Math.abs(a - b), (a + b) / 2]).map((x) => val(x, 'Ω')),
        hint: L('Arusnya harus melewati keduanya satu per satu', 'The current has to pass both of them, one after the other'), why: fill(L('Kalau berderet, hambatannya tinggal dijumlahkan menjadi {t}', 'In a row the values simply add up to {t}'), { t: val(a + b, 'Ω') }), more: '/learn#laws' };
    },
    function code(d) {
      const [m, e] = d.pick([[10, 3], [10, 4], [10, 5], [22, 3], [47, 2], [47, 4], [22, 4], [33, 3]] as const), pf = m * 10 ** e, f = pf * 1e-12;
      return { id: id('cap', { m, e }), topic: L('Kapasitor', 'Capacitors'), ask: fill(L('Kapasitor keramik kecil bertulisan {n}. Berapa nilainya?', 'A small ceramic capacitor says {n}. What is its value?'), { n: `${m}${e}` }), right: val(f, 'F'), wrong: d.mix([f * 10, f / 10, f * 100, f * 1000]).map((x) => val(x, 'F')),
        hint: L('Dua angka pertama ditulis apa adanya, angka ketiga jumlah nolnya, dan satuannya pikofarad', 'Write down the first two digits, add as many zeros as the third says, and count in picofarads'), why: fill(L('{m} diikuti {e} nol berarti {pf} pF, yaitu {f}', '{m} followed by {e} zeros is {pf} pF, which is {f}'), { m, e, pf, f: val(f, 'F') }) };
    },
  ],
  2: [
    function led(d) {
      const c = d.pick([{ n: L('merah', 'red'), vf: 2 }, { n: L('biru', 'blue'), vf: 3 }, { n: L('putih', 'white'), vf: 3 }]), v = d.pick([5, 9, 12]), ma = d.pick([10, 15, 20]), r = (v - c.vf) / (ma / 1000), up12 = (x: number) => { const k = 10 ** (Math.floor(Math.log10(x)) - 1); return (E12.find((q) => q * k >= x * 0.999) ?? 100) * k; }, best = up12(r);
      return { id: id('led', { v, ma, c: c.vf, n: c.n.en }), topic: LED, ask: fill(L('LED {c} memakai {vf} V dan harus menyala dengan {ma} mA dari sumber {v} V. Resistor mana yang paling pas?', 'A {c} LED takes {vf} V and should run at {ma} mA from {v} V. Which resistor fits best?'), { c: c.n, vf: c.vf, ma, v }), right: val(best, 'Ω'), wrong: [up12(r * 12), up12(r / 9), up12(r * 60), up12(r / 20)].map((x) => val(x, 'Ω')),
        hint: L('Kurangi dulu tegangan sumbernya dengan tegangan LED, lalu bagi dengan arusnya', 'Take the LED voltage off the supply first, then divide by the current'), why: fill(L('Sisa {d} V dibagi {a} A menghasilkan {r}, lalu naik ke nilai toko terdekat yaitu {b}', 'The remaining {d} V divided by {a} A gives {r}, and the next value a shop sells is {b}'), { d: v - c.vf, a: plain(ma / 1000), r: val(r, 'Ω'), b: val(best, 'Ω') }), more: '/learn#laws' };
    },
    function divider(d) {
      const v = d.pick([5, 9, 12]), [a, b] = d.pick([[1, 1], [1, 2], [2, 1], [1, 3], [3, 1], [10, 5], [2, 3], [3, 2]]), k = d.pick([1000, 2000, 5000]), out = (v * b) / (a + b);
      return { id: id('div', { v, a: a * k, b: b * k }), topic: BASIC, ask: fill(L('Resistor {a} di atas dan {b} di bawah membagi {v} V. Berapa tegangan di tengahnya?', 'A {a} resistor on top and {b} below divide {v} V. What is the voltage in the middle?'), { a: val(a * k, 'Ω'), b: val(b * k, 'Ω'), v }), right: val(out, 'V'), wrong: [a === b ? v / 4 : v - out, out / 2, v, out * 1.5, v * 0.9, v / 5].map((x) => val(x, 'V')),
        hint: L('Tegangan terbagi sesuai besar hambatannya. Yang dibaca adalah bagian resistor bawah.', 'The voltage splits in proportion to the resistances. You read the share of the lower one.'), why: fill(L('{v} dikali {b} dibagi jumlah keduanya, yaitu {s}, sama dengan {o}', '{v} times {b} divided by the sum of both, {s}, makes {o}'), { v, b: val(b * k, 'Ω'), s: val((a + b) * k, 'Ω'), o: val(out, 'V') }), more: '/learn#laws' };
    },
    function adc(d) {
      const esp = d.below(2) === 1, [top, n] = esp ? [3.3, 4096] : [5, 1024], share = d.pick([0.25, 0.5, 0.75]), read = n * share, volts = top * share;
      return { id: id('adc', { esp, share }), topic: PINS, ask: fill(L('`analogRead()` di {b} memberi {n}. Berapa kira-kira tegangan di pinnya?', '`analogRead()` on {b} returns {n}. Roughly what is the voltage at the pin?'), { b: esp ? L('ESP32', 'an ESP32') : L('Arduino Uno', 'an Arduino Uno'), n: read }), right: val(volts, 'V'), wrong: d.mix([top * (1 - share) === volts ? top / 8 : top * (1 - share), top, volts / 10, (esp ? 5 : 3.3) * share]).map((x) => val(x, 'V')),
        hint: fill(L('Angka {n} mewakili {t} V', 'The number {n} stands for {t} V'), { n: n - 1, t: local(String(top)) }), why: fill(L('{r} adalah {p}% dari {n}, jadi tegangannya {p}% dari {t} V', '{r} is {p}% of {n}, so the voltage is {p}% of {t} V'), { r: read, p: share * 100, n, t: local(String(top)) }), more: '/learn#laws' };
    },
    function pwm(d) {
      const n = d.pick([51, 64, 102, 128, 153, 191, 204]), p = Math.round((n / 255) * 100);
      return { id: id('pwm', { n }), topic: PINS, ask: fill(L('`analogWrite(9, {n})` membuat pinnya menyala berapa persen dari waktunya?', '`analogWrite(9, {n})` keeps the pin on for how much of the time?'), { n }), right: local(`${p}%`), wrong: d.mix([n === 128 ? 25 : 100 - p, Math.round(n / 10.23), Math.min(99, Math.round(n / 1.8)), Math.round(p / 3)]).map((x) => local(`${x}%`)),
        hint: L('Nilai terbesarnya 255, bukan 100', 'The largest value is 255, not 100'), why: fill(L('{n} dibagi 255 sekitar {p}%, jadi rata-ratanya {v} di Uno', '{n} divided by 255 is about {p}%, so the average is {v} on an Uno'), { n, p, v: val((5 * n) / 255, 'V', 2) }), more: '/learn#laws' };
    },
    function echo(d) {
      const cm = d.pick([10, 15, 20, 25, 30, 40, 50, 60, 80, 100]), us = Math.round((cm * 2) / 0.0343);
      return { id: id('echo', { cm }), topic: SENSE, ask: fill(L('Gema sensor ultrasonik kembali setelah {us} mikrodetik. Berapa jarak bendanya? Suara menempuh 0,0343 cm per mikrodetik.', 'The echo of an ultrasonic sensor returns after {us} microseconds. How far is the object? Sound covers 0.0343 cm per microsecond.'), { us }), right: local(`${cm} cm`), wrong: [cm * 2, cm / 2, cm * 4, cm * 10].map((x) => local(`${x} cm`)),
        hint: L('Suaranya menempuh jarak itu dua kali', 'The sound covers that distance twice'), why: fill(L('{us} dikali 0,0343 sekitar {t} cm untuk pergi dan pulang, jadi bendanya {cm} cm di depan', '{us} times 0.0343 is about {t} cm there and back, so the object is {cm} cm away'), { us, t: cm * 2, cm }), more: '/learn#laws' };
    },
    function side(d) {
      const n = d.pick([2, 3, 4, 5]), r = d.pick([100, 220, 330, 1000, 10000, 4700]);
      return { id: id('side', { n, r }), topic: BASIC, ask: fill(L('{n} resistor {r} dipasang sejajar. Berapa hambatan totalnya?', '{n} resistors of {r} sit side by side. What is their total resistance?'), { n, r: val(r, 'Ω') }), right: val(r / n, 'Ω'), wrong: [r * n, r, r / (n + 2), r / n / 10].map((x) => val(x, 'Ω')),
        hint: L('Semakin banyak jalan, semakin mudah arusnya lewat', 'The more ways there are, the easier it is for the current'), why: fill(L('{n} jalan yang sama membuat arusnya {n} kali lebih mudah lewat, jadi {r} dibagi {n} sama dengan {t}', '{n} equal ways let {n} times the current through, so {r} divided by {n} is {t}'), { n, r: val(r, 'Ω'), t: val(r / n, 'Ω') }), more: '/learn#laws' };
    },
    function hours(d) {
      const [mah, ma] = d.pick([[2000, 100], [1000, 50], [2500, 500], [2200, 110], [600, 30], [3000, 250], [1200, 400], [2000, 80]]), h = mah / ma;
      return { id: id('hours', { mah, ma }), topic: POWER, ask: fill(L('Baterai {mah} mAh memberi daya ke rangkaian yang memakai {ma} mA. Kira-kira berapa jam tahannya?', 'A {mah} mAh battery feeds a circuit that takes {ma} mA. Roughly how many hours does it last?'), { mah, ma }), right: hour(h), wrong: d.mix([h / 2, h * 2, h * 10, h / 10]).map(hour),
        hint: L('mAh artinya miliampere dikali jam', 'mAh means milliamperes times hours'), why: fill(L('{mah} dibagi {ma} sama dengan {h}. Dalam praktiknya sedikit lebih pendek karena tegangannya turun lebih dulu.', '{mah} divided by {ma} is {h}. In practice it is a little less, because the voltage sags before that.'), { mah, ma, h: hour(h) }), more: '/?fig=power' };
    },
    function heat(d) {
      const v = d.pick([3, 5, 9, 12]), r = d.pick([47, 100, 150, 220, 330]), w = (v * v) / r;
      return { id: id('heat', { v, r }), topic: POWER, ask: fill(L('Resistor {r} dipasang di {v} V. Berapa daya yang diubahnya menjadi panas?', 'A {r} resistor sits across {v} V. How much power does it turn into heat?'), { r: val(r, 'Ω'), v }), right: val(w, 'W'), wrong: [v / r, w * 10, w / 4, w * 3].map((x) => val(x, 'W')),
        hint: L('Daya sama dengan tegangan dikali tegangan, lalu dibagi hambatan', 'Power is voltage times voltage, divided by resistance'), why: fill(L('{v} kali {v} dibagi {r} sama dengan {w}. Resistor kecil yang umum hanya sanggup 0,25 W.', '{v} times {v} divided by {r} is {w}. The usual small resistor only takes 0.25 W.'), { v, r, w: val(w, 'W') }), more: '/learn#laws' };
    },
  ],
  3: [], // code to read, see `reading`
  4: [
    function rc(d) {
      const r = d.pick([1000, 4700, 10000, 22000, 47000, 100000]), c = d.pick([1e-6, 1e-5, 1e-4]), t = r * c;
      return { id: id('rc', { r, c }), topic: BASIC, ask: fill(L('Kapasitor {c} diisi lewat resistor {r}. Setelah berapa lama isinya mencapai 63%?', 'A {c} capacitor charges through {r}. After how long is it 63% full?'), { c: val(c, 'F'), r: val(r, 'Ω') }), right: val(t, 's'), wrong: d.mix([t * 5, t / 10, t * 10, t / 5]).map((x) => val(x, 's')),
        hint: L('Waktu itu disebut satu konstanta waktu, yaitu hambatan dikali kapasitas', 'That time is called one time constant: resistance times capacitance'), why: fill(L('{r} dikali {c} sama dengan {t}. Setelah lima kalinya, kapasitornya terisi lebih dari 99%.', '{r} times {c} is {t}. After five times as long it is more than 99% full.'), { r: val(r, 'Ω'), c: val(c, 'F'), t: val(t, 's') }), more: '/learn#laws' };
    },
    function fet(d) {
      const i = d.pick([2, 3, 4, 5]), m = d.pick([20, 25, 40, 50, 100]), w = i * i * (m / 1000);
      return { id: id('fet', { i, m }), topic: POWER, ask: fill(L('MOSFET dengan hambatan {m} mΩ mengalirkan {i} A ke motor. Berapa panas yang muncul di MOSFET-nya?', 'A MOSFET with {m} mΩ passes {i} A to a motor. How much heat appears in the MOSFET?'), { m, i }), right: val(w, 'W'), wrong: [i * (m / 1000), w * 10, w * 2, w / 10, w * 5].map((x) => val(x, 'W')),
        hint: L('Pakai arus kuadrat dikali hambatan, dan ingat mΩ itu seperseribu ohm', 'Use the current squared times the resistance, and remember that mΩ is a thousandth of an ohm'), why: fill(L('{i} kali {i} kali {r} Ω sama dengan {w}. Karena arusnya dikuadratkan, arus dua kali lipat berarti panas empat kali lipat.', '{i} times {i} times {r} Ω is {w}. As the current is squared, twice the current means four times the heat.'), { i, r: local(String(m / 1000)), w: val(w, 'W') }), more: '/?part=nmos' };
    },
    function regulator(d) {
      const v = d.pick([9, 12, 15]), ma = d.pick([100, 200, 300, 500]), w = ((v - 5) * ma) / 1000;
      return { id: id('reg', { v, ma }), topic: POWER, ask: fill(L('Regulator linear mengubah {v} V menjadi 5 V untuk beban {ma} mA. Berapa daya yang terbuang sebagai panas?', 'A linear regulator makes 5 V from {v} V for a load of {ma} mA. How much power is lost as heat?'), { v, ma }), right: val(w, 'W'), wrong: [(5 * ma) / 1000, (v * ma) / 1000, w / 5, w * 3].map((x) => val(x, 'W')),
        hint: L('Yang terbuang hanya selisih tegangannya', 'Only the voltage difference is lost'), why: fill(L('Selisih {d} V dikali {a} A sama dengan {w}. Efisiensinya hanya {e}%.', 'The difference of {d} V times {a} A is {w}. Its efficiency is only {e}%.'), { d: v - 5, a: local(String(ma / 1000)), w: val(w, 'W'), e: Math.round(500 / v) }), more: '/?part=reg7805' };
    },
    function stepper(d) {
      const rpm = d.pick([30, 60, 90, 120, 150, 300]), micro = d.pick([1, 2, 4, 8, 16]), hz = (200 * micro * rpm) / 60;
      return { id: id('step', { rpm, micro }), topic: MOVE, ask: fill(L('Motor stepper 200 langkah memakai microstep {m}. Berapa pulsa per detik untuk {rpm} putaran per menit?', 'A 200 step motor runs {m}. How many pulses per second give {rpm} turns a minute?'), { m: micro === 1 ? L('penuh', 'in full steps') : L(`1/${micro}`, `with 1/${micro} microsteps`), rpm }), right: num(hz), wrong: [hz * 60, 200 * micro, hz / 2, hz * 4].map(num),
        hint: L('Hitung dulu pulsa untuk satu putaran, lalu kalikan dengan putaran per detik', 'First work out the pulses of one turn, then multiply by the turns per second'), why: fill(L('Satu putaran butuh {p} pulsa, dan {rpm} putaran per menit sama dengan {r} putaran per detik. Hasilnya {hz} pulsa per detik.', 'One turn takes {p} pulses, and {rpm} turns a minute is {r} turns a second. That makes {hz} pulses per second.'), { p: num(200 * micro), rpm, r: local(String(rpm / 60)), hz: num(hz) }), more: '/learn#laws' };
    },
    function pid(d) {
      const kp = d.pick([2, 3, 4, 5]), kd = d.pick([4, 6, 8, 10]), e = d.pick([3, 4, 5, 6, 8]), was = e + d.pick([-2, -1, 1, 2]), out = kp * e + kd * (e - was);
      return { id: id('pid', { kp, kd, e, was }), topic: MOVE, ask: fill(L('Pengendali memakai Kp = {kp} dan Kd = {kd}. Galatnya sekarang {e} dan sebelumnya {was}. Berapa koreksinya?', 'A controller uses Kp = {kp} and Kd = {kd}. The error is {e} now and was {was} before. What is the correction?'), { kp, kd, e, was }), right: num(out), wrong: [kp * e, kp * e - kd * (e - was), kp * e + kd * e, kd * e + kp * (e - was)].concat(out + 1, out - 3, out + 7).map(num),
        hint: L('Kp dikali galat sekarang, ditambah Kd dikali perubahannya', 'Kp times the error now, plus Kd times its change'), why: fill(L('{kp} dikali {e} sama dengan {p}. Perubahannya {c}, dan dikali {kd} menjadi {q}. Jumlahnya {o}.', '{kp} times {e} is {p}. The change is {c}, and times {kd} that is {q}. Together they make {o}.'), { kp, e, p: num(kp * e), c: num(e - was), kd, q: num(kd * (e - was)), o: num(out) }), more: '/?fig=arena' };
    },
    function wheel(d) {
      const cm = d.pick([6, 6.5, 8, 10]), rpm = d.pick([60, 100, 120, 200, 300]), v = (Math.PI * (cm / 100) * rpm) / 60;
      return { id: id('wheel', { cm, rpm }), topic: MOVE, ask: fill(L('Roda berdiameter {cm} cm berputar {rpm} kali per menit. Berapa kecepatan robotnya?', 'A wheel {cm} cm across turns {rpm} times a minute. How fast is the robot?'), { cm: local(String(cm)), rpm }), right: speed(v), wrong: [v / Math.PI, v * 2, v * 6, v / 4].map(speed),
        hint: L('Satu putaran memajukan robotnya sejauh keliling roda', 'One turn moves the robot by the circumference of the wheel'), why: fill(L('Kelilingnya {c} cm. Dikali {r} putaran per detik, robotnya maju {v}.', 'The circumference is {c} cm. Times {r} turns a second, the robot moves at {v}.'), { c: local((Math.PI * cm).toFixed(1)), r: plain(rpm / 60), v: speed(v) }), more: '/?fig=l298n' };
    },
    function limit(d) {
      const n = d.pick([3, 4, 5, 6]), ma = d.pick([12, 15, 18]), t = n * ma;
      return { id: id('limit', { n, ma }), topic: LED, ask: fill(L('{n} LED yang masing-masing memakai {ma} mA dipasang sejajar di satu pin Arduino Uno. Apa penilaian yang tepat?', '{n} LEDs of {ma} mA each hang side by side on one pin of an Arduino Uno. What is the right verdict?'), { n, ma }), right: fill(L('{t} mA, terlalu besar untuk satu pin', '{t} mA, too much for one pin'), { t }), wrong: [fill(L('{t} mA, masih aman', '{t} mA, still fine'), { t }), fill(L('{t} mA, karena arusnya terbagi', '{t} mA, because the current is shared'), { t: Math.round(ma / n) }), fill(L('{t} mA, sama seperti satu LED', '{t} mA, the same as one LED'), { t: ma })],
        hint: L('Pin Uno dirancang untuk 20 mA, dan 40 mA adalah batas mutlaknya', 'An Uno pin is made for 20 mA, and 40 mA is its absolute limit'), why: fill(L('Arus di cabang yang sejajar dijumlahkan, jadi totalnya {n} kali {ma} mA. Pakai transistor, atau bagi ke beberapa pin.', 'Currents of parallel branches add up, so the total is {n} times {ma} mA. Use a transistor, or spread them over several pins.'), { n, ma }), more: '/learn#laws' };
    },
  ],
};
function up(t: L10n): L10n { const f = (s: string) => s[0].toUpperCase() + s.slice(1); return { id: f(t.id), en: f(t.en) }; }
function hour(h: number): L10n { const s = local(String(Number(h.toPrecision(3)))); return { id: `${s.id} jam`, en: `${s.en} ${h === 1 ? 'hour' : 'hours'}` }; }
function num(v: number): L10n { const s = `${v < 0 ? '−' : ''}${Number(Math.abs(v).toPrecision(5))}`; return local(s); }
function speed(v: number): L10n { return local(`${Number(v.toPrecision(2))} m/s`); }
export const sums = (level: Level) => SUMS[level].length;
export function sum(dice: Dice, level: Level, n: number): Choice {
  const { right, wrong, ...q } = SUMS[level][n](dice);
  return ask(dice, level, q, say(right), [...wrong.map(say)]);
}

// Code to read ---------------------------------------------------------------------
/** What a program really prints. The answer to a reading question is never typed in by hand. */
export function printed(code: string, board: Board): string[] {
  const c = board === 'rpi' ? compilePython(code) : compile(code, board);
  if (!c.ok) throw new Error(c.diags.map((x) => x.msg.en).join(' '));
  const m = new Machine(board);
  new Runner(m, c.js).run(4e5, 4000);
  return m.serial.out.split('\n').map((x) => x.trim()).filter(Boolean);
}
const setup = (body: string, top = '') => `${top ? `${top}\n\n` : ''}void setup() {\n  Serial.begin(9600);\n${body.split('\n').map((l) => `  ${l}`).join('\n')}\n}\n\nvoid loop() {}`;
type Read = (d: Dice) => { id: string; code: string; py?: boolean; hint: L10n; why: (out: string) => L10n; wrong: (out: string) => (string | number)[] };
const near = (o: string) => { const n = Number(o); return [n + 1, n - 1, n * 2, n + 10]; };
const READS: readonly Read[] = [
  (d) => { const [a, k, n] = [d.below(5), 2 + d.below(4), 3 + d.below(4)]; return { id: id('for', { a, k, n }), code: setup(`int x = ${a};\nfor (int i = 0; i < ${n}; i++) {\n  x += ${k};\n}\nSerial.println(x);`), hint: L('Hitung berapa kali isinya dijalankan. Mulainya dari 0.', 'Count how often the inside runs. It starts at 0.'), why: () => fill(L('Perulangannya berjalan {n} kali, dari i = 0 sampai {m}. Nilai awalnya {a}, dan setiap kali ditambah {k}.', 'The loop runs {n} times, from i = 0 to {m}. It starts at {a} and adds {k} each time.'), { n, m: n - 1, a, k }), wrong: () => [a + k * (n + 1), a + k * (n - 1), k * n + (a ? 0 : 1), a + k + n] }; },
  (d) => { const [a, b] = d.pick([[7, 2], [9, 4], [11, 3], [17, 5], [10, 4], [13, 2]]); return { id: id('int', { a, b }), code: setup(`int a = ${a};\nint b = ${b};\nSerial.println(a / b);`), hint: L('Keduanya bilangan bulat, jadi hasilnya juga', 'Both are whole numbers, so the result is one too'), why: (o) => fill(L('Pembagian dua `int` membuang angka di belakang koma, jadi hasilnya {o}. Tulis `{a}.0 / {b}` kalau pecahannya dibutuhkan.', 'Dividing two `int`s drops what comes after the point, which leaves {o}. Write `{a}.0 / {b}` when you need the fraction.'), { o, a, b }), wrong: (o) => [(a / b).toFixed(2), Number(o) + 1, a % b === Number(o) ? a - b : a % b, a * b] }; },
  (d) => { const n = 20 + d.below(40), m = d.pick([3, 4, 5, 7]); return { id: id('mod', { n, m }), code: setup(`int n = ${n};\nSerial.println(n % ${m});`), hint: L('Tanda % memberi sisa pembagian', 'The % sign gives the remainder of a division'), why: (o) => fill(L('{n} dibagi {m} menghasilkan {q} dan bersisa {o}', '{n} divided by {m} goes {q} times and leaves {o}'), { n, m, q: Math.floor(n / m), o }), wrong: (o) => [Math.floor(n / m), m - Number(o), Number(o) + 1, (n / m).toFixed(1)] }; },
  (d) => { const v = d.pick([256, 512, 768, 1023, 0]), t = d.pick([255, 180, 100]); return { id: id('map', { v, t }), code: setup(`int v = ${v};\nSerial.println(map(v, 0, 1023, 0, ${t}));`), hint: L('`map()` memindahkan angka dari satu rentang ke rentang lain dan membuang pecahannya', '`map()` moves a number from one range to another and drops the fraction'), why: (o) => fill(L('{v} dari 1023 dibawa ke rentang 0 sampai {t}, dan pecahannya dibuang sehingga menjadi {o}', '{v} out of 1023 is carried over to 0 to {t}, and without the fraction that is {o}'), { v, t, o }), wrong: (o) => [v, t - Number(o) === Number(o) ? t : t - Number(o), Math.round(Number(o) / 2) + 3, Number(o) + 25] }; },
  (d) => { const [a, b] = d.pick([[30000, 5000], [32767, 1], [20000, 20000], [32000, 1000], [25000, 10000]]); return { id: id('wrap', { a, b }), code: setup(`int a = ${a};\nint b = ${b};\nint c = a + b;\nSerial.println(c);`), hint: L('Di Arduino Uno, `int` hanya muat sampai 32.767', 'On an Arduino Uno an `int` only holds up to 32,767'), why: (o) => fill(L('{s} tidak muat di `int` 16 bit, jadi hitungannya melompat ke {o}. Pakai `long` untuk angka sebesar itu.', '{s} does not fit in a 16 bit `int`, so the count jumps round to {o}. Use `long` for numbers this large.'), { s: a + b, o: o.replace('-', '−') }), wrong: () => [a + b, 32767, 0, 65535] }; },
  (d) => { const n = 12 + d.below(20), k = 3 + d.below(4); return { id: id('while', { n, k }), code: setup(`int n = ${n};\nint count = 0;\nwhile (n > 0) {\n  n -= ${k};\n  count++;\n}\nSerial.println(count);`), hint: L('Kurangi terus sampai angkanya nol atau kurang, lalu hitung berapa kali', 'Keep subtracting until it is zero or less, and count the rounds'), why: (o) => fill(L('{n} dikurangi {k} terus-menerus. Baru setelah {o} kali hasilnya tidak lagi lebih besar dari nol.', '{k} is taken off {n} again and again. Only after {o} rounds is the result no longer above zero.'), { n, k, o }), wrong: (o) => [Number(o) - 1, Number(o) + 1, n - k, n % k || k + 9] }; },
  (d) => { const l = d.some([3, 5, 8, 12, 17, 21, 30], 4), i = 1 + d.below(3); return { id: id('list', { l: l.join('-'), i }), code: setup(`Serial.println(pins[${i}]);`, `int pins[4] = {${l.join(', ')}};`), hint: L('Nomor pertama di sebuah array adalah 0', 'The first place of an array has the number 0'), why: (o) => fill(L('Hitungannya mulai dari 0, jadi `pins[{i}]` adalah isi ke-{n}, yaitu {o}', 'Counting starts at 0, so `pins[{i}]` is item number {n}, which is {o}'), { i, n: i + 1, o }), wrong: (o) => [l[i - 1], ...l.filter((x) => String(x) !== o), i] }; },
  (d) => { const [lo, hi] = d.pick([[0, 100], [10, 90], [0, 255]]), v = d.pick([hi + 40, lo - 15, hi + 5]); return { id: id('clamp', { lo, hi, v }), code: setup(`int v = ${v};\nSerial.println(constrain(v, ${lo}, ${hi}));`), hint: L('`constrain()` menahan angka supaya tidak keluar dari batasnya', '`constrain()` keeps a number inside its limits'), why: (o) => fill(L('{v} berada di luar batas {lo} sampai {hi}, jadi hasilnya berhenti di {o}', '{v} lies outside {lo} to {hi}, so the result stops at {o}'), { v: String(v).replace('-', '−'), lo, hi, o }), wrong: (o) => [v, o === String(hi) ? lo : hi, Math.round((lo + hi) / 2), hi - lo + 1] }; },
  (d) => { const a = 2 + d.below(4), b = 3 + d.below(5); return { id: id('fn', { a, b }), code: setup(`Serial.println(twice(${a}) + ${b});`, 'int twice(int x) {\n  return x * 2;\n}'), hint: L('Kerjakan fungsinya dulu, baru penjumlahannya', 'Work out the function first, then the sum'), why: () => fill(L('`twice({a})` menghasilkan {t}, lalu ditambah {b}', '`twice({a})` gives {t}, and then {b} is added'), { a, t: a * 2, b }), wrong: () => [(a + b) * 2, a + b, a * 2, a * 2 * b] }; },
  (d) => { const n = 3 + d.below(5); return { id: id('range', { n }), py: true, code: `total = 0\nfor i in range(${n}):\n    total += i\nprint(total)`, hint: L('`range()` berhenti sebelum angka terakhirnya', '`range()` stops before its last number'), why: (o) => fill(L('`range({n})` memberi 0 sampai {m}, dan jumlahnya {o}', '`range({n})` gives 0 to {m}, which adds up to {o}'), { n, m: n - 1, o }), wrong: (o) => [(n * (n + 1)) / 2, n, Number(o) - 1, n * n] }; },
  (d) => { const w = d.pick(['ROBOT', 'SENSOR', 'MOTOR', 'JAMBI']), a = 1 + d.below(2), b = a + 2; return { id: id('slice', { w, a }), py: true, code: `word = "${w}"\nprint(word[${a}:${b}])`, hint: L('Hurufnya dihitung dari 0, dan angka kedua tidak ikut', 'Letters count from 0, and the second number is left out'), why: (o) => fill(L('Yang diambil adalah huruf nomor {a} sampai {m}, yaitu {o}', 'It takes letters number {a} to {m}, which is {o}'), { a, m: b - 1, o }), wrong: () => [w.slice(a, b + 1), w.slice(a - 1, b - 1), w.slice(a + 1, b + 1), w.slice(a - 1, b)] }; },
  (d) => { const l = d.some([4, 7, 9, 12, 15, 18, 22, 25], 5), k = d.pick([8, 10, 14]); return { id: id('comp', { l: l.join('-'), k }), py: true, code: `values = [${l.join(', ')}]\nbig = [v for v in values if v > ${k}]\nprint(len(big))`, hint: fill(L('Hitung berapa angka yang lebih besar dari {k}', 'Count the numbers above {k}'), { k }), why: (o) => fill(L('Ada {o} angka yang lebih besar dari {k}, dan `len()` menghitungnya', 'There are {o} numbers above {k}, and `len()` counts them'), { o, k }), wrong: (o) => [5 - Number(o), 5, Number(o) + 1, Number(o) - 1].map((x) => Math.abs(x)) }; },
];
export const reads = READS.length;
export function reading(dice: Dice, n: number): Choice {
  const q = READS[n](dice), out = printed(q.code, q.py ? 'rpi' : 'uno').at(-1)!, face = (v: string | number) => say(local(String(v).replace(/^-/, '−')));
  return ask(dice, 3, { id: q.id, topic: L('Membaca kode', 'Reading code'), ask: q.py ? L('Apa yang dicetak program Python ini?', 'What does this Python program print?') : L('Apa yang muncul di Serial Monitor kalau kode ini jalan di Arduino Uno?', 'What shows up in the Serial Monitor when an Arduino Uno runs this?'), pic: { code: q.code, ...(q.py ? { py: true } : {}) }, hint: q.hint, why: q.why(out) }, face(out), [...q.wrong(out), ...(Number.isFinite(Number(out)) ? near(out) : [])].map(face));
}
