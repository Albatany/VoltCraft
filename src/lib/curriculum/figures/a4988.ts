import { L } from '../../i18n/types';
import { fix, si } from '../../format';
import { a4988Amps, a4988Heat, coils, settle } from '../../physics/models';
import { A4988, AMBIENT, LED, NEMA17 } from '../../physics/ratings';
import { a4988 as board } from '../boards/a4988';
import { C, grade, note, num, P, part, pick, range, read, sk, toggle, V } from '../common';
import type { Ctx, Figure } from '../types';

/** Microstep, position in steps and coil currents, from the sketch when it drives the board. */
export function stepper({ lab, hw }: Pick<Ctx, 'lab' | 'hw'>) {
  const micro = hw.step.micro > 1 ? hw.step.micro : num(lab, 'micro', 1);
  const peak = a4988Amps(num(lab, 'vref', 0.4));
  const pos = hw.step.pos;
  return { micro, peak, pos, coils: coils(pos, micro), angle: (pos / (NEMA17.steps * micro)) * Math.PI * 2, busy: pos !== 0 };
}

export const a4988: Figure = {
  id: 'a4988', board, mcu: 'uno', wiring: { step: 3, dir: 2 }, need: ['termVM', 'sock', 'pcb', 'u1'],
  hook: [['D3', 'STEP'], ['D2', 'DIR'], ['5V', '5V'], ['GND', 'GND']],
  parts: {
    sock: part(L('Soket driver', 'Driver socket'), 'Driver stepper mudah rusak dan sering diganti, jadi jangan disolder langsung ke papan', 'Stepper drivers fail easily and get replaced often, so do not solder one straight to the board'),
    pcb: part(L('Papan pembawa', 'Carrier board'), 'Trimpotnya harus menghadap sisi yang sama dengan tanda di papan. Kalau dipasang terbalik, drivernya langsung rusak.', 'The trimmer must face the side marked on the board. Plugged in the wrong way round, the driver is damaged at once.'),
    u1: part('A4988', 'Mengatur arus kedua kumparan puluhan ribu kali per detik supaya motor berhenti tepat di posisi mikronya', 'Regulates the current in both coils tens of thousands of times per second so the motor holds its microstep'),
    rs: part(L('Resistor pengukur arus', 'Current-sense resistors'), 'Dua resistor 0,1 Ω. Chip menghitung arus kumparan dari tegangan di kedua resistor ini.', 'Two 0.1 Ω resistors. The chip works out the coil current from the voltage across them.'),
    vref: part(L('Trimpot Vref', 'Vref trimmer'), 'Menentukan arus puncak. Putar pelan sambil mengukur tegangannya terhadap GND.', 'Sets the peak current. Turn it slowly while measuring its voltage against GND.'),
    hs: part(L('Pendingin kecil', 'Small heatsink'), 'Wajib dipasang di atas 1 A, dan jangan sampai menyentuh pin di sebelahnya', 'Required above 1 A, and it must not touch the pins beside it'),
    cv: part(L('Kapasitor VMOT 100 μF', 'VMOT capacitor, 100 μF'), 'Menahan lonjakan saat daya dicolok. Tanpa kapasitor ini, lonjakannya bisa melewati 35 V walaupun sumbernya hanya 12 V.', 'Absorbs the spike when power is plugged in. Without it the spike can pass 35 V even from a 12 V supply.'),
    ledP: P.ledP, pot: part(L('Potensiometer kecepatan', 'Speed potentiometer'), 'Nilainya bisa dibaca di sketsa untuk mengatur kecepatan', 'Read it in your sketch to set the speed'),
    msj: part(L('Jumper MS1, MS2, MS3', 'MS1, MS2, MS3 jumpers'), 'Kombinasinya memilih langkah penuh, 1/2, 1/4, 1/8, atau 1/16', 'Their combination selects full, 1/2, 1/4, 1/8 or 1/16 step'),
    termVM: part(L('Terminal VMOT', 'VMOT terminal'), 'Daya motor 8 sampai 35 V', 'Motor power, 8 to 35 V'), hdr: part(L('Header kendali', 'Control header'), 'STEP dan DIR sudah cukup untuk memutar motor', 'STEP and DIR are all it takes to turn the motor'),
    jm: part(L('Konektor motor', 'Motor connector'), 'Empat kabel untuk dua kumparan. Jangan pernah mencabutnya saat daya menyala.', 'Four wires for two coils. Never unplug it while the power is on.'),
    motor: part('NEMA 17', '200 langkah per putaran, 1,8° setiap langkah. Dipakai di hampir semua printer 3D.', '200 steps per turn, 1.8° each. Found in nearly every 3D printer.'), flag: part(L('Jarum penunjuk', 'Pointer dial'), 'Menunjukkan posisi rotor yang sebenarnya', 'Shows where the rotor really is'),
  },
  controls: [
    pick('micro', L('Microstepping', 'Microstepping'), [[1, L('Penuh', 'Full')], [2, '1/2'], [4, '1/4'], [8, '1/8'], [16, '1/16']], 1),
    range('vref', L('Tegangan Vref', 'Vref voltage'), 0.1, 1.6, 0.01, 'V', 0.4), range('rpm', L('Kecepatan', 'Speed'), 0, 180, 5, 'rpm', 30), toggle('dir', L('Searah jarum jam', 'Clockwise'), true),
  ],
  sim: (c) => {
    const s = stepper(c);
    const share = s.micro === 1 ? A4988.fullStep : 1;
    const heat = a4988Heat(s.peak), temp = settle(heat, A4988.rth);
    const rpm = num(c.lab, 'rpm', 30);
    const free = (rpm / 60) * Math.PI * 2 * (c.lab.dir === false ? -1 : 1);
    return {
      read: [
        read('Batas arus', 'Current limit', si(s.peak, 'A'), grade(s.peak, A4988.bare, A4988.cooled)), read('Arus per kumparan', 'Current per coil', si(s.peak * share, 'A')),
        read('Sudut per langkah', 'Angle per step', `${Number((1.8 / s.micro).toFixed(4))}°`), read('Pulsa STEP', 'STEP pulses', `${Math.round((rpm / 60) * NEMA17.steps * s.micro)} Hz`),
        read('Suhu driver', 'Driver temperature', C(temp), grade(temp, 90, 150)), read('Panas motor', 'Motor heat', si(2 * (s.peak * 0.7071) ** 2 * NEMA17.ohms, 'W'), grade(s.peak, 1.4, NEMA17.amps)),
      ],
      heat: { u1: temp, hs: AMBIENT + (temp - AMBIENT) * 0.75, motor: settle(2 * (s.peak * 0.7071) ** 2 * NEMA17.ohms, 7), rs: settle(s.peak ** 2 * 0.1 * 0.5, 120) },
      glow: { ledP: { hex: LED.green.hex, level: 0.8 } },
      tag: { u1: C(temp), vref: V(num(c.lab, 'vref', 0.4)), motor: si(s.peak, 'A'), msj: s.micro === 1 ? 'full' : `1/${s.micro}` },
      ...(s.busy ? { angle: { m: s.angle } } : c.running ? {} : { turn: { m: free } }),
    };
  },
  notes: [
    note('Menyetel Vref', 'Setting Vref', 'Ukur tegangan di trimpot terhadap GND. Dengan resistor 0,1 Ω, arus puncaknya 1,25 kali Vref. Mulailah dari separuh arus motor, lalu naikkan sampai motornya cukup kuat. Berhenti sebelum motornya terlalu panas untuk disentuh.', 'Measure the trimmer against GND. With 0.1 Ω sense resistors the peak current is 1.25 times Vref. Start at half the motor rating, raise it until the motor is strong enough, and stop before it is too hot to touch.', 'I = Vref / (8 × Rs)'),
    note('Kenapa microstepping lebih halus', 'Why microstepping is smoother', 'Kedua kumparannya tegak lurus. Kalau arusnya diatur mengikuti sinus dan kosinus, medan magnetnya bisa berhenti di sela dua langkah. Getarannya berkurang, tetapi torsi tahannya di posisi antara juga lebih kecil.', 'The two coils sit at right angles. By setting their currents along a sine and a cosine, the magnetic field can rest between two steps. Vibration drops, but holding torque at the in-between positions is lower.'),
    note('Kalau motor hanya bergetar', 'If the motor only buzzes', 'Biasanya kedua kabel dari satu kumparan terpasang di pasangan pin yang salah. Ukur hambatan antarkabelnya, karena pasangan yang terbaca beberapa ohm berasal dari kumparan yang sama.', 'Usually the two wires of one coil are on the wrong pair of pins. Measure the resistance between the wires. A pair that reads a few ohms belongs to the same coil.'),
  ],
  sketches: [
    { id: 'turn', name: L('Satu putaran', 'One full turn'), code: sk(`
// «Setiap pulsa di STEP memutar motor satu langkah|Every pulse on STEP turns the motor by one step»
const int STEP = 3;
const int DIR = 2;
const int STEPS = 200;   // «kalikan dengan pembagi microstep|multiply by the microstep divisor»

void setup() {
  pinMode(STEP, OUTPUT);
  pinMode(DIR, OUTPUT);
}

void turn(int n, bool cw) {
  digitalWrite(DIR, cw ? LOW : HIGH);
  for (int i = 0; i < n; i++) {
    digitalWrite(STEP, HIGH);
    delayMicroseconds(1200);
    digitalWrite(STEP, LOW);
    delayMicroseconds(1200);
  }
}

void loop() {
  turn(STEPS, true);
  delay(600);
  turn(STEPS, false);
  delay(600);
}`) },
    { id: 'lib', name: L('Lewat objek stepper', 'With the stepper object'), code: sk(`
// «Setel microstep dan kecepatan, lalu gerakkan|Set the microstep and speed, then move»
void setup() {
  Serial.begin(9600);
  stepper.microstep(16);
  stepper.setSpeed(40);   // «putaran per menit|turns per minute»
}

void loop() {
  stepper.step(200 * 16 / 4);   // «seperempat putaran|a quarter turn»
  Serial.print("pos:");
  Serial.println(stepper.position());
  delay(500);
}`) },
  ],
  faults: [
    {
      id: 'unplug', part: 'u1', fx: 'spark', stops: 'power', temp: () => 180,
      name: L('Motor dicabut saat menyala', 'Motor unplugged while powered'), act: L('Cabut konektor motor ketika driver sedang memberi arus', 'Pull the motor connector while the driver is supplying current'),
      cause: L('Kumparan motor menyimpan energi. Saat sambungannya putus, arusnya tidak bisa berhenti seketika, sehingga tegangan di pin keluaran melonjak melewati 35 V dan transistor di dalam A4988 langsung jebol.', 'The motor coils store energy. When the connection breaks, their current cannot stop at once, so the voltage on the output pin jumps past 35 V and the transistors inside the A4988 break down immediately.'),
      fix: L('Matikan VMOT dan tunggu LED-nya padam sebelum menyentuh konektor motor. Konektor yang longgar juga harus dikencangkan, karena akibatnya sama.', 'Switch VMOT off and wait for the LED to go out before you touch the motor connector. Tighten loose connectors too, because they do the same damage.'),
      evidence: (lab) => { const i = a4988Amps(num(lab, 'vref', 0.4)); return [read('Arus kumparan saat dicabut', 'Coil current when unplugged', si(i, 'A'), 'bad'), read('Energi di kumparan 3 mH', 'Energy in a 3 mH coil', si(0.5 * 0.003 * i * i, 'J')), read('Tegangan di keluaran', 'Voltage at the output', `> ${A4988.volts} V`, 'bad'), read('Batas A4988', 'A4988 limit', `${A4988.volts} V`)]; },
    },
    {
      id: 'vref', part: 'u1', fx: 'smoke', set: { vref: 1.6 }, stops: 'sketch', temp: () => settle(a4988Heat(a4988Amps(1.6)), A4988.rth),
      name: L('Vref terlalu tinggi', 'Vref too high'), act: L('Putar trimpot sampai Vref 1,6 V tanpa pendingin', 'Turn the trimmer to a Vref of 1.6 V without a heatsink'),
      cause: L('Vref 1,6 V berarti 2 A per kumparan. Panas di chip tumbuh mengikuti kuadrat arus, sementara badannya hanya 5 × 5 mm. Chip melewati suhu matinya dan motor ikut kepanasan di atas arus ratingnya.', 'A Vref of 1.6 V means 2 A per coil. Heat grows with the square of the current while the package is only 5 × 5 mm. The chip passes its shutdown temperature and the motor overheats above its own rating.'),
      fix: L('Turunkan ke 0,4 sampai 0,8 V, pasang pendingin, dan arahkan kipas kecil ke driver', 'Bring it down to 0.4 to 0.8 V, fit the heatsink and aim a small fan at the driver'),
      evidence: () => { const i = a4988Amps(1.6); return [read('Batas arus', 'Current limit', si(i, 'A'), 'bad'), read('Aman tanpa pendingin', 'Safe without a heatsink', si(A4988.bare, 'A')), read('Panas di chip', 'Heat in the chip', si(a4988Heat(i), 'W'), 'bad'), read('Suhu', 'Temperature', C(settle(a4988Heat(i), A4988.rth)), 'bad'), read('Arus rating motor', 'Motor rating', `${fix(NEMA17.amps)} A`)]; },
    },
  ],
};
