import type { Lang } from '../i18n/types';
import type { SandboxPart } from '../storage/workspace';
import { CHIP, pinCode, type Chip } from '../chips';
import { KIND } from './catalog';
import { EXTRA } from './extra';
import { def, every, i2c } from './extra/kit';
import { Trace } from './trace';

/**
 * Writes a sketch for whatever is wired up right now. Sensors are read and printed,
 * and the first sensor decides when the outputs are on. Without a sensor every
 * output shows what it can do by itself. Nothing in it waits for long, so the
 * pieces can stand next to each other in any mix.
 */
export interface Piece {
  inc?: string[];
  /** Constants and objects. */
  top?: string[];
  vars?: string[];
  fun?: string[];
  setup?: string[];
  /** Lines that run on every round, before anything is decided. */
  read?: string[];
  /** Name and expression for the Serial Plotter. */
  show?: [name: string, expr: string][];
  /** When this sensor says yes, and what that means. */
  on?: string;
  why?: [id: string, en: string];
  /** Follows a knob from 0 to 100. */
  level?: string;
  /** What an output does. `on` is a condition, `level` a number from 0 to 100. */
  out?: (on: string | null, level: string | null) => string[];
  /** Screens print these. */
  screen?: (rows: [string, string][]) => string[];
}
export interface Ask {
  p: SandboxPart;
  /** Pin behind a leg as written in the sketch, or null. */
  pin: (leg: string, res?: boolean) => string | null;
  /** The pin behind a leg can dim. */
  dims: (leg: string) => boolean;
  /** A name nothing else in the sketch has. */
  n: (s: string) => string;
  t: (id: string, en: string) => string;
  chip: Chip;
  /** Highest number analogRead gives, and the volts that stand for it. */
  full: number;
  volts: string;
  /** What analogRead gives at some volts. */
  raw: (volts: number) => number;
  trace: Trace;
}

export const PIECES: Readonly<Record<string, (a: Ask) => Piece | null>> = {
  // Sensors
  btn: ({ pin, n, t }) => { const g = pin('1') ?? pin('2'); if (!g) return null; const [N, v] = [n('BUTTON'), n('pressed')]; return { top: [def(N, g)], vars: [`bool ${v} = false;`], setup: [`pinMode(${N}, INPUT_PULLUP);`], read: [`${v} = digitalRead(${N}) == LOW;   // ${t('tombolnya menyambung ke GND', 'the button connects to GND')}`], show: [[v, v]], on: v, why: ['tombol ditekan', 'the button is pressed'] }; },
  sw: ({ pin, n }) => { const g = pin('COM'); if (!g) return null; const [N, v] = [n('SWITCH'), n('slid')]; return { top: [def(N, g)], vars: [`bool ${v} = false;`], setup: [`pinMode(${N}, INPUT_PULLUP);`], read: [`${v} = digitalRead(${N}) == LOW;`], show: [[v, v]], on: v, why: ['sakelarnya digeser ke 2', 'the switch slides to 2'] }; },
  reed: ({ pin, n }) => { const g = pin('1') ?? pin('2'); if (!g) return null; const [N, v] = [n('REED'), n('magnet')]; return { top: [def(N, g)], vars: [`bool ${v} = false;`], setup: [`pinMode(${N}, INPUT_PULLUP);`], read: [`${v} = digitalRead(${N}) == LOW;`], show: [[v, v]], on: v, why: ['ada magnet di dekatnya', 'a magnet is near'] }; },
  tilt: ({ pin, n }) => { const g = pin('1') ?? pin('2'); if (!g) return null; const [N, v] = [n('TILT'), n('tipped')]; return { top: [def(N, g)], vars: [`bool ${v} = false;`], setup: [`pinMode(${N}, INPUT_PULLUP);`], read: [`${v} = digitalRead(${N}) == HIGH;`], show: [[v, v]], on: v, why: ['posisinya miring', 'it is tipped over'] }; },
  touch: ({ pin, n }) => { const g = pin('SIG'); if (!g) return null; const [N, v] = [n('TOUCH'), n('touched')]; return { top: [def(N, g)], vars: [`bool ${v} = false;`], setup: [`pinMode(${N}, INPUT);`], read: [`${v} = digitalRead(${N}) == HIGH;`], show: [[v, v]], on: v, why: ['pelatnya disentuh', 'the pad is touched'] }; },
  pot: ({ pin, n, full }) => { const g = pin('W'); if (!g) return null; const [N, v] = [n('KNOB'), n('knob')]; return { top: [def(N, g)], vars: [`int ${v} = 0;`], read: [`${v} = map(analogRead(${N}), 0, ${full}, 0, 100);`], show: [[v, v]], on: `${v} > 50`, level: v, why: ['knobnya lewat setengah putaran', 'the knob is past halfway'] }; },
  ldr: ({ pin, n, full }) => { const g = pin('2') ?? pin('1'); if (!g) return null; const [N, v] = [n('LDR'), n('light')]; return { top: [def(N, g)], vars: [`int ${v} = 0;`], read: [`${v} = map(analogRead(${N}), 0, ${full}, 0, 100);`], show: [[v, v]], on: `${v} < 40`, why: ['ruangannya gelap', 'the room is dark'] }; },
  sonar: ({ pin, n, t }) => {
    const [a, b] = [pin('TRIG'), pin('ECHO', true)];
    if (!a || !b) return null;
    const [T, E, v, f] = [n('TRIG'), n('ECHO'), n('distance'), n('readDistance')];
    return {
      top: [def(T, a), def(E, b)], vars: [`float ${v} = 400;`], setup: [`pinMode(${T}, OUTPUT);`, `pinMode(${E}, INPUT);`],
      fun: [`float ${f}() {\n  digitalWrite(${T}, LOW);\n  delayMicroseconds(2);\n  digitalWrite(${T}, HIGH);\n  delayMicroseconds(10);\n  digitalWrite(${T}, LOW);\n  float cm = pulseIn(${E}, HIGH, 25000) / 58.3;\n  return cm > 0 ? cm : 400;   // ${t('tanpa pantulan berarti jauh', 'no echo means far away')}\n}`],
      read: [`${v} = ${f}();`], show: [[v, v]], on: `${v} < 20`, why: ['ada benda lebih dekat dari 20 cm', 'something is closer than 20 cm'],
    };
  },
  dht: ({ pin, n, t }) => {
    const g = pin('DATA'); if (!g) return null;
    const [N, o, a, b, at] = [n('DHTPIN'), n('dht'), n('temperature'), n('humidity'), n('dhtAt')];
    return {
      inc: ['#include <DHT.h>'], top: [def(N, g), `DHT ${o}(${N}, DHT22);`], vars: [`float ${a} = 25;`, `float ${b} = 50;`, `unsigned long ${at} = 0;`], setup: [`${o}.begin();`],
      read: [`if (millis() - ${at} >= 2000) {   // ${t('DHT22 punya angka baru tiap 2 detik', 'a DHT22 has a new number every 2 seconds')}`, `  ${at} = millis();`, `  float t = ${o}.readTemperature();`, `  float h = ${o}.readHumidity();`, `  if (!isnan(t)) ${a} = t;`, `  if (!isnan(h)) ${b} = h;`, '}'],
      show: [[a, a], [b, b]], on: `${a} > 30`, why: ['suhunya di atas 30 °C', 'it is above 30 °C'],
    };
  },
  pir: ({ pin, n }) => { const g = pin('OUT'); if (!g) return null; const [N, v] = [n('PIR'), n('motion')]; return { top: [def(N, g)], vars: [`bool ${v} = false;`], setup: [`pinMode(${N}, INPUT);`], read: [`${v} = digitalRead(${N}) == HIGH;`], show: [[v, v]], on: v, why: ['ada orang bergerak', 'somebody moves'] }; },
  irob: ({ pin, n, t }) => { const g = pin('OUT'); if (!g) return null; const [N, v] = [n('OBSTACLE'), n('blocked')]; return { top: [def(N, g)], vars: [`bool ${v} = false;`], setup: [`pinMode(${N}, INPUT);`], read: [`${v} = digitalRead(${N}) == LOW;   // ${t('LOW berarti ada benda', 'LOW means something is there')}`], show: [[v, v]], on: v, why: ['ada benda di depannya', 'something is in front'] }; },
  line: ({ pin, n, full }) => {
    const [g, a] = [pin('DO'), pin('AO')]; if (!g && !a) return null;
    const [N, v] = [n('LINE'), n('onLine')];
    return { top: [def(N, (g ?? a)!)], vars: [`bool ${v} = false;`], setup: g ? [`pinMode(${N}, INPUT);`] : [], read: [g ? `${v} = digitalRead(${N}) == HIGH;` : `${v} = analogRead(${N}) > ${Math.round(full / 2)};`], show: [[v, v]], on: v, why: ['di bawahnya ada garis hitam', 'a black line is below'] };
  },
  soil: ({ pin, n, raw }) => { const g = pin('AOUT'); if (!g) return null; const [N, v] = [n('SOIL'), n('moisture')]; return { top: [def(N, g)], vars: [`int ${v} = 0;`], read: [`${v} = constrain(map(analogRead(${N}), ${raw(2.5)}, ${raw(1)}, 0, 100), 0, 100);`], show: [[v, v]], on: `${v} < 30`, why: ['tanahnya kering', 'the soil is dry'] }; },
  rain: (a) => plate(a, 'RAIN', 'rain', ['hujan', 'it rains']),
  flame: (a) => plate(a, 'FLAME', 'flame', ['ada api', 'there is a flame']),
  water: ({ pin, n, full }) => { const g = pin('S'); if (!g) return null; const [N, v] = [n('WATER'), n('level')]; return { top: [def(N, g)], vars: [`int ${v} = 0;`], read: [`${v} = constrain(map(analogRead(${N}), 0, ${Math.round(full * 0.45)}, 0, 100), 0, 100);`], show: [[v, v]], on: `${v} > 60`, why: ['airnya hampir penuh', 'the water is almost full'] }; },
  gas: ({ pin, n, full, chip }) => {
    const [a, g] = [pin('AO', true), pin('DO', true)]; if (!a && !g) return null;
    const [N, v] = [n('GAS'), n('gas')];
    return a ? { top: [def(N, a)], vars: [`int ${v} = 0;`], read: [`${v} = constrain(map(analogRead(${N}), ${Math.round(full * (chip.top < 5 ? 0.05 : 0.06))}, ${Math.round(full * (chip.top < 5 ? 0.8 : 0.92))}, 0, 100), 0, 100);`], show: [[v, v]], on: `${v} > 40`, why: ['ada gas atau asap', 'there is gas or smoke'] }
      : { top: [def(N, g!)], vars: [`bool ${v} = false;`], setup: [`pinMode(${N}, INPUT);`], read: [`${v} = digitalRead(${N}) == LOW;`], show: [[v, v]], on: v, why: ['ada gas atau asap', 'there is gas or smoke'] };
  },
  vib: ({ pin, n, t }) => { const g = pin('DO'); if (!g) return null; const [N, v, at] = [n('SHAKE'), n('shaking'), n('shakeAt')]; return { top: [def(N, g)], vars: [`bool ${v} = false;`, `unsigned long ${at} = 0;`], setup: [`pinMode(${N}, INPUT);`], read: [`if (digitalRead(${N}) == HIGH) ${at} = millis();`, `${v} = ${at} > 0 && millis() - ${at} < 1500;   // ${t('tahan 1,5 detik', 'hold for 1.5 seconds')}`], show: [[v, v]], on: v, why: ['ada guncangan', 'something shakes'] }; },
  mic: ({ pin, n, t }) => {
    const g = pin('DO'); if (!g) return null;
    const [N, v, at] = [n('MIC'), n('clapped'), n('clapAt')];
    return { top: [def(N, g)], vars: [`bool ${v} = false;`, `unsigned long ${at} = 0;`], setup: [`pinMode(${N}, INPUT);`], read: [`if (digitalRead(${N}) == HIGH && millis() - ${at} > 400) {   // ${t('satu tepukan menyalakan, satu lagi mematikan', 'one clap switches on, the next one off')}`, `  ${at} = millis();`, `  ${v} = !${v};`, '}'], show: [[v, v]], on: v, why: ['habis ditepuk sekali', 'you clapped once'] };
  },
  lm35: ({ pin, n, t, full, volts }) => { const g = pin('OUT'); if (!g) return null; const [N, v] = [n('LM35'), n('temperature')]; return { top: [def(N, g)], vars: [`float ${v} = 25;`], read: [`${v} = analogRead(${N}) * ${volts} / ${full} * 100;   // ${t('10 mV untuk setiap derajat', '10 mV for every degree')}`], show: [[v, v]], on: `${v} > 35`, why: ['suhunya di atas 35 °C', 'it is above 35 °C'] }; },
  ds18: ({ pin, n }) => {
    const g = pin('DATA'); if (!g) return null;
    const [w, o, v, at] = [n('wire'), n('probe'), n('temperature'), n('probeAt')];
    return { inc: ['#include <OneWire.h>', '#include <DallasTemperature.h>'], top: [`OneWire ${w}(${g});`, `DallasTemperature ${o}(&${w});`], vars: [`float ${v} = 25;`, `unsigned long ${at} = 0;`], setup: [`${o}.begin();`, `${o}.setResolution(9);`], read: [`if (millis() - ${at} >= 1000) {`, `  ${at} = millis();`, `  ${o}.requestTemperatures();`, `  ${v} = ${o}.getTempCByIndex(0);`, '}'], show: [[v, v]], on: `${v} > 30`, why: ['suhunya di atas 30 °C', 'it is above 30 °C'] };
  },
  bmp: (a) => {
    if (!i2c(a)) return null;
    const [o, x, y] = [a.n('bmp'), a.n('pressure'), a.n('altitude')];
    return { inc: ['#include <Wire.h>', '#include <Adafruit_BMP280.h>'], top: [`Adafruit_BMP280 ${o};`], vars: [`float ${x} = 0;`, `float ${y} = 0;`], setup: [`${o}.begin(0x76);`], read: [`${x} = ${o}.readPressure() / 100;   // hPa`, `${y} = ${o}.readAltitude();       // m`], show: [[x, x], [y, y]], on: `${x} < 1000`, why: ['tekanan udaranya rendah', 'the air pressure is low'] };
  },
  imu: (a) => {
    if (!i2c(a)) return null;
    const v = a.n('tilt');
    return { vars: [`float ${v} = 0;`], setup: ['imu.begin();'], read: [`${v} = imu.pitch();`], show: [[v, v]], on: `abs(${v}) > 20`, why: ['kemiringannya lebih dari 20 derajat', 'it tilts by more than 20 degrees'] };
  },
  joy: ({ pin, n, full }) => {
    const [a, b, s] = [pin('VRX'), pin('VRY'), pin('SW')]; if (!a && !b) return null;
    const [X, Y, S, x, y] = [n('JOYX'), n('JOYY'), n('JOYSW'), n('joyX'), n('joyY')];
    return { top: [...(a ? [def(X, a)] : []), ...(b ? [def(Y, b)] : []), ...(s ? [def(S, s)] : [])], vars: [...(a ? [`int ${x} = 50;`] : []), ...(b ? [`int ${y} = 50;`] : [])], setup: s ? [`pinMode(${S}, INPUT_PULLUP);`] : [], read: [...(a ? [`${x} = map(analogRead(${X}), 0, ${full}, 0, 100);`] : []), ...(b ? [`${y} = map(analogRead(${Y}), 0, ${full}, 0, 100);`] : [])], show: [...(a ? [[x, x] as [string, string]] : []), ...(b ? [[y, y] as [string, string]] : [])], on: s ? `digitalRead(${S}) == LOW` : `${a ? x : y} > 70`, level: a ? x : y, why: s ? ['tuasnya ditekan', 'you press the stick'] : ['tuasnya didorong', 'you push the stick'] };
  },
  enc: ({ pin, n, t }) => {
    const [a, b] = [pin('CLK'), pin('DT')]; if (!a || !b) return null;
    const [A, B, c, last] = [n('CLK'), n('DT'), n('count'), n('lastClk')];
    return { top: [def(A, a), def(B, b)], vars: [`int ${c} = 0;`, `int ${last} = HIGH;`], setup: [`pinMode(${A}, INPUT_PULLUP);`, `pinMode(${B}, INPUT_PULLUP);`], read: [`int clk = digitalRead(${A});`, `if (clk == LOW && ${last} == HIGH) {   // ${t('satu klik', 'one click')}`, `  if (digitalRead(${B}) == HIGH) ${c}++; else ${c}--;`, '}', `${last} = clk;`], show: [[c, c]], on: `${c} > 5`, level: `constrain(${c} * 5, 0, 100)`, why: ['knobnya diputar lebih dari 5 klik', 'the knob is turned past 5 clicks'] };
  },
  keypad: ({ pin, n, t }) => {
    const g = KIND.keypad.legs.map((l) => pin(l)); if (g.some((x) => !x)) return null;
    const [o, r, c, k, v] = [n('pad'), n('rowPins'), n('colPins'), n('keys'), n('unlocked')];
    return {
      inc: ['#include <Keypad.h>'],
      top: [`char ${k}[4][4] = {{'1', '2', '3', 'A'}, {'4', '5', '6', 'B'}, {'7', '8', '9', 'C'}, {'*', '0', '#', 'D'}};`, `byte ${r}[4] = {${g.slice(0, 4).join(', ')}};`, `byte ${c}[4] = {${g.slice(4).join(', ')}};`, `Keypad ${o} = Keypad(makeKeymap(${k}), ${r}, ${c}, 4, 4);`],
      vars: [`String typed = "";`, `bool ${v} = false;`],
      read: [`char key = ${o}.getKey();   // ${t('PIN-nya 1234, bintang untuk menghapus', 'the PIN is 1234, a star clears it')}`, 'if (key) {', `  if (key == '*') typed = ""; else typed += key;`, `  if (typed == "1234") { ${v} = !${v}; typed = ""; }`, '  if (typed.length() >= 4) typed = "";', '}'], show: [[v, v]], on: v, why: ['PIN 1234 sudah diketik', 'the PIN 1234 is typed'],
    };
  },
  ir: ({ pin, n, t }) => { const g = pin('OUT'); if (!g) return null; const [c, v] = [n('command'), n('remoteOn')]; return { inc: ['#include <IRremote.h>'], vars: [`int ${c} = 0;`, `bool ${v} = false;`], setup: [`IrReceiver.begin(${g}, ENABLE_LED_FEEDBACK);`], read: [`if (IrReceiver.decode()) {   // ${t('tombol apa pun menyalakan dan mematikan', 'any button switches on and off')}`, `  ${c} = IrReceiver.decodedIRData.command;`, `  ${v} = !${v};`, '  IrReceiver.resume();', '}'], show: [[c, c]], on: v, why: ['tombol remote ditekan', 'a remote button is pressed'] }; },
  rfid: ({ p, pin, n, t, chip, trace }) => {
    const [s, r] = [pin('SDA'), pin('RST')];
    if (!s || !['SCK', 'MOSI', 'MISO'].every((l, i) => trace.gpio(p, l) === chip.spi[i])) return null;
    const [o, v, at] = [n('reader'), n('welcome'), n('cardAt')];
    return { inc: ['#include <SPI.h>', '#include <MFRC522.h>'], top: [`MFRC522 ${o}(${s}, ${r ?? pinCode(chip.id, chip.hand.P[2])});`], vars: [`bool ${v} = false;`, `unsigned long ${at} = 0;`], setup: ['SPI.begin();', `${o}.PCD_Init();`], read: [`if (${o}.PICC_IsNewCardPresent() && ${o}.PICC_ReadCardSerial()) {`, `  ${at} = millis();`, '  Serial.print("card ");', `  for (byte i = 0; i < ${o}.uid.size; i++) Serial.print(${o}.uid.uidByte[i], HEX);`, '  Serial.println();', `  ${o}.PICC_HaltA();`, '}', `${v} = ${at} > 0 && millis() - ${at} < 3000;   // ${t('tahan 3 detik', 'hold for 3 seconds')}`], show: [[v, v]], on: v, why: ['ada kartu ditempelkan', 'a card is on the reader'] };
  },

  // Outputs
  led: ({ p, pin, n, dims }) => {
    const g = pin('A', true); if (!g) return null;
    const N = n(`${String(p.v.color).toUpperCase()}_LED`);
    return { top: [def(N, g)], setup: [`pinMode(${N}, OUTPUT);`], out: (on, level) => [level && dims('A') ? `analogWrite(${N}, map(${level}, 0, 100, 0, 255));` : `digitalWrite(${N}, ${on ?? every(500)});`] };
  },
  rgb: ({ pin, n, t }) => {
    const g = ['R', 'G', 'B'].map((l) => pin(l, true)); if (g.some((x) => !x)) return null;
    const N = ['RGB_R', 'RGB_G', 'RGB_B'].map(n), w = n('wave');
    return { top: N.map((x, i) => def(x, g[i]!)), setup: N.map((x) => `pinMode(${x}, OUTPUT);`), fun: [`int ${w}(float x) {\n  return 128 + 127 * sin(x);\n}`], out: (on) => (on ? [`digitalWrite(${N[0]}, !(${on}));   // ${t('merah saat menunggu, hijau saat ya', 'red while waiting, green for yes')}`, `digitalWrite(${N[1]}, ${on});`, `digitalWrite(${N[2]}, LOW);`] : N.map((x, i) => `analogWrite(${x}, ${w}(millis() / 700.0 + ${(i * 2.1).toFixed(1)}));`)) };
  },
  neo: ({ p, pin, n }) => {
    const g = pin('DIN'); if (!g) return null;
    const [o, w, c] = [n('strip'), n('glow'), Number(p.v.count) || 8];
    return { inc: ['#include <Adafruit_NeoPixel.h>'], top: [`Adafruit_NeoPixel ${o}(${c}, ${g}, NEO_GRB + NEO_KHZ800);`], fun: [`int ${w}(float x) {\n  return 128 + 127 * sin(x);\n}`], setup: [`${o}.begin();`, `${o}.setBrightness(60);`], out: (on) => [`for (int i = 0; i < ${c}; i++) {`, '  float x = millis() / 500.0 + i * 0.7;', `  ${o}.setPixelColor(i, ${o}.Color(${w}(x), ${w}(x + 2.1), ${w}(x + 4.2)));`, '}', ...(on ? [`if (!(${on})) ${o}.clear();`] : []), `${o}.show();`] };
  },
  traffic: ({ pin, n, t }) => {
    const g = ['R', 'Y', 'G'].map((l) => pin(l)); if (g.some((x) => !x)) return null;
    const N = ['STOP', 'SLOW', 'GO'].map(n), v = n('phase');
    return { top: N.map((x, i) => def(x, g[i]!)), setup: N.map((x) => `pinMode(${x}, OUTPUT);`), out: () => [`int ${v} = millis() / 1000 % 9;   // ${t('hijau 4 detik, kuning 1, merah 4', 'green for 4 seconds, yellow 1, red 4')}`, `digitalWrite(${N[2]}, ${v} < 4);`, `digitalWrite(${N[1]}, ${v} == 4);`, `digitalWrite(${N[0]}, ${v} > 4);`] };
  },
  buzzer: ({ p, pin, n }) => {
    const g = pin('+'); if (!g) return null;
    const N = n('BUZZER'), beep = 'millis() % 2000 < 80';
    return { top: [def(N, g)], setup: [`pinMode(${N}, OUTPUT);`], out: (on) => (p.v.type === 'passive' ? [`if (${on ? `(${on}) && ${every(150)}` : beep}) tone(${N}, 1800); else noTone(${N});`] : [`digitalWrite(${N}, ${on ? `(${on}) && ${every(150)}` : beep});`]) };
  },
  servo: ({ pin, n }) => { const g = pin('SIG'); if (!g) return null; const o = n('arm'); return { inc: ['#include <Servo.h>'], top: [`Servo ${o};`], setup: [`${o}.attach(${g});`], out: (on, level) => [level ? `${o}.write(map(${level}, 0, 100, 0, 180));` : on ? `${o}.write((${on}) ? 90 : 0);` : `${o}.write(90 + 80 * sin(millis() / 1000.0));`] }; },
  nmos: (a) => drive(a, 'G'),
  npn: (a) => drive(a, 'B'),
  relaymod: ({ p, pin, n, t }) => { const g = pin('IN'); if (!g) return null; const N = n('RELAY'), low = p.v.level !== 'high'; return { top: [def(N, g)], setup: [`pinMode(${N}, OUTPUT);`], out: (on) => [`digitalWrite(${N}, (${on ?? every(2000)}) ? ${low ? 'LOW : HIGH' : 'HIGH : LOW'});${low ? `   // ${t('relay ini menyala saat LOW', 'this relay switches on at LOW')}` : ''}`] }; },
  l298: ({ pin, n, t }) => {
    const pairs = [['IN1', 'IN2'], ['IN3', 'IN4']].map((q) => q.map((l) => pin(l))).filter((q) => q.every(Boolean)) as string[][];
    if (!pairs.length) return null;
    const N = pairs.map((_, i) => [n(i ? 'RIGHT_A' : 'LEFT_A'), n(i ? 'RIGHT_B' : 'LEFT_B')]), v = n('go');
    return { top: pairs.flatMap((q, i) => q.map((g, k) => def(N[i][k], g))), setup: N.flat().map((x) => `pinMode(${x}, OUTPUT);`), out: (on) => [on ? `int ${v} = (${on}) ? 1 : 0;` : `int ${v} = 1 - millis() / 2000 % 3;   // ${t('maju, berhenti, lalu mundur', 'forward, stop, then backward')}`, ...N.flatMap(([x, y]) => [`digitalWrite(${x}, ${v} > 0);`, `digitalWrite(${y}, ${v} < 0);`])] };
  },
  stepper: ({ pin, n, t }) => {
    const g = ['IN1', 'IN2', 'IN3', 'IN4'].map((l) => pin(l)); if (g.some((x) => !x)) return null;
    const o = n('stepper28');
    return { inc: ['#include <Stepper.h>'], top: [`Stepper ${o}(2048, ${g[0]}, ${g[2]}, ${g[1]}, ${g[3]});   // ${t('urutannya IN1, IN3, IN2, IN4', 'the order is IN1, IN3, IN2, IN4')}`], setup: [`${o}.setSpeed(10);`], out: (on) => [on ? `if (${on}) ${o}.step(8);` : `${o}.step(8);`] };
  },
  oled: (a) => {
    if (!i2c(a)) return null;
    const [o, at] = [a.n('oled'), a.n('drawnAt')];
    return { inc: ['#include <Wire.h>', '#include <Adafruit_GFX.h>', '#include <Adafruit_SSD1306.h>'], top: [`Adafruit_SSD1306 ${o}(128, 64, &Wire, -1);`], vars: [`unsigned long ${at} = 0;`], setup: [`${o}.begin(SSD1306_SWITCHCAPVCC, 0x${Number(a.p.v.addr).toString(16).toUpperCase()});`, `${o}.setTextColor(SSD1306_WHITE);`], screen: (rows) => [`if (millis() - ${at} >= 200) {`, `  ${at} = millis();`, `  ${o}.clearDisplay();`, ...(rows.length ? rows.slice(0, 3).flatMap(([k, e], i) => [`  ${o}.setCursor(0, ${i * 21});`, `  ${o}.setTextSize(1);`, `  ${o}.println("${k}");`, `  ${o}.setTextSize(${rows.length > 1 ? 1 : 3});`, `  ${o}.print(${e});`]) : [`  ${o}.setTextSize(2);`, `  ${o}.setCursor(0, 8);`, `  ${o}.println("${a.t('Halo!', 'Hello!')}");`, `  ${o}.print(millis() / 1000);`, `  ${o}.print(" s");`]), `  ${o}.display();`, '}'] };
  },
  lcd: (a) => {
    if (!i2c(a)) return null;
    const [o, at] = [a.n('lcd'), a.n('shownAt')];
    return { inc: ['#include <Wire.h>', '#include <LiquidCrystal_I2C.h>'], top: o === 'lcd' ? ['LiquidCrystal_I2C lcd(0x27, 16, 2);'] : [`LiquidCrystal_I2C ${o}(0x27, 16, 2);`], vars: [`unsigned long ${at} = 0;`], setup: [`${o}.init();`, `${o}.backlight();`], screen: (rows) => [`if (millis() - ${at} >= 300) {`, `  ${at} = millis();`, ...(rows.length ? rows : [[a.t('Halo!', 'Hello!'), 'millis() / 1000']]).slice(0, 2).flatMap(([k, e], i) => [`  ${o}.setCursor(0, ${i});`, `  ${o}.print("${k.slice(0, 10)} ");`, `  ${o}.print(${e});`, `  ${o}.print("   ");`]), '}'] };
  },
  tm1637: ({ pin, n }) => { const [c, d] = [pin('CLK'), pin('DIO')]; if (!c || !d) return null; const o = n('digits'); return { inc: ['#include <TM1637Display.h>'], top: [`TM1637Display ${o}(${c}, ${d});`], setup: [`${o}.setBrightness(7);`], screen: (rows) => [`${o}.showNumberDec(${rows.length ? `(int)(${rows[0][1].replace(/, \d$/, '')})` : 'millis() / 1000'});`] }; },
  matrix: ({ pin, n, t }) => {
    const [d, c, s] = [pin('DIN'), pin('CLK'), pin('CS')]; if (!d || !c || !s) return null;
    const [o, a, b] = [n('dots'), n('SMILE'), n('WAIT')];
    return { inc: ['#include <LedControl.h>'], top: [`LedControl ${o} = LedControl(${d}, ${c}, ${s}, 1);`, `const byte ${a}[8] = {B00111100, B01000010, B10100101, B10000001, B10100101, B10011001, B01000010, B00111100};`, `const byte ${b}[8] = {B00111100, B01000010, B10100101, B10000001, B10011001, B10100101, B01000010, B00111100};`], setup: [`${o}.shutdown(0, false);`, `${o}.setIntensity(0, 6);`], out: (on) => [`for (int row = 0; row < 8; row++) ${o}.setRow(0, row, (${on ?? every(1500)}) ? ${a}[row] : ${b}[row]);   // ${t('senyum atau cemberut', 'a smile or a frown')}`] };
  },
  seg7: ({ pin, n, t }) => {
    const g = ['A', 'B', 'C', 'D', 'E', 'F', 'G'].map((l) => pin(l, true)); if (g.some((x) => !x)) return null;
    const [N, S] = [n('SEGMENTS'), n('SHAPES')];
    return { top: [`const byte ${N}[7] = {${g.join(', ')}};   // ${t('ruas A sampai G', 'segments A to G')}`, `const byte ${S}[10] = {0x3F, 0x06, 0x5B, 0x4F, 0x66, 0x6D, 0x7D, 0x07, 0x7F, 0x6F};`], setup: [`for (int i = 0; i < 7; i++) pinMode(${N}[i], OUTPUT);`], screen: (rows) => [`byte shape = ${S}[${rows.length ? `constrain((int)(${rows[0][1]}), 0, 99) / 10` : 'millis() / 1000 % 10'}];`, `for (int i = 0; i < 7; i++) digitalWrite(${N}[i], bitRead(shape, i));`] };
  },
};
function plate({ pin, n, full }: Ask, N0: string, v0: string, why: [string, string]): Piece | null {
  const [a, g] = [pin('AO'), pin('DO')]; if (!a && !g) return null;
  const [N, v] = [n(N0), n(v0)];
  return a ? { top: [def(N, a)], vars: [`int ${v} = 0;`], read: [`${v} = constrain(map(analogRead(${N}), ${Math.round(full * 0.97)}, ${Math.round(full * 0.05)}, 0, 100), 0, 100);`], show: [[v, v]], on: `${v} > 40`, why }
    : { top: [def(N, g!)], vars: [`bool ${v} = false;`], setup: [`pinMode(${N}, INPUT);`], read: [`${v} = digitalRead(${N}) == LOW;`], show: [[v, v]], on: v, why };
}
/** What a transistor switches, and the name a sketch gives its pin. */
const LOADS: Readonly<Record<string, string>> = { motor: 'MOTOR', lamp: 'LAMP', relay: 'RELAY', vibro: 'BUZZ', fan: 'FAN', pump: 'PUMP', lock: 'LOCK' };
function drive({ p, pin, n, dims, trace }: Ask, gate: string): Piece | null {
  const g = pin(gate, true); if (!g) return null;
  const load = trace.on(trace.leg(p, gate === 'G' ? 'D' : 'C')).find((l) => l.p !== p && LOADS[l.p.kind])?.p;
  const N = n(!load ? 'DRIVER' : load.kind === 'motor' && load.v.use !== 'wheel' ? String(load.v.use).toUpperCase() : LOADS[load.kind]);
  return { top: [def(N, g)], setup: [`pinMode(${N}, OUTPUT);`], out: (on, level) => [level && dims(gate) ? `analogWrite(${N}, map(${level}, 0, 100, 0, 255));` : `digitalWrite(${N}, ${on ?? every(2000)});`] };
}
export interface Sample { code: string; /** Parts the sketch takes care of. */ parts: string[] }
/** The sketch for a bench, or null when nothing a sketch can use is wired to a pin. With `unless` the outputs are on until the first sensor says yes. */
export function sketchFor(parts: readonly SandboxPart[], lang: Lang, unless = false): Sample | null {
  const trace = new Trace(parts);
  if (!trace.mcu) return null;
  const t = (id: string, en: string) => (lang === 'id' ? id : en), chip = CHIP[trace.chip], full = 2 ** chip.bits - 1, volts = chip.top.toFixed(1), raw = (v: number) => Math.round((Math.min(v, chip.top) / chip.top) * full);
  const names = new Set(['key', 'typed', 'shape', 'clk', 'row', 'i', 'x', 't', 'h', 'cm']);
  const n = (s: string) => { let k = s, i = 2; while (names.has(k)) k = `${s}${i++}`; names.add(k); return k; };
  const got: { p: SandboxPart; q: Piece }[] = [];
  let screenBus = 0;
  for (const p of parts) {
    const make = PIECES[p.kind] ?? EXTRA[p.kind]?.sample;
    if (!make) continue;
    // Two displays of one kind on the same bus show the same thing, so one is enough.
    if ((p.kind === 'lcd' || p.kind === 'imu' || p.kind === 'keypad' || p.kind === 'ir') && got.some((g) => g.p.kind === p.kind)) continue;
    const q = make({ p, n, t, chip, full, volts, raw, trace, pin: (leg, res) => trace.code(p, leg, res), dims: (leg) => { const g = trace.gpio(p, leg, true); return g !== null && (chip.pwm?.has(g) ?? true); } });
    if (q) { got.push({ p, q }); if (q.screen) screenBus++; }
  }
  if (!got.length) return null;
  const all = <K extends 'inc' | 'top' | 'vars' | 'fun' | 'setup' | 'read'>(k: K) => got.flatMap((g) => (g.q[k] ?? []) as string[]);
  const senses = got.filter((g) => g.q.on), acts = got.filter((g) => g.q.out), first = senses[0]?.q;
  const rows = senses.flatMap((g) => g.q.show ?? []);
  const when = first?.on ? (!unless ? first.on : /^\w+$/.test(first.on) ? `!${first.on}` : `!(${first.on})`) : null;
  const say = first && acts.length ? (unless ? t(`Keluarannya menyala selama tidak ${first.why![0]}`, `The outputs stay on unless ${first.why![1]}`) : t(`Keluarannya menyala kalau ${first.why![0]}`, `The outputs switch on when ${first.why![1]}`)) : senses.length ? t('Lihat angkanya di Serial Plotter', 'Watch the numbers in the Serial Plotter') : t('Belum ada sensor, jadi semuanya jalan sendiri', 'No sensor yet, so everything runs by itself');
  // An output that can do more than on and off takes a second argument.
  const follow = acts.some((g) => g.q.out!.length > 1) ? (first?.level ?? null) : null;
  const block = (list: readonly string[]) => list.map((x) => (x ? `  ${x}` : '')).join('\n');
  const loop: string[] = [];
  if (all('read').length) loop.push(`// ${t('Baca sensor', 'Read the sensors')}`, ...all('read'), '');
  if (acts.length) loop.push(`// ${say}`, ...acts.flatMap((g) => g.q.out!(when, follow)), '');
  if (screenBus) loop.push(...got.flatMap((g) => g.q.screen?.(rows) ?? []), '');
  if (rows.length) loop.push('if (millis() - sentAt >= 100) {', '  sentAt = millis();', ...rows.flatMap(([k, e], i) => [`  Serial.print("${i ? ',' : ''}${k}:");`, `  Serial.print${i === rows.length - 1 ? 'ln' : ''}(${e});`]), '}');
  loop.push('delay(5);');
  const inc = [...new Set(all('inc'))], vars = [...all('vars'), ...(rows.length ? ['unsigned long sentAt = 0;'] : [])];
  const code = [
    `// ${t('Contoh dari Robotics: VoltCraft untuk rangkaian di mejamu', 'An example from Robotics: VoltCraft for the circuit on your table')}`,
    `// ${t('Dipakai', 'Uses')}: ${got.map((g) => KIND[g.p.kind].name[lang]).join(', ')}`,
    ...(acts.length || !senses.length ? [] : [`// ${say}`]), '',
    ...(inc.length ? [...inc, ''] : []), ...all('top'), ...(vars.length ? ['', ...vars] : []), ...(all('fun').length ? ['', all('fun').join('\n\n')] : []), '',
    'void setup() {', block(['Serial.begin(9600);', ...all('setup')]), '}', '', 'void loop() {', block(loop), '}', '',
  ].join('\n').replace(/\n{3,}/g, '\n\n');
  return { code, parts: got.map((g) => g.p.id) };
}
