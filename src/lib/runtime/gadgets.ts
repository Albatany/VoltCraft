import { Gfx } from './gfx';
import type { Machine } from './machine';
import { SerialPort } from './port';
import { clamp, f, w, type Sig, type Ty, type Wait } from './sig';

/**
 * Libraries of the parts that joined in the third round, with the calls their own examples use.
 * Each one asks the bench through `inputs`, under a key made of the pins or the address it was given,
 * so a wrong pin finds nothing, exactly as on a real table.
 */
const UART = { begin: f('n?nnn'), end: f(''), listen: f('', 'bool'), print: w('t'), println: w('?t'), printf: w('s*'), write: w('v'), available: f('', 'i16'), read: f('', 'i16'), peek: f('', 'i16'), readString: w('', 'str'), readStringUntil: w('n', 'str'), parseInt: w('', 'i32'), parseFloat: w('', 'f32'), flush: w(''), setTimeout: f('n') } as const;
const obj = (a: string, o: string): Sig => ({ a, r: 'void', o });
export const G_METHODS = {
  Uart: UART, SoftwareSerial: UART,
  Adafruit_MLX90614: { begin: f('?n', 'bool'), readObjectTempC: f('', 'f32'), readAmbientTempC: f('', 'f32'), readObjectTempF: f('', 'f32'), readAmbientTempF: f('', 'f32') },
  MAX6675: { readCelsius: f('', 'f32'), readFahrenheit: f('', 'f32') },
  BH1750: { begin: f('?nn', 'bool'), readLightLevel: f('', 'f32') },
  Adafruit_TCS34725: { begin: f('?n', 'bool'), getRawData: f('rrrr'), getRGB: f('rrr'), calculateColorTemperature: f('nnn', 'u16'), calculateLux: f('nnn', 'u16'), setInterrupt: f('n') },
  VL53L0X: { init: f('?n', 'bool'), setTimeout: f('n'), startContinuous: f('?n'), stopContinuous: f(''), readRangeContinuousMillimeters: w('', 'u16'), readRangeSingleMillimeters: w('', 'u16'), timeoutOccurred: f('', 'bool'), setMeasurementTimingBudget: f('n', 'bool') },
  HX711: { begin: f('pp?n'), is_ready: f('', 'bool'), read: w('', 'i32'), read_average: w('?n', 'i32'), get_value: w('?n', 'f32'), get_units: w('?n', 'f32'), set_scale: f('?n'), tare: w('?n'), set_offset: f('n'), get_offset: f('', 'i32'), power_down: f(''), power_up: f('') },
  Adafruit_INA219: { begin: f('', 'bool'), getBusVoltage_V: f('', 'f32'), getShuntVoltage_mV: f('', 'f32'), getCurrent_mA: f('', 'f32'), getPower_mW: f('', 'f32'), setCalibration_32V_2A: f(''), setCalibration_32V_1A: f(''), setCalibration_16V_400mA: f('') },
  QMC5883LCompass: { init: f(''), read: f(''), getX: f('', 'i16'), getY: f('', 'i16'), getZ: f('', 'i16'), getAzimuth: f('', 'i16'), setSmoothing: f('nn'), setMagneticDeclination: f('nn') },
  RTC_DS3231: { begin: f('', 'bool'), now: obj('', 'DateTime'), adjust: f('o'), lostPower: f('', 'bool'), getTemperature: f('', 'f32') },
  DateTime: { year: f('', 'u16'), month: f('', 'u8'), day: f('', 'u8'), hour: f('', 'u8'), minute: f('', 'u8'), second: f('', 'u8'), dayOfTheWeek: f('', 'u8'), unixtime: f('', 'u32') },
  Adafruit_ADS1115: { begin: f('?n', 'bool'), setGain: f('n'), readADC_SingleEnded: f('n', 'i16'), computeVolts: f('n', 'f32') },
  Adafruit_MCP4725: { begin: f('?n', 'bool'), setVoltage: f('nn') },
  PCF8574: { begin: f('?n', 'bool'), write: f('nn'), read: f('n', 'u8'), write8: f('n'), read8: f('', 'u8'), toggle: f('n') },
  Adafruit_MCP3008: { begin: f('?nnnn', 'bool'), readADC: f('n', 'i16') },
  Adafruit_ST7735: {
    initR: f('?n'), setRotation: f('n'), fillScreen: f('n'), color565: f('nnn', 'u16'), setTextSize: f('n?n'), setTextColor: f('n?n'), setCursor: f('nn'), setTextWrap: f('n'), print: f('t'), println: f('?t'), printf: f('s*'),
    drawPixel: f('nnn'), drawLine: f('nnnnn'), drawFastHLine: f('nnnn'), drawFastVLine: f('nnnn'), drawRect: f('nnnnn'), fillRect: f('nnnnn'), drawCircle: f('nnnn'), fillCircle: f('nnnn'), drawRoundRect: f('nnnnnn'), fillRoundRect: f('nnnnnn'),
    drawTriangle: f('nnnnnnn'), fillTriangle: f('nnnnnnn'), invertDisplay: f('n'), width: f('', 'i16'), height: f('', 'i16'),
  },
  Sd: { begin: f('?n', 'bool'), open: obj('s?n', 'File'), exists: f('s', 'bool'), remove: f('s', 'bool'), mkdir: f('s', 'bool') },
  File: { print: f('t'), println: f('?t'), write: f('v'), read: f('', 'i16'), available: f('', 'i32'), size: f('', 'u32'), close: f(''), flush: f(''), seek: f('n', 'bool'), position: f('', 'u32'), readStringUntil: f('n', 'str') },
  TinyGPSPlus: { encode: f('n', 'bool'), charsProcessed: f('', 'u32'), sentencesWithFix: f('', 'u32'), failedChecksum: f('', 'u32') },
  GpsPlace: { lat: f('', 'f32'), lng: f('', 'f32'), isValid: f('', 'bool'), isUpdated: f('', 'bool') },
  GpsHeight: { meters: f('', 'f32'), isValid: f('', 'bool') },
  GpsSpeed: { kmph: f('', 'f32'), mps: f('', 'f32'), isValid: f('', 'bool') },
  GpsCount: { value: f('', 'u32'), isValid: f('', 'bool') },
  GpsClock: { hour: f('', 'u8'), minute: f('', 'u8'), second: f('', 'u8'), isValid: f('', 'bool') },
  IrSender: { begin: f('p?n'), sendNEC: w('nnn') },
} as const satisfies Record<string, Record<string, Sig>>;
export type Gadget = keyof typeof G_METHODS;

export const G_FIELDS: Partial<Record<Gadget, Record<string, { ty?: Ty; dims?: number; obj?: Gadget }>>> = {
  TinyGPSPlus: { location: { obj: 'GpsPlace' }, altitude: { obj: 'GpsHeight' }, speed: { obj: 'GpsSpeed' }, satellites: { obj: 'GpsCount' }, time: { obj: 'GpsClock' } },
};
export const G_OBJECTS: Record<string, Gadget> = { Serial1: 'Uart', Serial2: 'Uart', Serial3: 'Uart', SD: 'Sd', IrSender: 'IrSender' };
export const G_CTOR: Partial<Record<Gadget, string>> = {
  SoftwareSerial: 'pp?n', MAX6675: 'ppp', BH1750: '?n', Adafruit_TCS34725: '?nn', Adafruit_INA219: '?n', DateTime: 'v?vvvvv', PCF8574: '?n', Adafruit_ST7735: 'npn',
};
/** What an `if` may ask about directly, as in `if (file)` and `while (!Serial)`. */
export const TRUTHY = new Set<string>(['Serial', 'Uart', 'SoftwareSerial', 'File']);
/** Names the libraries bring along. */
export const G_CONSTS: Record<string, [number, Ty]> = {
  SERIAL_8N1: [0, 'i16'], FILE_READ: [0, 'i16'], FILE_WRITE: [1, 'i16'], FILE_APPEND: [2, 'i16'],
  GAIN_TWOTHIRDS: [0, 'i16'], GAIN_ONE: [1, 'i16'], GAIN_TWO: [2, 'i16'], GAIN_FOUR: [4, 'i16'], GAIN_EIGHT: [8, 'i16'], GAIN_SIXTEEN: [16, 'i16'],
  TCS34725_INTEGRATIONTIME_2_4MS: [2, 'i16'], TCS34725_INTEGRATIONTIME_24MS: [24, 'i16'], TCS34725_INTEGRATIONTIME_50MS: [50, 'i16'], TCS34725_INTEGRATIONTIME_101MS: [101, 'i16'], TCS34725_INTEGRATIONTIME_154MS: [154, 'i16'],
  TCS34725_GAIN_1X: [1, 'i16'], TCS34725_GAIN_4X: [4, 'i16'], TCS34725_GAIN_16X: [16, 'i16'], TCS34725_GAIN_60X: [60, 'i16'],
  INITR_BLACKTAB: [2, 'i16'], INITR_GREENTAB: [0, 'i16'], INITR_REDTAB: [1, 'i16'],
  ...Object.fromEntries(Object.entries({ BLACK: 0, WHITE: 0xffff, RED: 0xf800, GREEN: 0x07e0, BLUE: 0x001f, CYAN: 0x07ff, MAGENTA: 0xf81f, YELLOW: 0xffe0, ORANGE: 0xfc00 }).flatMap(([k, v]): [string, [number, Ty]][] => [[`ST77XX_${k}`, [v, 'u16']], [`ST7735_${k}`, [v, 'u16']]])),
};
export const G_HEADERS = [
  'ESP8266WiFi.h', 'SoftwareSerial.h', 'Adafruit_MLX90614.h', 'max6675.h', 'BH1750.h', 'Adafruit_TCS34725.h', 'VL53L0X.h', 'HX711.h', 'Adafruit_INA219.h', 'QMC5883LCompass.h', 'RTClib.h',
  'Adafruit_ADS1X15.h', 'Adafruit_MCP4725.h', 'PCF8574.h', 'Adafruit_MCP3008.h', 'Adafruit_ST7735.h', 'SD.h', 'FS.h', 'TinyGPS++.h', 'TinyGPSPlus.h',
];

// Serial ---------------------------------------------------------------------
const hex2 = (n: number) => n.toString(16).toUpperCase().padStart(2, '0');
/** One sentence of a GPS receiver with its checksum. */
export const nmea = (body: string) => `$${body}*${hex2([...body].reduce((t, c) => t ^ c.charCodeAt(0), 0))}\r\n`;
const degrees = (v: number, wide: number) => { const a = Math.abs(v), d = Math.floor(a); return `${String(d).padStart(wide, '0')}${((a - d) * 60).toFixed(5).padStart(8, '0')}`; };
/** A second serial port. What hangs on its pins may talk: a phone behind a Bluetooth module, or a GPS receiver. */
class Uart extends SerialPort {
  private pins: readonly number[];
  private said = 0;
  private next = 0;
  constructor(m: Machine, rx = -1, tx = -1) { super(m); this.pins = [rx, tx]; }
  begin(baud: number, _format?: number, rx = this.pins[0], tx = this.pins[1]) { super.begin(baud); this.pins = [rx, tx]; }
  listen() { return 1; }
  private feed() {
    const { inputs: q, us } = this.m, rx = this.pins[0], say = q[`say${rx}`] ?? 0, rate = q[`baud${rx}`] ?? 9600;
    // At the wrong speed the bits land in the wrong places.
    const hear = (s: string) => { for (const c of s) this.rx.push(this.baud === rate ? c.charCodeAt(0) & 255 : (c.charCodeAt(0) * 37 + 91) & 255); if (this.rx.length > 256) this.rx.splice(0, this.rx.length - 256); };
    if (say !== this.said) { this.said = say; if (say) hear(String.fromCharCode(say)); }
    if (q[`gps${rx}`] && us >= this.next) {
      this.next = us + 1e6;
      const { lat = 0, lon = 0, sats = 0, kmh = 0, high = 0 } = q, fix = sats >= 4, t = Math.floor(us / 1e6) + 36000, clock = [t / 3600 % 24, t / 60 % 60, t % 60].map((x) => String(Math.floor(x)).padStart(2, '0')).join('');
      const at = fix ? `${degrees(lat, 2)},${lat < 0 ? 'S' : 'N'},${degrees(lon, 3)},${lon < 0 ? 'W' : 'E'}` : ',,,';
      hear(nmea(`GPRMC,${clock}.00,${fix ? 'A' : 'V'},${at},${fix ? (kmh / 1.852).toFixed(3) : ''},,,,,${fix ? 'A' : 'N'}`) + nmea(`GPGGA,${clock}.00,${at},${fix ? 1 : 0},${String(sats).padStart(2, '0')},1.0,${fix ? high.toFixed(1) : ''},M,,M,,`));
    }
  }
  available() { this.feed(); return super.available(); }
  read() { this.feed(); return super.read(); }
  peek() { this.feed(); return super.peek(); }
  *print(s: string): Wait { yield* super.print(s); if (this.baud) { const k = `tx${this.pins[1]}`; this.m.out[k] = `${String(this.m.out[k] ?? '')}${s}`.slice(-160); } }
}

// Sensors on the two wire bus -------------------------------------------------
class I2c {
  constructor(protected m: Machine, protected address: number) {}
  protected get ok() { this.m.us += 300; return this.m.ack(this.address); }
  protected get(key: string, otherwise = 0) { return this.ok ? (this.m.inputs[key] ?? otherwise) : NaN; }
}
class Mlx extends I2c {
  constructor(m: Machine) { super(m, 0x5a); }
  begin(address = 0x5a) { this.address = address; return this.ok ? 1 : 0; }
  private step(v: number) { return Math.round((v + this.m.noise() * 0.05) * 50) / 50; }
  readObjectTempC() { return this.step(this.get('irObj', 25)); }
  readAmbientTempC() { return this.step(this.get('irAmb', 25)); }
  readObjectTempF() { return this.readObjectTempC() * 1.8 + 32; }
  readAmbientTempF() { return this.readAmbientTempC() * 1.8 + 32; }
}
class Lux extends I2c {
  constructor(m: Machine, address = 0x23) { super(m, address); }
  begin(_mode = 0, address = this.address) { this.address = address; return this.ok ? 1 : 0; }
  /** A count is worth 1 / 1.2 lux, and 65535 of them are the end of the scale. */
  readLightLevel() { const v = this.get('lux'); return Number.isNaN(v) ? -2 : Math.min(65535, Math.floor(v * 1.2)) / 1.2; }
}
type Fill = (v: number) => void;
class Colour extends I2c {
  constructor(m: Machine, private ms = 2, private gain = 1) { super(m, 0x29); }
  begin(address = 0x29) { this.address = address; return this.ok ? 1 : 0; }
  setInterrupt() {}
  private counts() {
    this.m.us += this.ms * 1000;
    const most = Math.min(65535, Math.round(this.ms / 2.4) * 1024), k = (this.ms / 50) * (this.gain / 4);
    return (['tcr', 'tcg', 'tcb', 'tcc'] as const).map((c) => { const v = this.get(c); return Number.isNaN(v) ? 0 : clamp(Math.round(v * k + this.m.noise() * 2), 0, most); });
  }
  getRawData(r: Fill, g: Fill, b: Fill, c: Fill) { const q = this.counts(); r(q[0]); g(q[1]); b(q[2]); c(q[3]); }
  getRGB(r: Fill, g: Fill, b: Fill) { const [x, y, z, c] = this.counts(); r(c ? (x / c) * 255 : 0); g(c ? (y / c) * 255 : 0); b(c ? (z / c) * 255 : 0); }
  calculateLux(r: number, g: number, b: number) { return Math.max(0, Math.trunc(-0.32466 * r + 1.57837 * g - 0.73191 * b)); }
  /** The formula of the library: raw counts to a colour space, then the approximation of McCamy. */
  calculateColorTemperature(r: number, g: number, b: number) {
    if (!r && !g && !b) return 0;
    const x = -0.14282 * r + 1.54924 * g - 0.95641 * b, y = -0.32466 * r + 1.57837 * g - 0.73191 * b, z = -0.68202 * r + 0.77073 * g + 0.56332 * b, t = x + y + z;
    const n = (x / t - 0.332) / (0.1858 - y / t);
    return clamp(Math.trunc(449 * n ** 3 + 3525 * n ** 2 + 6823.3 * n + 5520.33), 0, 65535);
  }
}
/** Times a flash of infrared. One look takes 33 ms unless the sketch asks for more. */
class Tof extends I2c {
  private budget = 33000;
  private late = 0;
  constructor(m: Machine) { super(m, 0x29); }
  init() { return this.ok ? 1 : 0; }
  setTimeout() {} startContinuous() {} stopContinuous() {}
  setMeasurementTimingBudget(us: number) { this.budget = clamp(us, 20000, 1e6); return 1; }
  timeoutOccurred() { return this.late; }
  *readRangeSingleMillimeters(): Wait<number> {
    this.m.us += this.budget;
    yield;
    const v = this.get('tof', 8190);
    this.late = Number.isNaN(v) ? 1 : 0;
    return this.late ? 65535 : v > 2000 ? 8190 : Math.max(0, Math.round(v + this.m.noise() * v * 0.01));
  }
  readRangeContinuousMillimeters() { return this.readRangeSingleMillimeters(); }
}
class Ina extends I2c {
  constructor(m: Machine, address = 0x40) { super(m, address); }
  begin() { return this.ok ? 1 : 0; }
  setCalibration_32V_2A() {} setCalibration_32V_1A() {} setCalibration_16V_400mA() {}
  /** Steps of 4 mV on the bus and 10 µV across its 0.1 Ω shunt. */
  getBusVoltage_V() { return Math.round(this.get('inaV') / 0.004) * 0.004; }
  getShuntVoltage_mV() { return clamp(Math.round((this.get('inaA') * 0.1) / 1e-5) * 0.01, -320, 320); }
  getCurrent_mA() { return this.getShuntVoltage_mV() / 0.1; }
  getPower_mW() { return this.getBusVoltage_V() * this.getCurrent_mA(); }
}
class Compass extends I2c {
  private v = [0, 0, 0];
  constructor(m: Machine) { super(m, 0x0d); }
  init() {} setSmoothing() {} setMagneticDeclination() {}
  read() { const a = (this.get('north') * Math.PI) / 180; this.v = Number.isNaN(a) ? [0, 0, 0] : [Math.cos(a) * 1500, Math.sin(a) * 1500, -900].map((x) => Math.round(x + this.m.noise() * 8)); }
  getX() { return this.v[0]; }
  getY() { return this.v[1]; }
  getZ() { return this.v[2]; }
  getAzimuth() { const a = Math.trunc((Math.atan2(this.v[1], this.v[0]) * 180) / Math.PI); return a < 0 ? a + 360 : a; }
}
class Ads extends I2c {
  private gain = 0;
  constructor(m: Machine) { super(m, 0x48); }
  begin(address = 0x48) { this.address = address; return this.ok ? 1 : 0; }
  setGain(g: number) { this.gain = g; }
  private get full() { return this.gain ? 4.096 / this.gain : 6.144; }
  /** 128 looks a second, unless told otherwise. */
  readADC_SingleEnded(ch: number) { this.m.us += 7800; const v = this.get(`ads${this.address}.${ch}`); return Number.isNaN(v) ? 0 : clamp(Math.round((v / this.full) * 32768 + this.m.noise()), -32768, 32767); }
  computeVolts(n: number) { return (n * this.full) / 32768; }
}
class Dac extends I2c {
  constructor(m: Machine) { super(m, 0x62); }
  begin(address = 0x62) { this.address = address; return this.ok ? 1 : 0; }
  setVoltage(v: number) { if (this.ok) this.m.out[`dac${this.address}`] = clamp(v | 0, 0, 4095); }
}
class Expander extends I2c {
  private now = 255;
  constructor(m: Machine, address = 0x20) { super(m, address); }
  begin(v = 255) { this.write8(v); return this.ok ? 1 : 0; }
  write8(v: number) { this.now = v & 255; if (this.ok) this.m.out[`pcf${this.address}`] = this.now; }
  write(p: number, v: number) { this.write8(v ? this.now | (1 << p) : this.now & ~(1 << p)); }
  toggle(p: number) { this.write8(this.now ^ (1 << p)); }
  read8() { const v = this.get(`pcf${this.address}`, 255); return Number.isNaN(v) ? 255 : v; }
  read(p: number) { return (this.read8() >> p) & 1; }
}

// Clock ------------------------------------------------------------------------
const MONTHS = 'JanFebMarAprMayJunJulAugSepOctNovDec';
export class DateTime {
  private d: Date;
  constructor(_m: Machine | null, a: number | string = 2000, b: number | string = 1, c = 1, h = 0, mi = 0, s = 0) {
    // `DateTime(F(__DATE__), F(__TIME__))` hands over two texts, such as `Dec 26 2026` and `10:15:00`.
    if (typeof a === 'string') { const [H, M, S] = String(b).split(':').map(Number); this.d = new Date(Date.UTC(Number(a.slice(7)), MONTHS.indexOf(a.slice(0, 3)) / 3, Number(a.slice(4, 6)), H || 0, M || 0, S || 0)); } else this.d = b === 1 && c === 1 && a > 9999 ? new Date(a * 1000) : new Date(Date.UTC(a, Number(b) - 1, c, h, mi, s));
  }
  year() { return this.d.getUTCFullYear(); }
  month() { return this.d.getUTCMonth() + 1; }
  day() { return this.d.getUTCDate(); }
  hour() { return this.d.getUTCHours(); }
  minute() { return this.d.getUTCMinutes(); }
  second() { return this.d.getUTCSeconds(); }
  dayOfTheWeek() { return this.d.getUTCDay(); }
  unixtime() { return Math.floor(this.d.getTime() / 1000); }
}
/** Local time as a clock on the wall shows it, in seconds. `clock` fixes it for tests. */
const wall = (m: Machine) => m.inputs.clock ?? Math.floor(Date.now() / 1000) - new Date().getTimezoneOffset() * 60;
class Rtc extends I2c {
  /** Unix time at which the sketch clock read zero. */
  private zero: number;
  constructor(m: Machine) { super(m, 0x68); this.zero = wall(m) - m.us / 1e6; }
  begin() { return this.ok ? 1 : 0; }
  lostPower() { return 0; }
  now() { return new DateTime(null, this.ok ? Math.max(1e4, Math.floor(this.zero + this.m.us / 1e6)) : 2000); }
  adjust(t: DateTime) { this.zero = t.unixtime() - this.m.us / 1e6; }
  getTemperature() { return Math.round(this.get('rtcT', 25) * 4) / 4; }
}

// Sensors with a bus of their own -----------------------------------------------
class Thermocouple {
  private last = NaN;
  private at = -1e9;
  constructor(private m: Machine, private sck: number, private cs: number, private so: number) {}
  /** The chip needs 0.22 s for each look and answers in quarters of a degree. */
  readCelsius() { if (this.m.us - this.at > 2.2e5) { this.at = this.m.us; const v = this.m.inputs[`ktc${this.sck}.${this.cs}.${this.so}`]; this.last = v === undefined ? NaN : clamp(Math.round((v + this.m.noise() * 0.2) * 4) / 4, 0, 1023.75); } this.m.us += 60; return this.last; }
  readFahrenheit() { return this.readCelsius() * 1.8 + 32; }
}
/** Load cell amplifier, ten readings a second. */
class Scale {
  private pins = '';
  private scale = 1;
  private offset = 0;
  private asleep = false;
  constructor(private m: Machine) {}
  begin(dout: number, sck: number) { this.pins = `${dout}.${sck}`; }
  private get raw() { return this.asleep ? undefined : this.m.inputs[`hx${this.pins}`]; }
  is_ready() { return this.raw === undefined ? 0 : 1; }
  *read(): Wait<number> { this.m.us += 1e5; yield; const v = this.raw; return v === undefined ? -1 : clamp(Math.round(v + this.m.noise() * 30), -8388608, 8388607); }
  *read_average(n = 10): Wait<number> { let t = 0; for (let i = 0; i < Math.max(1, n); i++) t += yield* this.read(); return Math.round(t / Math.max(1, n)); }
  *get_value(n = 1): Wait<number> { return (yield* this.read_average(n)) - this.offset; }
  *get_units(n = 1): Wait<number> { return (yield* this.get_value(n)) / this.scale; }
  *tare(n = 10): Wait { this.offset = yield* this.read_average(n); }
  set_scale(v = 1) { this.scale = v || 1; }
  set_offset(v: number) { this.offset = v; }
  get_offset() { return this.offset; }
  power_down() { this.asleep = true; }
  power_up() { this.asleep = false; }
}
/** Eight analog channels on SPI, for boards that have none or need more. */
class Adc {
  private pins = '';
  constructor(private m: Machine) {}
  /** `begin()`, `begin(cs)` or `begin(sck, mosi, miso, cs)`, as in the library. */
  begin(a?: number, mosi?: number, miso?: number, cs?: number) { const [sck, out, back, ss] = this.m.chip.spi; this.pins = cs === undefined ? `${sck}.${out}.${back}.${a ?? ss}` : `${a}.${mosi}.${miso}.${cs}`; return 1; }
  readADC(ch: number) { this.m.us += 30; const v = this.m.inputs[`mcp${this.pins}.${ch}`]; return v === undefined ? 0 : clamp(Math.round(v * 1023 + this.m.noise() * 0.6), 0, 1023); }
}

// Colour screen --------------------------------------------------------------------
class Tft extends Gfx {
  private px = new Uint16Array(128 * 160);
  private turn = 0;
  /** Microseconds for one dot: two bytes at 8 MHz on the older chips, five times as fast on the newer ones. */
  private each: number;
  constructor(private m: Machine, private cs: number, private dc: number) { super(128, 160); this.each = m.chip.short ? 2 : 0.4; }
  private show() { this.m.tft = { w: 128, h: 160, on: true, px: this.px, key: `${this.cs}.${this.dc}`, rev: (this.m.tft?.rev ?? 0) + 1 }; }
  initR() { this.m.us += 5e5; this.px.fill(0); this.show(); }
  invertDisplay() {}
  setRotation(r: number) { this.turn = r & 3; [this.w, this.h] = r & 1 ? [160, 128] : [128, 160]; }
  color565(r: number, g: number, b: number) { return ((r & 0xf8) << 8) | ((g & 0xfc) << 3) | (b >> 3); }
  drawPixel(x: number, y: number, c: number) {
    x |= 0; y |= 0;
    if (x < 0 || y < 0 || x >= this.w || y >= this.h || !this.m.tft) return;
    const [u, v] = [[x, y], [127 - y, x], [127 - x, 159 - y], [y, 159 - x]][this.turn];
    this.px[v * 128 + u] = c;
    this.m.us += this.each;
    this.m.tft.rev++;
  }
  fillScreen(c: number) { if (!this.m.tft) return; this.px.fill(c); this.m.us += this.each * 20480; this.m.tft.rev++; }
}

// Memory card ------------------------------------------------------------------------
const disks = new WeakMap<Machine, Map<string, string>>();
class File {
  private at: number;
  constructor(private m: Machine, private files: Map<string, string> | null = null, private name = '', private write_ = false) { this.at = write_ ? this.text.length : 0; }
  /** `if (file)` asks this. */
  get ok() { return this.files !== null; }
  private get text() { return this.files?.get(this.name) ?? ''; }
  print(s: string) { if (!this.files || !this.write_) return; this.files.set(this.name, (this.text + s).slice(0, 200000)); this.m.us += 20 * s.length; this.m.out.sd = [...this.files.values()].reduce((t, x) => t + x.length, 0); this.m.out.sdlast = this.text.slice(-200); }
  println(s = '') { this.print(`${s}\r\n`); }
  write(v: number | string) { this.print(typeof v === 'number' ? String.fromCharCode(v & 255) : v); }
  read() { this.m.us += 20; return this.at < this.text.length ? this.text.charCodeAt(this.at++) & 255 : -1; }
  readStringUntil(end: number) { let s = ''; for (;;) { const c = this.read(); if (c < 0 || c === end) return s; s += String.fromCharCode(c); } }
  available() { return this.text.length - this.at; }
  size() { return this.text.length; }
  position() { return this.at; }
  seek(n: number) { if (n > this.text.length) return 0; this.at = n; return 1; }
  flush() { this.m.us += 4000; }
  close() { this.m.us += 6000; this.files = null; }
}
class Card {
  private cs = -1;
  constructor(private m: Machine) {}
  begin(cs = this.m.chip.spi[3]) { this.cs = cs; this.m.us += 3e4; return this.there ? 1 : 0; }
  private get there() { return this.cs >= 0 && this.m.inputs[`sd${this.cs}`] === 1; }
  private get files() { let d = disks.get(this.m); if (!d) disks.set(this.m, (d = new Map())); return d; }
  open(name: string, mode = 0) { const n = name.replace(/^\//, '').toUpperCase(); if (!this.there || (!mode && !this.files.has(n))) return new File(this.m); if (mode && !this.files.has(n)) this.files.set(n, ''); return new File(this.m, this.files, n, !!mode); }
  exists(name: string) { return this.there && this.files.has(name.replace(/^\//, '').toUpperCase()) ? 1 : 0; }
  remove(name: string) { return this.there && this.files.delete(name.replace(/^\//, '').toUpperCase()) ? 1 : 0; }
  mkdir() { return this.there ? 1 : 0; }
}

// GPS ------------------------------------------------------------------------------------
class Gps {
  location = new Place();
  altitude = new Height();
  speed = new Speed();
  satellites = new Count();
  time = new Clock();
  private line = '';
  private n = 0;
  private good = 0;
  private bad = 0;
  charsProcessed() { return this.n; }
  sentencesWithFix() { return this.good; }
  failedChecksum() { return this.bad; }
  /** Takes one character. True when a sentence is complete and its checksum is right. */
  encode(c: number) {
    this.n++;
    const ch = String.fromCharCode(c);
    if (ch === '$') this.line = '';
    if (ch !== '\r' && ch !== '\n') { this.line = (this.line + ch).slice(-100); return 0; }
    const m = /^\$([^*]+)\*([0-9A-F]{2})$/.exec(this.line);
    this.line = '';
    if (!m) return 0;
    if (nmea(m[1]).slice(-4, -2) !== m[2]) { this.bad++; return 0; }
    const f = m[1].split(','), at = (i: number) => { const v = Number(f[i]), d = Math.floor(v / 100); return (d + (v - d * 100) / 60) * (/[SW]/.test(f[i + 1]) ? -1 : 1); };
    this.time.t = f[1];
    if (f[0] === 'GPRMC' && f[2] === 'A') { this.location.set(at(3), at(5)); this.speed.v = Number(f[7]) * 1.852; this.good++; }
    if (f[0] === 'GPGGA') { this.satellites.v = Number(f[7]) || 0; if (f[6] !== '0') { this.location.set(at(2), at(4)); this.altitude.v = Number(f[9]); this.good++; } }
    return 1;
  }
}
class Height { v = NaN; meters() { return this.v || 0; } isValid() { return Number.isNaN(this.v) ? 0 : 1; } }
class Speed { v = NaN; kmph() { return this.v || 0; } mps() { return (this.v || 0) / 3.6; } isValid() { return Number.isNaN(this.v) ? 0 : 1; } }
class Count { v = 0; value() { return this.v; } isValid() { return this.v ? 1 : 0; } }
class Clock { t = ''; private at(i: number) { return Number(this.t.slice(i, i + 2)) || 0; } hour() { return this.at(0); } minute() { return this.at(2); } second() { return this.at(4); } isValid() { return this.t ? 1 : 0; } }
class Place {
  private at: readonly [number, number] | null = null;
  private fresh = 0;
  set(a: number, b: number) { this.at = [a, b]; this.fresh = 1; }
  lat() { this.fresh = 0; return this.at?.[0] ?? 0; }
  lng() { this.fresh = 0; return this.at?.[1] ?? 0; }
  isValid() { return this.at ? 1 : 0; }
  isUpdated() { return this.fresh; }
}
/** Sends the code of a remote control through an infrared LED. A NEC message lasts 67 ms. */
class IrOut {
  private pin = -1;
  constructor(private m: Machine) {}
  begin(pin: number) { this.pin = pin; this.m.pinMode(pin, 1); }
  *sendNEC(_address: number, command: number, repeats: number): Wait {
    if (this.pin < 0) return;
    // The code, and the millisecond at which the last flash is over.
    this.m.out[`nec${this.pin}`] = [command & 255, (this.m.us + (clamp(repeats, 0, 10) + 1) * 110e3) / 1000];
    for (let i = 0; i <= clamp(repeats, 0, 10); i++) { this.m.wave(this.pin, 0.33, 38000); this.m.us += 67e3; yield; this.m.wave(this.pin, 0, 0); this.m.us += 43e3; yield; }
  }
}

export const G_CLASSES = {
  Uart, SoftwareSerial: Uart, Adafruit_MLX90614: Mlx, MAX6675: Thermocouple, BH1750: Lux, Adafruit_TCS34725: Colour, VL53L0X: Tof, HX711: Scale, Adafruit_INA219: Ina, QMC5883LCompass: Compass, RTC_DS3231: Rtc, DateTime,
  Adafruit_ADS1115: Ads, Adafruit_MCP4725: Dac, PCF8574: Expander, Adafruit_MCP3008: Adc, Adafruit_ST7735: Tft, Sd: Card, File, TinyGPSPlus: Gps, GpsPlace: Place, GpsHeight: Height, GpsSpeed: Speed, GpsCount: Count, GpsClock: Clock, IrSender: IrOut,
} satisfies Record<Gadget, unknown>;
/** Classes a sketch may write in front of a name of its own. */
export const G_TYPES = ['SoftwareSerial', 'Adafruit_MLX90614', 'MAX6675', 'BH1750', 'Adafruit_TCS34725', 'VL53L0X', 'HX711', 'Adafruit_INA219', 'QMC5883LCompass', 'RTC_DS3231', 'DateTime', 'Adafruit_ADS1115', 'Adafruit_MCP4725', 'PCF8574', 'Adafruit_MCP3008', 'Adafruit_ST7735', 'File', 'TinyGPSPlus'];
