import { L } from '../../i18n/types';
import { fix } from '../../format';
import { clamp, irReading, sonar } from '../../physics/models';
import { AMBIENT, LED, SONAR } from '../../physics/ratings';
import { sense as board } from '../boards/sense';
import { note, num, P, part, pct, range, read, sk, V } from '../common';
import type { Figure, Lab } from '../types';

export const PITCH = 16;
const TAPE = 18, SPOT = 5;
/** Reflectance of the five sensors, 0 white to 1 black. `line` is the tape centre in mm. */
export function array(line: number, height: number): number[] {
  return [-2, -1, 0, 1, 2].map((i) => irReading(clamp((TAPE / 2 + SPOT / 2 - Math.abs(i * PITCH - line)) / SPOT, 0, 1), height));
}
/** Weighted position, -2 to 2, or null when no sensor stands out. */
export function position(v: readonly number[]): number | null {
  const lo = Math.min(...v);
  const w = v.map((x) => Math.max(0, x - lo - 0.12));
  const sum = w.reduce((a, b) => a + b, 0);
  return sum < 0.08 ? null : w.reduce((a, x, i) => a + x * (i - 2), 0) / sum;
}
const at = (lab: Lab) => { const s = array(num(lab, 'line'), num(lab, 'height', 2.5)); return { s, pos: position(s), echo: sonar(num(lab, 'dist', 40), num(lab, 'tilt')) }; };
const names = ['s1', 's2', 's3', 's4', 's5'] as const;
const tcrt = part(L('Sensor TCRT5000', 'TCRT5000 sensor'), 'Berisi LED inframerah dan fototransistor yang bersebelahan. Lantai putih memantulkan cahayanya, sedangkan garis hitam menyerapnya.', 'An infrared LED and a phototransistor side by side. White floor reflects the light and black tape absorbs it.');

export const sense: Figure = {
  id: 'sense', board, mcu: 'uno', wiring: { echo: 8, sensors: [] }, need: ['usb'],
  hook: [['D7', 'TRIG'], ['D8', 'ECHO'], ['A0, A1, A2, A3, A4', 'S1, S2, S3, S4, S5'], ['5V', '5V'], ['GND', 'GND']],
  parts: {
    usb: P.usb, cb: P.bulk, s1: tcrt, s2: tcrt, s3: tcrt, s4: tcrt, s5: tcrt,
    sonar: part('HC-SR04', 'Satu tabung mengirim bunyi 40 kHz dan tabung lainnya menerima gemanya. Jaraknya dihitung dari lama gema itu.', 'One can sends a 40 kHz sound and the other picks up the echo. The distance comes from how long the echo takes.'),
    cmp: part(L('Komparator LM339', 'LM339 comparator'), 'Membandingkan setiap sensor dengan ambang dari trimpot, lalu menyalakan LED yang sesuai. Kodemu tetap bisa membaca nilai analognya.', 'Compares each sensor with the trimmer threshold and lights the matching LED. Your code can still read the analog value.'),
    rl: part(L('Resistor LED inframerah', 'Infrared LED resistors'), 'Mengatur arus pemancar, sekitar 17 mA per sensor', 'Set the emitter current, about 17 mA per sensor'), rp: part(L('Resistor pull-up sensor', 'Sensor pull-ups'), 'Mengubah arus fototransistor menjadi tegangan yang bisa dibaca ADC', 'Turn the phototransistor current into a voltage the ADC can read'),
    leds: part(L('LED penunjuk garis', 'Line indicator LEDs'), 'Menyala untuk setiap sensor yang berada di atas garis, jadi kamu bisa mengecek sensor tanpa laptop', 'Lit for every sensor over the line, so you can check the sensors without a laptop'),
    trim: part(L('Trimpot ambang', 'Threshold trimmer'), 'Atur ulang di setiap tempat, karena cahaya ruangan dan jenis lantai mengubah hasil bacaannya', 'Readjust it at every venue, because room light and floor material change the readings'),
    hdr: part(L('Header ke Arduino', 'Header to the Arduino'), 'Lima sinyal analog, TRIG, ECHO, dan ground', 'Five analog signals, TRIG, ECHO and ground'),
  },
  controls: [
    range('dist', L('Jarak penghalang', 'Obstacle distance'), 2, 200, 1, 'cm', 40), range('tilt', L('Kemiringan penghalang', 'Obstacle angle'), 0, 60, 1, '°', 0),
    range('line', L('Posisi garis', 'Line position'), -40, 40, 1, 'mm', 6), range('height', L('Tinggi sensor', 'Sensor height'), 0.5, 15, 0.5, 'mm', 2.5), range('threshold', L('Ambang', 'Threshold'), 10, 90, 1, '%', 50),
  ],
  sim: ({ lab }) => {
    const { s, pos, echo } = at(lab);
    const th = num(lab, 'threshold', 50) / 100;
    const seen = s.filter((v) => v > th).length;
    const contrast = Math.max(...array(0, num(lab, 'height', 2.5))) - Math.min(...array(0, num(lab, 'height', 2.5)));
    return {
      read: [
        read('Lama gema', 'Echo time', echo.heard ? `${Math.round(echo.us)} μs` : L('tidak ada', 'none'), echo.heard ? 'ok' : 'bad'), read('Jarak terbaca', 'Distance read', echo.heard ? `${fix(echo.us / SONAR.usPerCm)} cm` : L('tidak ada', 'none'), echo.heard ? 'ok' : 'bad'),
        read('Posisi garis', 'Line position', pos === null ? L('garis hilang', 'line lost') : fix(pos, 2), pos === null ? 'bad' : 'ok'), read('Beda hitam dan putih', 'Black to white contrast', pct(contrast), contrast < 0.3 ? 'bad' : contrast < 0.55 ? 'warn' : 'ok'),
      ],
      heat: { cmp: AMBIENT + 6, ...Object.fromEntries(names.map((n) => [n, AMBIENT + 10])) },
      glow: { leds: { hex: LED.red.hex, level: seen / 5 } },
      tag: { sonar: echo.heard ? `${num(lab, 'dist', 40)} cm` : '—', ...Object.fromEntries(names.map((n, i) => [n, V(s[i] * 5, 1)])) },
      inputs: { ...Object.fromEntries(s.map((v, i) => [`v${14 + i}`, v * 5])), pulse8: echo.us },
    };
  },
  notes: [
    note('Menghitung jarak dari bunyi', 'Distance from sound', 'Pada 20 °C bunyi menempuh 343 meter per detik. Bunyinya menempuh jarak itu dua kali, yaitu pergi dan pulang, jadi setiap sentimeter setara dengan sekitar 58 mikrodetik.', 'At 20 °C sound travels 343 metres per second. It covers the distance twice, there and back, so each centimetre takes about 58 microseconds.', 'cm = μs / 58.3'),
    note('Pengaruh sudut dinding', 'How the wall angle matters', 'Permukaan rata memantulkan bunyi seperti cermin memantulkan cahaya. Kalau miringnya lebih dari sekitar 15 derajat, gemanya memantul ke arah lain, dan di kode jalannya terbaca kosong.', 'A flat surface reflects sound the way a mirror reflects light. Beyond about 15 degrees the echo leaves in another direction, and to your code the way looks clear.'),
    note('Dari lima angka menjadi satu posisi', 'Five numbers into one position', 'Kalikan setiap pembacaan dengan nomor sensornya, jumlahkan, lalu bagi dengan jumlah semua pembacaan. Dengan cara ini posisi garisnya berubah sedikit demi sedikit, sehingga robot bisa berbelok halus.', 'Multiply each reading by its sensor number, add them up and divide by the sum of the readings. The line position then changes in small steps, so the robot can steer smoothly.', 'pos = sum(value × index) / sum(value)'),
  ],
  sketches: [
    { id: 'sonar', name: L('Jarak ultrasonik', 'Ultrasonic distance'), code: sk(`
const int TRIG = 7;
const int ECHO = 8;

void setup() {
  pinMode(TRIG, OUTPUT);
  pinMode(ECHO, INPUT);
  Serial.begin(9600);
}

float readCm() {
  digitalWrite(TRIG, LOW);
  delayMicroseconds(2);
  digitalWrite(TRIG, HIGH);
  delayMicroseconds(10);        // «kirim satu pulsa bunyi|send one sound pulse»
  digitalWrite(TRIG, LOW);

  long us = pulseIn(ECHO, HIGH, 30000);
  return us / 58.3;
}

void loop() {
  float cm = readCm();
  if (cm == 0) {
    Serial.println("«tidak ada gema|no echo»");
  } else {
    Serial.print("cm:");
    Serial.println(cm);
  }
  delay(100);
}`) },
    { id: 'line', name: L('Posisi garis', 'Line position'), code: sk(`
// «Rata-rata berbobot dari lima sensor|Weighted average of five sensors»
const int PINS[5] = {A0, A1, A2, A3, A4};

void setup() {
  Serial.begin(115200);
}

void loop() {
  long total = 0;
  long weighted = 0;

  for (int i = 0; i < 5; i++) {
    int v = analogRead(PINS[i]);
    if (v < 250) v = 0;            // «abaikan pantulan lantai|ignore the floor»
    total += v;
    weighted += (long)v * (i - 2) * 100;
  }

  if (total == 0) {
    Serial.println("«garis hilang|line lost»");
  } else {
    Serial.print("pos:");
    Serial.println(weighted / total);
  }
  delay(50);
}`) },
  ],
  faults: [
    {
      id: 'angle', part: 'sonar', fx: 'glitch', set: { tilt: 45, dist: 40 },
      name: L('Penghalang terlalu miring', 'Steep obstacle angle'), act: L('Dekati dinding pada sudut 45 derajat', 'Approach a wall at 45 degrees'),
      cause: L('Bunyinya memantul ke samping, sehingga tidak ada gema yang kembali ke sensor. Setelah 38 milidetik modul berhenti menunggu dan pulseIn() mengembalikan 0. Robot akan berhenti kalau kodemu mengartikan 0 sebagai "dekat sekali", dan akan menabrak kalau 0 diartikan sebagai "kosong".', 'The sound bounces sideways, so no echo comes back to the sensor. After 38 milliseconds the module stops waiting and pulseIn() returns 0. The robot stops if your code takes 0 to mean "very close", and crashes if it takes 0 to mean "clear".'),
      fix: L('Tangani nilai 0 secara terpisah di kode, lalu pasang sensor kedua atau putar sensornya dengan servo', 'Handle 0 as its own case in the code, then add a second sensor or sweep the sensor with a servo'),
      evidence: () => [read('Sudut dinding', 'Wall angle', '45°', 'bad'), read('Sudut terima', 'Acceptance angle', `±${SONAR.cone}°`), read('Gema', 'Echo', L('tidak ada', 'none'), 'bad'), read('pulseIn()', 'pulseIn()', '0', 'bad'), read('Jarak sebenarnya', 'Real distance', '40 cm')],
    },
    {
      id: 'height', part: 's3', fx: 'glitch', set: { height: 12, line: 0 },
      name: L('Sensor terlalu tinggi', 'Wrong sensor height'), act: L('Pasang batang sensor 12 mm di atas lantai', 'Mount the sensor bar 12 mm above the floor'),
      cause: L('TCRT5000 paling peka pada jarak sekitar 2,5 mm. Pada 12 mm hampir tidak ada cahaya yang kembali, jadi lantai putih pun terbaca gelap. Beda antara hitam dan putih menjadi terlalu kecil untuk dipisahkan dengan ambang mana pun.', 'The TCRT5000 is most sensitive at about 2.5 mm. At 12 mm hardly any light returns, so even white floor reads dark. The difference between black and white becomes too small for any threshold to separate.'),
      fix: L('Turunkan batang sensor ke 2 sampai 5 mm, lalu setel ulang ambangnya', 'Lower the bar to 2 to 5 mm, then readjust the threshold'),
      evidence: () => { const c = (h: number) => { const s = array(0, h); return Math.max(...s) - Math.min(...s); }; return [read('Kontras pada 2,5 mm', 'Contrast at 2.5 mm', pct(c(2.5)), 'ok'), read('Kontras pada 12 mm', 'Contrast at 12 mm', pct(c(12)), 'bad'), read('Lantai putih terbaca', 'White floor reads', V(Math.min(...array(0, 12)) * 5), 'bad'), read('Garis hitam terbaca', 'Black line reads', V(Math.max(...array(0, 12)) * 5))]; },
    },
  ],
};
