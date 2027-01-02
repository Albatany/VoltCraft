import { CHIP } from '../chips';
import type { Lang } from '../i18n/types';
import type { SandboxPart } from '../storage/workspace';
import { KIND } from './catalog';
import { EXTRA } from './extra';
import { PIECES, sketchFor, type Ask, type Piece, type Sample } from './samples';
import { Trace } from './trace';

/**
 * The examples of `samples.ts` in the language of the Raspberry Pi. A sensor that simply answers yes or no, or gives a voltage,
 * is translated from its Arduino piece, so a new part needs nothing extra here. Everything with a library of its own is written out below.
 */
interface Bit {
  /** Names to import, by module. An empty list imports the module itself. */
  use: Record<string, readonly string[]>;
  top?: string[];
  read?: string[];
  show?: [name: string, value: string][];
  on?: string;
  why?: [id: string, en: string];
  level?: string;
  /** Runs on every round. `on` is what the first sensor decides. */
  out?: (on: string) => string[];
  /** Without a sensor: lines that set it going, and lines for every round. */
  idle?: string[];
  round?: string[];
  screen?: (rows: [string, string][]) => string[];
}
interface Pi extends Ask {
  /** From 0 to 100 when a knob leads and this output can follow it. */
  level: string | null;
  /** A name for the object behind a pin of an Arduino piece, which only had a number there. */
  device: (constant: string) => string;
}
const snake = (s: string) => (/^[A-Z\d_]+$/.test(s) ? s.toLowerCase() : s.replace(/([a-z\d])([A-Z])/g, '$1_$2').toLowerCase());
const ZERO = 'gpiozero';

// Translated ------------------------------------------------------------------
/** One value of an Arduino sketch in Python words, or null when it holds something that has to be written by hand. */
function say(e: string, device: ReadonlyMap<string, string>, button: ReadonlySet<string>): { py: string; math: string[] } | null {
  const math = new Set<string>(), d = (n: string) => device.get(n) ?? n, up = (n: string) => `${d(n)}.${button.has(n) ? 'is_pressed' : 'is_active'}`;
  let s = e
    .replace(/map\(analogRead\((\w+)\), ([\d.]+), ([\d.]+), 0, (\d+)\)/g, (_, n: string, a: string, b: string, top: string) => (Number(a) === 0 && Number(b) === 1023 ? `round(${d(n)}.value * ${top})` : Number(b) > Number(a) ? `round((${d(n)}.raw_value - ${a}) * ${top} / ${Number(b) - Number(a)})` : `round((${a} - ${d(n)}.raw_value) * ${top} / ${Number(a) - Number(b)})`))
    .replace(/constrain\((.*), 0, (\d+)\)/g, 'min($2, max(0, $1))')
    .replace(/analogRead\((\w+)\) \* 3\.3 \/ 1023/g, (_, n: string) => `${d(n)}.voltage`).replace(/analogRead\((\w+)\)/g, (_, n: string) => `${d(n)}.raw_value`)
    .replace(/!digitalRead\((\w+)\)|digitalRead\((\w+)\) == LOW/g, (_, a?: string, b?: string) => `not ${up((a ?? b)!)}`).replace(/digitalRead\((\w+)\)( == HIGH)?/g, (_, n: string) => up(n))
    .replace(/^(.*) \? (.*) : (.*)$/, '$2 if $1 else $3').replace(/&&/g, 'and').replace(/\|\|/g, 'or').replace(/!(?=[\w(])/g, 'not ');
  for (const m of s.matchAll(/\b(log|exp|sqrt)\(/g)) math.add(m[1]);
  s = s.replace(/\b[a-z]+[A-Z]\w*\b/g, snake);
  return /[;{}?]|millis|micros|pulse|String|Serial|\bHIGH\b|\bLOW\b/.test(s) ? null : { py: s, math: [...math] };
}
const NOTE = /^(.*?);(?: +\/\/ (.*))?$/;
/** A sensor with plain reads. */
function sense(q: Piece, a: Pi): Bit | null {
  const use: Record<string, string[]> = {}, top: string[] = [], read: string[] = [], device = new Map<string, string>(), button = new Set<string>();
  const bools = new Set((q.vars ?? []).filter((v) => v.startsWith('bool ')).map((v) => v.split(' ')[1])), floats = new Set((q.vars ?? []).filter((v) => v.startsWith('float ')).map((v) => v.split(' ')[1]));
  const want = (m: string, n: string) => { (use[m] ??= []).push(n); };
  if (q.inc?.length || q.fun?.length) return null;
  for (const l of q.top ?? []) {
    const m = /^const int (\w+) = (.+);$/.exec(l), adc = m && /^CH(\d)(\.1)?$/.exec(m[2]);
    if (!m) return null;
    const name = a.device(m[1]), pulled = q.setup?.includes(`pinMode(${m[1]}, INPUT_PULLUP);`);
    device.set(m[1], name);
    if (pulled) button.add(m[1]);
    const cls = adc ? 'MCP3008' : pulled ? 'Button' : 'DigitalInputDevice';
    want(ZERO, cls);
    top.push(adc ? `${name} = MCP3008(channel=${adc[1]}${adc[2] ? ', device=1' : ''})` : `${name} = ${cls}(${m[2]})`);
  }
  const put = (e: string) => { const r = say(e, device, button); r?.math.forEach((n) => want('math', n)); return r?.py ?? null; };
  // A `Button` is active while it is down, which is when an Arduino with a pull-up reads LOW.
  const flip = (e: string) => e.replace(/digitalRead\((\w+)\) == (LOW|HIGH)/g, (all, n: string, v: string) => (button.has(n) ? `digitalRead(${n}) == ${v === 'LOW' ? 'HIGH' : 'LOW'}` : all));
  for (const l of q.read ?? []) {
    const m = NOTE.exec(l), set = m && /^(\w+) = (.*)$/.exec(m[1]), e = set && put(flip(set[2]));
    if (!e) return null;
    read.push(`${snake(set![1])} = ${e}${m![2] ? `   # ${m![2]}` : ''}`);
  }
  const show = (q.show ?? []).map(([n, e]): [string, string] | null => { const p = put(e.replace(/ \? 1 : 0$/, '')); return p === null ? null : [snake(n), bools.has(e) ? `int(${p})` : floats.has(e) ? `${p}:.1f` : p]; });
  const on = q.on ? put(q.on) : null, level = q.level ? put(q.level) : null;
  if (!read.length || show.includes(null) || (q.on && !on)) return null;
  return { use, top, read, show: show as [string, string][], ...(on ? { on, why: q.why } : {}), ...(level ? { level } : {}) };
}
/** An output that is only switched, or dimmed. */
function act(q: Piece, a: Pi): Bit | null {
  const m = q.top?.length === 1 ? /^const int (\w+) = (\d+);$/.exec(q.top[0]) : null, first = q.out?.('ON', null) ?? [];
  if (!m || q.inc?.length || first.length !== 1) return null;
  const line = NOTE.exec(first[0])![1], high = line === `digitalWrite(${m[1]}, ON)`, low = line === `digitalWrite(${m[1]}, (ON) ? LOW : HIGH)`, n = m[2];
  if (!high && !low) return null;
  const name = a.device(m[1]);
  if (a.level && q.out!('ON', 'LEVEL')[0] === `analogWrite(${m[1]}, map(LEVEL, 0, 100, 0, 255));`) return { use: { [ZERO]: ['PWMOutputDevice'] }, top: [`${name} = PWMOutputDevice(${n})`], out: () => [`${name}.value = ${a.level} / 100`] };
  return { use: { [ZERO]: ['DigitalOutputDevice'] }, top: [`${name} = DigitalOutputDevice(${n}${low ? ', active_high=False' : ''})${low ? `   # ${a.t('alat ini menyala saat pinnya LOW', 'this one switches on when its pin is LOW')}` : ''}`], idle: [`${name}.blink(1, 1)`], out: (on) => [`${name}.value = ${on}`] };
}

// Written out ---------------------------------------------------------------------
const bus = (a: Pi) => a.trace.gpio(a.p, 'SDA') === 2 && a.trace.gpio(a.p, 'SCL') === 3;
/** A sensor on the bus with an Adafruit library: its module, how it is made, and what it is asked for. */
const chip = (module: string, make: string, name: string, vars: readonly (readonly [v: string, ask: string])[], on: string, why: [string, string]) => (a: Pi): Bit | null => {
  if (!bus(a)) return null;
  const o = a.n(name), v = vars.map(([x]) => a.n(x));
  return { use: { board: [], [module]: [] }, top: [`${o} = ${module}.${make}`], read: vars.map(([, ask], i) => `${v[i]} = ${o}.${ask}`), show: v.map((x) => [x, `${x}:.1f`]), on: on.replace('$', v[0]), why };
};
const dht = (kind: 'DHT22' | 'DHT11', warm: number) => ({ pin, n, t }: Pi): Bit | null => {
  const g = pin('DATA'); if (!g) return null;
  const [o, a, b] = [n('dht'), n('temperature'), n('humidity')];
  return { use: { board: [], adafruit_dht: [] }, top: [`${o} = adafruit_dht.${kind}(board.D${g})`, `${a}, ${b} = 25, 50`], read: ['try:', `    ${a} = ${o}.temperature`, `    ${b} = ${o}.humidity`, 'except RuntimeError:', `    pass   # ${t('sensor ini kadang gagal dibaca, jadi coba lagi di putaran berikutnya', 'this sensor misses a reading now and then, so try again next round')}`], show: [[a, a], [b, b]], on: `${a} > ${warm}`, why: [`suhunya di atas ${warm} °C`, `it is above ${warm} °C`] };
};
const OWN: Readonly<Record<string, (a: Pi) => Bit | null>> = {
  pir: motion, radar: motion,
  sonar: ({ pin, n }) => { const [t, e] = [pin('TRIG'), pin('ECHO', true)]; if (!t || !e) return null; const [o, v] = [n('sonar'), n('distance')]; return { use: { [ZERO]: ['DistanceSensor'] }, top: [`${o} = DistanceSensor(echo=${e}, trigger=${t}, max_distance=4)`], read: [`${v} = ${o}.distance * 100   # cm`], show: [[v, `${v}:.1f`]], on: `${v} < 20`, why: ['ada benda lebih dekat dari 20 cm', 'something is closer than 20 cm'] }; },
  dht: dht('DHT22', 30), dht11: dht('DHT11', 30), dht22: dht('DHT22', 30),
  ds18: ({ p, n, trace, t }) => { if (trace.gpio(p, 'DATA') !== 4) return null; const [o, v] = [n('probe'), n('temperature')]; return { use: { w1thermsensor: ['W1ThermSensor'] }, top: [`${o} = W1ThermSensor()   # ${t('selalu di GPIO4', 'always on GPIO4')}`], read: [`${v} = ${o}.get_temperature()`], show: [[v, `${v}:.1f`]], on: `${v} > 30`, why: ['suhunya di atas 30 °C', 'it is above 30 °C'] }; },
  imu: (a) => { if (!bus(a)) return null; const [o, g, v] = [a.n('imu'), a.n('pull'), a.n('tilt')]; return { use: { mpu6050: ['mpu6050'], math: ['atan2', 'degrees', 'hypot'] }, top: [`${o} = mpu6050(0x68)`], read: [`${g} = ${o}.get_accel_data()`, `${v} = degrees(atan2(-${g}["x"], hypot(${g}["y"], ${g}["z"])))`], show: [[v, `${v}:.1f`]], on: `abs(${v}) > 20`, why: ['kemiringannya lebih dari 20 derajat', 'it tilts by more than 20 degrees'] }; },
  bmp: chip('adafruit_bmp280', 'Adafruit_BMP280_I2C(board.I2C(), address=0x76)', 'bmp', [['pressure', 'pressure'], ['altitude', 'altitude']], '$ < 1000', ['tekanan udaranya rendah', 'the air pressure is low']),
  bh1750: chip('adafruit_bh1750', 'BH1750(board.I2C())', 'meter', [['lux', 'lux']], '$ < 100', ['ruangannya gelap', 'the room is dark']),
  mlx: chip('adafruit_mlx90614', 'MLX90614(board.I2C())', 'mlx', [['object_temp', 'object_temperature'], ['room_temp', 'ambient_temperature']], '$ > 37.5', ['yang ditunjuk lebih panas dari 37,5 °C', 'what it points at is above 37.5 °C']),
  tof: chip('adafruit_vl53l0x', 'VL53L0X(board.I2C())', 'tof', [['distance', 'range / 10']], '$ < 20', ['ada benda lebih dekat dari 20 cm', 'something is closer than 20 cm']),
  ina219: chip('adafruit_ina219', 'INA219(board.I2C())', 'ina', [['milliamp', 'current'], ['volt', 'bus_voltage']], '$ > 100', ['arusnya lewat 100 mA', 'more than 100 mA flows']),
  tcs: (a) => { if (!bus(a)) return null; const [o, r, g, b] = [a.n('tcs'), a.n('red'), a.n('green'), a.n('blue')]; return { use: { board: [], adafruit_tcs34725: [] }, top: [`${o} = adafruit_tcs34725.TCS34725(board.I2C())`], read: [`${r}, ${g}, ${b} = ${o}.color_rgb_bytes`], show: [r, g, b].map((x) => [x, x]), on: `${r} > ${g} and ${r} > ${b}`, why: ['benda di depannya merah', 'the thing in front of it is red'] }; },
  rfid: ({ p, n, trace, t }) => { if (['SDA', 'SCK', 'MOSI', 'MISO', 'RST'].some((l, i) => trace.gpio(p, l) !== [8, 11, 10, 9, 25][i])) return null; const [o, c, v] = [n('reader'), n('card'), n('welcome')]; return { use: { mfrc522: ['SimpleMFRC522'] }, top: [`${o} = SimpleMFRC522()`], read: [`${c}, _ = ${o}.read_no_block()   # ${t('None kalau tidak ada kartu', 'None without a card')}`, `${v} = ${c} is not None`], show: [[v, `int(${v})`]], on: v, why: ['ada kartu yang ditempelkan', 'a card is held against it'] }; },
  joy: (a) => { const g = ['VRX', 'VRY'].map((l) => adc(a, l)), s = a.pin('SW'); if (g.some((x) => !x)) return null; const [X, Y, x, y, b] = ['stick_x', 'stick_y', 'joy_x', 'joy_y', 'stick'].map(a.n); return { use: { [ZERO]: ['MCP3008', ...(s ? ['Button'] : [])] }, top: [`${X} = ${g[0]}`, `${Y} = ${g[1]}`, ...(s ? [`${b} = Button(${s})`] : [])], read: [`${x} = round(${X}.value * 100)`, `${y} = round(${Y}.value * 100)`], show: [[x, x], [y, y]], on: s ? `${b}.is_pressed` : `${x} > 70`, level: x, why: s ? ['joysticknya ditekan', 'the stick is pressed'] : ['joysticknya ke kanan', 'the stick points right'] }; },
  enc: ({ pin, n, t }) => { const [a, b] = [pin('CLK'), pin('DT')]; if (!a || !b) return null; const [o, c] = [n('knob'), n('count')]; return { use: { [ZERO]: ['RotaryEncoder'] }, top: [`${o} = RotaryEncoder(${a}, ${b}, max_steps=20)   # ${t('CLK lalu DT', 'CLK, then DT')}`], read: [`${c} = ${o}.steps`], show: [[c, c]], on: `${c} > 5`, level: `max(0, min(100, ${c} * 5))`, why: ['knobnya sudah diputar lebih dari 5 klik', 'the knob is more than 5 clicks up'] }; },
  mic: ({ pin, n, t }) => { const g = pin('DO'); if (!g) return null; const [o, v, f] = [n('mic'), n('clapped'), n('clap')]; return { use: { [ZERO]: ['DigitalInputDevice'] }, top: [`${o} = DigitalInputDevice(${g}, bounce_time=0.4)`, `${v} = False`, '', `def ${f}():`, `    global ${v}`, `    ${v} = not ${v}   # ${t('satu tepukan menyalakan, satu lagi mematikan', 'one clap switches on, the next one off')}`, '', `${o}.when_activated = ${f}`], read: [], show: [[v, `int(${v})`]], on: v, why: ['habis ditepuk sekali', 'you clapped once'] }; },
  vib: ({ pin, n, t }) => { const g = pin('DO'); if (!g) return null; const [o, v, at, f] = [n('shake'), n('shaking'), n('shaken_at'), n('shaken')]; return { use: { [ZERO]: ['DigitalInputDevice'], time: ['monotonic'] }, top: [`${o} = DigitalInputDevice(${g})`, `${at} = -9`, '', `def ${f}():`, `    global ${at}`, `    ${at} = monotonic()`, '', `${o}.when_activated = ${f}`], read: [`${v} = monotonic() - ${at} < 1.5   # ${t('tahan 1,5 detik', 'hold for 1.5 seconds')}`], show: [[v, `int(${v})`]], on: v, why: ['ada getaran', 'something shakes it'] }; },

  led: ({ p, pin, n, level }) => { const g = pin('A', true); if (!g) return null; const o = n(`${String(p.v.color)}_led`); return level ? { use: { [ZERO]: ['PWMLED'] }, top: [`${o} = PWMLED(${g})`], out: () => [`${o}.value = ${level} / 100`] } : { use: { [ZERO]: ['LED'] }, top: [`${o} = LED(${g})`], idle: [`${o}.blink(0.5, 0.5)`], out: (on) => [`${o}.value = ${on}`] }; },
  rgb: ({ pin, n, t }) => { const g = ['R', 'G', 'B'].map((l) => pin(l, true)); if (g.some((x) => !x)) return null; const o = n('lamp'); return { use: { [ZERO]: ['RGBLED'] }, top: [`${o} = RGBLED(${g.join(', ')})`], idle: [`${o}.pulse(on_color=(1, 0, 0), off_color=(0, 0, 1))`], out: (on) => [`${o}.color = (0, 1, 0) if ${on} else (1, 0, 0)   # ${t('hijau untuk ya, merah untuk belum', 'green for yes, red for not yet')}`] }; },
  neo: strip, ring: strip,
  traffic: ({ pin, n, t }) => { const g = ['R', 'Y', 'G'].map((l) => pin(l)); if (g.some((x) => !x)) return null; const o = n('lights'), lines = ['second = int(monotonic()) % 9', `${o}.value = (second > 4, second == 4, second < 4)   # ${t('hijau 4 detik, kuning 1, merah 4', 'green for 4 seconds, yellow 1, red 4')}`]; return { use: { [ZERO]: ['TrafficLights'], time: ['monotonic'] }, top: [`${o} = TrafficLights(${g.join(', ')})`], round: lines, out: () => lines }; },
  buzzer: ({ p, pin, n }): Bit | null => {
    const g = pin('+'); if (!g) return null;
    const o = n('buzzer'), use = { [ZERO]: ['Buzzer'] }, sing = (on: string) => [`if ${on}:`, `    ${o}.play("A5")`, 'else:', `    ${o}.stop()`];
    if (p.v.type === 'passive') return { use: { [ZERO]: ['TonalBuzzer'], time: ['monotonic'] }, top: [`${o} = TonalBuzzer(${g})`], round: sing('monotonic() % 2 < 0.2'), out: sing };
    return { use, top: [`${o} = Buzzer(${g})`], idle: [`${o}.beep(0.1, 1.9)`], out: (on) => [`${o}.value = ${on}`] };
  },
  servo: ({ pin, n, level }) => { const g = pin('SIG'); if (!g) return null; const o = n('arm'); return { use: { [ZERO]: ['AngularServo'], ...(level ? {} : { math: ['sin'], time: ['monotonic'] }) }, top: [`${o} = AngularServo(${g}, min_angle=0, max_angle=180, min_pulse_width=0.0005, max_pulse_width=0.0024)`], round: [`${o}.angle = 90 + 80 * sin(monotonic())`], out: (on) => [level ? `${o}.angle = ${level} * 1.8` : `${o}.angle = 90 if ${on} else 0`] }; },
  servo360: ({ pin, n, t }) => { const g = pin('SIG'); if (!g) return null; const o = n('wheel'); return { use: { [ZERO]: ['Servo'], time: ['monotonic'] }, top: [`${o} = Servo(${g}, min_pulse_width=0.0005, max_pulse_width=0.0024)   # ${t('0 berhenti, 1 dan -1 berputar penuh', '0 stops, 1 and -1 turn at full speed')}`], round: [`${o}.value = [1, 0, -1][int(monotonic() / 2) % 3]`], out: (on) => [`${o}.value = 1 if ${on} else 0`] }; },
  l298: (a) => motors(a, [['IN1', 'IN2'], ['IN3', 'IN4']], [null, null]),
  l293d: (a) => motors(a, [['1A', '2A'], ['3A', '4A']], ['EN12', 'EN34']),
  tb6612: (a) => { const s = a.pin('STBY'), m = motors(a, [['AIN1', 'AIN2'], ['BIN1', 'BIN2']], ['PWMA', 'PWMB']); if (!m || !s) return m; const o = a.n('standby'); return { ...m, use: { ...m.use, [ZERO]: ['Motor', 'DigitalOutputDevice'] }, top: [`${o} = DigitalOutputDevice(${s}, initial_value=True)   # ${a.t('harus menyala supaya drivernya bangun', 'has to be on to wake the driver')}`, ...m.top!] }; },
  a4988: ({ pin, n, t }) => {
    const [s, d] = [pin('STEP'), pin('DIR')]; if (!s) return null;
    const [o, w, f] = [n('step'), n('direction'), n('turn')], go = `${f}(25)`;
    return { use: { [ZERO]: ['OutputDevice'], time: ['monotonic', 'sleep'] }, top: [`${o} = OutputDevice(${s})`, ...(d ? [`${w} = OutputDevice(${d})`] : []), '', `def ${f}(steps):`, '    for _ in range(steps):', `        ${o}.on()   # ${t('setiap denyut memutar satu langkah', 'every pulse turns it by one step')}`, '        sleep(0.001)', `        ${o}.off()`, '        sleep(0.001)'], round: [...(d ? [`${w}.value = int(monotonic() / 3) % 2`] : []), go], out: (on) => [`if ${on}:`, `    ${go}`] };
  },
  tm1637: ({ pin, n }) => { const [c, d] = [pin('CLK'), pin('DIO')]; if (!c || !d) return null; const o = n('digits'); return { use: { tm1637: [], time: ['monotonic'] }, top: [`${o} = tm1637.TM1637(clk=${c}, dio=${d})`], screen: (rows) => [`${o}.number(${rows.length ? `round(${plain(rows[0][1])})` : 'int(monotonic())'})`] }; },
  seg7: ({ pin, n, t }) => { const g = ['A', 'B', 'C', 'D', 'E', 'F', 'G'].map((l) => pin(l, true)); if (g.some((x) => !x)) return null; const o = n('digit'); return { use: { [ZERO]: ['LEDCharDisplay'], time: ['monotonic'] }, top: [`${o} = LEDCharDisplay(${g.join(', ')})   # ${t('ruas A sampai G', 'segments A to G')}`], screen: (rows) => [`${o}.value = str(${rows.length ? `max(0, min(99, int(${plain(rows[0][1])}))) // 10` : 'int(monotonic()) % 10'})`] }; },
  stepper: ({ pin, n, t }) => { const g = ['IN1', 'IN2', 'IN3', 'IN4'].map((l) => pin(l)); if (g.some((x) => !x)) return null; const [o, s, f] = [n('coils'), n('step'), n('turn')], go = `${f}(16)`; return { use: { [ZERO]: ['OutputDevice'], time: ['sleep'] }, top: [`${o} = [OutputDevice(pin) for pin in (${g.join(', ')})]`, `${s} = 0`, '', `def ${f}(steps):`, `    global ${s}`, '    for _ in range(steps):', '        for i in range(4):', `            ${o}[i].value = i == ${s} % 4   # ${t('satu kumparan bergantian', 'one coil after another')}`, `        ${s} += 1`, '        sleep(0.003)'], round: [go], out: (on) => [`if ${on}:`, `    ${go}`] }; },
  lcd: (a) => paper(a, 16, 2), lcd20: (a) => paper(a, 20, 4),
  oled: (a) => { if (!bus(a)) return null; const o = a.n('oled'); return { use: { 'luma.core.interface.serial': ['i2c'], 'luma.core.render': ['canvas'], 'luma.oled.device': ['ssd1306'] }, top: [`${o} = ssd1306(i2c(port=1, address=0x${Number(a.p.v.addr || 60).toString(16).toUpperCase()}))`], screen: (rows) => [`with canvas(${o}) as draw:`, ...(rows.length ? rows : [['', a.t('Halo dari Pi', 'Hello from a Pi')] as [string, string]]).slice(0, 5).map(([k, v], i) => `    draw.text((0, ${i * 12}), ${k ? `f"${k}: {${v}}"` : `"${v}"`}, fill="white")`)] }; },
};
/** A value without the way it is printed. */
const plain = (v: string) => v.replace(/:\.\df$/, '');
function motion({ pin, n }: Pi): Bit | null { const g = pin('OUT'); if (!g) return null; const [o, v] = [n('pir'), n('motion')]; return { use: { [ZERO]: ['MotionSensor'] }, top: [`${o} = MotionSensor(${g})`], read: [`${v} = ${o}.motion_detected`], show: [[v, `int(${v})`]], on: v, why: ['ada yang bergerak', 'something moves'] }; }
/** A channel of the converter, ready to be used in a line. */
function adc({ pin }: Pi, leg: string) { const m = /^CH(\d)(\.1)?$/.exec(pin(leg) ?? ''); return m && `MCP3008(channel=${m[1]}${m[2] ? ', device=1' : ''})`; }
function strip({ p, trace, n }: Pi): Bit | null {
  const g = trace.gpio(p, 'DIN'); if (g === null || ![10, 12, 18, 21].includes(g)) return null;
  const [o, w] = [n('strip'), n('wave')], c = Number(p.v.count) || 8, dance = [`for i in range(${c}):`, '    x = monotonic() * 2 + i * 0.7', `    ${o}[i] = (${w}(x), ${w}(x + 2.1), ${w}(x + 4.2))`];
  return { use: { board: [], neopixel: [], math: ['sin'], time: ['monotonic'] }, top: [`${o} = neopixel.NeoPixel(board.D${g}, ${c}, brightness=0.3, auto_write=False)`, '', `def ${w}(x):`, '    return int(128 + 127 * sin(x))'], round: [...dance, `${o}.show()`], out: (on) => [`if ${on}:`, ...dance.map((l) => `    ${l}`), 'else:', `    ${o}.fill((0, 0, 0))`, `${o}.show()`] };
}
function motors({ pin, n, t }: Pi, legs: readonly (readonly [string, string])[], gates: readonly (string | null)[]): Bit | null {
  const got = legs.map((q, i) => [...q.map((l) => pin(l)), gates[i] ? pin(gates[i]!) : null]).filter((q) => q[0] && q[1]);
  if (!got.length) return null;
  const names = got.map((_, i) => n(got.length === 1 ? 'motor' : i ? 'right' : 'left')), each = (v: string) => names.map((x) => `${x}.value = ${v}`);
  return { use: { [ZERO]: ['Motor'], time: ['monotonic'] }, top: got.map((g, i) => `${names[i]} = Motor(forward=${g[0]}, backward=${g[1]}${g[2] ? `, enable=${g[2]}` : ''})`), round: [`speed = [1, 0, -1][int(monotonic() / 2) % 3]   # ${t('maju, berhenti, lalu mundur', 'forward, stop, then backward')}`, ...each('speed')], out: (on) => each(`1 if ${on} else 0`) };
}
function paper(a: Pi, cols: number, rows: number): Bit | null {
  if (!bus(a)) return null;
  const o = a.n('lcd');
  return { use: { 'RPLCD.i2c': ['CharLCD'] }, top: [`${o} = CharLCD("PCF8574", 0x27, cols=${cols}, rows=${rows})`], screen: (list) => (list.length ? list : [['', a.t('Halo dari Pi', 'Hello from a Pi')] as [string, string]]).slice(0, rows).flatMap(([k, v], i) => [`${o}.cursor_pos = (${i}, 0)`, `${o}.write_string(${k ? `f"${k}: {${v}}"` : `"${v}"`}.ljust(${cols}))`]) };
}

/** The example for whatever is wired up, in the language of the board on the table. Null when nothing is wired to a pin yet. */
export function exampleFor(parts: readonly SandboxPart[], lang: Lang, unless = false): Sample | null {
  const trace = new Trace(parts), chip = CHIP[trace.chip];
  if (chip.lang !== 'py' || !trace.mcu) return sketchFor(parts, lang, unless);
  const t = (id: string, en: string) => (lang === 'id' ? id : en), names = new Set(['x', 'i', 'steps', 'draw', 'speed', 'second', 'board', 'pin']);
  // Constants of an Arduino piece only stand for a pin there, so they do not take a Python name yet.
  const fixed = new Set<string>();
  const n = (s: string) => { const up = /^[A-Z\d_]+$/.test(s), used = up ? fixed : names; let k = s, i = 2; while (used.has(snake(k))) k = `${s}${i++}`; used.add(snake(k)); return k; };
  const device = (c: string) => { const s = snake(c); return n(names.has(s) ? `${s}_sensor` : s); };
  const pinOf = (p: SandboxPart) => (leg: string, res?: boolean) => {
    if (!KIND[p.kind].legs.some((l) => l === leg || l.split('~').includes(leg))) return null;
    const g = trace.code(p, leg, res);
    if (g !== null) return g;
    // A voltage arrives through the converter, straight or behind a divider.
    const near = trace.on(trace.leg(p, leg)), all = [...near, ...(res ? near.filter((q) => q.p.kind === 'res').flatMap((q) => trace.on(trace.leg(q.p, KIND.res.legs[1 - q.i]))) : [])];
    const c = all.find((q) => q.p.kind === 'mcp3008' && /^CH\d$/.test(KIND.mcp3008.legs[q.i]));
    if (!c || ['CLK', 'DIN', 'DOUT'].some((l, i) => trace.gpio(c.p, l) !== [11, 10, 9][i])) return null;
    const cs = trace.gpio(c.p, 'CS');
    return cs === 8 || cs === 7 ? `${KIND.mcp3008.legs[c.i]}${cs === 7 ? '.1' : ''}` : null;
  };
  const got: { p: SandboxPart; q: Bit }[] = [];
  let level: string | null = null;
  const look = (p: SandboxPart): Bit | null => {
    const a: Pi = { p, n, t, chip, full: 1023, volts: '3.3', raw: (v) => Math.round((Math.min(v, 3.3) / 3.3) * 1023), trace, pin: pinOf(p), dims: () => true, level, device };
    if (Object.hasOwn(OWN, p.kind)) return OWN[p.kind](a);
    const q = (PIECES[p.kind] ?? EXTRA[p.kind]?.sample)?.(a);
    return q ? (sense(q, a) ?? act(q, a)) : null;
  };
  // Sensors come first, because an output wants to know whether there is a knob to follow.
  const outs: SandboxPart[] = [];
  for (const p of parts) {
    if ((p.kind === 'lcd' || p.kind === 'lcd20' || p.kind === 'imu') && got.some((g) => g.p.kind === p.kind)) continue;
    if (OUT.has(p.kind)) { outs.push(p); continue; }
    const before = [[...names], [...fixed]], q = look(p);
    if (q && !q.out) { got.push({ p, q }); continue; }
    // An output is written later, and what cannot be translated must not keep its names.
    [names, fixed].forEach((s, i) => { s.clear(); before[i].forEach((k) => s.add(k)); });
    if (q) outs.push(p);
  }
  level = got.find((g) => g.q.on)?.q.level ?? null;
  for (const p of outs) { const q = look(p); if (q) got.push({ p, q }); }
  if (!got.length) return null;
  got.sort((a, b) => parts.indexOf(a.p) - parts.indexOf(b.p));
  const senses = got.filter((g) => g.q.on), acts = got.filter((g) => g.q.out), first = senses[0]?.q, rows = senses.flatMap((g) => g.q.show ?? []);
  const when = first?.on ? (!unless ? first.on : `not (${first.on})`) : null;
  const follows = level !== null && acts.length > 0 && acts.every((g) => g.q.out!('#').every((l) => !l.includes('#')));
  const why = follows ? t('Keluarannya mengikuti knobnya', 'The outputs follow the knob') : first && acts.length ? (unless ? t(`Keluarannya menyala selama tidak ${first.why![0]}`, `The outputs stay on unless ${first.why![1]}`) : t(`Keluarannya menyala kalau ${first.why![0]}`, `The outputs switch on when ${first.why![1]}`)) : senses.length ? t('Angka dan grafiknya ada di tab Serial', 'The numbers and their graph are in the Serial tab') : t('Belum ada sensor, jadi semuanya jalan sendiri', 'No sensor yet, so everything runs by itself');
  const loop: string[] = [], use = new Map<string, Set<string>>(), take = (b: Record<string, readonly string[]>) => { for (const [m, l] of Object.entries(b)) { const s = use.get(m) ?? new Set(); l.forEach((x) => s.add(x)); use.set(m, s); } };
  const reads = got.flatMap((g) => g.q.read ?? []);
  if (reads.length) loop.push(`# ${t('Baca sensor', 'Read the sensors')}`, ...reads, '');
  const moves = acts.flatMap((g) => (when ? g.q.out!(when) : (g.q.round ?? [])));
  if (moves.length) loop.push(`# ${why}`, ...moves, '');
  const screens = got.flatMap((g) => g.q.screen?.(rows) ?? []);
  if (screens.length) loop.push(...screens, '');
  if (rows.length) loop.push(`print(f"${rows.map(([k, v]) => `${k}:{${v}}`).join(',')}")`);
  const idle = when ? [] : acts.flatMap((g) => g.q.idle ?? []), quiet = !loop.length;
  got.forEach((g) => take(g.q.use));
  // Only what the finished text mentions is imported.
  take(quiet ? { signal: ['pause'] } : { time: ['sleep'] });
  if (!quiet) loop.push('sleep(0.05)');
  const text = [...got.flatMap((g) => [...(g.q.top ?? []), ...(g.q.top?.some((l) => l.startsWith('def ')) ? [''] : [])]), ...idle, ...loop].join('\n');
  const head = [...use].map(([m, l]) => { const s = [...l].filter((x) => new RegExp(`\\b${x}\\b`).test(text) || x === 'pause'); return l.size ? (s.length ? `from ${m} import ${s.sort().join(', ')}` : '') : `import ${m}`; }).filter(Boolean).sort((a, b) => Number(b.startsWith('import ')) - Number(a.startsWith('import ')) || a.localeCompare(b));
  const code = [
    `# ${t('Contoh dari Robotics: VoltCraft untuk rangkaian di mejamu', 'An example from Robotics: VoltCraft for the circuit on your table')}`,
    `# ${t('Dipakai', 'Uses')}: ${got.map((g) => KIND[g.p.kind].name[lang]).join(', ')}`, ...(moves.length ? [] : [`# ${why}`]), '',
    ...head, '', ...got.flatMap((g) => [...(g.q.top ?? []), ...(g.q.top?.some((l) => l.startsWith('def ')) ? [''] : [])]), '', ...idle, ...(idle.length ? [''] : []),
    ...(quiet ? ['pause()'] : ['while True:', ...loop.map((l) => (l ? `    ${l}` : ''))]), '',
  ].join('\n').replace(/\n{3,}/g, '\n\n');
  return { code, parts: got.map((g) => g.p.id) };
}
/** Kinds that do something instead of measuring. */
const OUT = new Set(['led', 'rgb', 'neo', 'ring', 'traffic', 'buzzer', 'servo', 'servo360', 'l298', 'l293d', 'tb6612', 'a4988', 'stepper', 'lcd', 'lcd20', 'oled', 'tm1637', 'seg7']);
