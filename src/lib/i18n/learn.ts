import type { FigureId } from '../curriculum/ids';
import { DOCS } from '../site';
import { both, L, type L10n } from './types';

export interface Law { id: string; name: L10n; sum: L10n; text: L10n; proof: L10n; fig: FigureId }
export interface Row { name: L10n; job: L10n; care: L10n; fig: FigureId; part?: string }

/** The reference page. `tests/pages.test.ts` recalculates every worked example. */
export const LEARN = {
  title: L('Referensi elektronika dan robotika', 'Electronics and robotics reference'),
  lead: L('Rumus, kode warna, pin, dan komponen dalam satu halaman, lengkap dengan contoh yang bisa dibuka di meja kerja', 'Formulas, colour codes, pins and parts on one page, with examples that open on the workbench'),
  toc: L('Isi referensi', 'On this page'),
  search: L('Cari di halaman ini', 'Search this page'),
  hint: L('misalnya pembagi tegangan, PWM, servo', 'try voltage divider, PWM or servo'),
  found: L('{n} hasil', '{n} results'),
  none: L('Tidak ada yang cocok dengan "{q}". Coba kata yang lebih pendek.', 'Nothing matches "{q}". Try a shorter word.'),
  open: L('Buka {name}', 'Open {name}'),
  legs: L('Kaki:', 'Legs:'),
  heads: {
    kinds: L('Komponen pasif dan aktif', 'Passive and active parts'),
    bands: L('Kode warna resistor', 'Resistor colour code'),
    laws: L('Rumus yang sering dipakai', 'Formulas worth knowing'),
    boards: L('Arduino Uno atau ESP32-S3', 'Arduino Uno or ESP32-S3'),
    parts: L('Semua komponen', 'Every part'),
    figures: L('Belajar per alat', 'Learn device by device'),
  },
  kinds: {
    text: L(
      'Komponen pasif tidak bisa memperkuat sinyal. Resistor mengubah energi listrik menjadi panas, sedangkan kapasitor dan kumparan menyimpannya sebentar lalu mengembalikannya. Komponen aktif, misalnya transistor dan IC, memakai sinyal kecil untuk mengatur daya yang lebih besar dari sumber lain. Banyak buku juga memasukkan dioda ke kelompok aktif karena terbuat dari semikonduktor, meskipun dioda biasa tidak memperkuat apa pun.',
      'A passive part cannot amplify a signal. A resistor turns electrical energy into heat, while capacitors and coils store it briefly and give it back. An active part, such as a transistor or a chip, uses a small signal to control more power from another source. Many books also list diodes as active because they are semiconductors, although an ordinary diode amplifies nothing.',
    ),
    passive: L('Pasif', 'Passive'),
    active: L('Aktif', 'Active'),
    cols: [L('Komponen', 'Part'), L('Tugasnya', 'What it does'), L('Catatan', 'Note')],
    rows: {
      passive: [
        { name: L('Resistor', 'Resistor'), job: L('Membatasi arus dan membagi tegangan', 'Limits current and divides voltage'), care: L('Pilih ukuran watt di atas daya yang melewatinya', 'Pick a watt rating above the power it has to burn'), fig: 'led' },
        { name: L('Kapasitor', 'Capacitor'), job: L('Menyimpan muatan dan meratakan tegangan', 'Stores charge and smooths voltage'), care: L('Elektrolit punya kutub plus dan minus, sedangkan keramik tidak', 'Electrolytics have a plus and a minus leg, ceramics do not'), fig: 'active' },
        { name: L('Kumparan', 'Coil'), job: L('Melawan perubahan arus', 'Opposes changes in current'), care: L('Relay dan motor memunculkan lonjakan tegangan saat diputus, jadi pasang dioda flyback', 'Relays and motors kick back a voltage spike when switched off, so fit a flyback diode'), fig: 'active' },
        { name: L('Potensiometer', 'Potentiometer'), job: L('Membagi tegangan sesuai putaran knobnya', 'Divides a voltage by how far you turn it'), care: L('Kaki tengahnya adalah keluaran', 'The middle leg is the output'), fig: 'sandbox', part: 'pot' },
      ],
      active: [
        { name: L('Dioda', 'Diode'), job: L('Meneruskan arus ke satu arah saja', 'Lets current through one way only'), care: L('Dioda silikon mengurangi tegangan sekitar 0,7 V, dan tipe Schottky lebih rendah', 'A silicon diode drops about 0.7 V, a Schottky type less'), fig: 'active' },
        { name: L('Transistor 2N2222', '2N2222 transistor'), job: L('Arus kecil di basis mengatur arus besar di kolektor', 'A small base current controls a large collector current'), care: L('Sebagai sakelar, beri basis sekitar sepersepuluh arus kolektornya', 'As a switch, give the base about a tenth of the collector current'), fig: 'active' },
        { name: L('MOSFET kanal N', 'N-channel MOSFET'), job: L('Tegangan di gate membuka jalur dari drain ke source', 'Voltage on the gate opens the path from drain to source'), care: L('Untuk pin 5 V pilih tipe logic level seperti IRLZ44N', 'For a 5 V pin choose a logic level type such as the IRLZ44N'), fig: 'active' },
        { name: L('Regulator', 'Regulator'), job: L('Menjaga tegangan keluaran tetap', 'Holds its output voltage steady'), care: L('Regulator linear membuang selisih tegangannya sebagai panas', 'A linear regulator burns the voltage difference as heat'), fig: 'power' },
        { name: L('Mikrokontroler', 'Microcontroller'), job: L('Menjalankan program dan mengatur pinnya', 'Runs a program and drives its pins'), care: L('Di Uno, rancang untuk 20 mA per pin karena batas mutlaknya 40 mA', 'On an Uno, design for 20 mA per pin, because 40 mA is the absolute limit'), fig: 'uno' },
      ],
    } satisfies Record<'passive' | 'active', readonly Row[]>,
  },
  bands: {
    text: L(
      'Pada resistor empat gelang, dua gelang pertama adalah angka, gelang ketiga pengali, dan gelang keempat toleransi. Resistor lima gelang punya tiga angka di depan, jadi nilainya bisa ditulis lebih teliti. Mulailah dari ujung yang gelangnya lebih rapat, karena gelang toleransi biasanya berjarak sedikit lebih jauh.',
      'On a four-band resistor the first two bands are digits, the third is the multiplier and the fourth the tolerance. A five-band resistor starts with three digits, so it can spell a more exact value. Read from the end where the bands sit closer together, because the tolerance band usually stands a little apart.',
    ),
    proof: L('Cokelat, hijau, merah, dan emas berarti 15 × 100 Ω, yaitu 1,5 kΩ dengan toleransi 5%', 'Brown, green, red and gold mean 15 × 100 Ω, which is 1.5 kΩ with 5% tolerance'),
    cols: [L('Warna', 'Colour'), L('Angka', 'Digit'), L('Pengali', 'Multiplier'), L('Toleransi', 'Tolerance')],
  },
  laws: [
    { id: 'ohm', name: L('Hukum Ohm', "Ohm's law"), sum: both('I = V ÷ R'), text: L('Arus naik kalau tegangannya naik, dan turun kalau hambatannya diperbesar', 'Current rises with voltage and falls as resistance grows'), proof: L('5 V pada resistor 220 Ω mengalirkan 5 ÷ 220 = 22,7 mA', '5 V across 220 Ω drives 5 ÷ 220 = 22.7 mA'), fig: 'led' },
    { id: 'ledr', name: L('Resistor untuk LED', 'Resistor for an LED'), sum: both('R = (Vs − Vf) ÷ I'), text: L('Vs adalah tegangan sumber dan Vf tegangan yang dipakai LED, sekitar 2 V untuk merah dan 3 V untuk biru atau putih', 'Vs is the supply and Vf the voltage the LED takes, about 2 V for red and 3 V for blue or white'), proof: L('LED merah di 5 V dengan 15 mA butuh 3 ÷ 0,015 = 200 Ω. Nilai yang mudah dibeli adalah 220 Ω, dan arusnya menjadi 13,6 mA.', 'A red LED on 5 V at 15 mA needs 3 ÷ 0.015 = 200 Ω. The value shops sell is 220 Ω, which gives 13.6 mA.'), fig: 'led' },
    { id: 'power', name: L('Daya', 'Power'), sum: both('P = V × I = V² ÷ R = I² × R'), text: L('Daya yang masuk ke resistor seluruhnya menjadi panas, jadi ukuran wattnya harus lebih besar', 'All the power going into a resistor turns to heat, so its watt rating has to be higher'), proof: L('5 V pada 100 Ω menghasilkan 25 ÷ 100 = 0,25 W. Resistor 1/4 W sudah di batasnya, jadi pakailah yang 1/2 W.', '5 V across 100 Ω makes 25 ÷ 100 = 0.25 W. A 1/4 W resistor is right at its limit, so use a 1/2 W one.'), fig: 'led' },
    { id: 'kcl', name: L('Hukum arus Kirchhoff', "Kirchhoff's current law"), sum: L('arus masuk = arus keluar', 'current in = current out'), text: L('Di setiap titik sambungan, jumlah arus yang masuk sama dengan yang keluar', 'At every junction, the current flowing in equals the current flowing out'), proof: L('Dua LED yang masing-masing memakai 10 mA dari satu pin membuat pin itu memberi 20 mA', 'Two LEDs taking 10 mA each from one pin make that pin supply 20 mA'), fig: 'sandbox' },
    { id: 'kvl', name: L('Hukum tegangan Kirchhoff', "Kirchhoff's voltage law"), sum: L('jumlah tegangan satu putaran = 0', 'voltages around a loop = 0'), text: L('Tegangan dari sumber habis terbagi di semua komponen dalam satu putaran', 'The supply voltage is shared out completely among the parts in the loop'), proof: L('Pada rangkaian LED merah tadi, 5 V terbagi menjadi 3 V di resistor dan 2 V di LED', 'In the red LED circuit above, 5 V splits into 3 V on the resistor and 2 V on the LED'), fig: 'sandbox' },
    { id: 'series', name: L('Resistor seri dan paralel', 'Resistors in series and parallel'), sum: L('seri: R1 + R2, paralel: R1 × R2 ÷ (R1 + R2)', 'series: R1 + R2, parallel: R1 × R2 ÷ (R1 + R2)'), text: L('Kalau berderet, hambatannya dijumlahkan. Kalau berdampingan, hasilnya selalu lebih kecil dari yang terkecil.', 'In a row the values add up. Side by side the result is always below the smallest one.'), proof: L('Dua resistor 10 kΩ menjadi 20 kΩ kalau seri dan 5 kΩ kalau paralel', 'Two 10 kΩ resistors make 20 kΩ in series and 5 kΩ in parallel'), fig: 'sandbox' },
    { id: 'divider', name: L('Pembagi tegangan', 'Voltage divider'), sum: both('Vout = Vin × R2 ÷ (R1 + R2)'), text: L('Dua resistor berderet menurunkan tegangan untuk dibaca pin. Jangan dipakai untuk memberi daya ke beban, karena tegangannya ikut turun.', 'Two resistors in a row lower a voltage so a pin can read it. Do not power a load from one, because the voltage sags.'), proof: L('Dengan R1 1 kΩ dan R2 2 kΩ, sinyal 5 V turun menjadi 3,33 V dan aman untuk pin ESP32-S3', 'With R1 at 1 kΩ and R2 at 2 kΩ, a 5 V signal drops to 3.33 V, safe for an ESP32-S3 pin'), fig: 'power' },
    { id: 'rc', name: L('Waktu isi kapasitor', 'Capacitor charging time'), sum: L('waktu = R × C', 'time = R × C'), text: L('Setelah waktu itu kapasitor terisi 63%, dan setelah lima kalinya lebih dari 99%', 'After that time a capacitor is 63% full, and after five times as long it passes 99%'), proof: L('10 kΩ dengan 100 μF butuh 1 detik', '10 kΩ with 100 μF takes 1 second'), fig: 'active' },
    { id: 'pwm', name: L('PWM', 'PWM'), sum: L('rata-rata = Vcc × nilai ÷ 255', 'average = Vcc × value ÷ 255'), text: L('Pin hanya bisa HIGH atau LOW. `analogWrite()` menyalakan dan mematikannya dengan cepat, sehingga rata-ratanya bisa diatur.', 'A pin is only ever HIGH or LOW. `analogWrite()` switches it quickly, so its average can be set.'), proof: L('`analogWrite(9, 128)` di Uno memberi rata-rata 5 × 128 ÷ 255 = 2,51 V', '`analogWrite(9, 128)` on an Uno averages 5 × 128 ÷ 255 = 2.51 V'), fig: 'uno' },
    { id: 'adc', name: L('Membaca tegangan analog', 'Reading an analog voltage'), sum: L('angka = V ÷ 5 × 1024', 'number = V ÷ 5 × 1024'), text: L('`analogRead()` di Uno mengubah tegangan menjadi angka 0 sampai 1023. Untuk ESP32-S3, 5 diganti dengan 3,3 dan 1024 dengan 4096, jadi hasil terbesarnya 4095.', '`analogRead()` on an Uno turns a voltage into a number from 0 to 1023. For an ESP32-S3, replace 5 with 3.3 and 1024 with 4096, so the highest reading is 4095.'), proof: L('2,5 V di Uno terbaca 512', '2.5 V on an Uno reads 512'), fig: 'uno' },
    { id: 'echo', name: L('Jarak dari gema', 'Distance from an echo'), sum: L('jarak = waktu × 0,0343 ÷ 2', 'distance = time × 0.0343 ÷ 2'), text: L('Waktunya dalam μs dan jaraknya dalam cm. Dibagi dua karena suaranya pergi lalu kembali.', 'Time is in μs and distance in cm. It is halved because the sound goes there and back.'), proof: L('Gema yang kembali setelah 1166 μs berarti bendanya 20 cm di depan', 'An echo that returns after 1166 μs means the object is 20 cm away'), fig: 'sense' },
    { id: 'steps', name: L('Pulsa motor stepper', 'Stepper motor pulses'), sum: L('pulsa per putaran = 200 × microstep', 'pulses per turn = 200 × microsteps'), text: L('Motor 1,8° butuh 200 langkah penuh untuk satu putaran, dan setiap langkah bisa dibagi oleh drivernya', 'A 1.8° motor needs 200 full steps for one turn, and the driver can divide each step'), proof: L('Dengan microstep 1/16, satu putaran butuh 200 × 16 = 3200 pulsa', 'At 1/16 microstepping, one turn takes 200 × 16 = 3200 pulses'), fig: 'a4988' },
    { id: 'pid', name: L('Kendali PID', 'PID control'), sum: L('koreksi = Kp × galat + Ki × jumlah galat + Kd × perubahan galat', 'correction = Kp × error + Ki × sum of errors + Kd × change in error'), text: L('Kp membelokkan robot sesuai jauhnya dari garis, Kd meredam ayunannya, dan Ki memperbaiki selisih kecil yang tidak hilang-hilang', 'Kp steers by how far the robot is from the line, Kd damps the swing, and Ki corrects a small offset that never goes away'), proof: L('Di arena, garis yang bergeser satu sensor dengan Kp 60 mengubah kecepatan 120 menjadi 180 di satu roda dan 60 di roda lainnya', 'In the arena, a line one sensor off centre with Kp 60 turns a speed of 120 into 180 on one wheel and 60 on the other'), fig: 'arena' },
  ] satisfies readonly Law[] as readonly Law[],
  boards: {
    text: L(
      'Mulailah dari Uno kalau baru belajar, karena pinnya tahan 5 V dan sebagian besar modul pemula memang dibuat untuk 5 V. Pilih ESP32-S3 kalau proyekmu butuh Wi-Fi, Bluetooth, atau hitungan yang berat. Sinyal 5 V harus diturunkan dulu sebelum masuk ke ESP32-S3, misalnya dengan pembagi tegangan 1 kΩ dan 2 kΩ.',
      'Start with an Uno if you are new to this, because its pins take 5 V and most beginner modules are made for 5 V. Pick an ESP32-S3 when a project needs Wi-Fi, Bluetooth or heavy maths. A 5 V signal has to be lowered before it reaches an ESP32-S3, for example with a 1 kΩ and 2 kΩ divider.',
    ),
    cols: [L('Yang dibandingkan', 'What to compare'), both('Arduino Uno R3'), both('ESP32-S3')],
    rows: [
      [L('Tegangan logika', 'Logic voltage'), both('5 V'), L('3,3 V', '3.3 V')],
      [L('Boleh menerima sinyal 5 V', 'Accepts a 5 V signal'), L('Ya', 'Yes'), L('Tidak, paling tinggi 3,6 V', 'No, 3.6 V at most')],
      [L('Prosesor', 'Processor'), L('8 bit, 16 MHz', '8 bit, 16 MHz'), L('Dua inti 32 bit, 240 MHz', 'Two 32 bit cores, 240 MHz')],
      [L('RAM', 'RAM'), both('2 KB'), both('512 KB')],
      [L('Ukuran int', 'Size of an int'), both('16 bit'), both('32 bit')],
      [L('Pin PWM', 'PWM pins'), L('6 pin: 3, 5, 6, 9, 10, dan 11', '6 pins: 3, 5, 6, 9, 10 and 11'), L('8 kanal di hampir semua pin', '8 channels on almost any pin')],
      [L('Masukan analog', 'Analog inputs'), L('6 pin, 10 bit', '6 pins, 10 bit'), L('20 pin, 12 bit. Pin 11 sampai 20 tidak bisa dipakai bersama Wi-Fi.', '20 pins, 12 bit. Pins 11 to 20 do not work while Wi-Fi is on.')],
      [L('Pin I2C', 'I2C pins'), L('SDA di A4, SCL di A5', 'SDA on A4, SCL on A5'), L('SDA di GPIO8, SCL di GPIO9, dan bisa dipindah', 'SDA on GPIO8, SCL on GPIO9, and they can move')],
      [L('Nirkabel', 'Wireless'), L('Tidak ada', 'None'), L('Wi-Fi 2,4 GHz dan Bluetooth LE', '2.4 GHz Wi-Fi and Bluetooth LE')],
    ],
    from: L(
      `Angka Uno dan ESP32-S3 di situs ini sudah dicocokkan dengan [datasheet ATmega328P](${DOCS.atmega}), [datasheet Arduino Uno R3](${DOCS.uno}), [datasheet ESP32-S3](${DOCS.esp32}), dan [gambar papan resminya](${DOCS.devkit})`,
      `The Uno and ESP32-S3 numbers on this site were checked against the [ATmega328P datasheet](${DOCS.atmega}), the [Arduino Uno R3 datasheet](${DOCS.uno}), the [ESP32-S3 datasheet](${DOCS.esp32}) and the [official board drawing](${DOCS.devkit})`,
    ),
  },
  parts: { text: L('Semuanya bisa dipakai di meja rakit. Pilih salah satu, dan komponen itu langsung ditaruh di mejamu.', 'All of these are on the shelf of the workbench. Choose one and it goes straight onto your table.') },
  figures: { text: L('Mulailah dari Arduino Uno kalau belum pernah merakit apa pun, atau langsung lompat ke alat yang bikin kamu penasaran.', 'Start with the Arduino Uno if you have never built anything, or jump straight to whatever makes you curious.') },
} as const;
