import { L } from '../../i18n/types';
import { si } from '../../format';
import { motorDrive } from '../../physics/models';
import { AMBIENT, LED, TB6612 } from '../../physics/ratings';
import type { Hw } from '../../runtime/hw';
import { tb6612 as board } from '../boards/tb6612';
import { C, grade, note, num, P, part, pct, pick, range, read, sk, toggle, V } from '../common';
import type { Ctx, Figure } from '../types';

export type Mode = 'cw' | 'ccw' | 'brake' | 'coast' | 'standby';
/** Bridge state from its three inputs, straight from the datasheet table. */
export const bridge = (in1: number, in2: number, pwm: number, stby = 1): { mode: Mode; duty: number } =>
  !stby ? { mode: 'standby', duty: 0 } : in1 && in2 ? { mode: 'brake', duty: 0 } : !in1 && !in2 ? { mode: 'coast', duty: 0 } : pwm <= 0 ? { mode: 'brake', duty: 0 } : { mode: in1 ? 'cw' : 'ccw', duty: pwm };
/** Level a pin is driven to, averaged when it carries PWM. */
export const hi = (hw: Hw, p: number) => (hw.pins[p]?.m === 1 || hw.pins[p]?.m === 3 ? hw.pins[p].v : 0);

/** Sketch first, sliders otherwise. */
export function channels({ lab, hw }: Pick<Ctx, 'lab' | 'hw'>): { a: ReturnType<typeof bridge>; b: ReturnType<typeof bridge> } {
  const of = (v: number) => (hw.brake || lab.idle === 'brake' && v === 0 ? bridge(1, 1, 0) : v === 0 ? bridge(0, 0, 0) : bridge(v > 0 ? 1 : 0, v > 0 ? 0 : 1, Math.abs(v) / 255));
  if (hw.motor) return { a: of(hw.motor[0]), b: of(hw.motor[1]) };
  if (hw.pins[3] || hw.pins[4] || hw.pins[5]) { const s = hw.pins[6] ? hi(hw, 6) : 0; return { a: bridge(hi(hw, 4), hi(hw, 5), hi(hw, 3), s), b: bridge(hi(hw, 7), hi(hw, 8), hi(hw, 9), s) }; }
  const s = lab.stby === false ? 0 : 1;
  const [a, b] = [of(num(lab, 'a')), of(num(lab, 'b'))];
  return s ? { a, b } : { a: bridge(0, 0, 0, 0), b: bridge(0, 0, 0, 0) };
}
const sign = (m: Mode) => (m === 'cw' ? 1 : m === 'ccw' ? -1 : 0);
/** Slowed so the eye can follow the spokes instead of seeing them freeze. */
export const spin = (rpm: number) => (rpm / 60) * Math.PI * 2 * 0.4;

export const tb6612: Figure = {
  id: 'tb6612', board, mcu: 'uno', wiring: {}, need: ['termVM', 'hdr', 'u1'],
  hook: [['D3', 'PWMA'], ['D4', 'AI1'], ['D5', 'AI2'], ['D6', 'STBY'], ['D7', 'BI1'], ['D8', 'BI2'], ['D9', 'PWMB'], ['GND', 'GND']],
  parts: {
    u1: part('TB6612FNG', 'Dua H-bridge MOSFET dalam satu chip. Hambatannya hanya sekitar 0,5 Ω, jadi hampir semua tegangan sampai ke motor.', 'Two MOSFET H-bridges in one chip. They are only about 0.5 Ω, so nearly all the voltage reaches the motor.'),
    cv: P.bulk, cs: P.c100, ledP: P.ledP,
    rs: part(L('Pull-down STBY', 'STBY pull-down'), 'Menahan driver tetap nonaktif sampai kodemu mengaktifkannya, jadi motor tidak bergerak sendiri saat papan baru menyala', 'Keeps the driver disabled until your code enables it, so the motors do not jump at power-up'),
    dp: part(L('Pelindung polaritas', 'Reverse-polarity guard'), 'Menahan baterai yang terpasang terbalik', 'Holds off a battery that is connected backwards'),
    ledA: part(L('LED arah motor A', 'Motor A direction LED'), 'Hijau maju, merah mundur', 'Green for forward, red for reverse'), ledB: part(L('LED arah motor B', 'Motor B direction LED'), 'Hijau maju, merah mundur', 'Green for forward, red for reverse'),
    termVM: part(L('Terminal VM', 'VM terminal'), 'Daya motor, 4,5 sampai 13,5 V. Terpisah dari logika, tetapi ground-nya harus sama.', 'Motor power, 4.5 to 13.5 V. Separate from the logic, but it must share the ground.'),
    termA: part(L('Terminal motor A', 'Motor A terminal'), 'Tukar kedua kabelnya kalau motor berputar ke arah yang salah', 'Swap its two wires if the motor turns the wrong way'), termB: part(L('Terminal motor B', 'Motor B terminal'), 'Tukar kedua kabelnya kalau motor berputar ke arah yang salah', 'Swap its two wires if the motor turns the wrong way'),
    hdr: part(L('Header kendali', 'Control header'), 'Setiap motor memakai dua pin untuk arah dan satu pin PWM untuk kecepatan. Satu pin STBY dipakai bersama.', 'Each motor uses two pins for direction and one PWM pin for speed. The STBY pin is shared.'),
    mA: part(L('Motor gear A', 'Gear motor A'), 'Motor DC kecil dengan gearbox. Arus terbesarnya muncul saat motor macet.', 'A small DC motor with a gearbox. It draws its largest current when it is stuck.'), wA: part(L('Roda A', 'Wheel A'), 'Garis merah membantumu melihat arah putar', 'The red spoke shows you which way it turns'),
    mB: part(L('Motor gear B', 'Gear motor B'), 'Dipasang bercermin dengan motor A, jadi arah majunya berlawanan', 'Mounted as a mirror of motor A, so its forward direction is reversed'), wB: part(L('Roda B', 'Wheel B'), 'Garis merah membantumu melihat arah putar', 'The red spoke shows you which way it turns'),
  },
  controls: [
    range('a', L('Motor A', 'Motor A'), -255, 255, 5, '', 160), range('b', L('Motor B', 'Motor B'), -255, 255, 5, '', 160),
    range('vm', L('Tegangan motor VM', 'Motor voltage VM'), 4.5, 12, 0.5, 'V', 6), range('load', L('Beban roda', 'Wheel load'), 0, 100, 5, '%', 20),
    pick('idle', L('Saat nilai 0', 'When the value is 0'), [['coast', L('Lepas (coast)', 'Coast')], ['brake', L('Rem (brake)', 'Brake')]], 'coast'), toggle('stby', L('STBY HIGH', 'STBY HIGH'), true),
  ],
  sim: (c) => {
    const { lab } = c;
    const ch = channels(c);
    const vm = num(lab, 'vm', 6), load = num(lab, 'load', 20) / 100;
    const [a, b] = [motorDrive('TB6612', vm, ch.a.duty, load), motorDrive('TB6612', vm, ch.b.duty, load)];
    const temp = AMBIENT + (a.heat + b.heat) * TB6612.rth;
    const dir = (m: Mode, d: number) => ({ hex: m === 'ccw' ? LED.red.hex : LED.green.hex, level: sign(m) ? 0.35 + d * 0.65 : 0 });
    return {
      read: [
        read('Arus motor A', 'Motor A current', si(a.avg, 'A'), grade(a.avg, 0.9, TB6612.avg)), read('Arus motor B', 'Motor B current', si(b.avg, 'A'), grade(b.avg, 0.9, TB6612.avg)),
        read('Tegangan sampai ke motor', 'Voltage reaching the motor', V(ch.a.duty || ch.b.duty ? Math.min(a.vMotor, b.vMotor) : 0)), read('Suhu driver', 'Driver temperature', C(temp), grade(temp, 80, 130)),
        read('Putaran A / B', 'Speed A / B', `${Math.round(a.rpm)} / ${Math.round(b.rpm)} rpm`),
      ],
      heat: { u1: temp, mA: AMBIENT + a.avg ** 2 * 4.6 * 12, mB: AMBIENT + b.avg ** 2 * 4.6 * 12 },
      glow: { ledP: { hex: LED.green.hex, level: 0.8 }, ledA: dir(ch.a.mode, ch.a.duty), ledB: dir(ch.b.mode, ch.b.duty) },
      tag: { termVM: V(vm, 1), u1: C(temp), termA: `${ch.a.mode} ${pct(ch.a.duty)}`, termB: `${ch.b.mode} ${pct(ch.b.duty)}` },
      turn: { a: sign(ch.a.mode) * spin(a.rpm), b: sign(ch.b.mode) * spin(b.rpm) },
    };
  },
  notes: [
    note('Cara H-bridge membalik arah', 'How an H-bridge reverses a motor', 'Di dalam H-bridge ada empat sakelar. Dua sakelar yang bersilangan ditutup supaya arus mengalir dari kiri ke kanan, dan pasangan lainnya dipakai untuk arah sebaliknya, jadi motor DC bisa berbalik arah tanpa menukar kabel.', 'An H-bridge has four switches. Closing one diagonal pair sends current from left to right and closing the other pair sends it back, so a DC motor can reverse without swapping wires.'),
    note('Rem dan lepas', 'Brake and coast', 'Mode rem menghubungkan kedua kaki motor, sehingga putarannya terhambat dan motor cepat berhenti. Pada mode lepas, kedua kakinya diputus dan roda terus meluncur. Untuk pengikut garis yang cepat, pakailah rem.', 'Braking shorts both motor leads, which slows the rotation and stops the motor quickly. Coasting opens both leads and the wheel rolls on. For a fast line follower, use the brake.'),
    note('PWM mengatur kecepatan', 'PWM sets the speed', 'Kecepatan motor mengikuti tegangan rata-ratanya. Di bawah kira-kira 25%, motor bergear sering hanya berdengung karena torsinya belum cukup untuk melawan gesekan.', 'The motor speed follows the average voltage. Below roughly 25% a geared motor often only hums, because it lacks the torque to beat friction.', 'Vmotor ≈ VM × duty'),
  ],
  sketches: [
    { id: 'drive', name: L('Maju, mundur, belok', 'Forward, back, turn'), code: sk(`
// «motor.drive(kiri, kanan), nilainya -255 sampai 255|motor.drive(left, right), from -255 to 255»
void setup() {
  Serial.begin(9600);
}

void loop() {
  Serial.println("«maju|forward»");
  motor.drive(180, 180);
  delay(1500);

  Serial.println("«belok kanan|turn right»");
  motor.drive(180, 60);
  delay(1000);

  Serial.println("«mundur|reverse»");
  motor.drive(-150, -150);
  delay(1500);

  Serial.println("«rem|brake»");
  motor.brake();
  delay(700);
}`) },
    { id: 'pins', name: L('Langsung lewat pin', 'Pin by pin'), code: sk(`
// «Tabel kebenaran TB6612 tanpa library|The TB6612 truth table without a library»
const int PWMA = 3, AI1 = 4, AI2 = 5, STBY = 6;
const int BI1 = 7, BI2 = 8, PWMB = 9;

void setup() {
  int pins[] = {PWMA, AI1, AI2, STBY, BI1, BI2, PWMB};
  for (int i = 0; i < 7; i++) pinMode(pins[i], OUTPUT);
  digitalWrite(STBY, HIGH);   // «tanpa ini motor diam|without this nothing moves»
}

void motorA(int v) {
  digitalWrite(AI1, v > 0);
  digitalWrite(AI2, v < 0);
  analogWrite(PWMA, abs(v));
}

void motorB(int v) {
  digitalWrite(BI1, v > 0);
  digitalWrite(BI2, v < 0);
  analogWrite(PWMB, abs(v));
}

void loop() {
  for (int v = -255; v <= 255; v += 5) {
    motorA(v);
    motorB(-v);
    delay(40);
  }
}`) },
  ],
  faults: [
    {
      id: 'standby', part: 'rs', fx: 'dead', set: { stby: false, a: 200, b: 200 },
      name: L('STBY dibiarkan LOW', 'STBY left LOW'), act: L('Kirim PWM dan arah dengan benar, tetapi lupakan pin STBY', 'Send correct PWM and direction signals but forget the STBY pin'),
      cause: L('Pull-down di papan menahan STBY di LOW, jadi chip tetap nonaktif dan keempat keluarannya mati. Kesalahan ini mudah terlewat, karena kabel dan kodenya sama-sama terlihat benar.', 'The pull-down on the board keeps STBY LOW, so the chip stays disabled with all four outputs off. It is easy to miss, because the wiring and the code both look right.'),
      fix: L('Sambungkan STBY ke 5 V, atau ke pin digital lalu digitalWrite(STBY, HIGH) di setup()', 'Tie STBY to 5 V, or to a digital pin with digitalWrite(STBY, HIGH) in setup()'),
      evidence: () => [read('PWMA', 'PWMA', '78%', 'ok'), read('AI1 / AI2', 'AI1 / AI2', 'HIGH / LOW', 'ok'), read('STBY', 'STBY', 'LOW', 'bad'), read('Arus motor', 'Motor current', '0 A', 'bad')],
    },
    {
      id: 'ground', part: 'hdr', fx: 'glitch', set: { a: 200, b: 200 },
      name: L('Ground tidak disatukan', 'Missing common ground'), act: L('Beri VM dari baterai terpisah tanpa menyambung GND-nya ke Arduino', 'Feed VM from a separate battery without joining its GND to the Arduino'),
      cause: L('Sinyal 5 V dari Arduino diukur terhadap ground Arduino. Tanpa ground bersama, masukan drivernya mengambang, sehingga motor bisa tersendat, berputar sendiri, atau berhenti saat kabelnya tersentuh.', 'The 5 V signal from the Arduino is measured against the Arduino ground. Without a shared ground the inputs of the driver float, so the motors may stutter, start by themselves or stop when you touch a wire.'),
      fix: L('Tarik satu kabel dari minus baterai ke GND Arduino. Plus baterai tetap hanya ke VM.', 'Run one wire from battery minus to Arduino GND. Battery plus still goes only to VM.'),
      evidence: () => [read('GND Arduino ke GND baterai', 'Arduino GND to battery GND', '∞ Ω', 'bad'), read('Level masukan AI1', 'AI1 input level', '0 / 1 / 0 / 1', 'bad'), read('Setelah disambung', 'Once joined', '0 Ω', 'ok')],
    },
  ],
};
