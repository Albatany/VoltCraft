import { L } from '../../i18n/types';
import { fix, si } from '../../format';
import { ledCircuit, settle } from '../../physics/models';
import { AMBIENT, LED, LED_MAX, RESISTOR_MAX_C, resistorRth, type LedColor } from '../../physics/ratings';
import { led as board } from '../boards/led';
import { C, grade, note, num, own, P, part, pick, range, read, sk, toggle, V } from '../common';
import type { Figure, Lab } from '../types';

const color = (lab: Lab) => (String(lab.color) in LED ? String(lab.color) : 'red') as LedColor;
const LOAD = 47;
const wLoad = 25 / LOAD;

export const led: Figure = {
  id: 'led', board, mcu: 'uno', wiring: {}, need: ['usb', 'ptc', 'd1', 'sw'],
  hook: [['D9', 'D9'], ['D10', 'D10'], ['A0', 'A0'], ['5V', '5V'], ['GND', 'GND']],
  parts: {
    usb: P.usb, rcc: P.rcc, ptc: P.ptc, ledP: P.ledP, rp: P.rp, btn: P.btn, c1: P.bulk,
    d1: part(L('Dioda Schottky', 'Schottky diode'), 'Menahan arus balik kalau kamu keliru menyambung sumber luar. Hanya memakan sekitar 0,4 V.', 'Blocks reverse current if you wire an external supply backwards. It costs only about 0.4 V.'),
    sw: part(L('Sakelar geser', 'Slide switch'), 'Memutus seluruh papan. Biasakan mematikan daya sebelum mengganti komponen.', 'Cuts power to the whole board. Make a habit of switching off before you swap a part.'),
    r1: part(L('Resistor R1', 'Resistor R1'), 'Resistor ini yang kamu setel di lab, dan gelangnya digambar ulang setiap kali nilainya berubah', 'The resistor you set in the lab. Its bands are redrawn every time the value changes.'),
    led1: part(L('LED 5 mm', '5 mm LED'), 'Setelah melewati tegangan majunya, LED hampir tidak menghambat arus, jadi resistornya wajib ada', 'Once past its forward voltage an LED barely resists current, so it always needs a resistor'),
    r2: part(L('Resistor beban R2, 47 Ω', 'Load resistor R2, 47 Ω'), 'Dipasang langsung di 5 V untuk menunjukkan bahwa ukuran badan resistor menentukan berapa panas yang sanggup dibuang', 'Sits straight across 5 V to show that the size of a resistor decides how much heat it can shed'),
    hdr: part(L('Header ke Arduino', 'Header to the Arduino'), 'Membawa sinyal D9, D10, dan pengukuran A0 ke papan Uno', 'Takes D9, D10 and the A0 measurement to the Uno'),
    tp: part(L('Titik ukur', 'Test points'), 'Tempat menempelkan probe multimeter: sebelum resistor, setelah resistor, dan ground', 'Where the multimeter probes go: before the resistor, after it, and ground'),
    term: part(L('Terminal sekrup', 'Screw terminal'), 'Untuk catu daya luar. Kencangkan, lalu tarik kabelnya sedikit untuk memastikan.', 'For an external supply. Tighten it, then tug the wire to be sure.'),
  },
  controls: [
    range('volts', L('Tegangan sumber', 'Supply voltage'), 3, 12, 0.1, 'V', 5),
    pick('color', L('Warna LED', 'LED colour'), [['red', L('Merah', 'Red')], ['yellow', L('Kuning', 'Yellow')], ['green', L('Hijau', 'Green')], ['blue', L('Biru', 'Blue')], ['white', L('Putih', 'White')]], 'red'),
    toggle('load', L('Beban R2 di 5 V', 'R2 load across 5 V'), false),
    pick('watts', L('Ukuran R2', 'R2 size'), [[0.25, '1/4 W'], [1, '1 W']], 1),
    own('ohms', L('Nilai R1', 'R1 value'), 220), own('count', L('Jumlah gelang', 'Band count'), 4), own('tol', L('Toleransi', 'Tolerance'), 5),
  ],
  sim: ({ lab, hw }) => {
    const d9 = hw.pins[9];
    // Once the sketch drives D9 the LED follows it, otherwise the bench supply is steady.
    const duty = d9 && (d9.m === 1 || d9.m === 3) ? d9.v : 1;
    const run = ledCircuit(num(lab, 'volts', 5), num(lab, 'ohms', 220), color(lab), { watts: 0.25 });
    const tR2 = lab.load ? settle(wLoad, resistorRth(num(lab, 'watts', 1))) : AMBIENT;
    const bright = Math.min(1.25, (run.amps / 0.02) ** 0.6) * duty;
    return {
      read: [
        read('Arus', 'Current', si(run.amps, 'A'), grade(run.amps, 0.0205, LED_MAX)), read('Tegangan di R1', 'Voltage on R1', V(run.vRes)),
        read('Tegangan di LED', 'Voltage on the LED', V(run.vLed)), read('Daya di R1', 'Power in R1', si(run.wRes, 'W'), grade(run.wRes, 0.125, 0.25)),
        read('Suhu R1', 'R1 temperature', C(run.tRes), grade(run.tRes, 70, RESISTOR_MAX_C)),
        ...(lab.load ? [read('Suhu R2', 'R2 temperature', C(tR2), grade(tR2, 90, RESISTOR_MAX_C))] : []),
      ],
      heat: { r1: run.tRes, led1: run.tLed, r2: tR2, d1: 32 },
      glow: { led1: { hex: LED[color(lab)].hex, level: bright }, ledP: { hex: LED.green.hex, level: 0.8 } },
      tag: { r1: V(run.vRes), led1: si(run.amps * duty, 'A'), r2: lab.load ? C(tR2) : '', usb: '5.00 V' },
      inputs: { v14: run.vLed },
    };
  },
  notes: [
    note('Hukum Ohm', "Ohm's law", 'Tegangan mendorong arus dan hambatan menahannya. Kalau tegangannya dinaikkan dua kali lipat, arusnya ikut dua kali lipat, tetapi kalau hambatannya yang digandakan, arusnya tinggal separuh.', 'Voltage pushes current through and resistance holds it back. Double the voltage and the current doubles too, but double the resistance and only half of it is left.', 'V = I × R'),
    note('Memilih resistor LED', 'Choosing an LED resistor', 'LED menghabiskan tegangan majunya, sekitar 1,9 V untuk merah dan 3,1 V untuk biru. Sisanya ditanggung resistor. Bagi sisa itu dengan arus yang kamu mau.', 'The LED takes its forward voltage, about 1.9 V for red and 3.1 V for blue. The resistor takes the rest. Divide that by the current you want.', 'R = (Vs − Vf) / I = (5 − 1.9) / 0.015 ≈ 207 Ω → 220 Ω'),
    note('Toleransi dan ukuran watt', 'Tolerance and wattage', 'Toleransi adalah seberapa jauh nilai aslinya boleh meleset, sedangkan watt adalah banyaknya panas yang sanggup dibuang. Karena itu, resistor 47 Ω dengan toleransi 1% tetap hangus kalau ukuran wattnya kurang.', 'Tolerance is how far the real value may stray, and wattage is how much heat the body can shed. A 47 Ω resistor with 1% tolerance still burns if its power rating is too small.', 'P = I² × R = V² / R'),
  ],
  sketches: [
    { id: 'fade', name: L('Redup dan terang', 'Fade'), code: sk(`
// «LED1 di D9 naik turun perlahan|LED1 on D9 rises and falls slowly»
const int LED = 9;
int level = 0;
int step = 5;

void setup() {
  pinMode(LED, OUTPUT);
}

void loop() {
  analogWrite(LED, level);
  level = level + step;
  if (level <= 0 || level >= 255) step = -step;
  level = constrain(level, 0, 255);
  delay(20);
}`) },
    { id: 'ohm', name: L('Hitung arus', 'Work out the current'), code: sk(`
// «A0 mengukur tegangan LED. Sisanya jatuh di R1.|A0 measures the LED voltage. The rest drops across R1.»
const float SUPPLY = 5.0;
const float R1 = 220.0;   // «samakan dengan lab|match this to the lab»

void setup() {
  Serial.begin(9600);
}

void loop() {
  float vLed = analogRead(A0) * 5.0 / 1023.0;
  float mA = (SUPPLY - vLed) / R1 * 1000.0;

  Serial.print("vLed:");
  Serial.print(vLed);
  Serial.print(",mA:");
  Serial.println(mA);
  delay(200);
}`) },
  ],
  faults: [
    {
      id: 'noResistor', part: 'led1', fx: 'smoke', stops: 'power', temp: () => 230,
      name: L('Tanpa resistor', 'No resistor'), act: L('Ganti R1 dengan kabel lurus', 'Replace R1 with a plain wire'),
      cause: L('Di atas tegangan majunya, LED nyaris seperti kabel. Arusnya hanya dibatasi oleh hambatan dalam yang kecil, sehingga melonjak belasan kali lipat dari batasnya. Kawat emas setipis rambut di dalamnya putus dalam sekejap.', 'Above its forward voltage an LED is almost a wire. Only its tiny internal resistance limits the current, so it shoots far past the limit. The hair-thin gold wire inside breaks in an instant.'),
      fix: L('Selalu pasang resistor seri. Untuk LED merah di 5 V, 220 Ω sudah aman.', 'Always fit a series resistor. For a red LED on 5 V, 220 Ω is safe.'),
      evidence: (lab) => {
        const run = ledCircuit(5, 0, color(lab), { source: 0.25 });
        return [read('Arus LED', 'LED current', si(run.amps, 'A'), 'bad'), read('Batas mutlak', 'Absolute limit', si(LED_MAX, 'A')), read('Kelipatan batas', 'Times the limit', `${fix(run.amps / LED_MAX)}×`, 'bad'), read('Daya di LED', 'Power in the LED', si(run.wLed, 'W'), 'bad')];
      },
    },
    {
      id: 'undersized', part: 'r2', fx: 'smoke', set: { load: true, watts: 0.25 }, temp: () => settle(wLoad, resistorRth(0.25)),
      name: L('Resistor 1/4 W kepanasan', 'Undersized 1/4 W resistor'), act: L('Pasang 47 Ω berukuran 1/4 W langsung di 5 V', 'Put a 47 Ω, 1/4 W resistor straight across 5 V'),
      cause: L('Nilainya sudah benar, tetapi badannya terlalu kecil. Resistor ini harus membuang lebih dari dua kali daya yang sanggup ditanggungnya, sehingga suhunya melewati 155 °C, catnya hangus, dan nilainya bergeser.', 'The value is right, but the body is too small. It has to shed more than twice the power it was built for, so it passes 155 °C, its coating chars and its value drifts.'),
      fix: L('Hitung P = V² / R, lalu pilih ukuran minimal dua kali lipatnya. Untuk rangkaian ini berarti 1 W.', 'Work out P = V² / R and pick at least double that rating, which means 1 W for this circuit'),
      evidence: () => [
        read('Daya', 'Power', si(wLoad, 'W'), 'bad'), read('Rating', 'Rating', '0.25 W'),
        read('Suhu akhir 1/4 W', 'Final temperature, 1/4 W', C(settle(wLoad, resistorRth(0.25))), 'bad'), read('Suhu akhir 1 W', 'Final temperature, 1 W', C(settle(wLoad, resistorRth(1))), 'ok'),
      ],
    },
    {
      id: 'reversed', part: 'led1', fx: 'dead',
      name: L('LED terbalik', 'Reversed LED'), act: L('Pasang LED1 dengan kaki panjang ke ground', 'Fit LED1 with its long leg to ground'),
      cause: L('LED adalah dioda, jadi arus hanya bisa lewat dari anoda ke katoda. Kalau terbalik, LED menahan seluruh tegangan sumber dan tidak menyala. Kebanyakan LED hanya sanggup menahan sekitar 5 V balik, jadi di 9 V atau 12 V komponennya bisa rusak.', 'An LED is a diode, so current can only pass from anode to cathode. The wrong way round it holds off the whole supply and stays dark. Most LEDs survive only about 5 V in reverse, so on 9 V or 12 V it can fail.'),
      fix: L('Balik LED-nya, sehingga kaki panjang menghadap positif dan sisi rata badannya menghadap ground', 'Turn the LED around, so the long leg faces positive and the flat side of the body faces ground'),
      evidence: (lab) => {
        const v = num(lab, 'volts', 5);
        const run = ledCircuit(v, num(lab, 'ohms', 220), color(lab), { reversed: true });
        return [read('Arus', 'Current', si(run.amps < 1e-7 ? 0 : run.amps, 'A'), 'warn'), read('Tegangan balik', 'Reverse voltage', V(v), v > 5 ? 'bad' : 'warn'), read('Batas balik umum', 'Typical reverse limit', '5 V')];
      },
    },
  ],
};
