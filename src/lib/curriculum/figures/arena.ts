import { L } from '../../i18n/types';
import { fix } from '../../format';
import type { ArenaView } from '../../physics/arena';
import { AMBIENT, LED } from '../../physics/ratings';
import { robot as board } from '../boards/robot';
import { note, P, part, read, sk } from '../common';
import type { Figure, Sim } from '../types';

const ir = part(L('Sensor garis', 'Line sensor'), 'Lima sensor di hidung robot memberi peringatan sebelum rodanya keluar jalur. Kalau letaknya makin ke depan, tikungan terbaca makin awal.', 'Five sensors on the nose give warning before the wheels leave the track. Mounted further forward, they read a bend earlier.');
export const arena: Figure = {
  id: 'arena', board, mcu: 'esp32', wiring: { sensors: [1, 2, 4, 5, 6] }, need: ['batt', 'sw', 'mcu'],
  hook: [['GPIO1, 2, 4, 5, 6', 'S1, S2, S3, S4, S5'], ['robot.drive()', 'TB6612'], ['robot.distance()', 'HC-SR04']],
  parts: {
    s1: ir, s2: ir, s3: ir, s4: ir, s5: ir,
    usb: part('USB-C', 'Untuk mengunggah sketsa. Saat lomba, robot berjalan dari baterai.', 'For uploading the sketch. During a race the robot runs on its battery.'),
    drv: part('TB6612FNG', 'Menggerakkan kedua motor. Drivernya efisien, jadi baterai kecil bisa bertahan lebih lama.', 'Drives both motors. It is efficient, so a small battery lasts longer.'),
    mux: P.c100, leds: part(L('LED status', 'Status LED'), 'Menyala selama kode berjalan', 'Lit while the code runs'),
    sw: part(L('Sakelar daya', 'Power switch'), 'Memutus baterai dari seluruh rangkaian', 'Disconnects the battery from the whole circuit'), btn: part(L('Tombol mulai', 'Start button'), 'Ditekan di garis start untuk mulai berjalan', 'Press it on the start line to begin a run'),
    buz: part('Buzzer', 'Berbunyi saat robot sudah siap berjalan', 'Beeps when the robot is ready to run'), hdr: part(L('Soket ESP32-S3', 'ESP32-S3 socket'), 'Papan ESP32-S3 bisa dilepas dari soket ini untuk diprogram di meja', 'The ESP32-S3 board lifts out of this socket so you can program it at the desk'),
    mL: part(L('Motor N20 kiri', 'Left N20 motor'), 'Motor kecil yang cepat, dengan gear dari logam', 'A small, fast motor with metal gears'), mR: part(L('Motor N20 kanan', 'Right N20 motor'), 'Motor kecil yang cepat, dengan gear dari logam', 'A small, fast motor with metal gears'),
    wL: part(L('Roda kiri', 'Left wheel'), 'Robot berbelok karena kecepatan roda kiri dan kanan berbeda', 'The robot turns when the left and right wheels run at different speeds'), wR: part(L('Roda kanan', 'Right wheel'), 'Robot berbelok karena kecepatan roda kiri dan kanan berbeda', 'The robot turns when the left and right wheels run at different speeds'),
    batt: part(L('Baterai LiPo 2S', '2S LiPo battery'), '7,4 V nominal. Berhenti memakainya di 6,4 V dan simpan di kantong tahan api.', '7.4 V nominal. Stop using it at 6.4 V and store it in a fire-safe bag.'),
    mcu: part('ESP32-S3', 'Membaca sensor, menghitung PID, lalu mengatur kedua motor', 'Reads the sensors, computes the PID and sets both motors'),
    sonar: part('HC-SR04', 'Mengukur jarak ke dinding di depan robot, dipakai di labirin', 'Measures the distance to the wall ahead, used in the maze'),
  },
  controls: [],
  sim: ({ hw }): Sim => {
    const v = hw.world as ArenaView | null;
    return {
      read: v ? [read('Kecepatan', 'Speed', `${fix(v.speed)} cm/s`), read('Galat garis', 'Line error', fix(v.error, 2), Math.abs(v.error) > 1.6 ? 'warn' : 'ok'), read('Putaran', 'Laps', String(v.lap)), ...(v.best === null ? [] : [read('Terbaik', 'Best lap', `${fix(v.best, 2)} s`)])] : [],
      heat: { drv: AMBIENT + (v ? Math.abs(v.l) + Math.abs(v.r) : 0) * 9, mL: AMBIENT + (v ? Math.abs(v.l) : 0) * 14, mR: AMBIENT + (v ? Math.abs(v.r) : 0) * 14, batt: AMBIENT + 3 },
      glow: { leds: { hex: LED.green.hex, level: v ? 1 : 0.3 } },
      tag: v ? { wL: `${Math.round(v.l * 100)}%`, wR: `${Math.round(v.r * 100)}%`, sonar: `${Math.round(v.dist[0])} cm` } : { batt: '7.4 V' },
      turn: v ? { a: v.l * 9, b: v.r * 9 } : {}, inputs: {},
    };
  },
  notes: [
    note('Arti P, I, dan D', 'What P, I and D do', 'P membelokkan robot sebanding dengan jaraknya dari garis. Kalau hanya memakai P, robot biasanya berayun, jadi D meredamnya berdasarkan seberapa cepat galatnya berubah. I menghapus galat kecil yang bertahan lama, dan untuk pengikut garis nilainya sering nol.', 'P steers the robot in proportion to its distance from the line. With P alone the robot usually swings, so D damps it based on how fast the error changes. I removes a small error that lingers, and for line followers it is often zero.', 'u = Kp × e + Ki × ∫e + Kd × de/dt'),
    note('Cara menyetel', 'How to tune', 'Mulailah pelan dengan Ki dan Kd nol, lalu naikkan Kp sampai robotnya berayun. Turunkan Kp sedikit dan naikkan Kd sampai ayunannya hilang. Setelah itu tambah kecepatannya dan ulangi dari awal. Ayunannya paling jelas terlihat di lintasan UKM.', 'Start slowly with Ki and Kd at zero, then raise Kp until the robot swings. Lower Kp a little and raise Kd until the swing is gone. After that add speed and repeat. The swing shows best on the UKM track.'),
    note('Aturan tangan kiri', 'The left-hand rule', 'Kalau semua dinding labirinnya tersambung, robot yang terus mengikuti dinding kiri pasti menemukan jalan keluar, walaupun jalurnya belum tentu yang terpendek.', 'If all the walls of a maze are connected, a robot that keeps following the left wall will find the exit, although not always by the shortest path.'),
  ],
  sketches: [
    { id: 'pid', name: L('Pengikut garis PID', 'PID line follower'), code: sk(`
// «robot.line() bernilai -2 di kiri sampai 2 di kanan|robot.line() runs from -2 on the left to 2 on the right»
const float KP = 60;
const float KI = 0;
const float KD = 5;
const int SPEED = 120;

float last = 0;
float sum = 0;
unsigned long before = 0;

void setup() {
  Serial.begin(115200);
  last = robot.line();
  before = micros();
}

void loop() {
  float dt = (micros() - before) / 1000000.0;
  before = micros();

  float error = robot.line();
  sum = constrain(sum + error * dt, -2, 2);
  float rate = constrain((error - last) / dt, -60, 60);
  last = error;

  float turn = KP * error + KI * sum + KD * rate;
  robot.drive(SPEED + turn, SPEED - turn);

  Serial.print("error:");
  Serial.println(error);
  delay(5);
}`) },
    { id: 'maze', name: L('Labirin, tangan kiri', 'Maze, left hand'), code: sk(`
// «Pilih lintasan Labirin. Sensor jarak 0 di depan, 1 di kiri, 2 di kanan.|Pick the Maze track. Distance sensor 0 is in front, 1 left and 2 right.»
const int CELL = 30;

void turnTo(float target) {
  while (true) {
    float e = target - robot.heading();
    while (e > 180) e -= 360;
    while (e < -180) e += 360;
    if (abs(e) < 2) break;
    float p = constrain(e * 2.0, -80, 80);
    if (abs(p) < 22) p = p > 0 ? 22 : -22;
    robot.drive(p, -p);
    delay(5);
  }
  robot.stop();
  delay(120);
}

float heading = 0;

void forward() {
  float gone = 0;
  unsigned long t = millis();
  while (gone < CELL && robot.distance(0) > 15) {
    float dt = (millis() - t) / 1000.0;
    t = millis();
    gone += robot.speed() * dt;

    float e = heading - robot.heading();
    while (e > 180) e -= 360;
    while (e < -180) e += 360;
    float left = robot.distance(1);
    float right = robot.distance(2);
    float side = 0;
    if (left < 24 && right < 24) side = (right - left) / 2;
    else if (left < 24) side = 15 - left;
    else if (right < 24) side = right - 15;

    float u = e * 2.2 + side * 5;
    robot.drive(110 + u, 110 - u);
    delay(5);
  }
  robot.stop();
  delay(80);
}

void setup() {
  Serial.begin(115200);
}

void loop() {
  if (robot.distance(1) > 24) heading -= 90;
  else if (robot.distance(0) > 24) heading += 0;
  else if (robot.distance(2) > 24) heading += 90;
  else heading += 180;

  while (heading < 0) heading += 360;
  while (heading >= 360) heading -= 360;
  turnTo(heading);
  forward();
}`) },
    { id: 'bang', name: L('Tanpa PID', 'Without PID'), code: sk(`
// «Sketsa ini tidak memakai PID, jadi bandingkan ayunannya dengan sketsa pertama|This sketch has no PID, so compare its swing with the first one»
void setup() {}

void loop() {
  int left = robot.sensor(1);
  int right = robot.sensor(3);

  if (left > right + 400) robot.drive(40, 130);
  else if (right > left + 400) robot.drive(130, 40);
  else robot.drive(110, 110);
  delay(5);
}`) },
  ],
  faults: [
    {
      id: 'swapped', part: 'mL', fx: 'glitch', set: { trouble: 'swapped' },
      name: L('Kabel motor tertukar', 'Motor wires swapped'), act: L('Tukar dua kabel motor kiri, lalu jalankan robot', 'Swap the two wires of the left motor and start the robot'),
      cause: L('Motor kiri berputar mundur saat diperintah maju, sehingga setiap koreksi PID malah memperbesar galatnya dan robot berputar di tempat. Mengubah Kp tidak akan menolong, jadi periksa kabelnya dulu.', 'The left motor runs backwards when told to go forward, so every PID correction makes the error larger and the robot spins on the spot. Changing Kp will not help, so check the wires first.'),
      fix: L('Uji setiap motor satu per satu, misalnya dengan robot.drive(100, 0), sebelum menyalakan PID', 'Test the motors one at a time, for example with robot.drive(100, 0), before you turn on the PID'),
      evidence: () => [read('Perintah kiri / kanan', 'Command left / right', '+100 / +100', 'ok'), read('Gerak roda', 'Wheel motion', '−100 / +100', 'bad'), read('Arah robot', 'Robot motion', '360°', 'bad')],
    },
    {
      id: 'high', part: 's3', fx: 'glitch', set: { trouble: 'height' },
      name: L('Batang sensor terlalu tinggi', 'Sensor bar too high'), act: L('Ganti roda dengan yang lebih besar tanpa menurunkan batang sensor', 'Fit larger wheels without lowering the sensor bar'),
      cause: L('Pada 12 mm lantai putih pun terbaca gelap. Kelima sensornya memberi angka yang hampir sama, jadi posisi garis tidak bisa dihitung dan robot lurus saja di tikungan pertama.', 'At 12 mm even white floor reads dark. All five sensors give nearly the same number, so the line position cannot be worked out and the robot drives straight on at the first bend.'),
      fix: L('Turunkan batang sensor ke 2 sampai 5 mm dari lantai', 'Lower the sensor bar to 2 to 5 mm above the floor'),
      evidence: () => [read('Tinggi sensor', 'Sensor height', '12 mm', 'bad'), read('Tinggi ideal', 'Ideal height', L('2 sampai 5 mm', '2 to 5 mm'), 'ok'), read('Garis terdeteksi', 'Line detected', '0', 'bad')],
    },
  ],
};
