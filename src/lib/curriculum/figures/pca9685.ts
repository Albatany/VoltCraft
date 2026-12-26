import { L } from '../../i18n/types';
import { si } from '../../format';
import { pcaCount, sag, servoUs } from '../../physics/models';
import { AMBIENT, LED, SERVO, USB } from '../../physics/ratings';
import { pca9685 as board } from '../boards/pca9685';
import { C, grade, note, num, P, part, pick, range, read, sk, V } from '../common';
import type { Ctx, Figure } from '../types';

/** Cable plus resettable fuse between the laptop and the Uno's 5 V pin. */
const UNO_RAIL = USB.ohms + 0.35;
export const pose = ({ lab, hw }: Pick<Ctx, 'lab' | 'hw'>) => [0, 1, 2].map((ch) => hw.servo[ch] ?? num(lab, `s${ch}`, 90));
export function rail(supply: unknown, n: number, each: number = SERVO.move) {
  const amps = n * each;
  const volts = supply === 'uno' ? sag(5, UNO_RAIL, amps) : sag(5, 0.04, amps);
  return { amps, volts };
}

export const pca9685: Figure = {
  id: 'pca9685', board, mcu: 'uno', wiring: { i2c: [0x40] }, need: ['i2c', 'u1', 'termV'],
  hook: [['SDA (A4)', 'SDA'], ['SCL (A5)', 'SCL'], ['5V', 'VCC'], ['GND', 'GND']],
  parts: {
    u1: part('PCA9685', 'Berisi 16 pembangkit PWM 12 bit. Setelah menerima perintah, pulsanya terus dikirim tanpa membebani mikrokontroler.', 'Holds 16 PWM generators of 12 bits each. After one command it keeps sending pulses without loading the microcontroller.'),
    rn: part(L('Resistor keluaran 220 Ω', '220 Ω output resistors'), 'Melindungi chip kalau kabel servo terjepit ke daya', 'Protect the chip if a servo wire gets pinched against power'), rn2: part(L('Resistor keluaran 220 Ω', '220 Ω output resistors'), 'Melindungi chip kalau kabel servo terjepit ke daya', 'Protect the chip if a servo wire gets pinched against power'),
    adr: part(L('Jumper alamat A0 sampai A5', 'Address jumpers A0 to A5'), 'Solder satu titik untuk mengubah alamat. Sampai 62 papan bisa berbagi dua kabel yang sama.', 'Bridge one to change the address. Up to 62 boards can share the same two wires.'),
    pull: P.pullI2c, cv: P.bulk, ledP: P.ledP,
    fet: part(L('MOSFET pelindung polaritas', 'Reverse-polarity MOSFET'), 'Menahan catu servo yang terpasang terbalik', 'Blocks a servo supply that is connected backwards'),
    termV: part(L('Terminal V+', 'V+ terminal'), 'Daya servo, 5 sampai 6 V dari sumber sendiri. Jalurnya terpisah dari VCC, yang dipakai oleh chip.', 'Servo power, 5 to 6 V from its own supply. It is separate from VCC, which powers the chip.'),
    i2c: part(L('Header I2C', 'I2C header'), 'Dua kabel data untuk 16 servo', 'Two data wires for 16 servos'),
    b0: part(L('Kanal 0 sampai 3', 'Channels 0 to 3'), 'Hitam untuk ground, merah untuk V+, dan kuning untuk sinyal. Cocokkan dengan warna kabel servo.', 'Black is ground, red is V+ and yellow is signal. Match them to the servo lead.'), b1: part(L('Kanal 4 sampai 7', 'Channels 4 to 7'), 'Hitam untuk ground, merah untuk V+, dan kuning untuk sinyal', 'Black is ground, red is V+ and yellow is signal'),
    b2: part(L('Kanal 8 sampai 11', 'Channels 8 to 11'), 'Hitam untuk ground, merah untuk V+, dan kuning untuk sinyal', 'Black is ground, red is V+ and yellow is signal'), b3: part(L('Kanal 12 sampai 15', 'Channels 12 to 15'), 'Hitam untuk ground, merah untuk V+, dan kuning untuk sinyal', 'Black is ground, red is V+ and yellow is signal'),
    sv0: part(L('Servo alas (kanal 0)', 'Base servo (channel 0)'), 'Memutar seluruh lengan', 'Turns the whole arm'), sv1: part(L('Servo bahu (kanal 1)', 'Shoulder servo (channel 1)'), 'Menanggung beban terberat, jadi arusnya paling besar', 'Carries the most weight, so it draws the most current'), sv2: part(L('Servo siku (kanal 2)', 'Elbow servo (channel 2)'), 'Menentukan jangkauan ujung lengan', 'Sets how far the tip can reach'),
  },
  controls: [
    range('s0', L('Alas (kanal 0)', 'Base (channel 0)'), 0, 180, 1, '°', 90), range('s1', L('Bahu (kanal 1)', 'Shoulder (channel 1)'), 0, 180, 1, '°', 60), range('s2', L('Siku (kanal 2)', 'Elbow (channel 2)'), 0, 180, 1, '°', 110),
    pick('supply', L('Daya servo dari', 'Servo power from'), [['ext', L('Catu 5 V 5 A', '5 V 5 A supply')], ['uno', L('Pin 5V Arduino', 'Arduino 5V pin')]], 'ext'), range('n', L('Servo yang bergerak', 'Servos moving'), 1, 6, 1, '', 3),
  ],
  sim: (c) => {
    const p = pose(c);
    const us = servoUs(p[0]);
    const r = rail(c.lab.supply, num(c.lab, 'n', 3));
    return {
      read: [
        read('Lebar pulsa kanal 0', 'Channel 0 pulse', `${Math.round(us)} μs`), read('Hitungan 12 bit', '12-bit count', `${pcaCount(us)} / 4096`),
        read('Arus servo', 'Servo current', si(r.amps, 'A'), c.lab.supply === 'uno' ? grade(r.amps, 0.3, USB.amps) : 'ok'), read('Rel V+', 'V+ rail', V(r.volts), r.volts < 4.5 ? 'bad' : r.volts < 4.8 ? 'warn' : 'ok'),
      ],
      heat: { sv0: AMBIENT + 8, sv1: AMBIENT + 18, sv2: AMBIENT + 12, u1: 33, fet: AMBIENT + r.amps * 6 },
      glow: { ledP: { hex: LED.red.hex, level: 0.8 } },
      tag: { termV: V(r.volts), sv0: `${Math.round(p[0])}°`, sv1: `${Math.round(p[1])}°`, sv2: `${Math.round(p[2])}°`, u1: '0x40' },
    };
  },
  notes: [
    note('Sudut servo dari lebar pulsa', 'Servo angle from pulse width', 'Setiap 20 milidetik servo menerima satu pulsa. Pulsa 500 μs berarti 0° dan pulsa 2400 μs berarti 180°. PCA9685 membagi 20 ms itu menjadi 4096 bagian, sekitar 4,9 μs per bagian.', 'Every 20 milliseconds a servo receives one pulse. 500 μs means 0° and 2400 μs means 180°. The PCA9685 divides those 20 ms into 4096 ticks of about 4.9 μs.', 'tick = μs × 50 Hz × 4096 / 1 000 000'),
    note('Daya chip dan daya servo', 'Chip power and servo power', 'VCC dipakai oleh chip dan V+ dipakai oleh servo. Pisahkan sumbernya, tetapi satukan ground-nya, karena satu servo kecil saja bisa menarik lebih dari setengah ampere saat macet.', 'VCC powers the chip and V+ powers the servos. Use separate supplies but join their grounds, because a single micro servo can pull more than half an ampere when it stalls.'),
    note('Isi satu bingkai I2C', 'What is in one I2C frame', 'Bingkainya dibuka dengan start, alamat 0x40, dan nomor register. Setelah itu ada empat byte yang mengatur kapan pulsanya naik dan kapan turun. Setiap byte dijawab oleh chip dengan satu bit ACK.', 'The frame opens with a start, the address 0x40 and a register number. Then come four bytes that set when the pulse rises and when it falls. The chip answers each byte with one ACK bit.'),
  ],
  sketches: [
    { id: 'wave', name: L('Lambaian lengan', 'Arm wave'), code: sk(`
#include <Wire.h>
#include <Adafruit_PWMServoDriver.h>

Adafruit_PWMServoDriver pwm = Adafruit_PWMServoDriver(0x40);

// «0 sampai 180 derajat menjadi 500 sampai 2400 mikrodetik|0 to 180 degrees becomes 500 to 2400 microseconds»
void angle(int ch, float deg) {
  pwm.writeMicroseconds(ch, 500 + deg * 1900.0 / 180.0);
}

void setup() {
  pwm.begin();
  pwm.setPWMFreq(50);
}

void loop() {
  float t = millis() / 1000.0;
  angle(0, 90 + 60 * sin(t));
  angle(1, 70 + 25 * sin(t * 1.7));
  angle(2, 100 + 40 * sin(t * 2.3));
  delay(20);
}`) },
    { id: 'pick', name: L('Ambil dan taruh', 'Pick and place'), code: sk(`
// «Tiga pose berurutan|Three poses in a row»
void pose(int base, int shoulder, int elbow) {
  servo.write(0, base);
  servo.write(1, shoulder);
  servo.write(2, elbow);
  delay(900);
}

void setup() {}

void loop() {
  pose(30, 40, 150);    // «meraih|reach»
  pose(30, 90, 90);     // «angkat|lift»
  pose(150, 90, 90);    // «putar|turn»
  pose(150, 40, 150);   // «taruh|place»
  pose(90, 90, 90);     // «pulang|home»
}`) },
  ],
  faults: [
    {
      id: 'brownout', part: 'termV', fx: 'glitch', stops: 'sketch', set: { supply: 'uno', n: 6 },
      name: L('Enam servo dari 5 V Arduino', 'Six servos from the Arduino 5 V rail'), act: L('Sambungkan V+ ke pin 5V Arduino, lalu gerakkan enam servo sekaligus', 'Wire V+ to the Arduino 5V pin and move six servos at once'),
      cause: L('Saat mulai bergerak, setiap servo sesaat menarik arus macetnya. Enam servo meminta hampir 4 A dari port USB yang dibatasi 0,5 A. Tegangannya langsung jatuh, Arduino reset, servo kembali ke posisi awal, lalu semuanya terulang lagi.', 'For an instant at start-up every servo draws its stall current. Six of them ask for nearly 4 A from a USB port limited to 0.5 A. The voltage drops, the Arduino resets, the servos jump back, and then it all happens again.'),
      fix: L('Beri V+ dari catu 5 V 5 A tersendiri dan satukan ground-nya dengan Arduino', 'Feed V+ from its own 5 V 5 A supply and join its ground with the Arduino'),
      evidence: () => { const r = rail('uno', 6, SERVO.stall); return [read('Permintaan arus', 'Current demanded', si(r.amps, 'A'), 'bad'), read('Batas USB', 'USB limit', si(USB.amps, 'A')), read('Rel 5 V saat itu', '5 V rail at that moment', V(r.volts), 'bad'), read('Uno reset di bawah', 'Uno resets below', '2.70 V')]; },
    },
    {
      id: 'noVplus', part: 'termV', fx: 'dead', stops: 'sketch',
      name: L('V+ tidak disambung', 'V+ left unconnected'), act: L('Sambungkan hanya VCC, GND, SDA, dan SCL', 'Connect only VCC, GND, SDA and SCL'),
      cause: L('LED di papan menyala dan pemindai I2C menemukan 0x40, jadi semuanya tampak benar. Namun VCC hanya sampai ke chip, sehingga pin merah servo tidak mendapat tegangan.', 'The board LED is on and an I2C scanner finds 0x40, so everything looks right. VCC only reaches the chip, though, so the red servo pins get no voltage.'),
      fix: L('Beri 5 sampai 6 V ke terminal V+ biru', 'Supply 5 to 6 V to the blue V+ terminal'),
      evidence: () => [read('VCC', 'VCC', '5.00 V', 'ok'), read('ACK dari 0x40', 'ACK from 0x40', 'OK', 'ok'), read('Rel V+', 'V+ rail', '0 V', 'bad'), read('Arus servo', 'Servo current', '0 A', 'bad'), read('Suhu servo', 'Servo temperature', C(AMBIENT))],
    },
  ],
};
