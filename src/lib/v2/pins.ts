import { CHIP, pinCode, type ChipId } from '../chips';

/**
 * The bridge between a line of code and a pin of the board. It only reads names and numbers, the way somebody does who
 * follows a wire with a finger. Whether the code is right stays the job of the compiler.
 */

/** Calls whose first argument is a pin. */
const CALL = /\b(digitalWrite|digitalRead|analogWrite|analogRead|analogReadMilliVolts|pinMode|tone|noTone|pulseIn|touchRead|rgbLedWrite|neopixelWrite|digitalPinToInterrupt|ledcAttach|ledcAttachPin|dacWrite|shiftOut|shiftIn)\s*\(/g;
/** Libraries that take a pin as a plain number, and where it stands. */
const MAKER: Readonly<Record<string, readonly number[]>> = {
  DHT: [0], Adafruit_NeoPixel: [1], OneWire: [0], NewPing: [0, 1], IRrecv: [0], MFRC522: [0, 1], TM1637Display: [0, 1], LedControl: [0, 1, 2], Stepper: [1, 2, 3, 4], HX711: [],
  // gpiozero
  LED: [0], PWMLED: [0], Button: [0], Buzzer: [0], TonalBuzzer: [0], Motor: [0, 1], Servo: [0], AngularServo: [0], DistanceSensor: [0, 1], MotionSensor: [0], DigitalInputDevice: [0], DigitalOutputDevice: [0], OutputDevice: [0], InputDevice: [0], RGBLED: [0, 1, 2], RotaryEncoder: [0, 1], LineSensor: [0],
};
/** Libraries that talk over the two I2C wires, and the parts on the shelf they talk to. Several share one pair of wires, so the name has to say which one is meant. */
const I2C: readonly (readonly [type: RegExp, kinds: readonly string[]])[] = [
  [/SSD1306|SH110|ssd1306/, ['oled']], [/LiquidCrystal_I2C|CharLCD/, ['lcd', 'lcd20']], [/PWMServoDriver/, ['pca']], [/MPU/, ['imu']], [/BMP|BME/, ['bmp']], [/BH1750/, ['bh1750']], [/TCS34/, ['tcs']], [/VL53/, ['tof']],
  [/HMC58|QMC58/, ['compass']], [/ADS1/, ['ads']], [/INA219/, ['ina219']], [/RTC_/, ['rtc']], [/MCP4725/, ['dac']], [/MLX90/, ['mlx']], [/PCF85/, ['pcf']], [/SMBus/, []],
];
/** Things a sketch may use here without naming them first. */
const READY: Readonly<Record<string, readonly string[]>> = { imu: ['imu'], oled: ['oled'], lcd: ['lcd', 'lcd20'] };

const clean = (code: string) => code.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*|#(?!\s*(?:define|include|if|endif|else))[^\n]*|"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'/g, (m) => m.replace(/[^\n]/g, ' '));
/** Arguments of a call that starts right after its opening bracket. */
function args(s: string, from: number): string[] {
  const out = ['']; let deep = 0;
  for (let i = from; i < s.length; i++) {
    const c = s[i];
    if (c === ')' && !deep) return out.map((x) => x.trim());
    if ('([{'.includes(c)) deep++;
    if (')]}'.includes(c)) deep--;
    if (c === ',' && !deep) out.push(''); else out[out.length - 1] += c;
  }
  return out.map((x) => x.trim());
}

export interface Sheet { /** Names in the code that stand for a pin, and things that sit on one. */ names: ReadonlyMap<string, readonly number[]>; /** Parts on the I2C bus by the name the sketch gave them. */ kinds: ReadonlyMap<string, readonly string[]>; lines: readonly string[] }
const kept = new Map<string, Sheet>();
/** Reads a whole sketch once. The last few are kept, because the caret asks again with every step. */
export function read(code: string, chip: ChipId): Sheet {
  const key = `${chip}\n${code}`, had = kept.get(key);
  if (had) return had;
  const c = CHIP[chip], text = clean(code), values = new Map<string, string[]>(), names = new Map<string, readonly number[]>(), kinds = new Map<string, readonly string[]>();
  for (const m of text.matchAll(/^[ \t]*#\s*define[ \t]+(\w+)[ \t]+([\w]+)/gm)) values.set(m[1], [m[2]]);
  for (const m of text.matchAll(/\b(\w+)\s*(?:\[[^\]\n]*\])?\s*=\s*(?:\{([^}]*)\}|\[([^\]\n]*)\]|(\w+))\s*(?=[;,\n]|$)/gm)) if (!values.has(m[1])) values.set(m[1], (m[2] ?? m[3] ?? m[4]).split(',').map((x) => x.trim()).filter(Boolean));
  const number = (s: string, analog = false): number[] => {
    if (/^\d+$/.test(s)) { const n = Number(s), g = analog && n < c.short0 ? c.adc0 + n : n; return c.ok(g, true) ? [g] : []; }
    return Object.hasOwn(c.consts, s) ? [c.consts[s]] : [];
  };
  /** A pin as it stands in an argument: a number, a name of the board, or a name from the sketch. */
  const pins = (arg: string, analog = false): number[] => {
    const [word] = /^\w+/.exec(arg) ?? [''], own = number(word, analog);
    if (own.length || !values.has(word)) return own;
    const list = values.get(word)!.flatMap((v) => number(v, analog));
    if (list.length) names.set(word, [...new Set([...(names.get(word) ?? []), ...list])]);
    return list;
  };
  for (const m of text.matchAll(CALL)) { const a = args(text, m.index + m[0].length); pins(a[0], /^analogRead/.test(m[1])); if (m[1].startsWith('shift')) pins(a[1] ?? ''); }
  const own = (name: string, list: readonly number[]) => { if (list.length) names.set(name, [...new Set([...(names.get(name) ?? []), ...list])]); };
  for (const m of text.matchAll(/\b(Ir(?:Receiver|Sender))\s*\.\s*begin\s*\(/g)) own(m[1], pins(args(text, m.index + m[0].length)[0]));
  // `Servo gate;` followed by `gate.attach(9)`, and `DHT dht(2, DHT22)`, and `led = LED(17)`.
  for (const m of text.matchAll(/\b(\w+)\s*\.\s*(?:attach|begin|setup)\s*\(/g)) { const a = args(text, m.index + m[0].length); if (/attach\s*\($/.test(m[0]) || a.length === 2) own(m[1], a.slice(0, 2).flatMap((x, i) => (/^\d+$/.test(x) && (i || !/attach/.test(m[0])) ? [] : pins(x)))); }
  for (const m of text.matchAll(/\b([A-Z]\w*)[ \t]+(\w+)[ \t]*(?:\(|;)|\b(\w+)[ \t]*=[ \t]*(?:\w+\.)*([A-Z]\w*)[ \t]*\(/g)) {
    const type = m[1] ?? m[4], name = m[2] ?? m[3], open = m[0].endsWith('(');
    const talk = I2C.find(([t]) => t.test(type));
    if (talk) { own(name, c.i2c); kinds.set(name, talk[1]); continue; }
    if (!open) continue;
    const a = args(text, m.index + m[0].length), at = MAKER[type];
    own(name, a.flatMap((x, i) => (/^\d+$/.test(x) ? (at?.includes(i) ? pins(x) : []) : at || values.has(/^\w+/.exec(x)?.[0] ?? '') ? pins(x) : [])));
  }
  for (const m of text.matchAll(/\bGPIO\.(?:output|input|setup|PWM)\s*\(/g)) pins(args(text, m.index + m[0].length)[0]);
  for (const [n, k] of Object.entries(READY)) if (!names.has(n)) { names.set(n, c.i2c); kinds.set(n, k); }
  names.set('Wire', c.i2c);
  if (!names.has('SDA')) { names.set('SDA', [c.i2c[0]]); names.set('SCL', [c.i2c[1]]); }
  const map = { names, kinds, lines: text.split('\n') };
  kept.set(key, map);
  if (kept.size > 6) kept.delete(kept.keys().next().value!);
  return map;
}
/** Pins one line talks to, in the order they appear. `words` are names a board adds of its own, such as `motor`. */
export function pinsOn(code: string, line: number, chip: ChipId, words: Readonly<Record<string, readonly number[]>> = {}): number[] {
  const { names, lines } = read(code, chip), s = lines[line] ?? '', c = CHIP[chip], out: number[] = [];
  const put = (list: readonly number[] | undefined) => list?.forEach((g) => { if (!out.includes(g)) out.push(g); });
  for (const m of s.matchAll(CALL)) { const [a] = args(s, m.index + m[0].length), w = /^\w+/.exec(a)?.[0] ?? ''; if (/^\d+$/.test(w)) { const n = Number(w), g = /^analogRead/.test(m[1]) && n < c.short0 ? c.adc0 + n : n; if (c.ok(g, true)) put([g]); } else put(Object.hasOwn(c.consts, w) ? [c.consts[w]] : names.get(w)); }
  for (const m of s.matchAll(/\b[A-Za-z_]\w*/g)) { if (s[m.index - 1] === '.') continue; put(names.get(m[0]) ?? (Object.hasOwn(words, m[0]) ? words[m[0]] : undefined)); }
  for (const m of s.matchAll(/(?:\.\s*attach|\bGPIO\.\w+)\s*\(\s*(\d+)/g)) if (c.ok(Number(m[1]), true)) put([Number(m[1])]);
  return out;
}
/** Parts on the shared bus that a line means by name. Empty when it names none. */
export function kindsOn(code: string, line: number, chip: ChipId): string[] {
  const { kinds, lines } = read(code, chip);
  return [...new Set([...(lines[line] ?? '').matchAll(/\b[A-Za-z_]\w*/g)].flatMap((m) => kinds.get(m[0]) ?? []))];
}
/** Lines that talk to any of these pins. */
export function linesOf(code: string, pins: readonly number[], chip: ChipId, words: Readonly<Record<string, readonly number[]>> = {}): number[] {
  if (!pins.length) return [];
  return read(code, chip).lines.flatMap((_, i) => (pinsOn(code, i, chip, words).some((g) => pins.includes(g)) ? [i] : []));
}

/** What a pin is for, as far as a first line of code is concerned. */
export type Use = 'out' | 'dim' | 'in' | 'pull' | 'read';
/** One statement to start with. */
export function snippet(chip: ChipId, g: number, use: Use): string {
  const p = pinCode(chip, g), print = (x: string) => `Serial.println(${x});`;
  return use === 'out' ? `digitalWrite(${p}, HIGH);` : use === 'dim' ? `analogWrite(${p}, 128);` : use === 'read' ? print(`analogRead(${p})`) : print(`digitalRead(${p})`);
}
const SETUP: Readonly<Record<Use, string | null>> = { out: 'OUTPUT', dim: 'OUTPUT', in: 'INPUT', pull: 'INPUT_PULLUP', read: null };
/** Puts a statement at the end of loop(), and tells setup() what the pin is for. Null when the sketch has no loop() to put it in. */
export function insert(code: string, chip: ChipId, g: number, use: Use): { code: string; line: number } | null {
  const body = (src: string, name: string): { open: number; close: number } | null => {
    const text = clean(src), m = new RegExp(`\\bvoid\\s+${name}\\s*\\([^)]*\\)\\s*\\{`).exec(text);
    if (!m) return null;
    let deep = 1, i = m.index + m[0].length;
    const open = i;
    for (; i < text.length && deep; i++) { if (text[i] === '{') deep++; if (text[i] === '}') deep--; }
    return deep ? null : { open, close: i - 1 };
  };
  const add = (src: string, name: string, statement: string): string | null => {
    const b = body(src, name);
    if (!b) return null;
    const inside = src.slice(b.open, b.close).replace(/\s*$/, '');
    return `${src.slice(0, b.open)}${inside}\n  ${statement}\n${src.slice(b.close)}`;
  };
  const say = snippet(chip, g, use), mode = SETUP[use], p = pinCode(chip, g);
  let next = add(code, 'loop', say);
  if (next === null) return null;
  const has = (re: RegExp) => re.test(clean(code));
  if (say.startsWith('Serial') && !has(/\bSerial\s*\.\s*begin\b/)) next = add(next, 'setup', 'Serial.begin(9600);') ?? next;
  if (mode && !linesOf(code, [g], chip).some((l) => /\bpinMode\b/.test(read(code, chip).lines[l]))) next = add(next, 'setup', `pinMode(${p}, ${mode});`) ?? next;
  return { code: next, line: next.split('\n').findLastIndex((l) => l.trim() === say) };
}
