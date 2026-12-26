import { L } from '../../i18n/types';
import { si } from '../../format';
import { ledCircuit, settle } from '../../physics/models';
import { AMBIENT, LED, LINEAR, MCU } from '../../physics/ratings';
import { uno as board } from '../boards/uno';
import { C, grade, note, num, P, part, pct, pick, range, read, sk, toggle, V } from '../common';
import type { Figure, Lab } from '../types';

const vin = (lab: Lab) => (lab.supply === 'jack12' ? 12 : lab.supply === 'jack9' ? 9 : 0);
const overload = () => MCU.uno.vcc / (MCU.uno.pinOhms + 47);

export const uno: Figure = {
  id: 'uno', board, mcu: 'uno', wiring: {}, need: ['usb', 'ptc', 'mcu', 'socket', 'y328', 'pfet'],
  hook: [['D13', 'LED L'], ['D9', 'LED + R'], ['A0', 'Pot'], ['D2', 'Btn']],
  parts: {
    usb: part(L('Konektor USB-B', 'USB-B connector'), 'Jalan masuk 5 V dan sketsa dari laptop. Bentuknya besar karena dirancang untuk dicolok ribuan kali.', 'The way in for 5 V and for your sketch. It is bulky because it is built to be plugged thousands of times.'),
    jack: part(L('Jack DC 7 sampai 12 V', 'DC jack, 7 to 12 V'), 'Untuk adaptor saat papan jauh dari laptop. Pin tengahnya positif, dan kalau adaptormu terbalik, dioda D1 yang menahannya.', 'For a wall adapter when the laptop is far away. The centre pin is positive, and diode D1 blocks an adapter that is the wrong way round.'),
    mcu: part('ATmega328P', 'Otaknya: 16 MHz, 32 KB flash, 2 KB RAM. Semua sketsamu berjalan di sini.', 'The brain: 16 MHz, 32 KB of flash and 2 KB of RAM. Every sketch you write runs here.'),
    socket: part(L('Soket DIP 28 pin', '28-pin DIP socket'), 'Chip bisa dicabut dan diganti tanpa solder, jadi satu pin yang terbakar tidak menghabiskan seluruh papan', 'Lets you swap the chip without soldering, so one burnt pin does not cost you the whole board'),
    y328: part(L('Resonator keramik 16 MHz', '16 MHz ceramic resonator'), 'Detak jantung ATmega328P. Tanpa detak ini chip tidak menjalankan satu instruksi pun.', 'The heartbeat of the ATmega328P. Without it the chip does not execute a single instruction.'),
    x16: part(L('Kristal 16 MHz', '16 MHz crystal'), 'Detak untuk chip USB. Komunikasi USB menuntut ketelitian yang tidak dimiliki resonator keramik, jadi chip ini mendapat kristal sendiri.', 'The clock for the USB chip. USB needs more accuracy than a ceramic resonator offers, so that chip gets a crystal of its own.'),
    u16: part('ATmega16U2', 'Menerjemahkan USB ke serial. Chip ini yang muncul sebagai port COM di laptopmu.', 'Translates USB to serial. This is the chip that shows up as a COM port on your laptop.'),
    reg5: part(L('Regulator 5 V', '5 V regulator'), 'Menurunkan tegangan adaptor menjadi 5 V dan membuang selisihnya sebagai panas. Saat dayanya dari USB, chip ini tidak dipakai.', 'Drops the adapter voltage to 5 V and sheds the difference as heat. It is not used while the board runs on USB.'),
    reg3: part(L('Regulator 3,3 V', '3.3 V regulator'), 'Menyediakan 3,3 V untuk modul kecil, paling banyak 50 mA. Jangan tempelkan modul Wi-Fi di sini.', 'Supplies 3.3 V for small modules, 50 mA at most. Do not hang a Wi-Fi module on it.'),
    opamp: part('LMV358', 'Dua penguat kecil: satu memilih sumber daya, satu lagi menggerakkan LED L tanpa membebani pin 13', 'Two small amplifiers: one picks the power source, the other drives the L LED without loading pin 13'),
    pfet: part(L('MOSFET pemilih daya', 'Power-select MOSFET'), 'Memutus 5 V dari USB begitu adaptor dicolok, supaya dua sumber tidak saling dorong', 'Disconnects USB 5 V as soon as an adapter is present, so two supplies never fight'),
    d1: part(L('Dioda D1 (CGRA4007)', 'Diode D1 (CGRA4007)'), 'Katup satu arah di belakang jack. Adaptor terbalik berhenti di sini.', 'A one-way valve behind the jack. A reversed adapter stops here.'),
    ptc: P.ptc, caps: P.c100,
    rnet: part(L('Jaringan resistor', 'Resistor networks'), 'Empat resistor dalam satu keping. Membatasi arus LED dan melindungi jalur serial.', 'Four resistors in one chip. They limit LED current and protect the serial lines.'),
    ledOn: P.ledP,
    ledL: part(L('LED L (pin 13)', 'L LED (pin 13)'), 'LED pertama yang biasanya dinyalakan orang. Blink bisa dicoba di sini tanpa kabel apa pun.', 'The first LED most people light. Blink works on it without a single wire.'),
    ledTx: part(L('LED TX dan RX', 'TX and RX LEDs'), 'Berkedip saat data serial lewat. Kalau RX berkedip saat unggah tetapi TX diam, chip utama tidak menjawab.', 'Flicker as serial data passes. If RX blinks during an upload and TX stays dark, the main chip is not answering.'),
    reset: part(L('Tombol reset', 'Reset button'), 'Menarik pin RESET ke ground. Sketsa mulai lagi dari setup().', 'Pulls the RESET pin to ground. The sketch starts again from setup().'),
    hDig1: part(L('Header digital 0 sampai 7', 'Digital header 0 to 7'), 'Pin 0 dan 1 dipakai serial, jadi biarkan kosong saat mengunggah. Tanda ~ berarti bisa PWM.', 'Pins 0 and 1 carry serial, so leave them free while uploading. A ~ marks PWM.'),
    hDig2: part(L('Header digital 8 sampai 13', 'Digital header 8 to 13'), 'SPI ada di pin 10 sampai 13, PWM di pin 9, 10, dan 11, lalu AREF untuk acuan ADC', 'SPI is on pins 10 to 13, PWM on pins 9, 10 and 11, and AREF is the ADC reference'),
    hPow: part(L('Header daya', 'Power header'), 'Keluaran 5 V, 3,3 V, dan GND untuk rangkaianmu. VIN terhubung langsung ke belakang D1, jadi polaritas di sini tanggung jawabmu.', 'Hands 5 V, 3.3 V and GND to your circuit. VIN joins after D1, so polarity here is up to you.'),
    hAna: part(L('Header analog A0 sampai A5', 'Analog header A0 to A5'), 'Mengukur 0 sampai 5 V dalam 1024 langkah, sekitar 4,9 mV per langkah. A4 dan A5 juga jalur I2C.', 'Measures 0 to 5 V in 1024 steps of about 4.9 mV. A4 and A5 double as the I2C bus.'),
    icsp: part('ICSP', 'Enam pin untuk memprogram chip secara langsung, misalnya saat bootloadernya rusak', 'Six pins that program the chip directly, for example when the bootloader is gone'),
  },
  controls: [
    pick('supply', L('Sumber daya', 'Power source'), [['usb', 'USB 5 V'], ['jack9', L('Adaptor 9 V', '9 V adapter')], ['jack12', L('Adaptor 12 V', '12 V adapter')]], 'usb'),
    range('duty', L('PWM di D9', 'PWM on D9'), 0, 255, 1, '', 128),
    pick('r', L('Resistor LED di D9', 'LED resistor on D9'), [[100, '100 Ω'], [220, '220 Ω'], [330, '330 Ω'], [1000, '1 kΩ']], 220),
    range('a0', L('Potensiometer di A0', 'Potentiometer on A0'), 0, 5, 0.01, 'V', 2.5),
    toggle('btn', L('Tombol di D2 ditekan', 'Button on D2 pressed'), false),
  ],
  sim: ({ lab, hw }) => {
    const p9 = hw.pins[9];
    const duty = p9 && p9.m !== 0 && p9.m !== 2 ? p9.v : num(lab, 'duty') / 255;
    const run = ledCircuit(MCU.uno.vcc, num(lab, 'r', 220), 'red', { source: MCU.uno.pinOhms });
    const total = 0.045 + run.amps * duty;
    const drop = vin(lab) ? vin(lab) - 0.8 - 5 : 0;
    const tReg = settle(drop * total, LINEAR.AMS1117.rth);
    const l13 = hw.pins[13]?.v ?? 0;
    return {
      read: [
        read('Tegangan rata-rata D9', 'Average voltage on D9', V(duty * 5)),
        read('Arus puncak pin', 'Peak pin current', si(run.amps, 'A'), grade(run.amps, MCU.uno.pinDesign, MCU.uno.pinMax)),
        read('Baca A0', 'Reading on A0', String(Math.round((num(lab, 'a0') / 5) * 1023))),
        read('Panas regulator', 'Regulator temperature', C(tReg), grade(tReg, 70, 110)),
      ],
      heat: { reg5: tReg, d1: drop ? settle(0.8 * total, 65) : AMBIENT, mcu: settle(0.075, 60), u16: settle(0.1, 60), ptc: settle(total * total * 0.4, 100) },
      glow: {
        ledOn: { hex: LED.green.hex, level: 0.9 }, ledL: { hex: LED.yellow.hex, level: l13 },
        ledTx: { hex: LED.yellow.hex, level: hw.tx + hw.rx > 0 ? 1 : 0 },
      },
      tag: { usb: lab.supply === 'usb' ? '5.00 V' : '0 V', mcu: `D9 ${pct(duty)}`, hAna: `A0 ${V(num(lab, 'a0'))}`, jack: vin(lab) ? V(vin(lab), 1) : '', reg5: vin(lab) ? C(tReg) : '' },
      inputs: { v14: num(lab, 'a0'), ...(lab.btn ? { v2: 0 } : {}) },
    };
  },
  notes: [
    note('Apa yang terjadi saat kamu menekan Upload', 'What happens when you press Upload', 'Laptop mengirim sketsa lewat USB ke ATmega16U2, yang menariknya ke RESET lalu meneruskannya ke ATmega328P. Bootloader menulisnya ke flash, kemudian setup() berjalan sekali dan loop() berulang terus.', 'Your laptop sends the sketch over USB to the ATmega16U2, which pulses RESET and passes it on to the ATmega328P. The bootloader writes it to flash, then setup() runs once and loop() repeats forever.'),
    note('PWM dan tegangan rata-rata', 'PWM and average voltage', 'Pin tetap berpindah antara 0 V dan 5 V, tetapi lebih lama di salah satunya, dan LED serta motor bereaksi terhadap rata-ratanya. Di D9 perpindahan itu terjadi 490 kali per detik.', 'The pin still switches between 0 V and 5 V, but it spends longer at one of them, and LEDs and motors respond to the average. On D9 that happens 490 times per second.', 'Vavg = 5 V × duty / 255'),
    note('Batas arus yang perlu diingat', 'Current limits worth remembering', 'Rancang untuk 20 mA per pin. 40 mA adalah batas mutlak sebelum pin rusak, dan seluruh chip tidak boleh melewati 200 mA. Motor dan relay selalu lewat transistor.', 'Design for 20 mA per pin. 40 mA is the absolute limit before the pin is damaged, and the whole chip must stay under 200 mA. Motors and relays always go through a transistor.'),
  ],
  sketches: [
    { id: 'blink', name: L('Blink', 'Blink'), code: sk(`
// «Kedipkan LED L di pin 13|Blink the L LED on pin 13»
const int LED = 13;

void setup() {
  pinMode(LED, OUTPUT);
  Serial.begin(9600);
}

void loop() {
  digitalWrite(LED, HIGH);
  Serial.println("«menyala|on»");
  delay(500);
  digitalWrite(LED, LOW);
  Serial.println("«padam|off»");
  delay(500);
}`) },
    { id: 'pwm', name: L('PWM bernapas', 'Breathing PWM'), code: sk(`
// «LED di pin 9 terang dan redup perlahan|The LED on pin 9 brightens and dims slowly»
const int LED = 9;

void setup() {
  pinMode(LED, OUTPUT);
  Serial.begin(115200);
}

void loop() {
  float t = millis() / 1000.0;
  int duty = 127 + 127 * sin(t * 2.0);
  analogWrite(LED, duty);

  // «Buka Plotter untuk melihat gelombangnya|Open the Plotter to see the wave»
  Serial.print("duty:");
  Serial.println(duty);
  delay(20);
}`) },
    { id: 'serial', name: L('Serial dua arah', 'Two-way Serial'), code: sk(`
// «Ketik 1 atau 0 di Serial Monitor untuk mengatur LED|Type 1 or 0 in the Serial Monitor to set the LED»
const int LED = 13;
const int BTN = 2;

void setup() {
  pinMode(LED, OUTPUT);
  pinMode(BTN, INPUT_PULLUP);
  Serial.begin(9600);
}

void loop() {
  if (Serial.available() > 0) {
    char c = Serial.read();
    if (c == '1') digitalWrite(LED, HIGH);
    if (c == '0') digitalWrite(LED, LOW);
  }

  float volt = analogRead(A0) * 5.0 / 1023.0;
  Serial.print("volt:");
  Serial.print(volt);
  Serial.print(",btn:");
  Serial.println(digitalRead(BTN) == LOW ? 1 : 0);
  delay(100);
}`) },
  ],
  faults: [
    {
      id: 'overload', part: 'mcu', fx: 'smoke', stops: 'sketch', temp: () => 158,
      name: L('Pin GPIO kelebihan arus', 'GPIO pin overload'),
      act: L('Sambungkan beban 47 Ω langsung dari D9 ke GND', 'Connect a 47 Ω load straight from D9 to GND'),
      cause: L('Transistor di balik pin hanya punya hambatan sekitar 25 Ω, jadi beban 47 Ω menarik hampir 70 mA. Batas mutlak di datasheet cuma 40 mA, dan di atas itu tidak ada jaminan pinnya selamat. Kalau dipaksa terus, jalur di dalam chip rusak dan pin itu mati untuk selamanya.', 'The transistor behind the pin is only about 25 Ω, so a 47 Ω load pulls almost 70 mA. The absolute limit in the datasheet is 40 mA, and nothing is guaranteed above it. Keep forcing it and the tracks inside the chip fail, and that pin is gone for good.'),
      fix: L('Beban di atas 20 mA selalu lewat transistor atau MOSFET. Untuk LED, pakai resistor minimal 150 Ω.', 'Anything above 20 mA goes through a transistor or MOSFET. For an LED, use at least 150 Ω.'),
      evidence: () => [
        read('Arus pin D9', 'Current from D9', si(overload(), 'A'), 'bad'), read('Batas mutlak', 'Absolute limit', si(MCU.uno.pinMax, 'A')),
        read('Panas di dalam pin', 'Heat inside the pin', si(overload() ** 2 * MCU.uno.pinOhms, 'W'), 'bad'),
      ],
    },
    {
      id: 'clock', part: 'y328', fx: 'dead', stops: 'sketch',
      name: L('Kristal atau resonator hilang', 'Missing crystal or resonator'),
      act: L('Cabut resonator 16 MHz di samping ATmega328P', 'Remove the 16 MHz resonator next to the ATmega328P'),
      cause: L('Uno R3 punya dua detak: kristal logam milik chip USB dan resonator keramik milik chip utama. Laptop masih mengenali port COM karena chip USB sehat, tetapi ATmega328P tidak bergerak sama sekali. Unggahan berhenti dengan "not in sync".', 'An Uno R3 has two clocks: the metal crystal belongs to the USB chip and the ceramic resonator to the main chip. The laptop still sees a COM port because the USB chip is healthy, but the ATmega328P never moves. Uploads fail with "not in sync".'),
      fix: L('Solder ulang resonator 16 MHz. Kalau hanya untuk percobaan, chip bisa diprogram memakai osilator internal 8 MHz.', 'Solder the 16 MHz resonator back. For an experiment you can also program the chip to use its internal 8 MHz oscillator.'),
      evidence: () => [
        read('Detak ATmega328P', 'ATmega328P clock', '0 Hz', 'bad'), read('Detak ATmega16U2', 'ATmega16U2 clock', '16 MHz', 'ok'),
        read('Instruksi per detik', 'Instructions per second', '0', 'bad'), read('Port COM', 'COM port', 'OK', 'ok'),
      ],
    },
    {
      id: 'reverse', part: 'd1', fx: 'dead', stops: 'power', set: { supply: 'jack12' },
      name: L('Adaptor terbalik', 'Reversed barrel jack'),
      act: L('Colok adaptor 12 V yang pin tengahnya negatif, tanpa USB', 'Plug in a 12 V adapter whose centre pin is negative, without USB'),
      cause: L('D1 bekerja sebagai katup satu arah, jadi tidak ada arus yang mengalir. Papannya mati, tetapi tidak rusak. Kalau kesalahan yang sama terjadi di pin VIN, regulatornya ikut rusak, karena VIN tersambung setelah D1 dan tegangan terbaliknya langsung masuk.', 'D1 is a one-way valve, so no current flows and the board stays dark but unharmed. The same mistake on the VIN pin destroys the regulator, because VIN joins after D1 and nothing blocks the reversed voltage.'),
      fix: L('Cek simbol polaritas di adaptor dan pastikan pin tengahnya positif. Kalau ragu, ukur dengan multimeter.', 'Check the polarity symbol on the adapter and make sure the centre is positive. If in doubt, measure it.'),
      evidence: () => [
        read('Tegangan di jack', 'Voltage at the jack', '−12.0 V', 'bad'), read('Tegangan balik di D1', 'Reverse voltage on D1', '12.0 V', 'ok'),
        read('Batas balik D1', 'D1 reverse rating', '1000 V'), read('Arus ke papan', 'Current into the board', '0 A', 'warn'),
      ],
    },
  ],
};
