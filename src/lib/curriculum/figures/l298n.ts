import { L } from '../../i18n/types';
import { si } from '../../format';
import { motorDrive, settle } from '../../physics/models';
import { AMBIENT, L298, LED, LINEAR } from '../../physics/ratings';
import { l298n as board } from '../boards/l298n';
import { C, grade, note, num, P, part, pct, range, read, sk, toggle, V } from '../common';
import type { Ctx, Figure } from '../types';
import { hi } from './tb6612';

export function duel(c: Pick<Ctx, 'lab' | 'hw'>) {
  const vm = num(c.lab, 'vm', 9), load = num(c.lab, 'load', 40) / 100;
  const { motor, pins } = c.hw;
  // ENA is held high by its jumper until the sketch takes it over.
  const raw = pins[3] || pins[4] ? (hi(c.hw, 4) > 0 !== hi(c.hw, 3) > 0 ? (pins[5] ? hi(c.hw, 5) : 1) : 0) : null;
  const duty = motor ? Math.max(Math.abs(motor[0]), Math.abs(motor[1])) / 255 : (raw ?? num(c.lab, 'duty', 80) / 100);
  const [old, mos] = [motorDrive('L298', vm, duty, load), motorDrive('TB6612', vm, duty, load)];
  // Two channels share one package.
  return { vm, duty, load, old, mos, tOld: settle(old.heat * 2, L298.rth), tMos: settle(mos.heat * 2, 90) };
}
const regHeat = (24 - 5) * 0.1;

export const l298n: Figure = {
  id: 'l298n', board, mcu: 'uno', wiring: {}, need: ['termIn', 'u1', 'reg'],
  hook: [['D5', 'ENA'], ['D4', 'IN1'], ['D3', 'IN2'], ['D7', 'IN3'], ['D8', 'IN4'], ['D6', 'ENB'], ['GND', 'GND']],
  parts: {
    u1: part('L298N', 'H-bridge dari era 1980-an berisi transistor Darlington. Setiap ampere yang lewat meninggalkan sekitar 2,5 V sebagai panas.', 'An H-bridge from the 1980s built with Darlington transistors. Every ampere through it leaves about 2.5 V behind as heat.'),
    sink: part(L('Pendingin aluminium', 'Aluminium heatsink'), 'Dibutuhkan karena chipnya cepat panas. TB6612FNG bisa bekerja tanpa pendingin sama sekali.', 'Needed because the chip gets hot quickly. A TB6612FNG works without any heatsink.'),
    reg: part(L('Regulator 78M05', '78M05 regulator'), 'Mengambil VM dan membuat 5 V untuk logika L298N. Hanya aman kalau VM di bawah 12 V.', 'Takes VM and makes 5 V for the L298N logic. Only safe while VM is below 12 V.'),
    j5v: part(L('Jumper 5 V', '5 V jumper'), 'Selama jumper terpasang, regulatornya hidup dan pin 5V menjadi keluaran. Kalau jumpernya dilepas, pin 5V menjadi masukan.', 'With the jumper on, the regulator runs and the 5V pin is an output. Take it off and the 5V pin becomes an input.'),
    dA: part(L('Dioda flyback A', 'Flyback diodes A'), 'L298N tidak punya dioda di dalamnya, jadi papan harus menyediakannya', 'The L298N has no diodes inside, so the board has to provide them'), dB: part(L('Dioda flyback B', 'Flyback diodes B'), 'L298N tidak punya dioda di dalamnya, jadi papan harus menyediakannya', 'The L298N has no diodes inside, so the board has to provide them'),
    c1: P.bulk, c2: part(L('Kapasitor 5 V', '5 V capacitor'), 'Menahan rel logika saat motor mulai berputar', 'Steadies the logic rail when the motors start'), rs: P.rp, ledP: P.ledP,
    outA: part(L('Terminal motor A', 'Motor A terminal'), 'OUT1 dan OUT2', 'OUT1 and OUT2'), outB: part(L('Terminal motor B', 'Motor B terminal'), 'OUT3 dan OUT4', 'OUT3 and OUT4'),
    termIn: part(L('Terminal daya', 'Power terminal'), '12V, GND, dan 5V. Pin 5V bisa menjadi masukan atau keluaran, tergantung jumper.', '12V, GND and 5V. The 5V pin is an input or an output, depending on the jumper.'),
    hdr: part(L('Header kendali', 'Control header'), 'IN1 sampai IN4 untuk arah. Lepas jumper ENA dan ENB kalau ingin mengatur kecepatan dengan PWM.', 'IN1 to IN4 set the direction. Take off the ENA and ENB jumpers to control speed with PWM.'),
  },
  controls: [
    range('vm', L('Tegangan baterai', 'Battery voltage'), 5, 12, 0.5, 'V', 9), range('duty', L('Lebar PWM', 'PWM duty'), 0, 100, 5, '%', 80), range('load', L('Beban roda', 'Wheel load'), 0, 100, 5, '%', 40),
    toggle('jumper', L('Jumper 5 V terpasang', '5 V jumper fitted'), true),
  ],
  sim: (c) => {
    const d = duel(c);
    return {
      read: [
        read('Hilang di L298N', 'Lost in the L298N', V(d.old.drop), grade(d.old.drop, 1.2, 2.6)), read('Hilang di TB6612', 'Lost in the TB6612', V(d.mos.drop), 'ok'),
        read('Panas L298N', 'L298N heat', `${si(d.old.heat * 2, 'W')}, ${C(d.tOld)}`, grade(d.tOld, 80, 130)), read('Panas TB6612', 'TB6612 heat', `${si(d.mos.heat * 2, 'W')}, ${C(d.tMos)}`, grade(d.tMos, 80, 130)),
        read('Daya sampai ke motor', 'Power reaching the motor', `${pct(d.old.eff)} / ${pct(d.mos.eff)}`),
      ],
      heat: { u1: d.tOld, sink: AMBIENT + (d.tOld - AMBIENT) * 0.85, reg: c.lab.jumper ? settle((d.vm - 5) * 0.05, LINEAR.AMS1117.rth) : AMBIENT },
      glow: { ledP: { hex: LED.red.hex, level: 0.8 } },
      tag: { u1: C(d.tOld), termIn: V(d.vm, 1), outA: V(Math.max(0, d.vm - d.old.drop) * d.duty, 1), outB: V(Math.max(0, d.vm - d.old.drop) * d.duty, 1), reg: c.lab.jumper ? '5.00 V' : 'OFF' },
    };
  },
  notes: [
    note('Ke mana 2,5 volt itu pergi', 'Where those 2.5 volts go', 'L298N memakai transistor Darlington, yaitu dua sambungan bertumpuk di sisi atas dan di sisi bawah. Setiap sambungan memakan tegangannya sendiri, sekecil apa pun arusnya. MOSFET di TB6612 berperilaku seperti resistor kecil, jadi kerugiannya mengikuti arus.', 'The L298N uses Darlington transistors, which are two stacked junctions on the high side and two on the low side. Each junction takes its own voltage no matter how small the current is. The MOSFETs in a TB6612 act like small resistors, so their loss follows the current.', 'P = Vdrop × I'),
    note('Yang sampai ke motor dari baterai 7,4 V', 'What a 7.4 V battery leaves for the motor', 'Dengan paket 2S, sepertiga tegangannya hilang sebelum sampai ke motor, jadi motor hanya mendapat sekitar 5 V. Kalau robotmu terasa lemas, periksa drivernya dulu sebelum mengganti motor.', 'With a 2S pack a third of the voltage is lost on the way, so the motor only gets about 5 V. If your robot feels weak, check the driver before you replace the motor.'),
    note('Kapan L298N masih boleh dipakai', 'When an L298N is still fine', 'L298N masih cocok untuk motor 12 sampai 35 V dengan arus sampai 2 A, asalkan ukuran dan panasnya tidak menjadi masalah. Pakai juga kalau memang hanya itu yang ada di laci lab.', 'An L298N still suits 12 to 35 V motors up to 2 A, as long as size and heat do not matter. It is also fine when it is the only driver in the lab drawer.'),
  ],
  sketches: [
    { id: 'ramp', name: L('Naik bertahap', 'Ramp up'), code: sk(`
// «Naikkan PWM bertahap dan amati panasnya di Thermal|Raise the PWM in steps and watch the heat in Thermal»
void setup() {
  Serial.begin(9600);
}

void loop() {
  for (int v = 0; v <= 255; v += 51) {
    motor.drive(v, v);
    Serial.print("pwm:");
    Serial.println(v);
    delay(1200);
  }
  motor.stop();
  delay(1000);
}`) },
    { id: 'tank', name: L('Putar di tempat', 'Spin on the spot'), code: sk(`
// «Roda berlawanan arah membuat robot berputar di tempat|Opposite wheels turn the robot on the spot»
void setup() {}

void loop() {
  motor.drive(200, -200);
  delay(1200);
  motor.stop();
  delay(400);
  motor.drive(-200, 200);
  delay(1200);
  motor.stop();
  delay(400);
}`) },
  ],
  faults: [
    {
      id: 'jumper', part: 'reg', fx: 'smoke', stops: 'power', set: { jumper: true }, temp: () => settle(regHeat, LINEAR.AMS1117.rth),
      name: L('Jumper 5 V salah posisi', 'Wrong 5 V jumper'), act: L('Beri VM 24 V dengan jumper 5 V masih terpasang, lalu ambil 5 V untuk Arduino', 'Feed VM with 24 V while the 5 V jumper is still on, and run the Arduino from its 5 V'),
      cause: L('Dengan jumper terpasang, regulator kecil di papan harus menurunkan 24 V menjadi 5 V. Pada 100 mA saja panasnya sudah hampir 2 W dan melewati batas suhunya. Jumper yang terpasang sambil diberi 5 V dari luar juga salah, karena dua sumber akan saling dorong.', 'With the jumper on, the small regulator has to bring 24 V down to 5 V. At just 100 mA it sheds almost 2 W and passes its temperature limit. Leaving the jumper on while feeding 5 V from outside is also wrong, because the two supplies push against each other.'),
      fix: L('Di atas 12 V, lepas jumper dan beri 5 V dari regulator terpisah', 'Above 12 V, remove the jumper and supply 5 V from a separate regulator'),
      evidence: () => [read('Turun di regulator', 'Dropped by the regulator', '19.0 V', 'bad'), read('Panas pada 100 mA', 'Heat at 100 mA', si(regHeat, 'W'), 'bad'), read('Suhu', 'Temperature', C(settle(regHeat, LINEAR.AMS1117.rth)), 'bad'), read('Batas VM dengan jumper', 'VM limit with the jumper', V(L298.regMax, 0))],
    },
    {
      id: 'stall', part: 'u1', fx: 'heat', set: { vm: 12, duty: 100, load: 100 }, stops: 'sketch', temp: () => settle(motorDrive('L298', 12, 1, 1).heat * 2, L298.rth),
      name: L('Motor macet', 'Stall current overheat'), act: L('Tahan kedua roda pada PWM penuh dengan baterai 12 V', 'Hold both wheels still at full PWM on a 12 V battery'),
      cause: L('Motor yang berhenti tidak menghasilkan tegangan lawan, jadi arusnya hanya dibatasi hambatan kawatnya. Arus sebesar itu dikali tegangan yang hilang di Darlington, untuk dua kanal sekaligus, sudah melampaui kemampuan pendinginnya. Akibatnya chip mati sendiri, lalu mencoba lagi.', 'A motor that is not turning produces no back-EMF, so only its winding resistance limits the current. Multiply that by the Darlington drop and by two channels and the heatsink cannot keep up. The chip shuts down, then tries again.'),
      fix: L('Batasi PWM, deteksi macet lewat pin SENSE atau encoder, dan pindah ke driver MOSFET', 'Limit the PWM, detect a stall through the SENSE pins or an encoder, and move to a MOSFET driver'),
      evidence: () => { const s = motorDrive('L298', 12, 1, 1), t = motorDrive('TB6612', 12, 1, 1); return [read('Arus per motor', 'Current per motor', si(s.amps, 'A'), 'bad'), read('Hilang di chip', 'Lost in the chip', V(s.drop), 'bad'), read('Panas total', 'Total heat', si(s.heat * 2, 'W'), 'bad'), read('Suhu dengan pendingin', 'Temperature with the heatsink', C(settle(s.heat * 2, L298.rth)), 'bad'), read('Hilang di TB6612', 'Lost in a TB6612', V(t.drop))]; },
    },
  ],
};
