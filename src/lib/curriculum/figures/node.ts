import { L } from '../../i18n/types';
import { fix, si } from '../../format';
import { divider, ldrOhms, settle } from '../../physics/models';
import { AMBIENT, LED, RELAY } from '../../physics/ratings';
import { node as board } from '../boards/node';
import { note, num, own, P, part, pick, range, read, sk, V } from '../common';
import type { Figure, Lab } from '../types';

/** The slider is logarithmic: 0 is starlight, 5 is direct sun. */
export const lux = (lab: Lab) => 10 ** num(lab, 'sky', 2.5);
const TOP = 3.3;
/** LDR on top, fixed resistor below: brighter light gives a higher voltage. */
export const ldrVolts = (x: number, fixed: number) => divider(TOP, ldrOhms(x), fixed);

export const node: Figure = {
  id: 'node', board, mcu: 'esp32', wiring: { relay: 5 }, need: ['usb', 'ptc'],
  hook: [['GPIO4', 'DHT22'], ['GPIO1', 'LDR'], ['GPIO5', 'Relay'], ['GPIO6', 'Buzzer'], ['5V', '5V'], ['GND', 'GND']],
  parts: {
    usb: P.usb, ptc: P.ptc, cb: P.bulk, ledP: P.ledP, relay: P.relay, opto: P.opto, q1: P.npn, d1: P.flyback,
    dht: part('DHT22', 'Mengirim suhu dan kelembapan lewat satu kabel. Pembacaan barunya hanya ada setiap 2 detik.', 'Sends temperature and humidity over one wire. It only has a new reading every 2 seconds.'),
    r1: part(L('Pull-up DHT22, 10 kΩ', 'DHT22 pull-up, 10 kΩ'), 'Menjaga jalur data tetap HIGH di antara bit. Tanpa resistor ini, data dari sensor tidak terbaca.', 'Keeps the data line HIGH between bits. Without it the data from the sensor cannot be read.'),
    ldr: part(L('Sensor cahaya LDR', 'LDR light sensor'), 'Hambatannya berubah oleh cahaya, dari ratusan kiloohm saat gelap sampai ratusan ohm di bawah matahari', 'Its resistance changes with light, from hundreds of kilohms in the dark to hundreds of ohms in sunlight'),
    r2: part(L('Resistor pembagi LDR', 'LDR divider resistor'), 'Membentuk pembagi tegangan bersama LDR. Nilainya menentukan rentang cahaya yang terbaca paling jelas.', 'Forms a voltage divider with the LDR. Its value decides which range of light reads most clearly.'),
    trim: part(L('Trimpot ambang', 'Threshold trimmer'), 'Menentukan segelap apa sebelum lampu menyala', 'Sets how dark it gets before the lamp switches on'),
    buz: part('Buzzer', 'Alarm sederhana untuk suhu yang terlalu tinggi', 'A simple alarm for when it gets too hot'), ledR: part(L('LED relay', 'Relay LED'), 'Menyala saat relay menarik', 'Lit while the relay is pulled in'),
    hdr: part(L('Header ke ESP32', 'Header to the ESP32'), 'Semua sinyal papan ini aman untuk logika 3,3 V', 'Every signal on this board is safe for 3.3 V logic'),
    term: part(L('Terminal relay', 'Relay terminal'), 'COM, NO, dan NC. Lampu disambung ke COM dan NO supaya padam saat papannya mati. Untuk latihan pakailah lampu 12 V.', 'COM, NO and NC. The lamp goes to COM and NO so it is off when the board is off. Practise with a 12 V lamp.'),
  },
  controls: [
    range('sky', L('Cahaya, malam ke siang', 'Light, night to day'), -1, 5, 0.05, '', 2.5), range('temp', L('Suhu', 'Temperature'), 10, 50, 0.5, '°C', 29), range('hum', L('Kelembapan', 'Humidity'), 20, 99, 1, '%', 78),
    range('threshold', L('Ambang gelap', 'Dark threshold'), 5, 95, 1, '%', 30), pick('fixed', L('Resistor pembagi', 'Divider resistor'), [[1000, '1 kΩ'], [10000, '10 kΩ'], [100000, '100 kΩ'], [1000000, '1 MΩ']], 10000),
    own('auto', L('Mode otomatis di ponsel', 'Automatic mode on the phone'), true), own('lamp', L('Sakelar lampu di ponsel', 'Lamp switch on the phone'), false),
  ],
  sim: ({ lab, hw }) => {
    const x = lux(lab), v = ldrVolts(x, num(lab, 'fixed', 10000));
    const on = hw.relay || Boolean(hw.pins[5]?.v);
    const coil = 5 / RELAY.coil;
    return {
      read: [
        read('Cahaya', 'Light', `${x < 10 ? fix(x, 1) : Math.round(x).toLocaleString('en')} lux`), read('Hambatan LDR', 'LDR resistance', si(ldrOhms(x), 'Ω')), read('Tegangan di GPIO1', 'Voltage on GPIO1', V(v), v > 3.2 || v < 0.05 ? 'bad' : 'ok'),
        read('Terbaca', 'Reads as', `${Math.round((v / TOP) * 100)}%`), read('Relay', 'Relay', on ? 'NO' : 'NC', on ? 'warn' : undefined),
      ],
      heat: { relay: on ? settle(5 * coil, 60) : AMBIENT, q1: on ? settle(0.2 * coil, 300) : AMBIENT, dht: num(lab, 'temp', 29) },
      glow: { ledP: { hex: LED.green.hex, level: 0.8 }, ledR: { hex: LED.red.hex, level: on ? 1 : 0 } },
      tag: { ldr: V(v), dht: `${num(lab, 'temp', 29)} °C`, term: on ? 'COM → NO' : 'COM → NC', relay: on ? si(coil, 'A') : '0 A' },
      inputs: { v1: v, temp: num(lab, 'temp', 29), hum: num(lab, 'hum', 78), 'iot:auto': lab.auto === false ? 0 : 1, 'iot:lamp': lab.lamp ? 1 : 0, 'iot:limit': num(lab, 'threshold', 30) },
      relay: on, buzz: hw.pins[6]?.m === 3 && hw.pins[6].v > 0 ? hw.pins[6].hz : 0,
    };
  },
  notes: [
    note('Memilih resistor untuk LDR', 'Choosing a resistor for the LDR', 'Pilih nilai yang mendekati hambatan LDR pada cahaya yang ingin kamu bedakan. Saat senja, sekitar 10 lux, hambatan LDR yang umum ada di dekat 14 kΩ, jadi resistor 10 kΩ sudah pas.', 'Pick a value close to the LDR resistance at the light level you care about. At dusk, around 10 lux, a common LDR is near 14 kΩ, so 10 kΩ fits.', 'V = 3.3 × R / (R + LDR)'),
    note('Histeresis mencegah lampu berkedip', 'Hysteresis stops the flicker', 'Kalau batas nyala dan padamnya sama, lampu berkedip saat senja karena cahayanya sendiri mengubah pembacaan. Beri jarak di antara keduanya, misalnya menyala di bawah 30% dan baru padam di atas 40%.', 'If the on and off limits are the same, the lamp flickers at dusk because its own light changes the reading. Leave a gap between them, for example on below 30% and off above 40%.'),
    note('Jangan berlatih dengan listrik rumah', 'Do not practise on mains', 'Relay ini memang sanggup menyakelar 250 V, tetapi papan praktik yang terbuka seperti ini tidak aman untuk itu. Pakai lampu 12 V selama belajar, dan serahkan instalasi permanen ke teknisi listrik.', 'The relay itself can switch 250 V, but an open training board like this is not safe at that voltage. Use a 12 V lamp while you learn and leave permanent wiring to an electrician.'),
  ],
  sketches: [
    { id: 'lamp', name: L('Lampu otomatis', 'Automatic lamp'), code: sk(`
// «Lampu menyala saat gelap, dasbor bisa mengambil alih|The lamp turns on in the dark, the dashboard can take over»
const int LDR = 1;
bool lamp = false;

void setup() {
  Serial.begin(115200);
  dht.begin();
  iot.begin();
}

void loop() {
  int light = analogRead(LDR) * 100L / 4095;
  int limit = iot.connected() ? iot.read("limit") : 30;
  bool automatic = !iot.connected() || iot.read("auto") > 0;

  if (automatic) {
    if (light < limit) lamp = true;
    if (light > limit + 10) lamp = false;   // «histeresis|hysteresis»
  } else {
    lamp = iot.read("lamp") > 0;
  }
  relay.write(lamp);

  iot.send("«cahaya|light»", light);
  iot.send("«suhu|temp»", dht.readTemperature());
  iot.send("«lembap|humidity»", dht.readHumidity());

  Serial.print("light:"); Serial.print(light);
  Serial.print(",lamp:"); Serial.println(lamp ? 100 : 0);
  delay(200);
}`) },
    { id: 'alarm', name: L('Alarm panas', 'Heat alarm'), code: sk(`
const int BUZZER = 6;
const float LIMIT = 35.0;

void setup() {
  Serial.begin(115200);
  dht.begin();
}

void loop() {
  float t = dht.readTemperature();
  float h = dht.readHumidity();

  if (isnan(t) || isnan(h)) {
    Serial.println("«DHT22 tidak terbaca, cek pull-up|DHT22 not responding, check the pull-up»");
    noTone(BUZZER);
    delay(1000);
    return;
  }

  Serial.print("temp:"); Serial.print(t);
  Serial.print(",hum:"); Serial.println(h);
  if (t > LIMIT) tone(BUZZER, 1800); else noTone(BUZZER);
  delay(500);
}`) },
  ],
  faults: [
    {
      id: 'dht', part: 'r1', fx: 'dead', inputs: { dht: 0 },
      name: L('Pull-up DHT22 hilang', 'Missing 10 kΩ DHT22 pull-up'), act: L('Lepas resistor 10 kΩ dari jalur data DHT22', 'Remove the 10 kΩ resistor from the DHT22 data line'),
      cause: L('DHT22 mengirim setiap bit dengan menarik jalurnya ke LOW lalu melepasnya, dan resistor itu yang membawanya kembali ke HIGH. Tanpa resistor, sinyalnya tidak pernah naik, sehingga checksum gagal dan library mengembalikan nan.', 'The DHT22 sends each bit by pulling the line LOW and letting go, and the resistor brings it back HIGH. Without the resistor the signal never rises, so the checksum fails and the library returns nan.'),
      fix: L('Pasang 4,7 kΩ sampai 10 kΩ dari DATA ke VCC, dan selalu periksa isnan() di kode', 'Fit 4.7 kΩ to 10 kΩ from DATA to VCC, and always check isnan() in your code'),
      evidence: () => [read('readTemperature()', 'readTemperature()', 'nan', 'bad'), read('readHumidity()', 'readHumidity()', 'nan', 'bad'), read('Bit yang diterima', 'Bits received', '0 / 40', 'bad'), read('Dengan 10 kΩ', 'With 10 kΩ', '40 / 40', 'ok')],
    },
    {
      id: 'ldr', part: 'r2', fx: 'glitch', set: { fixed: 1000000 },
      name: L('Pembagi LDR jenuh', 'Saturated LDR divider'), act: L('Ganti resistor pembagi 10 kΩ dengan 1 MΩ', 'Swap the 10 kΩ divider resistor for 1 MΩ'),
      cause: L('Kalau resistor tetapnya terlalu besar, hampir seluruh 3,3 V jatuh di situ, seterang atau segelap apa pun ruangannya. Akibatnya pembacaan selalu 98 sampai 100% dan lampunya tidak pernah menyala.', 'A fixed resistor that is far too large takes nearly all of the 3.3 V, whether the room is bright or dim. The reading stays at 98 to 100%, so the lamp never turns on.'),
      fix: L('Kembalikan ke 10 kΩ. Untuk menghitungnya sendiri, kalikan hambatan LDR saat paling terang dengan saat paling gelap, lalu ambil akarnya.', 'Go back to 10 kΩ. To work it out yourself, multiply the LDR resistance in the brightest light by the one in the darkest, then take the square root.'),
      evidence: () => { const f = (x: number, r: number) => V(ldrVolts(x, r)); return [read('Senja 10 lux, 1 MΩ', 'Dusk 10 lux, 1 MΩ', f(10, 1e6), 'bad'), read('Siang 1.000 lux, 1 MΩ', 'Day 1,000 lux, 1 MΩ', f(1000, 1e6), 'bad'), read('Senja 10 lux, 10 kΩ', 'Dusk 10 lux, 10 kΩ', f(10, 1e4), 'ok'), read('Siang 1.000 lux, 10 kΩ', 'Day 1,000 lux, 10 kΩ', f(1000, 1e4), 'ok')]; },
    },
  ],
};
