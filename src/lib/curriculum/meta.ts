import { both, L, type L10n } from '../i18n/types';
import type { FigureId } from './ids';

export interface Meta {
  id: FigureId;
  /** Place in the list of devices. Empty for the free table and the arena, which stand on their own. */
  no: string;
  name: L10n;
  /** What the device is known for, in one breath. */
  track: L10n;
  /** Follows the name in the telemetry bar. */
  sub: L10n;
  /** One sentence for lists, search engines and the reference page. */
  blurb: L10n;
}

/** Light enough for every page. The full figures load on demand. */
export const META: readonly Meta[] = [
  {
    id: 'uno', no: '01', name: both('Arduino Uno R3'), track: L('Papan biru yang jadi rakitan pertama banyak orang', 'The blue board most people build with first'),
    sub: L('rakit satu per satu, solder, colok, unggah', 'build it part by part, solder, plug in, upload'),
    blurb: L('Pasang 24 komponen Uno R3, solder, lalu jalankan Blink, PWM, dan Serial di papan yang kamu rakit sendiri', 'Fit the 24 parts of an Uno R3, solder them, then run Blink, PWM and Serial on the board you just built'),
  },
  {
    id: 'led', no: '02', name: L('LED + Resistor & Kode Warna', 'LED + Resistor & Color Code Lab'), track: L('Lampu kecil yang cepat gosong kalau tidak dijaga resistor', 'A small light that burns out fast without a resistor'),
    sub: L('hukum Ohm, toleransi, dan daya', "Ohm's law, tolerance and power"),
    blurb: L('Baca dan susun kode warna 4 serta 5 gelang, lalu lihat perubahan arus, tegangan, dan panasnya', 'Read and build colour codes with 4 and 5 bands, then see how current, voltage and heat change'),
  },
  {
    id: 'active', no: '03', name: L('Dioda, Kapasitor, Transistor & MOSFET', 'Diode, Capacitor, Transistor & MOSFET'), track: L('Sakelar tanpa tombol, karena arus kecil bisa mengatur arus besar', 'Switches without a button, where a small current steers a large one'),
    sub: L('sakelar elektronik dan proteksinya', 'electronic switches and how to protect them'),
    blurb: L('Bandingkan 2N2222 dengan IRLZ44N, isi kapasitor, dan lihat lonjakan tegangan saat dioda flyback dilepas', 'Compare a 2N2222 with an IRLZ44N, charge a capacitor and see the spike when the flyback diode is gone'),
  },
  {
    id: 'power', no: '04', name: L('Daya, Pembagi Tegangan & Level Shifter', 'Power, Voltage Divider & Level Shifter'), track: L('Penjaga tegangan supaya setiap alat mendapat listrik yang pas', 'The guards that give every part the voltage it can take'),
    sub: L('cara menjaga rangkaian tetap aman', 'how to keep a circuit safe'),
    blurb: L('Regulator linear lawan buck, baterai 18650, isolasi relay, dan jembatan logika 3,3 V ke 5 V', 'Linear against buck regulators, 18650 cells, relay isolation and a 3.3 V to 5 V logic bridge'),
  },
  {
    id: 'esp32', no: '05', name: both('ESP32-S3 DevKit & Virtual IoT Lab'), track: L('Papan yang bisa dikendalikan dari HP lewat Wi-Fi', 'A board you can control from your phone over Wi-Fi'),
    sub: L('dua inti, Wi-Fi, dan logika 3,3 V', 'dual core, Wi-Fi and 3.3 V logic'),
    blurb: L('Peta pin interaktif dan layar ponsel virtual yang dikendalikan dua arah oleh kodemu', 'An interactive pin map and a virtual phone that your code drives in both directions'),
  },
  {
    id: 'tb6612', no: '06', name: both('TB6612FNG Motor Driver'), track: L('Driver mungil yang jarang panas, jadi favorit robot kecil', 'A tiny driver that rarely runs hot, so small robots love it'),
    sub: L('H-bridge MOSFET modern dan PWM', 'a modern MOSFET H-bridge and PWM'),
    blurb: L('Maju, mundur, rem, dan lepas pada dua motor DC, lengkap dengan tabel kebenaran dan bentuk gelombang PWM', 'Forward, reverse, brake and coast on two DC motors, with the truth table and the PWM waveform'),
  },
  {
    id: 'l298n', no: '07', name: both('L298N Motor Driver'), track: L('Driver lawas yang masih laris walaupun cepat panas', 'An old driver that still sells well, even though it runs hot'),
    sub: L('kenapa sebaiknya tidak dipakai', 'why not to use it'),
    blurb: L('Beban yang sama di L298N dan TB6612FNG, berdampingan, supaya terlihat berapa banyak daya yang menjadi panas', 'The same load on an L298N and a TB6612FNG, side by side, to show how much power turns into heat'),
  },
  {
    id: 'a4988', no: '08', name: both('A4988 Stepper Driver'), track: L('Penggerak printer 3D yang melangkah sedikit demi sedikit', 'The driver inside 3D printers, moving one small step at a time'),
    sub: L('microstepping dan Vref', 'microstepping and Vref'),
    blurb: L('Putar rotor dari langkah penuh sampai 1/16, setel Vref, dan lihat vektor arus kedua kumparan', 'Turn a rotor from full step to 1/16, set Vref and watch the current vector of both coils'),
  },
  {
    id: 'pca9685', no: '09', name: both('PCA9685 Servo Board'), track: L('Satu papan yang sanggup mengatur 16 servo sekaligus', 'One board that looks after 16 servos at once'),
    sub: L('16 kanal servo lewat dua kabel I2C', '16 servo channels over two I2C wires'),
    blurb: L('Gerakkan lengan robot dan baca bingkai I2C yang mengirim setiap lebar pulsa', 'Move a robot arm and read the I2C frame that carries each pulse width'),
  },
  {
    id: 'mpu6050', no: '10', name: both('MPU-6050 IMU'), track: L('Indra keseimbangan untuk drone dan robot', 'The sense of balance in drones and robots'),
    sub: L('akselerometer, giroskop, filter, dan drift', 'accelerometer, gyroscope, filters and drift'),
    blurb: L('Miringkan kubus dan bandingkan akselerometer yang berderau, giroskop yang bergeser, dan filter komplementer', 'Tilt a cube and compare a noisy accelerometer, a drifting gyroscope and a complementary filter'),
  },
  {
    id: 'sense', no: '11', name: L('HC-SR04 & Larik IR 5 Kanal', 'HC-SR04 & 5-Channel IR Array'), track: L('Mata robot, yang satu memakai suara dan yang satu memakai cahaya', 'The eyes of a robot, one using sound and the other using light'),
    sub: L('cara robot mengukur jarak dan mengikuti garis', 'how a robot measures distance and follows a line'),
    blurb: L('Geser penghalang dan garis hitam, lalu ukur gema ultrasonik serta pantulan kelima sensor IR', 'Drag an obstacle and a black line, then time the ultrasonic echo and read all five IR sensors'),
  },
  {
    id: 'node', no: '12', name: L('DHT22, LDR & Relay Pintar', 'DHT22, LDR & Smart Relay Node'), track: L('Rumah pintar ukuran mini yang menyalakan lampunya sendiri', 'A pocket smart home that switches on its own light'),
    sub: L('otomasi dengan ambang batas dan IoT', 'threshold automation and IoT'),
    blurb: L('Ubah cahaya, suhu, dan kelembapan, lalu tentukan di sketsa kapan lampunya menyala', 'Change light, temperature and humidity, and decide in your sketch when the lamp switches on'),
  },
  {
    id: 'display', no: '13', name: both('OLED SSD1306 & LCD 16x2 I2C'), track: L('Layar kecil yang digambar titik demi titik oleh kodemu', 'Small screens your code draws dot by dot'),
    sub: L('layar 128 × 64 titik yang digambar oleh kodemu', 'a screen of 128 × 64 dots drawn by your code'),
    blurb: L('Tulis teks dan bentuk ke layar OLED serta LCD, piksel demi piksel, termasuk layar pembuka UKM', 'Write text and shapes to an OLED and an LCD, pixel by pixel, including the club boot splash'),
  },
  {
    id: 'sandbox', no: '', name: L('Rakit sendiri', 'Build your own'), track: L('Meja kosong, bebas mau bikin apa', 'An empty table for anything you like'),
    sub: L('ambil komponen, pasang kabel, tulis kode, lalu nyalakan', 'pick parts, run wires, write code and switch it on'),
    blurb: L('Meja kerja 3D untuk merangkai apa saja, dengan arus dan tegangan yang benar-benar dihitung, multimeter, dan osiloskop', 'A 3D table to build anything on, with currents and voltages that are really worked out, a multimeter and an oscilloscope'),
  },
  {
    id: 'arena', no: '', name: L('Arena robot', 'Robot arena'), track: L('Adu cepat robot pengikut garis dan pemecah labirin', 'A race for line followers and maze solvers'),
    sub: L('pengikut garis dan labirin, seperti di arena lomba', 'line following and mazes, as in a competition'),
    blurb: L('Setel PID atau tulis sendiri kode robot pengikut garis dan labirin, lalu kejar waktu putarannya', 'Tune a PID or write your own code for a line follower and a maze runner, then race the clock'),
  },
];
export const metaOf = (id: FigureId): Meta => META.find((m) => m.id === id)!;
/** The devices with a figure of their own, in the order people meet them. */
export const DEVICES: readonly Meta[] = META.filter((m) => m.no);
