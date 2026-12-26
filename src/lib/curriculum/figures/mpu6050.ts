import { L } from '../../i18n/types';
import { fix } from '../../format';
import { i2cRise } from '../../physics/models';
import { AMBIENT, LED, MPU } from '../../physics/ratings';
import { mpu6050 as board } from '../boards/mpu6050';
import { note, num, P, part, range, read, sk, toggle } from '../common';
import type { Ctx, Figure } from '../types';

const rad = Math.PI / 180;
/** Gravity in the sensor's own frame, in g. */
export const gravity = (roll: number, pitch: number) => ({ ax: -Math.sin(pitch * rad), ay: Math.sin(roll * rad) * Math.cos(pitch * rad), az: Math.cos(roll * rad) * Math.cos(pitch * rad) });
export const drift = (bias: number, seconds: number) => bias * seconds;
/** Turning rate the gyroscope feels while the cube is being moved. */
export const spinning = ({ rate }: Pick<Ctx, 'rate'>) => ({ gx: rate.roll ?? 0, gy: rate.pitch ?? 0 });

export const mpu6050: Figure = {
  id: 'mpu6050', board, mcu: 'uno', wiring: { i2c: [0x68] }, need: ['hdr', 'reg', 'u1'],
  hook: [['5V', 'VCC'], ['GND', 'GND'], ['SCL (A5)', 'SCL'], ['SDA (A4)', 'SDA']],
  parts: {
    u1: part('MPU-6050', 'Di dalamnya ada massa silikon kecil yang tergantung pada pegas. Datanya, yaitu tiga sumbu akselerometer dan tiga sumbu giroskop, dikirim lewat I2C.', 'Inside are tiny silicon masses hanging on springs. It sends three accelerometer axes and three gyroscope axes over I2C.'),
    reg: part(L('Regulator 3,3 V', '3.3 V regulator'), 'Chip ini hanya tahan sampai 3,46 V. Regulator membuat modul aman disambung ke 5 V.', 'The chip only tolerates up to 3.46 V. The regulator makes the module safe on 5 V.'),
    c10: P.bulk, c100: P.c100, cp: part(L('Kapasitor pompa muatan', 'Charge-pump capacitor'), 'Membantu chip membuat tegangan 25 V di dalamnya untuk menggetarkan massa giroskop', 'Helps the chip make its internal 25 V, which keeps the gyroscope masses vibrating'),
    pull: P.pullI2c, rad: part(L('Pull-down AD0', 'AD0 pull-down'), 'Menahan AD0 di LOW sehingga alamatnya 0x68. Tarik ke HIGH untuk memakai 0x69 dan memasang dua modul.', 'Holds AD0 LOW so the address is 0x68. Pull it HIGH to get 0x69 and use two modules.'),
    ledP: P.ledP, rl: P.rp, hdr: part(L('Header 8 pin', '8-pin header'), 'Empat pin sudah cukup: VCC, GND, SCL, dan SDA', 'Four pins are enough: VCC, GND, SCL and SDA'),
  },
  controls: [
    range('roll', L('Miring ke samping (roll)', 'Sideways tilt (roll)'), -90, 90, 1, '°', 20), range('pitch', L('Miring ke depan (pitch)', 'Forward tilt (pitch)'), -80, 80, 1, '°', -10),
    range('alpha', L('Bobot giroskop α', 'Gyroscope weight α'), 0.5, 1, 0.005, '', 0.98), range('bias', L('Bias giroskop', 'Gyroscope bias'), 0, 6, 0.1, '°/s', 1.5), range('shake', L('Getaran motor', 'Motor vibration'), 0, 1, 0.05, 'g', 0.2),
    toggle('cal', L('Kalibrasi saat diam', 'Calibrate at rest'), false),
  ],
  sim: (c) => {
    const { lab } = c;
    const g = gravity(num(lab, 'roll'), num(lab, 'pitch'));
    const s = spinning(c);
    const bias = lab.cal ? 0 : num(lab, 'bias', 1.5);
    return {
      read: [
        read('Akselerometer X / Y / Z', 'Accelerometer X / Y / Z', `${fix(g.ax, 2)} / ${fix(g.ay, 2)} / ${fix(g.az, 2)} g`), read('Angka mentah Z', 'Raw Z value', String(Math.round(g.az * MPU.lsbG))),
        read('Giroskop X', 'Gyroscope X', `${fix(s.gx + bias, 1)} °/s`), read('Pergeseran per menit', 'Drift per minute', `${fix(drift(bias, 60), 0)}°`, bias > 3 ? 'bad' : bias > 0.3 ? 'warn' : 'ok'),
      ],
      heat: { u1: AMBIENT + 5, reg: AMBIENT + 7 },
      glow: { ledP: { hex: LED.green.hex, level: 0.8 } },
      tag: { u1: `roll ${num(lab, 'roll')}°`, hdr: '0x68', reg: '3.30 V' },
      inputs: { ...g, ...s, gz: 0, gbx: bias, gby: bias * 0.6, gbz: bias * 0.4, temp: 29 },
    };
  },
  notes: [
    note('Sudut dari akselerometer', 'Angle from the accelerometer', 'Akselerometer mengukur arah gravitasi, jadi rata-ratanya selalu benar. Masalahnya, setiap getaran motor ikut terbaca sebagai kemiringan.', 'The accelerometer measures the direction of gravity, so on average it is always right. The trouble is that every motor vibration also reads as tilt.', 'roll = atan2(ay, az)'),
    note('Sudut dari giroskop', 'Angle from the gyroscope', 'Giroskop mengukur kecepatan putar. Untuk mendapat sudut, nilainya dijumlahkan terus, sehingga kesalahan sekecil apa pun ikut terjumlah. Pergeseran ini disebut drift.', 'The gyroscope measures the speed of rotation. To get an angle you keep adding it up, so the smallest error adds up too. This slow shift is called drift.', 'angle += gyro × dt'),
    note('Filter komplementer', 'Complementary filter', 'Untuk gerakan cepat, filter ini memakai giroskop, lalu akselerometer menarik hasilnya pelan-pelan ke sudut yang benar. Satu baris kode seperti di bawah ini sudah cukup untuk robot penyeimbang pertamamu.', 'This filter uses the gyroscope for quick motion, while the accelerometer slowly pulls the result back to the right angle. One line of code like this is enough for your first balancing robot.', 'angle = α × (angle + gyro × dt) + (1 − α) × accel'),
  ],
  sketches: [
    { id: 'filter', name: L('Filter komplementer', 'Complementary filter'), code: sk(`
// «Tiga garis di Plotter: akselerometer, giroskop, dan filter|Three lines in the Plotter: accelerometer, gyroscope and filter»
const float ALPHA = 0.98;
float gyro = 0;
float angle = 0;
unsigned long last = 0;

void setup() {
  Serial.begin(115200);
  if (!imu.begin()) {
    Serial.println("«MPU-6050 tidak menjawab|MPU-6050 is not answering»");
    while (true) delay(100);
  }
  gyro = angle = imu.roll();
  last = micros();
}

void loop() {
  float dt = (micros() - last) / 1000000.0;
  last = micros();

  float acc = imu.roll();
  float rate = imu.gyroX();
  gyro = gyro + rate * dt;
  angle = ALPHA * (angle + rate * dt) + (1 - ALPHA) * acc;

  Serial.print("acc:");    Serial.print(acc);
  Serial.print(",gyro:");  Serial.print(gyro);
  Serial.print(",angle:"); Serial.println(angle);
  delay(20);
}`) },
    { id: 'raw', name: L('Baca register langsung', 'Read the registers'), code: sk(`
#include <Wire.h>
// «Tanpa library: 0x3B adalah byte pertama akselerometer|No library: 0x3B is the first accelerometer byte»
const int MPU = 0x68;

int read16() {
  int hi = Wire.read();
  int lo = Wire.read();
  return (hi << 8) | lo;
}

void setup() {
  Serial.begin(115200);
  Wire.begin();
  Wire.beginTransmission(MPU);
  Wire.write(0x6B);
  Wire.write(0);          // «bangunkan chip|wake the chip»
  byte err = Wire.endTransmission();
  Serial.println(err == 0 ? "ACK" : "NACK");
}

void loop() {
  Wire.beginTransmission(MPU);
  Wire.write(0x3B);
  Wire.endTransmission(false);
  Wire.requestFrom(MPU, 6);

  float ax = read16() / 16384.0;
  float ay = read16() / 16384.0;
  float az = read16() / 16384.0;
  Serial.print("ax:"); Serial.print(ax);
  Serial.print(",ay:"); Serial.print(ay);
  Serial.print(",az:"); Serial.println(az);
  delay(50);
}`) },
  ],
  faults: [
    {
      id: 'pullup', part: 'pull', fx: 'dead', inputs: { i2cDead: 1 },
      name: L('Pull-up I2C hilang', 'Missing I2C pull-ups'), act: L('Lepas kedua resistor 4,7 kΩ dari modul', 'Remove both 4.7 kΩ resistors from the module'),
      cause: L('Chip I2C hanya bisa menarik jalurnya ke bawah, dan resistor yang mengembalikannya ke atas. Tanpa pull-up, jalurnya naik terlalu lambat atau tidak naik sama sekali, sehingga ACK tidak pernah diterima. Pull-up internal Uno sekitar 35 kΩ, dan itu terlalu lemah.', 'An I2C chip can only pull a line down, and resistors bring it back up. Without pull-ups the line rises far too slowly or not at all, so no ACK ever arrives. The internal pull-ups of the Uno are about 35 kΩ, which is too weak.'),
      fix: L('Pasang 4,7 kΩ dari SDA ke VCC dan dari SCL ke VCC. Cukup satu pasang untuk seluruh bus.', 'Fit 4.7 kΩ from SDA to VCC and from SCL to VCC. One pair is enough for the whole bus.'),
      evidence: () => [read('Waktu naik dengan 4,7 kΩ', 'Rise time with 4.7 kΩ', `${Math.round(i2cRise(4700, 100e-12) * 1e9)} ns`, 'ok'), read('Waktu naik dengan 35 kΩ', 'Rise time with 35 kΩ', `${Math.round(i2cRise(35000, 100e-12) * 1e9)} ns`, 'bad'), read('Batas standar 100 kHz', 'Limit at 100 kHz', '1000 ns'), read('Jawaban dari 0x68', 'Answer from 0x68', 'NACK', 'bad')],
    },
    {
      id: 'bias', part: 'u1', fx: 'glitch', set: { bias: 4.5, cal: false, alpha: 1, shake: 0 },
      name: L('Giroskop tidak dikalibrasi', 'Uncalibrated gyro bias'), act: L('Pakai giroskop saja, tanpa mengukur biasnya saat diam', 'Use the gyroscope alone without measuring its bias at rest'),
      cause: L('Setiap giroskop MEMS tetap membaca angka kecil walaupun sedang diam. Angka 4,5° per detik terdengar sepele, tetapi setelah dijumlahkan selama satu menit hasilnya sudah tiga perempat lingkaran.', 'Every MEMS gyroscope reads a small number even at rest. 4.5° per second sounds harmless, but added up for a minute it comes to three quarters of a circle.'),
      fix: L('Diamkan modul satu detik saat menyala, rata-ratakan 500 pembacaan, lalu kurangkan. Tambahkan filter komplementer untuk sisanya.', 'Keep the module still for a second at start-up, average 500 readings and subtract them. Let the complementary filter handle the rest.'),
      evidence: () => [read('Bias saat diam', 'Bias at rest', '4.5 °/s', 'bad'), read('Kesalahan setelah 10 detik', 'Error after 10 seconds', `${drift(4.5, 10)}°`, 'warn'), read('Kesalahan setelah 1 menit', 'Error after 1 minute', `${drift(4.5, 60)}°`, 'bad'), read('Setelah kalibrasi', 'After calibration', '≈ 0 °/s', 'ok')],
    },
  ],
};
