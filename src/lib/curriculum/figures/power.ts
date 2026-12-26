import { L } from '../../i18n/types';
import { si } from '../../format';
import { buck, divider, i2cRise, linear, settle } from '../../physics/models';
import { AMBIENT, CELL, LED, LINEAR, MCU, RELAY } from '../../physics/ratings';
import { power as board } from '../boards/power';
import { C, grade, note, num, P, part, pct, pick, range, read, sk, toggle, V } from '../common';
import type { Ctx, Figure, Lab, Reading } from '../types';

/** Resting voltage of a lithium-ion cell by state of charge. */
const OCV: [number, number][] = [[0, 3.0], [5, 3.3], [20, 3.55], [50, 3.7], [80, 3.95], [100, 4.2]];
export function cell(soc: number, amps: number) {
  const i = Math.max(1, OCV.findIndex(([s]) => s >= soc));
  const [a, b] = [OCV[i - 1], OCV[i]];
  const rest = a[1] + ((soc - a[0]) / (b[0] - a[0])) * (b[1] - a[1]);
  return { rest, volts: rest - amps * CELL.ohms, watts: amps * amps * CELL.ohms };
}
export const supply = (lab: Lab) => {
  const vin = num(lab, 'vin', 12), amps = num(lab, 'amps', 0.5);
  return { vin, amps, lin: linear(7805, vin, amps, Boolean(lab.sink)), buck: buck(vin, 5, amps) };
};
export const split = (lab: Lab) => {
  const r1 = num(lab, 'ra', 10) * 1000, r2 = num(lab, 'rb', 5) * 1000, rl = num(lab, 'rl') * 1000;
  const v = num(lab, 'vs', 9);
  return { free: divider(v, r1, r2), loaded: rl ? divider(v, r1, (r2 * rl) / (r2 + rl)) : divider(v, r1, r2), amps: v / (r1 + r2) };
};
export const BUS = 100e-12;
export const shift = (lab: Lab) => { const rise = i2cRise(num(lab, 'pull', 4700), BUS); const hz = num(lab, 'hz', 100000); return { rise, limit: hz > 100000 ? 300e-9 : 1000e-9, hz }; };

function reads({ lab, hw }: Ctx): Reading[] {
  if (lab.view === 'divider') {
    const d = split(lab);
    return [read('Keluaran tanpa beban', 'Output without load', V(d.free)), read('Keluaran dengan beban', 'Output with load', V(d.loaded), d.loaded < d.free * 0.95 ? 'warn' : 'ok'), read('Arus terbuang', 'Current wasted', si(d.amps, 'A')), read('Aman untuk ESP32', 'Safe for an ESP32', d.free <= 3.3 ? '≤ 3.3 V' : '> 3.3 V', d.free <= 3.3 ? 'ok' : d.free <= 3.6 ? 'warn' : 'bad')];
  }
  if (lab.view === 'shifter') {
    const s = shift(lab);
    return [read('Waktu naik', 'Rise time', si(s.rise, 's'), s.rise > s.limit ? 'bad' : 'ok'), read('Batas standar I2C', 'I2C limit', si(s.limit, 's')), read('Arus saat LOW', 'Current while LOW', si(5 / num(lab, 'pull', 4700) + 3.3 / num(lab, 'pull', 4700), 'A')), read('Sisi rendah / tinggi', 'Low side / high side', '3.3 V / 5 V')];
  }
  if (lab.view === 'relay') {
    const on = lab.in || hw.relay;
    return [read('Arus kumparan', 'Coil current', on ? si(5 / RELAY.coil, 'A') : '0 A'), read('Arus dari pin', 'Current from the pin', on ? '2.0 mA' : '0 A', 'ok'), read('Ground tersambung', 'Grounds joined', lab.jd ? '0 Ω' : '∞ Ω', lab.jd ? 'warn' : 'ok'), read('Kontak', 'Contact', on ? 'NO' : 'NC')];
  }
  if (lab.view === 'battery') {
    const c = cell(num(lab, 'soc', 60), num(lab, 'drain', 1));
    return [read('Tegangan sel', 'Cell voltage', V(c.volts), c.volts < CELL.dead ? 'bad' : c.volts < CELL.cutoff + 0.3 ? 'warn' : 'ok'), read('Paket 2S', '2S pack', V(c.volts * 2)), read('Panas di dalam sel', 'Heat inside the cell', si(c.watts, 'W'), grade(c.watts, 0.8, 1.6)), read('Berhenti pakai di', 'Stop using at', V(CELL.cutoff))];
  }
  const s = supply(lab);
  return [
    read('Panas 7805', '7805 heat', si(s.lin.heat, 'W'), grade(s.lin.heat, 1, 3)), read('Suhu 7805', '7805 temperature', s.lin.shutdown ? `${LINEAR[7805].shutdown} °C` : C(s.lin.temp), grade(s.lin.temp, 90, LINEAR[7805].shutdown)),
    read('Panas LM2596', 'LM2596 heat', si(s.buck.heat, 'W'), grade(s.buck.heat, 1.5, 3)), read('Efisiensi', 'Efficiency', `${pct(s.lin.eff)} / ${pct(s.buck.eff)}`),
  ];
}
const clampAmps = (5 - 3.3 - 0.6) / 25;

export const power: Figure = {
  id: 'power', board, mcu: 'uno', wiring: { relay: 7 }, need: ['termIn', 'reg'],
  hook: [['D7', 'IN'], ['A0', 'BAT / 2'], ['SDA', 'HV1'], ['SCL', 'HV2'], ['5V', 'HV'], ['GND', 'GND']],
  parts: {
    holder: part(L('Dudukan 18650', '18650 holder'), 'Memegang sel tanpa solder. Jangan pernah menyolder langsung ke baterai lithium, panasnya merusak sel.', 'Holds the cell without solder. Never solder straight onto a lithium cell, the heat damages it.'),
    cell: part(L('Sel 18650', '18650 cell'), 'Penuh 4,2 V, nominal 3,7 V, berhenti di 3,0 V. Di bawah 2,5 V sel rusak dan berbahaya diisi ulang.', '4.2 V full, 3.7 V nominal, stop at 3.0 V. Below 2.5 V the cell is damaged and dangerous to recharge.'),
    reg: part(L('Regulator linear 7805', '7805 linear regulator'), 'Murah dan keluarannya bersih, tetapi seluruh selisih tegangannya menjadi panas', 'Cheap, with a clean output, but every volt it drops turns into heat'),
    sink: part(L('Pendingin', 'Heatsink'), 'Memperluas permukaan pembuang panas. Dengan ini 7805 sanggup membuang hampir tiga kali lebih banyak daya.', 'Spreads the heat over more surface. With it the 7805 can shed nearly three times the power.'),
    buck: part('LM2596', 'Regulator buck yang menyakelar 150 ribu kali per detik dan menyimpan energinya di induktor. Sekitar 80% dayanya sampai ke beban.', 'A buck regulator that switches 150 thousand times per second and stores energy in the inductor. About 80% of the power reaches the load.'),
    ind: part(L('Induktor 33 μH', '33 μH inductor'), 'Meratakan potongan pulsa dari LM2596 menjadi arus yang mulus', 'Smooths the chopped pulses of the LM2596 into steady current'),
    dsw: part(L('Dioda Schottky SS34', 'SS34 Schottky diode'), 'Menjaga arus induktor tetap mengalir saat sakelar LM2596 terbuka', 'Keeps the inductor current flowing while the LM2596 switch is open'),
    trim: part(L('Trimpot tegangan', 'Voltage trimmer'), 'Mengatur keluaran buck. Setel dengan multimeter sebelum menyambung beban.', 'Sets the buck output. Adjust it with a multimeter before connecting a load.'),
    cin: P.bulk, cout: part(L('Kapasitor keluaran', 'Output capacitor'), 'Menahan riak sisa penyakelaran supaya rel 5 V tetap tenang', 'Holds down the switching ripple so the 5 V rail stays quiet'),
    ams: part('AMS1117-3.3', 'Regulator 3,3 V kecil. Butuh masukan minimal sekitar 4,5 V, jadi satu sel lithium tidak cukup.', 'A small 3.3 V regulator. It needs about 4.5 V at its input, so a single lithium cell is not enough.'),
    bss: part(L('MOSFET BSS138 (level shifter)', 'BSS138 MOSFETs (level shifter)'), 'Menerjemahkan sinyal 3,3 V dan 5 V dalam dua arah. Kebanyakan modul logic level converter memakai MOSFET ini.', 'Translate 3.3 V and 5 V signals in both directions. Most logic level converter modules use this MOSFET.'),
    pull: part(L('Pull-up level shifter', 'Level shifter pull-ups'), 'Menarik kedua sisi ke tegangannya masing-masing. Nilai yang lebih kecil membuat sinyalnya naik lebih cepat.', 'Pull each side up to its own voltage. A smaller value makes the signal rise faster.'),
    lv: part(L('Sisi 3,3 V', '3.3 V side'), 'Tempat ESP32 dan sensor 3,3 V', 'Where the ESP32 and 3.3 V sensors connect'), hv: part(L('Sisi 5 V', '5 V side'), 'Tempat Arduino Uno dan modul 5 V', 'Where the Arduino Uno and 5 V modules connect'),
    relay: P.relay, opto: P.opto, d2: P.flyback, ptc: P.ptc, ledP: P.ledP,
    jd: part(L('Jumper JD-VCC', 'JD-VCC jumper'), 'Selama jumper ini terpasang, kumparan relay berbagi 5 V dengan logika. Kedua sisinya baru benar-benar terisolasi setelah jumpernya dicabut dan kumparan diberi catu sendiri.', 'While this jumper is on, the relay coil shares 5 V with the logic. The two sides are only isolated once you remove it and power the coil separately.'),
    termIn: part(L('Terminal masuk 7 sampai 12 V', 'Input terminal, 7 to 12 V'), 'Masukan dari adaptor atau paket 2S. Periksa polaritas dua kali.', 'Input from an adapter or a 2S pack. Check the polarity twice.'),
    termOut: part(L('Terminal keluar', 'Output terminal'), 'Mengeluarkan 5 V, 3,3 V, dan ground bersama untuk modul lain', 'Supplies 5 V, 3.3 V and the common ground to your other modules'),
  },
  controls: [
    pick('view', L('Percobaan', 'Experiment'), [['regulator', L('Regulator', 'Regulators')], ['divider', L('Pembagi', 'Divider')], ['shifter', 'Level shifter'], ['relay', 'Relay'], ['battery', L('Baterai', 'Battery')]], 'regulator'),
    range('vin', L('Tegangan masuk', 'Input voltage'), 7, 18, 0.5, 'V', 12, ['view', 'regulator']), range('amps', L('Arus beban', 'Load current'), 0.05, 1.5, 0.05, 'A', 0.5, ['view', 'regulator']), toggle('sink', L('Pendingin terpasang', 'Heatsink fitted'), true, ['view', 'regulator']),
    range('vs', L('Tegangan sumber', 'Source voltage'), 1, 15, 0.1, 'V', 9, ['view', 'divider']), range('ra', L('R atas', 'Top resistor'), 1, 100, 1, 'kΩ', 20, ['view', 'divider']), range('rb', L('R bawah', 'Bottom resistor'), 1, 100, 1, 'kΩ', 10, ['view', 'divider']), pick('rl', L('Beban', 'Load'), [[0, L('Tanpa', 'None')], [100, '100 kΩ'], [10, '10 kΩ'], [1, '1 kΩ']], 0, ['view', 'divider']),
    pick('pull', L('Resistor pull-up', 'Pull-up resistor'), [[10000, '10 kΩ'], [4700, '4.7 kΩ'], [2200, '2.2 kΩ'], [1000, '1 kΩ']], 10000, ['view', 'shifter']), pick('hz', L('Kecepatan I2C', 'I2C speed'), [[100000, '100 kHz'], [400000, '400 kHz']], 100000, ['view', 'shifter']),
    toggle('in', L('Sinyal masuk aktif', 'Input active'), false, ['view', 'relay']), toggle('jd', L('Jumper JD-VCC terpasang', 'JD-VCC jumper fitted'), true, ['view', 'relay']),
    range('soc', L('Isi baterai', 'State of charge'), 0, 100, 1, '%', 60, ['view', 'battery']), range('drain', L('Arus yang ditarik', 'Current drawn'), 0, 6, 0.1, 'A', 1, ['view', 'battery']),
  ],
  sim: (c) => {
    const { lab, hw } = c;
    const s = supply(lab);
    const coil = Boolean(lab.in) || hw.relay;
    const bat = cell(num(lab, 'soc', 60), num(lab, 'drain', 1));
    return {
      read: reads(c),
      heat: { reg: Math.min(s.lin.temp, LINEAR[7805].shutdown), sink: lab.sink ? Math.min(s.lin.temp, 150) * 0.85 : AMBIENT, buck: s.buck.temp, ind: AMBIENT + (s.buck.temp - AMBIENT) * 0.6, dsw: AMBIENT + (s.buck.temp - AMBIENT) * 0.7, relay: coil ? settle(5 * (5 / RELAY.coil), 60) : AMBIENT, cell: settle(bat.watts, 20), ams: 38 },
      glow: { ledP: { hex: LED.green.hex, level: 0.8 } },
      tag: { termIn: V(s.vin, 1), reg: s.lin.shutdown ? 'OFF' : C(s.lin.temp), buck: C(s.buck.temp), cell: V(bat.volts), relay: coil ? 'NO' : 'NC', termOut: s.lin.shutdown ? '0 V' : '5.00 V' },
      inputs: { v14: bat.volts },
      relay: coil,
    };
  },
  notes: [
    note('Linear atau buck?', 'Linear or buck?', 'Regulator linear membuang selisih tegangannya sebagai panas, jadi 12 V ke 5 V pada 1 A berarti 7 W terbuang. Regulator buck menyakelar dan menyimpan energi, sehingga yang hilang hanya sekitar 1,3 W. Untuk arus kecil, regulator linear sudah cukup.', 'A linear regulator sheds the voltage difference as heat, so going from 12 V to 5 V at 1 A wastes 7 W. A buck switches and stores energy, and loses only about 1.3 W. For small currents a linear one is good enough.', 'P = (Vin − Vout) × I'),
    note('Kapan pembagi tegangan cukup', 'When a divider is enough', 'Dua resistor sudah cukup untuk membaca tegangan tinggi dengan ADC. Namun tegangannya turun begitu ada beban, jadi jangan pernah menyalakan modul dari pembagi tegangan.', 'Two resistors are enough to read a higher voltage with an ADC. The voltage sags as soon as there is a load, so never power a module from a divider.', 'Vout = Vin × R2 / (R1 + R2)'),
    note('Keselamatan baterai lithium', 'Lithium battery safety', 'Isi selalu dengan charger khusus lithium dan tunggui sampai selesai. Berhenti memakainya di 3,0 V per sel, dan jaga supaya kedua kutubnya tidak bersentuhan. Sel yang sudah menggembung jangan dipakai lagi.', 'Always use a lithium charger and stay with it until it is done. Stop using a cell at 3.0 V, and keep its two terminals from touching. Do not use a cell that has swollen.'),
    note('Kenapa ground harus disatukan', 'Why grounds must be joined', 'Tegangan selalu diukur terhadap suatu titik. Dua papan tanpa ground bersama punya 0 V yang berbeda, jadi sinyal dari papan yang satu tidak terbaca benar di papan lainnya.', 'Voltage is always measured against some point. Two boards without a shared ground have a different 0 V, so one cannot read the signals of the other correctly.'),
  ],
  sketches: [
    { id: 'battery', name: L('Penjaga baterai', 'Battery guard'), code: sk(`
// «Relay diputus kalau sel di bawah 3,3 V|Opens the relay when the cell drops below 3.3 V»
const float LIMIT = 3.3;

void setup() {
  Serial.begin(9600);
  relay.on();
}

void loop() {
  float cell = analogRead(A0) * 5.0 / 1023.0;
  Serial.print("cell:");
  Serial.println(cell);

  if (cell < LIMIT) {
    relay.off();
    Serial.println("«baterai lemah, beban diputus|battery low, load disconnected»");
  } else {
    relay.on();
  }
  delay(500);
}`) },
    { id: 'click', name: L('Ketuk relay', 'Relay click'), code: sk(`
// «D7 menggerakkan relay lewat optokopler|D7 drives the relay through the optocoupler»
const int IN = 7;

void setup() {
  pinMode(IN, OUTPUT);
}

void loop() {
  digitalWrite(IN, HIGH);
  delay(800);
  digitalWrite(IN, LOW);
  delay(800);
}`) },
  ],
  faults: [
    {
      id: 'fiveIntoThree', part: 'lv', fx: 'smoke', set: { view: 'shifter' }, temp: () => 130,
      name: L('5 V masuk ke pin 3,3 V', '5 V into a 3.3 V pin'), act: L('Sambungkan keluaran Uno langsung ke pin ESP32, melewati level shifter', 'Wire an Uno output straight to an ESP32 pin, bypassing the level shifter'),
      cause: L('Setiap pin punya dioda pelindung ke rel 3,3 V, yang dibuat untuk percikan statis sesaat. Tegangan 5 V memaksa dioda itu menghantar terus-menerus sampai pinnya rusak, dan kadang seluruh chip ikut terkunci.', 'Every pin has a protection diode to the 3.3 V rail, made for brief static sparks. 5 V forces that diode to conduct all the time until the pin fails, and sometimes the whole chip latches up.'),
      fix: L('Lewatkan sinyal melalui BSS138 atau pembagi tegangan 1 kΩ dan 2 kΩ', 'Send the signal through the BSS138, or a 1 kΩ and 2 kΩ divider'),
      evidence: () => [read('Tegangan di pin', 'Voltage on the pin', '5.00 V', 'bad'), read('Batas mutlak ESP32-S3', 'ESP32-S3 absolute limit', V(MCU.esp32.pinAbsVolts, 1)), read('Arus dioda pelindung', 'Protection diode current', si(clampAmps, 'A'), 'bad'), read('Lewat pembagi 1k + 2k', 'Through a 1k + 2k divider', V(divider(5, 1000, 2000)), 'ok')],
    },
    {
      id: 'thermal', part: 'reg', fx: 'heat', set: { view: 'regulator', vin: 12, amps: 1, sink: false }, stops: 'power', temp: () => LINEAR[7805].shutdown,
      name: L('7805 mati karena panas', 'Linear regulator thermal shutdown'), act: L('Tarik 1 A dari 12 V lewat 7805 tanpa pendingin', 'Pull 1 A from 12 V through the 7805 with no heatsink'),
      cause: L('Tujuh watt harus keluar dari badan sekecil kuku. Suhunya menuju ratusan derajat, jadi pelindung termal memutus keluaran di sekitar 150 °C, dingin sebentar, lalu menyala lagi. Robotmu mati dan hidup berulang.', 'Seven watts have to leave a body the size of a fingernail. It heads for hundreds of degrees, so its protection cuts the output at about 150 °C, cools briefly and starts again. Your robot keeps rebooting.'),
      fix: L('Pakai LM2596 untuk arus sebesar ini, atau turunkan tegangan masuk ke 7 V dan pasang pendingin', 'Use the LM2596 at this current, or lower the input to 7 V and fit the heatsink'),
      evidence: () => { const l = linear(7805, 12, 1), b = buck(12, 5, 1); return [read('Panas 7805', '7805 heat', si(l.heat, 'W'), 'bad'), read('Suhu tanpa proteksi', 'Temperature without protection', C(l.temp), 'bad'), read('Mati otomatis di', 'Shuts down at', C(LINEAR[7805].shutdown)), read('Panas LM2596', 'LM2596 heat', si(b.heat, 'W'), 'ok')]; },
    },
    {
      id: 'noGround', part: 'termOut', fx: 'glitch', set: { view: 'relay' },
      name: L('Ground tidak disatukan', 'Missing common ground'), act: L('Sambungkan kabel sinyal antara dua papan, tetapi lupakan kabel GND', 'Run the signal wire between two boards but forget the GND wire'),
      cause: L('Arus sinyal tidak punya jalan pulang. Papan penerima membaca angka acak karena 0 V miliknya mengambang terhadap 0 V pengirim, jadi relay bisa berdetak sendiri dan sensor terlihat rusak.', 'The signal current has no return path. The receiver reads random values because its 0 V floats against the 0 V of the sender, so relays may chatter and sensors look broken.'),
      fix: L('Sambungkan GND semua papan dan catu daya di satu titik sebelum menyambung sinyal apa pun', 'Join the GND of every board and supply at one point before connecting any signal'),
      evidence: () => [read('Hambatan GND ke GND', 'GND to GND resistance', '∞ Ω', 'bad'), read('Arus sinyal', 'Signal current', '0 A', 'bad'), read('Level yang terbaca', 'Level received', '0 / 1 / 0 / 1', 'warn'), read('Setelah GND disambung', 'With GND joined', '0 Ω', 'ok')],
    },
  ],
};
