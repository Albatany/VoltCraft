import { message, type Diag, type MsgKey } from './diag';
import { G_HEADERS } from './gadgets';

export interface Tok {
  k: 'num' | 'str' | 'chr' | 'id' | 'op' | 'eof';
  s: string;
  /** Numeric value. */
  v: number;
  float?: boolean;
  unsigned?: boolean;
  long?: boolean;
  line: number;
  col: number;
  len: number;
}

export const LIBRARIES = new Set([
  'Arduino.h', 'Wire.h', 'SPI.h', 'Servo.h', 'ESP32Servo.h', 'DHT.h', 'LiquidCrystal_I2C.h', 'Adafruit_SSD1306.h', 'Adafruit_GFX.h',
  'Adafruit_PWMServoDriver.h', 'Adafruit_NeoPixel.h', 'WiFi.h', 'math.h', 'MPU6050.h', 'Stepper.h', 'NewPing.h',
  'OneWire.h', 'DallasTemperature.h', 'Adafruit_Sensor.h', 'Adafruit_BMP280.h', 'Keypad.h', 'MFRC522.h', 'IRremote.h', 'IRremote.hpp', 'TM1637Display.h', 'LedControl.h', ...G_HEADERS,
]);

const OPS = ['<<=', '>>=', '...', '++', '--', '+=', '-=', '*=', '/=', '%=', '&=', '|=', '^=', '==', '!=', '<=', '>=', '&&', '||', '<<', '>>', '->', '::',
  '+', '-', '*', '/', '%', '=', '<', '>', '!', '&', '|', '^', '~', '?', ':', ';', ',', '.', '(', ')', '[', ']', '{', '}'];
const ESC: Record<string, string> = { n: '\n', t: '\t', r: '\r', '0': '\0', '\\': '\\', "'": "'", '"': '"' };

export function lex(src: string, diags: Diag[]): Tok[] {
  const out: Tok[] = [];
  const macros = new Map<string, Tok[]>();
  let i = 0;
  let line = 1;
  let start = 0;
  const err = (key: MsgKey, at: number, len: number, v: Record<string, string | number> = {}, severity: Diag['severity'] = 'error') =>
    diags.push({ line, col: at - start + 1, len, severity, msg: message(key, v) });

  /** One token at `i`, or null at whitespace, comment or an unknown character. */
  const next = (stopAtNewline: boolean): Tok | null | undefined => {
    const c = src[i];
    if (c === '\n') {
      if (stopAtNewline) return undefined;
      i++; line++; start = i;
      return null;
    }
    if (c === ' ' || c === '\t' || c === '\r') { i++; return null; }
    const col = i - start + 1;
    const at = i;
    const tok = (k: Tok['k'], s: string, v = 0): Tok => ({ k, s, v, line, col, len: i - at });
    if (src.startsWith('//', i)) {
      while (i < src.length && src[i] !== '\n') i++;
      return null;
    }
    if (src.startsWith('/*', i)) {
      const end = src.indexOf('*/', i + 2);
      if (end < 0) { err('openComment', i, 2); i = src.length; return null; }
      while (i < end + 2) { if (src[i] === '\n') { line++; start = i + 1; } i++; }
      return null;
    }
    if (/[0-9]/.test(c) || (c === '.' && /[0-9]/.test(src[i + 1] ?? ''))) {
      const m = /^(0[xX][0-9a-fA-F]+|0[bB][01]+|(?:[0-9]+\.?[0-9]*|\.[0-9]+)(?:[eE][+-]?[0-9]+)?)([uUlLfF]*)/.exec(src.slice(i, i + 64))!;
      i += m[0].length;
      const t = tok('num', m[0]);
      const hex = /^0[xXbB]/.test(m[1]);
      t.float = !hex && /[.eE]/.test(m[1]) || (!hex && /[fF]/.test(m[2]));
      t.unsigned = /[uU]/.test(m[2]);
      t.long = /[lL]/.test(m[2]);
      t.v = !hex && !t.float && /^0[0-7]+$/.test(m[1]) ? parseInt(m[1], 8) : Number(m[1]);
      return t;
    }
    if (/[A-Za-z_]/.test(c)) {
      while (i < src.length && /[A-Za-z0-9_]/.test(src[i])) i++;
      const s = src.slice(at, i);
      if (/^B[01]{1,8}$/.test(s)) return tok('num', s, parseInt(s.slice(1), 2));
      return tok('id', s);
    }
    if (c === '"' || c === "'") {
      let s = '';
      i++;
      while (i < src.length && src[i] !== c) {
        if (src[i] === '\n') break;
        if (src[i] === '\\') {
          i++;
          const x = /^x([0-9a-fA-F]{1,2})/.exec(src.slice(i, i + 3));
          if (x) { s += String.fromCharCode(parseInt(x[1], 16)); i += x[0].length; continue; }
          s += ESC[src[i]] ?? src[i];
        } else s += src[i];
        i++;
      }
      if (src[i] !== c) { err('openString', at, i - at); return tok('str', s); }
      i++;
      if (c === '"') {
        const prev = out[out.length - 1];
        const t = tok('str', s);
        // Neighbouring literals join, as in C.
        if (!stopAtNewline && prev?.k === 'str') { prev.s += s; return null; }
        return t;
      }
      return tok('chr', s, s.charCodeAt(0) || 0);
    }
    if ('“”‘’„«»'.includes(c)) { err('smartQuote', i, 1); i++; return null; }
    const op = OPS.find((o) => src.startsWith(o, i));
    if (op) { i += op.length; return tok('op', op); }
    err('badChar', i, 1, { x: c });
    i++;
    return null;
  };

  let fresh = true;
  while (i < src.length) {
    if (src[i] === '\n') fresh = true;
    else if (src[i] === '#' && fresh) {
      const at = i;
      const m = /^#[ \t]*(\w+)[ \t]*([^\n]*)/.exec(src.slice(i));
      if (!m) { err('badChar', at, 1, { x: '#' }); i++; continue; }
      const body = m[2].replace(/\/\/.*$/, '').trim();
      if (m[1] === 'include') {
        const lib = body.replace(/[<>"]/g, '').trim();
        if (!LIBRARIES.has(lib)) err('noLibrary', at, m[0].length, { x: lib });
        i += m[0].length;
      } else if (m[1] === 'define') {
        const d = /^#\s*define[ \t]+(\w+)(\()?/.exec(src.slice(i));
        if (!d || d[2]) { err('unsupported', at, m[0].length, { x: d ? '#define f(x)' : '#define' }); i += m[0].length; continue; }
        i += d[0].length;
        const body: Tok[] = [];
        for (let t = next(true); t !== undefined && i <= src.length; t = i < src.length ? next(true) : undefined) if (t) body.push(t);
        macros.set(d[1], body);
      } else {
        if (m[1] !== 'pragma') err('unsupported', at, m[0].length, { x: `#${m[1]}` });
        i += m[0].length;
      }
      continue;
    } else if (!/\s/.test(src[i])) fresh = false;
    const t = next(false);
    if (t) out.push(t);
  }

  const expand = (t: Tok, depth: number): Tok[] => {
    const m = t.k === 'id' && depth < 8 ? macros.get(t.s) : undefined;
    return m ? m.flatMap((q) => expand({ ...q, line: t.line, col: t.col, len: t.len }, depth + 1)) : [t];
  };
  const all = macros.size ? out.flatMap((t) => expand(t, 0)) : out;
  all.push({ k: 'eof', s: 'end of file', v: 0, line, col: i - start + 1, len: 1 });
  return all;
}
