import { amount } from '../format';
import { L, type L10n, type Lang } from '../i18n/types';
import type { LedColor } from '../physics/ratings';
import type { LabValue, SandboxPart } from '../storage/workspace';
import { colOf, DEEP, GRID, type Hole, join, LIMIT, railHoles, type Slab, wide } from './board';
import { defaults, KIND, seat } from './catalog';
import { shapeOf } from './shapes';
import { seatOf } from './table';

/**
 * Easy mode. A project is a short list of rules, each one "when this, do that".
 * From the same list `assemble` builds the circuit and `write` writes the sketch,
 * so any templates can be put together and the wiring always matches the code.
 */
export const SENSES = ['dist', 'light', 'temp', 'hum', 'soil', 'gas', 'knob', 'shake', 'move', 'clap', 'btn', 'always'] as const;
export type SenseId = (typeof SENSES)[number];
export const ACTS = ['led', 'blink', 'dim', 'beep', 'near', 'siren', 'song', 'servo', 'aim', 'fan', 'pump', 'pixel', 'rainbow', 'show', 'traffic'] as const;
export type ActId = (typeof ACTS)[number];
export type How = 'under' | 'over' | 'yes' | 'no' | 'toggle';
export const COLORS = ['red', 'yellow', 'green', 'blue', 'white'] as const satisfies readonly LedColor[];
export interface Rule { when: SenseId; how: How; at: number; act: ActId; hue: (typeof COLORS)[number] }

interface Sense {
  name: L10n;
  /** Variable in the sketch. */
  v: string;
  /** Measured in numbers: unit, limits, and where a rule starts. */
  num?: { unit: string; min: number; max: number; at: number; how: 'under' | 'over'; /** Values that map to nothing and to everything. */ span: [number, number] };
  yes?: { yes: L10n; no: L10n; toggle: L10n };
}
export const SENSE: Readonly<Record<SenseId, Sense>> = {
  dist: { name: L('Jarak', 'Distance'), v: 'distance', num: { unit: 'cm', min: 2, max: 400, at: 30, how: 'under', span: [0, 100] } },
  light: { name: L('Cahaya', 'Light'), v: 'light', num: { unit: '%', min: 0, max: 100, at: 30, how: 'under', span: [0, 100] } },
  temp: { name: L('Suhu', 'Temperature'), v: 'temperature', num: { unit: '°C', min: -10, max: 60, at: 30, how: 'over', span: [0, 50] } },
  hum: { name: L('Kelembapan udara', 'Humidity'), v: 'humidity', num: { unit: '%', min: 0, max: 100, at: 80, how: 'over', span: [0, 100] } },
  soil: { name: L('Kelembapan tanah', 'Soil moisture'), v: 'moisture', num: { unit: '%', min: 0, max: 100, at: 30, how: 'under', span: [0, 100] } },
  gas: { name: L('Gas atau asap', 'Gas or smoke'), v: 'gas', num: { unit: '%', min: 0, max: 100, at: 40, how: 'over', span: [0, 100] } },
  knob: { name: L('Putaran knob', 'Knob position'), v: 'knob', num: { unit: '%', min: 0, max: 100, at: 50, how: 'over', span: [0, 100] } },
  shake: { name: L('Getaran', 'Shaking'), v: 'shaking', yes: { yes: L('terasa', 'is felt'), no: L('tidak terasa', 'is not felt'), toggle: L('terasa, gantian nyala dan mati', 'is felt, on and off in turn') } },
  move: { name: L('Gerakan orang', 'Someone moving'), v: 'motion', yes: { yes: L('terdeteksi', 'is seen'), no: L('tidak ada', 'is not seen'), toggle: L('terdeteksi, gantian nyala dan mati', 'is seen, on and off in turn') } },
  clap: { name: L('Tepukan', 'A clap'), v: 'clap', yes: { yes: L('terdengar', 'is heard'), no: L('tidak terdengar', 'is not heard'), toggle: L('terdengar, gantian nyala dan mati', 'is heard, on and off in turn') } },
  btn: { name: L('Tombol', 'The button'), v: 'pressed', yes: { yes: L('ditekan', 'is pressed'), no: L('dilepas', 'is released'), toggle: L('ditekan, gantian nyala dan mati', 'is pressed, on and off in turn') } },
  always: { name: L('Selalu', 'Always'), v: 'true' },
};
interface Act { name: L10n; /** Uses the number itself, so it only goes with sensors that have one. */ follow?: true; /** Still needs a limit. */ limit?: true; hue?: true }
export const ACT: Readonly<Record<ActId, Act>> = {
  led: { name: L('nyalakan LED', 'light an LED'), hue: true },
  blink: { name: L('kedipkan LED', 'blink an LED'), hue: true },
  dim: { name: L('atur terangnya LED menurut angkanya', 'set LED brightness from the number'), hue: true, follow: true },
  beep: { name: L('bunyikan buzzer putus-putus', 'beep the buzzer') },
  near: { name: L('bunyikan buzzer makin rapat saat angkanya mengecil', 'beep faster as the number falls'), follow: true, limit: true },
  siren: { name: L('bunyikan sirene', 'sound a siren') },
  song: { name: L('mainkan satu lagu', 'play a tune') },
  servo: { name: L('buka palang servo', 'open the servo gate') },
  aim: { name: L('putar servo menurut angkanya', 'turn the servo to match the number'), follow: true },
  fan: { name: L('nyalakan kipas', 'run a fan') },
  pump: { name: L('nyalakan pompa air', 'run a water pump') },
  pixel: { name: L('nyalakan NeoPixel', 'light the NeoPixels'), hue: true },
  rainbow: { name: L('jalankan pelangi di NeoPixel', 'run a rainbow on the NeoPixels') },
  show: { name: L('tampilkan angkanya di layar OLED', 'show the number on an OLED screen'), follow: true },
  traffic: { name: L('jalankan lampu lalu lintas', 'run a traffic light') },
};
/** Whether a rule makes sense, such as brightness that follows a number. */
export const fits = (when: SenseId, act: ActId) => !ACT[act].follow || SENSE[when].num !== undefined;
/** Whether the rule compares against a limit the visitor sets. */
export const limited = (r: Rule) => SENSE[r.when].num !== undefined && (!ACT[r.act].follow || ACT[r.act].limit === true);

export const rule = (when: SenseId, act: ActId, o: Partial<Rule> = {}): Rule => {
  const s = SENSE[when];
  return { when, act, how: s.num ? s.num.how : 'yes', at: s.num?.at ?? 0, hue: act === 'pixel' ? 'blue' : 'red', ...o };
};
/** Rules as one short string, small enough for a share link. */
export const pack = (list: readonly Rule[]) => list.map((r) => [r.when, r.how, r.at, r.act, r.hue].join()).join(';');
export function unpack(v: LabValue | undefined): Rule[] {
  if (typeof v !== 'string') return [];
  return v.split(';').slice(0, LIMIT.rules).flatMap((s): Rule[] => {
    const [when, how, at, act, hue] = s.split(',');
    if (!SENSES.includes(when as SenseId) || !ACTS.includes(act as ActId) || !fits(when as SenseId, act as ActId)) return [];
    const { num, yes } = SENSE[when as SenseId];
    const n = Number(at);
    return [{
      when: when as SenseId, act: act as ActId, hue: COLORS.find((c) => c === hue) ?? 'red',
      how: num ? (how === 'over' ? 'over' : 'under') : yes && (how === 'no' || how === 'toggle') ? how : 'yes',
      at: num ? Math.max(num.min, Math.min(num.max, Number.isFinite(n) ? n : num.at)) : 0,
    }];
  });
}

// Circuit -------------------------------------------------------------------
export interface Build { parts: SandboxPart[]; boards: Slab[]; /** Constant name in the sketch, and the pin behind it. */ pins: Record<string, string> }

/** What the rules need on the bench. */
const gear = (rules: readonly Rule[]) => {
  const has = (...a: string[]) => rules.some((r) => a.includes(r.when) || a.includes(r.act));
  const hues = COLORS.filter((c) => rules.some((r) => ['led', 'blink', 'dim'].includes(r.act) && r.hue === c));
  return { has, hues, buzzer: has('beep', 'near', 'siren', 'song'), servo: has('servo', 'aim'), strip: has('pixel', 'rainbow'), dht: has('temp', 'hum') };
};
/** An Uno on its side with the digital pins toward one breadboard, as on most drawings of a first project. */
export function desk(cols: number): { boards: Slab[]; uno: [number, number, number]; right: number } {
  const w = wide(cols), x = (53.4 + 12) / 2;
  return { boards: [{ n: 1, cols, x: x - w / 2, y: -DEEP / 2, turn: 0 }], uno: [x - w / 2 - 12 - 53.4 / 2, 0, 1], right: x + w / 2 };
}
/** Lays the whole circuit out on the smallest board that holds it. Null when pins or space run out. */
export function assemble(rules: readonly Rule[]): Build | null {
  for (const cols of [GRID.cols, 40, 50, 63]) { const b = lay(rules, cols); if (b) return b; }
  return null;
}
function lay(rules: readonly Rule[], cols: number): Build | null {
  const { has, hues, buzzer, servo, strip, dht } = gear(rules);
  const { boards, uno, right } = desk(cols);
  const parts: SandboxPart[] = [];
  const used = new Set<Hole>();
  const pins: Record<string, string> = {};
  const count: Record<string, number> = {};
  let bad = false;
  const add = (kind: string, at: Hole[] | null, v: Record<string, LabValue> = {}, on?: [number, number, number]): string => {
    if (!on && (!at || at.some((h) => used.has(h) && !h.startsWith('supply')))) { bad = true; return ''; }
    at?.forEach((h) => used.add(h));
    count[kind] = (count[kind] ?? 0) + 1;
    const id = `${kind}${count[kind]}`;
    parts.push({ id, kind, at: at ?? [], v: { ...defaults(KIND[kind]), ...v }, ...(on ? { on } : {}) });
    return id;
  };
  const wire = (a: Hole, b: Hole, color: string) => add('wire', [a, b], { color });
  /** Free rail hole closest to a column. */
  const rail = (r: 'L+' | 'L-' | 'R+' | 'R-', col: number): Hole => {
    let best = `${r}1`, d = Infinity;
    for (let n = 1; n <= railHoles(cols); n++) { const h = join(r, n), e = Math.abs(colOf(r, n) - col); if (!used.has(h) && e < d) { d = e; best = h; } }
    return best;
  };
  const open = (rows: string, col: number) => [...rows].map((r) => `${r}${col}`).find((h) => !used.has(h));
  let bridged = false, fed = false;
  /** Power for one column. `aside` leads the wire around the module instead of across it. */
  const feed = (col: number, plus: boolean, top: boolean, aside = 0) => {
    const from = open(aside ? (top ? 'fgh' : 'edc') : top ? 'jig' : 'abc', col);
    if (from) wire(from, rail(`${top ? 'R' : 'L'}${plus ? '+' : '-'}`, col + aside), plus ? 'red' : 'black'); else bad = true;
    bridged ||= top; fed ||= top && plus;
  };
  const tints = ['yellow', 'green', 'orange', 'blue', 'white'];
  let turn = 0;
  const tint = () => tints[turn++ % tints.length];
  /** Signal wire from a pin of the Uno to a column. */
  const link = (pin: string, col: number, top: boolean) => { const to = open(top ? 'fgh' : 'edc', col); if (to) wire(`uno1.${pin}`, to, tint()); else bad = true; };
  const oled = has('show');
  const low = ['D2', 'D3', 'D4', 'D7', 'A3', 'A2', 'A1', 'A0', ...(oled ? [] : ['A4', 'A5'])], high = ['D12', 'D13', 'D11', 'D6', 'D5', 'D10', 'D9', 'D8'];
  const free: Record<string, string[]> = { analog: ['A0', 'A1', 'A2', 'A3', ...(oled ? [] : ['A4', 'A5'])], pwm: ['D5', 'D6', 'D3', 'D10', 'D11'], in: [...low, ...high], out: [...high, ...low] };
  const taken = new Set<string>();
  const claim = (name: string, from: string): string => {
    const pin = free[from] ? free[from].find((p) => !taken.has(p)) : taken.has(from) ? undefined : from;
    if (!pin) { bad = true; return 'D2'; }
    taken.add(pin);
    pins[name] = pin;
    return pin;
  };
  // Timers decide these: tone() silences PWM on 3 and 11, Servo does the same to 9 and 10.
  const horn = buzzer ? claim('BUZZER', 'D8') : '';
  const arm = servo ? claim('SERVO', 'D9') : '';
  if (buzzer) free.pwm = free.pwm.filter((p) => p !== 'D3' && p !== 'D11');
  if (servo) free.pwm = free.pwm.filter((p) => p !== 'D10');
  // Only a few pins can read a voltage or dim, so they are handed out before the rest.
  const early: Record<string, string> = {};
  for (const [id, n] of [['light', 'LDR'], ['soil', 'SOIL'], ['gas', 'GAS'], ['knob', 'KNOB']]) if (has(id)) early[n] = claim(n, 'analog');
  const dim = (c: string) => rules.some((r) => r.act === 'dim' && r.hue === c);
  for (const c of hues) if (dim(c)) early[`${c.toUpperCase()}_LED`] = claim(`${c.toUpperCase()}_LED`, 'pwm');

  add('uno', null, {}, uno);
  wire('uno1.5V', 'L+1', 'red');
  wire('uno1.GND', 'L-1', 'black');
  /** Sensors fill the front half from the left, outputs the back half from the right, so neither hides the other. */
  const next = { low: 1, top: cols };
  /** Takes `w` columns, with `side` more on each side for wires that go around, or as many as the body of a module hangs over. Returns the leftmost. */
  const room = (half: 'low' | 'top', w: number, side = 0, body = 0) => {
    const out = Math.max(side, body);
    // The first module may hang over the edge of the board a little, since nothing stands there.
    if (half === 'low') { const at = next.low + (next.low === 1 ? Math.max(side, body - 3) : out); next.low = at + w + 1 + out; if (at + w - 1 > cols) bad = true; return Math.min(at, cols - w + 1); }
    const at = next.top - (next.top === cols ? Math.max(side, body - 3) : out) - w + 1; next.top = at - 2 - out;
    // The Uno lies on the left, so nothing may reach out to it.
    if (at < Math.max(1, body - 1)) bad = true;
    return Math.max(at, 1);
  };
  /** Columns a module reaches past its legs. */
  const girth = (kind: string, v: Record<string, LabValue> = {}) => { const k = KIND[kind], { foot } = shapeOf(kind, { ...defaults(k), ...v }, seatOf({ kind }, (k.span ?? 1) * 2.54)); return Math.max(0, Math.ceil(Math.max(-foot[0], foot[2] - (k.legs.length - 1) * 2.54) / 2.54 - 0.6)); };
  /** Places a module on the front half and wires its legs. A leg is `+`, `-`, a pin, or blank, and power leaves on the nearer side. */
  const plug = (kind: string, legs: readonly string[], v?: Record<string, LabValue>) => {
    const c = room('low', legs.length, 1, girth(kind, v));
    add(kind, seat(KIND[kind], `b${c}`, boards), v);
    let left = 0, right = 0;
    legs.forEach((l, i) => {
      if (l === '+' || l === '-') { const near = i < legs.length / 2; feed(c + i, l === '+', false, near ? -(i + 1.4 + left++ * 0.6) : legs.length - 1 - i + 1.4 + right++ * 0.6); } else if (l) link(l, c + i, false);
    });
  };
  /** Things with their own cable stand behind the board, one beside the other. */
  let shelf = right;
  const behind = (kind: string, w: number, v: Record<string, LabValue>, d: number): string => { const id = add(kind, null, v, [shelf - w / 2, -DEEP / 2 - 10 - d / 2, 0]); shelf -= w + 8; return id; };

  // The button straddles the channel, so it goes in while both halves are still empty.
  // Its two legs on one side are always joined, so signal and ground sit on opposite sides.
  if (has('btn')) {
    const c = next.low + 1;
    next.low = c + 4;
    add('btn', seat(KIND.btn, `e${c}`, boards));
    link(claim('BUTTON', 'in'), c, true);
    feed(c + 2, false, false);
  }
  if (has('dist')) plug('sonar', ['+', claim('TRIG', 'in'), claim('ECHO', 'in'), '-'], { dist: 60 });
  if (dht) plug('dht', ['+', claim('DHTPIN', 'in'), '-']);
  if (has('light')) { const c = room('low', 7); add('ldr', [`b${c}`, `b${c + 2}`]); add('res', [`d${c + 2}`, `d${c + 6}`], { ohms: 1e4 }); feed(c, true, false); link(early.LDR, c + 2, false); feed(c + 6, false, false); }
  if (has('soil')) plug('soil', ['-', '+', early.SOIL], { wet: 60 });
  if (has('gas')) plug('gas', ['+', '-', '', early.GAS]);
  if (has('knob')) plug('pot', ['+', early.KNOB, '-']);
  if (has('shake')) plug('vib', ['+', '-', claim('SHAKE', 'in')]);
  if (has('move')) plug('pir', ['+', claim('PIR', 'in'), '-']);
  if (has('clap')) plug('mic', ['', '-', '+', claim('MIC', 'in')]);
  if (oled) plug('oled', ['-', '+', 'A5', 'A4']);

  const lamp = (name: string, color: string) => {
    const c = room('top', 6);
    link(early[name] ?? claim(name, 'out'), c, true);
    add('res', [`h${c}`, `h${c + 4}`]);
    add('led', [`j${c + 4}`, `j${c + 5}`], { color });
    feed(c + 5, false, true);
  };
  if (has('traffic')) { lamp('GO', 'green'); lamp('SLOW', 'yellow'); lamp('STOP', 'red'); }
  for (const c of hues) lamp(`${c.toUpperCase()}_LED`, c);
  if (buzzer) { const c = room('top', 4); link(horn, c, true); add('buzzer', [`i${c}`, `i${c + 3}`], { type: 'passive' }); feed(c + 3, false, true); }
  if (strip) {
    // Eight pixels at full white ask for almost half an ampere, so they get the bench supply.
    const c = room('top', 4, 1, girth('neo', { count: 8 }));
    add('neo', seat(KIND.neo, `i${c + 3}`, boards, undefined, true), { count: 8 });
    feed(c + 3, true, true); link(claim('PIXELS', 'out'), c + 2, true); feed(c, false, true);
  }
  if (servo) { const id = behind('servo', 29, {}, 25); wire(`${id}.V+`, rail('R+', cols - 2), 'red'); wire(`${id}.GND`, rail('R-', cols - 3), 'black'); wire(`uno1.${arm}`, `${id}.SIG`, tint()); bridged = fed = true; }
  for (const use of ['fan', 'pump'] as const) if (has(use)) {
    // Gate from the pin, motor from the drain up to 5 V, and a diode for the kick when it stops.
    const c = room('top', 6);
    add('nmos', seat(KIND.nmos, `g${c}`, boards));
    link(claim(use.toUpperCase(), 'out'), c, true);
    feed(c + 2, false, true);
    add('diode', [`i${c + 1}`, `i${c + 5}`]);
    feed(c + 5, true, true);
    const id = behind('motor', 34, { use }, 34);
    wire(`${id}.1`, `j${c + 1}`, 'blue'); wire(`${id}.2`, open('hgfj', c + 5) ?? `j${c + 5}`, 'red');
  }
  if (fed) {
    // Motors and long light strips draw more than USB can give, so the back rail has a supply of its own.
    const id = add('supply', null, { volts: 5, amps: 2 }, [shelf - 26, -DEEP / 2 - 10 - 25, 0]);
    wire(`${id}.+`, rail('R+', 2), 'red'); wire(`${id}.-`, rail('R-', 3), 'black');
  }
  // One ground for everything. The back rail borrows it from the front one.
  if (bridged) wire(rail('L-', cols), rail('R-', cols), 'black');
  return bad ? null : { parts, boards, pins };
}

// Sketch --------------------------------------------------------------------
/** A birthday tune: pitch in hertz and length in milliseconds. */
const TUNE = [[262, 300], [262, 150], [294, 450], [262, 450], [349, 450], [330, 900], [262, 300], [262, 150], [294, 450], [262, 450], [392, 450], [349, 900]] as const;
const RGB: Record<string, string> = { red: '255, 0, 0', yellow: '255, 160, 0', green: '0, 255, 0', blue: '0, 60, 255', white: '255, 255, 255' };

/** The rule in words, for the page and for the comment above its code. */
export function say(r: Rule): L10n {
  const s = SENSE[r.when];
  const a = ACT[r.act];
  const hue: Record<Rule['hue'], L10n> = { red: L('merah', 'red'), yellow: L('kuning', 'yellow'), green: L('hijau', 'green'), blue: L('biru', 'blue'), white: L('putih', 'white') };
  const does = (l: Lang) => (a.hue ? (l === 'id' ? `${a.name.id} ${hue[r.hue].id}` : `${a.name.en}`.replace(/an LED|LED|the NeoPixels/, (m) => (m === 'an LED' ? `a ${hue[r.hue].en} LED` : m === 'LED' ? `${hue[r.hue].en} LED` : `the NeoPixels ${hue[r.hue].en}`))) : a.name[l]);
  const cap = (x: string) => x[0].toUpperCase() + x.slice(1);
  if (r.when === 'always') return L(`Selalu ${does('id')}`, `Always ${does('en')}`);
  if (s.num && limited(r)) return L(`Kalau ${s.name.id.toLowerCase()} ${r.how === 'under' ? 'di bawah' : 'di atas'} ${amount(r.at, s.num.unit)}, ${does('id')}`, `When ${s.name.en.toLowerCase()} is ${r.how === 'under' ? 'below' : 'above'} ${amount(r.at, s.num.unit)}, ${does('en')}`);
  if (s.num) return L(`${s.name.id}: ${does('id')}`, `${s.name.en}: ${does('en')}`);
  const y = s.yes![r.how as 'yes'];
  return L(`Kalau ${s.name.id.toLowerCase()} ${y.id}, ${does('id')}`, `When ${s.name.en[0].toLowerCase()}${s.name.en.slice(1)} ${y.en}, ${cap(does('en')).replace(/^./, (c) => c.toLowerCase())}`);
}

/** The whole sketch, without a single long delay(), so every rule keeps running. */
export function write(rules: readonly Rule[], lang: Lang, build = assemble(rules)): string {
  const t = (id: string, en: string) => (lang === 'id' ? id : en);
  if (!rules.length || !build) return `${t('// Tambahkan satu aturan untuk mulai', '// Add a rule to start')}\nvoid setup() {\n}\n\nvoid loop() {\n}\n`;
  const { has, hues, buzzer, servo, strip, dht } = gear(rules);
  const show = has('show');
  const pin = (n: string) => build.pins[n].replace(/^D/, '');
  const inc: string[] = [], top: string[] = [], vars: string[] = [], fun: string[] = [], set: string[] = [], read: string[] = [], out: string[] = [], act: string[] = [], put: string[] = [];
  const def = (n: string) => top.push(`const int ${n} = ${pin(n)};`);
  set.push('Serial.begin(9600);');

  // Sensors
  if (has('dist')) {
    def('TRIG'); def('ECHO');
    vars.push('float distance = 400;', 'unsigned long pingAt = 0;');
    fun.push(`float readDistance() {\n  digitalWrite(TRIG, LOW);\n  delayMicroseconds(2);\n  digitalWrite(TRIG, HIGH);\n  delayMicroseconds(10);\n  digitalWrite(TRIG, LOW);\n  float cm = pulseIn(ECHO, HIGH, 25000) / 58.3;\n  return cm > 0 ? cm : 400;   // ${t('tanpa pantulan berarti jauh', 'no echo means far away')}\n}`);
    set.push('pinMode(TRIG, OUTPUT);', 'pinMode(ECHO, INPUT);');
    read.push('if (millis() - pingAt >= 60) {', '  pingAt = millis();', '  distance = readDistance();', '}');
  }
  if (dht) {
    inc.push('#include <DHT.h>'); def('DHTPIN'); top.push('DHT dht(DHTPIN, DHT22);');
    if (has('temp')) vars.push('float temperature = 25;');
    if (has('hum')) vars.push('float humidity = 50;');
    vars.push('unsigned long dhtAt = 0;');
    set.push('dht.begin();', `delay(2000);   // ${t('DHT22 butuh 2 detik sebelum bacaan pertama', 'a DHT22 needs 2 seconds before its first reading')}`);
    read.push(`if (millis() - dhtAt >= 2000) {   // ${t('DHT22 punya angka baru tiap 2 detik', 'a DHT22 has a new number every 2 seconds')}`, '  dhtAt = millis();');
    if (has('temp')) read.push('  float t = dht.readTemperature();', '  if (!isnan(t)) temperature = t;');
    if (has('hum')) read.push('  float h = dht.readHumidity();', '  if (!isnan(h)) humidity = h;');
    read.push('}');
  }
  const analog = (id: SenseId, n: string, expr: string) => { if (!has(id)) return; def(n); vars.push(`int ${SENSE[id].v} = 0;`); read.push(`${SENSE[id].v} = ${expr};`); };
  analog('light', 'LDR', 'map(analogRead(LDR), 0, 1023, 0, 100)');
  analog('soil', 'SOIL', 'constrain(map(analogRead(SOIL), 512, 205, 0, 100), 0, 100)');
  analog('gas', 'GAS', 'constrain(map(analogRead(GAS), 60, 940, 0, 100), 0, 100)');
  analog('knob', 'KNOB', 'map(analogRead(KNOB), 0, 1023, 0, 100)');
  const flag = (id: SenseId, n: string, mode: string, lines: string[]) => { if (!has(id)) return; def(n); vars.push(`bool ${SENSE[id].v} = false;`); set.push(`pinMode(${n}, ${mode});`); read.push(...lines); };
  if (has('shake')) vars.push('unsigned long shakeAt = 0;');
  flag('shake', 'SHAKE', 'INPUT', [`if (digitalRead(SHAKE) == HIGH) shakeAt = millis();`, `shaking = shakeAt > 0 && millis() - shakeAt < 1500;   // ${t('tahan 1,5 detik setelah getaran terakhir', 'hold for 1.5 s after the last shake')}`]);
  flag('move', 'PIR', 'INPUT', ['motion = digitalRead(PIR) == HIGH;']);
  flag('clap', 'MIC', 'INPUT', ['clap = digitalRead(MIC) == HIGH;']);
  flag('btn', 'BUTTON', 'INPUT_PULLUP', [`pressed = digitalRead(BUTTON) == LOW;   // ${t('tombolnya menyambung ke GND', 'the button connects to GND')}`]);
  for (const id of ['shake', 'move', 'clap', 'btn'] as const) if (rules.some((r) => r.when === id && r.how === 'toggle')) {
    const { v } = SENSE[id];
    vars.push(`bool ${v}Before = false;`, `bool ${v}Switch = false;`, `unsigned long ${v}At = 0;`);
    read.push(`if (${v} && !${v}Before && millis() - ${v}At > 250) {`, `  ${v}Switch = !${v}Switch;`, `  ${v}At = millis();`, '}', `${v}Before = ${v};`);
  }

  // Outputs start each round switched off. Any rule may switch them on.
  const dims = new Set(rules.filter((r) => r.act === 'dim').map((r) => r.hue));
  for (const c of hues) { const n = `${c.toUpperCase()}_LED`; def(n); set.push(`pinMode(${n}, OUTPUT);`); out.push(`int ${c} = 0;`); put.push(dims.has(c) ? `analogWrite(${n}, ${c});` : `digitalWrite(${n}, ${c});`); }
  if (buzzer) { def('BUZZER'); vars.push('int lastPitch = 0;'); set.push('pinMode(BUZZER, OUTPUT);'); out.push('int pitch = 0;'); if (has('near')) vars.push('unsigned long beepAt = 0;'); }
  if (has('song')) {
    top.push(`const int TUNE[] = {${TUNE.map((n) => n[0]).join(', ')}};`, `const int BEAT[] = {${TUNE.map((n) => n[1]).join(', ')}};`);
    vars.push(`int note = -1;   // ${t('-1 berarti lagunya sedang berhenti', '-1 means the tune is not playing')}`, 'unsigned long noteAt = 0;');
    fun.push(`${t('// Nada saat ini. Maju sendiri tanpa menahan loop()', '// The pitch right now. Moves on by itself without holding up loop()')}\nint tunePitch() {\n  if (note < 0) return 0;\n  if (millis() - noteAt >= BEAT[note]) {\n    noteAt = millis();\n    note++;\n    if (note == ${TUNE.length}) note = -1;\n    return 0;\n  }\n  return millis() - noteAt < BEAT[note] - 30 ? TUNE[note] : 0;\n}`);
  }
  if (servo) { inc.push('#include <Servo.h>'); def('SERVO'); top.push('Servo gate;'); set.push('gate.attach(SERVO);'); out.push('int angle = 0;'); put.push('gate.write(angle);'); }
  for (const id of ['fan', 'pump'] as const) if (has(id)) { const n = id.toUpperCase(); def(n); set.push(`pinMode(${n}, OUTPUT);`); out.push(`int ${id} = LOW;`); put.push(`digitalWrite(${n}, ${id});`); }
  if (strip) {
    inc.push('#include <Adafruit_NeoPixel.h>'); def('PIXELS'); top.push('Adafruit_NeoPixel strip(8, PIXELS, NEO_GRB + NEO_KHZ800);');
    set.push('strip.begin();', 'strip.setBrightness(80);');
    if (has('pixel')) out.push('uint32_t color = 0;');
    if (has('rainbow')) {
      out.push('bool rainbow = false;');
      fun.push('int wave(float x) {\n  return 128 + 127 * sin(x);\n}');
      put.push('for (int i = 0; i < 8; i++) {', '  float x = millis() / 500.0 + i * 0.7;', `  strip.setPixelColor(i, rainbow ? strip.Color(wave(x), wave(x + 2.1), wave(x + 4.2)) : ${has('pixel') ? 'color' : '0'});`, '}', 'strip.show();');
    } else put.push('strip.fill(color);', 'strip.show();');
  }
  if (has('traffic')) { ['STOP', 'SLOW', 'GO'].forEach((n) => { def(n); set.push(`pinMode(${n}, OUTPUT);`); }); out.push(`int phase = -1;   // ${t('hijau 4 detik, kuning 1, merah 4', 'green for 4 seconds, yellow 1, red 4')}`); put.push('digitalWrite(GO, phase >= 0 && phase < 4);', 'digitalWrite(SLOW, phase == 4);', 'digitalWrite(STOP, phase > 4);'); }
  if (show) {
    inc.push('#include <Wire.h>', '#include <Adafruit_GFX.h>', '#include <Adafruit_SSD1306.h>');
    top.push('Adafruit_SSD1306 oled(128, 64, &Wire, -1);');
    vars.push('unsigned long drawnAt = 0;');
    set.push('oled.begin(SSD1306_SWITCHCAPVCC, 0x3C);', 'oled.setTextColor(SSD1306_WHITE);');
    const lines = [...new Set(rules.filter((r) => r.act === 'show').map((r) => r.when))].slice(0, 4);
    const big = lines.length < 3;
    put.push('if (millis() - drawnAt >= 200) {', '  drawnAt = millis();', '  oled.clearDisplay();', ...lines.flatMap((id, i) => {
      const s = SENSE[id];
      return [`  oled.setCursor(0, ${i * (big ? 32 : 16)});`, ...(big ? ['  oled.setTextSize(1);', `  oled.println("${s.name[lang]}");`, '  oled.setTextSize(2);'] : [`  oled.print("${s.name[lang]} ");`]), `  oled.print(${s.v});`, `  oled.print(" ${s.num!.unit === '°C' ? 'C' : s.num!.unit}");`];
    }), '  oled.display();', '}');
  }
  if (buzzer) put.push(`if (pitch != lastPitch) {   // ${t('tone() cukup dipanggil saat nadanya berubah', 'tone() only needs a call when the pitch changes')}`, '  if (pitch > 0) tone(BUZZER, pitch); else noTone(BUZZER);', '  lastPitch = pitch;', '}');

  // Rules
  rules.forEach((r, i) => {
    const s = SENSE[r.when];
    const [lo, hi] = s.num?.span ?? [0, 100];
    const cond = s.num ? `${s.v} ${r.how === 'under' ? '<' : '>'} ${r.at}` : r.when === 'always' ? '' : r.how === 'toggle' ? `${s.v}Switch` : r.how === 'no' ? `!${s.v}` : s.v;
    const when = (body: string) => (cond ? `if (${cond}) ${body}` : body);
    const also = (x: string) => (cond ? `if (${cond} && ${x}) ` : `if (${x}) `);
    const full = dims.has(r.hue) ? '255' : 'HIGH';
    const scale = (a: number, b: number) => `map(${lo === 0 && hi === 100 && r.when !== 'dist' ? s.v : `constrain(${s.v}, ${lo}, ${hi})`}, ${lo}, ${hi}, ${a}, ${b})`;
    act.push('', `// ${i + 1}. ${say(r)[lang]}`);
    switch (r.act) {
      case 'led': act.push(when(`${r.hue} = ${full};`)); break;
      case 'blink': act.push(`${also('millis() / 250 % 2 == 0')}${r.hue} = ${full};`); break;
      case 'dim': act.push(`${r.hue} = max(${r.hue}, ${scale(0, 255)});`); break;
      case 'beep': act.push(`${also('millis() / 150 % 2 == 0')}pitch = 2000;`); break;
      case 'siren': act.push(when('pitch = millis() / 300 % 2 == 0 ? 900 : 1500;')); break;
      case 'near': act.push(`if (${cond}) {`, `  unsigned long gap = 70 + ${s.v} * ${Math.max(1, Math.round(600 / Math.max(1, Math.abs(r.at))))};`, '  if (millis() - beepAt >= gap) beepAt = millis();', '  if (millis() - beepAt < 50) pitch = 1800;', '}'); break;
      case 'song': act.push(`if (${cond ? `${cond} && ` : ''}note < 0) {`, '  note = 0;', '  noteAt = millis();', '}', 'if (note >= 0) pitch = tunePitch();'); break;
      case 'servo': act.push(when('angle = 90;')); break;
      case 'aim': act.push(`angle = ${scale(0, 180)};`); break;
      case 'fan': case 'pump': act.push(when(`${r.act} = HIGH;`)); break;
      case 'pixel': act.push(when(`color = strip.Color(${RGB[r.hue]});`)); break;
      case 'rainbow': act.push(when('rainbow = true;')); break;
      case 'traffic': act.push(when('phase = millis() / 1000 % 9;')); break;
      case 'show': act.push(t('// Angkanya digambar di bagian layar di bawah', '// The number is drawn in the screen part below')); break;
    }
  });
  const seen = [...new Set(rules.map((r) => r.when))].filter((w) => w !== 'always').map((w) => SENSE[w].v);
  if (seen.length) {
    vars.push('unsigned long sentAt = 0;');
    put.push(`if (millis() - sentAt >= 100) {   // ${t('terlihat di Serial Plotter', 'shows up in the Serial Plotter')}`, '  sentAt = millis();', ...seen.flatMap((v, i) => [`  Serial.print("${i ? ',' : ''}${v}:");`, `  Serial.print${i === seen.length - 1 ? 'ln' : ''}(${v});`]), '}');
  }
  const block = (list: readonly string[]) => list.map((x) => (x ? `  ${x}` : '')).join('\n');
  return [
    `// ${t('Dibuat di mode mudah Robotics: VoltCraft', 'Made in easy mode on Robotics: VoltCraft')}`,
    ...rules.map((r, i) => `// ${i + 1}. ${say(r)[lang]}`), '',
    ...(inc.length ? [...inc, ''] : []), ...top, ...(vars.length ? ['', ...vars] : []), ...(fun.length ? ['', fun.join('\n\n')] : []), '',
    'void setup() {', block(set), '}', '',
    'void loop() {', ...(read.length ? [block([`// ${t('Baca sensor', 'Read the sensors')}`, ...read, ''])] : []),
    block([`// ${t('Semua keluaran mulai dari mati', 'Every output starts switched off')}`, ...out]),
    block(act), '', block([`// ${t('Kirim hasilnya ke pin', 'Send the result to the pins')}`, ...put, 'delay(5);']), '}', '',
  ].join('\n');
}

// Templates -----------------------------------------------------------------
export interface Template { id: string; name: L10n; text: L10n; rules: readonly Rule[] }
export const TEMPLATES: readonly Template[] = [
  { id: 'quake', name: L('Alarm getaran', 'Vibration alarm'), text: L('Sirene berbunyi dan LED merah berkedip begitu SW-420 mendeteksi guncangan', 'A siren sounds and a red LED blinks as soon as the SW-420 detects a shake'), rules: [rule('shake', 'siren'), rule('shake', 'blink')] },
  { id: 'park', name: L('Sensor parkir', 'Parking sensor'), text: L('Bunyinya makin rapat saat benda mendekat, dan LED merah menyala di bawah 20 cm', 'Beeps faster as things get closer, and a red LED lights below 20 cm'), rules: [rule('dist', 'near', { at: 100 }), rule('dist', 'led', { at: 20 })] },
  { id: 'night', name: L('Lampu malam otomatis', 'Automatic night light'), text: L('LED putih menyala sendiri begitu ruangan gelap', 'A white LED comes on by itself once the room is dark'), rules: [rule('light', 'led', { at: 40, hue: 'white' })] },
  { id: 'weather', name: L('Stasiun cuaca mini', 'Mini weather station'), text: L('Suhu dan kelembapan dari DHT22 tampil di layar OLED', 'Temperature and humidity from a DHT22 on an OLED screen'), rules: [rule('temp', 'show'), rule('hum', 'show')] },
  { id: 'guard', name: L('Alarm maling', 'Burglar alarm'), text: L('Saat PIR mendeteksi orang bergerak, sirenenya berbunyi dan NeoPixel menyala merah', 'When the PIR detects someone moving, a siren sounds and the NeoPixels turn red'), rules: [rule('move', 'siren'), rule('move', 'pixel', { hue: 'red' })] },
  { id: 'plant', name: L('Penyiram tanaman', 'Plant waterer'), text: L('Pompa menyala saat tanahnya kering, dan angkanya tampil di OLED', 'A pump runs when the soil is dry, with the reading on an OLED'), rules: [rule('soil', 'pump'), rule('soil', 'show')] },
  { id: 'gate', name: L('Palang pintu otomatis', 'Automatic gate'), text: L('Servo membuka palang saat ada yang mendekat, dan lampunya ikut hijau', 'A servo opens the gate when something comes close, and the light turns green'), rules: [rule('dist', 'servo', { at: 25 }), rule('dist', 'led', { at: 25, hue: 'green' })] },
  { id: 'traffic', name: L('Lampu lalu lintas', 'Traffic light'), text: L('Hijau, kuning, dan merah menyala bergantian tanpa delay panjang', 'Green, yellow and red take turns without any long delay'), rules: [rule('always', 'traffic')] },
  { id: 'bell', name: L('Bel pintu berlagu', 'Musical doorbell'), text: L('Tekan tombolnya, lalu buzzer memainkan satu lagu sampai selesai', 'Press the button and the buzzer plays a tune to the end'), rules: [rule('btn', 'song'), rule('btn', 'led', { hue: 'yellow' })] },
  { id: 'gas', name: L('Detektor gas dan asap', 'Gas and smoke detector'), text: L('Kalau MQ-2 mendeteksi gas, sirenenya berbunyi dan kipas pembuang menyala', 'If the MQ-2 detects gas, a siren sounds and an exhaust fan starts'), rules: [rule('gas', 'siren'), rule('gas', 'fan')] },
  { id: 'clap', name: L('Lampu tepuk', 'Clap lamp'), text: L('Tepuk sekali untuk menyalakan dan sekali lagi untuk mematikan', 'Clap once to switch it on and again to switch it off'), rules: [rule('clap', 'led', { how: 'toggle', hue: 'yellow' })] },
  { id: 'dimmer', name: L('Peredup lampu', 'Lamp dimmer'), text: L('Terangnya LED mengikuti putaran knob lewat PWM', 'LED brightness follows the knob through PWM'), rules: [rule('knob', 'dim', { hue: 'white' })] },
  { id: 'fan', name: L('Kipas otomatis', 'Automatic fan'), text: L('Kipas menyala di atas 30 °C, dan suhunya tampil di OLED', 'The fan runs above 30 °C, with the temperature on an OLED'), rules: [rule('temp', 'fan'), rule('temp', 'show')] },
  { id: 'aim', name: L('Servo kendali knob', 'Knob-controlled servo'), text: L('Sudut servo mengikuti putaran knob, seperti satu sendi di lengan robot', 'The servo angle follows the knob, like one joint of a robot arm'), rules: [rule('knob', 'aim')] },
  { id: 'rainbow', name: L('Pelangi NeoPixel', 'NeoPixel rainbow'), text: L('Warna berjalan di delapan piksel, semuanya dari satu pin data', 'Colours run along eight pixels, all from one data pin'), rules: [rule('always', 'rainbow')] },
];
