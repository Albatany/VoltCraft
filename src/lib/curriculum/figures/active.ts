import { L } from '../../i18n/types';
import { fix, si } from '../../format';
import { settle } from '../../physics/models';
import { solve, type Element } from '../../physics/mnaSolver';
import { AMBIENT, BJT, DIODE, LED, MCU, NMOS, RELAY } from '../../physics/ratings';
import { active as board } from '../boards/active';
import { C, grade, note, num, P, part, pick, range, read, sk, toggle, V } from '../common';
import type { Ctx, Figure, Lab } from '../types';

/** 5 V load switched by each transistor type. `amps` is what the load draws when fully on. */
export function switches(amps: number, rb: number) {
  const load = 5 / amps;
  const ib = (5 - 0.85) / rb;
  const sat = (5 - 0.2) / load;
  const ic = Math.min(sat, ib * BJT.beta);
  const vce = 5 - ic * load;
  const id = 5 / (load + NMOS.rds);
  return {
    ib, bjt: { amps: ic, volts: vce, watts: ic * vce, temp: settle(ic * vce, BJT.rth), full: ic >= sat * 0.999 },
    mos: { amps: id, volts: id * NMOS.rds, watts: id * id * NMOS.rds, temp: settle(id * id * NMOS.rds, NMOS.rth) },
  };
}
export function diodeTest(volts: number) {
  const parts: Element[] = [
    { id: 'V', type: 'V', p: 'a', n: '0', volts }, { id: 'D', type: 'D', a: 'a', k: 'b', model: DIODE['1N4007'].model }, { id: 'R', type: 'R', a: 'b', b: '0', ohms: 220 },
  ];
  const s = solve(parts);
  return { amps: s.i.R, vd: s.v.a - s.v.b };
}
const COIL = 5 / RELAY.coil;
export const spike = (mH: number) => ({ amps: COIL, joules: 0.5 * (mH / 1000) * COIL ** 2, open: NMOS.volts, held: 5 + 0.8 });
const farads = (lab: Lab) => num(lab, 'uf', 100) * 1e-6;
export const tau = (lab: Lab) => num(lab, 'rc', 10000) * farads(lab);

const reads = ({ lab }: Ctx) => {
  if (lab.view === 'rc') {
    const t = tau(lab);
    return [read('Konstanta waktu RC', 'RC time constant', si(t, 's')), read('Terisi 63%', '63% charged after', si(t, 's')), read('Terisi 99%', '99% charged after', si(t * 4.6, 's')), read('Muatan penuh di 5 V', 'Full charge at 5 V', si(farads(lab) * 5, 'C'))];
  }
  if (lab.view === 'switch') {
    const s = switches(num(lab, 'amps', 0.5), num(lab, 'rb', 1000));
    return [
      read('Arus basis 2N2222', '2N2222 base current', si(s.ib, 'A'), grade(s.ib, MCU.uno.pinDesign, MCU.uno.pinMax)), read('Sisa tegangan 2N2222', '2N2222 leftover voltage', V(s.bjt.volts), s.bjt.full ? 'ok' : 'bad'),
      read('Panas 2N2222', '2N2222 heat', `${si(s.bjt.watts, 'W')}, ${C(s.bjt.temp)}`, grade(s.bjt.temp, 90, 150)), read('Panas IRLZ44N', 'IRLZ44N heat', `${si(s.mos.watts, 'W')}, ${C(s.mos.temp)}`, grade(s.mos.temp, 90, 150)),
    ];
  }
  if (lab.view === 'flyback') {
    const s = spike(num(lab, 'mh', 100));
    return [read('Arus kumparan', 'Coil current', si(s.amps, 'A')), read('Energi tersimpan', 'Stored energy', si(s.joules, 'J')), read('Puncak di drain', 'Peak at the drain', V(lab.fly ? s.held : s.open, 1), lab.fly ? 'ok' : 'bad'), read('Batas IRLZ44N', 'IRLZ44N limit', V(NMOS.volts, 0))];
  }
  const d = diodeTest(num(lab, 'vd', 5));
  const on = d.amps > 1e-4;
  return [read('Arus', 'Current', si(Math.abs(d.amps) < 1e-7 ? 0 : d.amps, 'A')), read('Tegangan di dioda', 'Voltage on the diode', V(d.vd)), read('Keadaan', 'State', on ? '→|→' : '→|', on ? 'ok' : 'warn')];
};

export const active: Figure = {
  id: 'active', board, mcu: 'uno', wiring: { relay: 9 }, need: ['usb', 'ptc'],
  hook: [['D9', 'D9'], ['D10', 'D10'], ['A0', 'A0'], ['A1', 'A1'], ['5V', '5V'], ['GND', 'GND']],
  parts: {
    usb: P.usb, ptc: P.ptc, ledP: P.ledP, c104: P.c100, btn: P.btn, q1: P.npn, d2: P.flyback, coil: P.relay,
    d1: part(L('Dioda 1N4007', '1N4007 diode'), 'Katup satu arah. Meneruskan arus setelah sekitar 0,7 V dan menahan sampai 1000 V dari arah sebaliknya.', 'A one-way valve. It conducts past about 0.7 V and holds off up to 1000 V the other way.'),
    r1: part(L('Resistor R1, 220 Ω', 'Resistor R1, 220 Ω'), 'Membatasi arus cabang dioda dan LED', 'Limits the current through the diode and LED branch'), led1: P.led,
    c1: part(L('Kapasitor elektrolit C1', 'Electrolytic capacitor C1'), 'Menyimpan muatan. Garis di badannya menandai kaki negatif, jadi jangan sampai terbalik.', 'Stores charge. The stripe on its body marks the negative leg, so mind the direction.'),
    r2: part(L('Resistor pengisi R2, 1 kΩ', 'Charging resistor R2, 1 kΩ'), 'Mengatur seberapa cepat C1 terisi. Nilai yang lebih besar membuatnya lebih lambat.', 'Sets how fast C1 fills. A larger value makes it slower.'),
    rb: part(L('Resistor basis, 1 kΩ', 'Base resistor, 1 kΩ'), 'Basis transistor berperilaku seperti dioda. Tanpa resistor ini, pin mikrokontroler dibebani langsung.', 'A transistor base behaves like a diode. Without this resistor it loads the microcontroller pin directly.'),
    q2: part('MOSFET IRLZ44N', 'Sakelar yang dikendalikan tegangan. Huruf L berarti cukup 5 V di gate untuk terbuka penuh, dengan hambatan hanya sekitar 25 mΩ.', 'A switch controlled by voltage. The L means 5 V on the gate opens it fully, leaving only about 25 mΩ.'),
    rg: part(L('Resistor gate, 10 kΩ', 'Gate resistor, 10 kΩ'), 'Menahan gate di 0 V saat pin belum diatur, supaya motor tidak menyala sendiri ketika papan baru hidup', 'Holds the gate at 0 V until the pin is set, so the motor does not start by itself at power-up'),
    hdr: part(L('Header ke Arduino', 'Header to the Arduino'), 'D9 ke basis Q1, D10 ke gate Q2, A0 dan A1 untuk mengukur', 'D9 to the base of Q1, D10 to the gate of Q2, A0 and A1 for measuring'),
    term: part(L('Terminal beban', 'Load terminal'), 'Tempat menyambung motor atau pompa kecil', 'Where a small motor or pump connects'),
  },
  controls: [
    pick('view', L('Percobaan', 'Experiment'), [['diode', L('Dioda', 'Diode')], ['rc', L('Kapasitor', 'Capacitor')], ['switch', 'BJT vs MOSFET'], ['flyback', 'Flyback']], 'diode'),
    range('vd', L('Tegangan uji', 'Test voltage'), -10, 10, 0.1, 'V', 5, ['view', 'diode']),
    pick('rc', L('Resistor', 'Resistor'), [[1000, '1 kΩ'], [10000, '10 kΩ'], [47000, '47 kΩ']], 10000, ['view', 'rc']),
    pick('uf', L('Kapasitor', 'Capacitor'), [[10, '10 μF'], [100, '100 μF'], [470, '470 μF']], 100, ['view', 'rc']),
    range('amps', L('Arus beban', 'Load current'), 0.05, 2, 0.05, 'A', 0.5, ['view', 'switch']),
    pick('rb', L('Resistor basis', 'Base resistor'), [[220, '220 Ω'], [1000, '1 kΩ'], [10000, '10 kΩ']], 1000, ['view', 'switch']),
    range('mh', L('Induktansi kumparan', 'Coil inductance'), 20, 500, 10, 'mH', 100, ['view', 'flyback']),
    toggle('fly', L('Dioda flyback terpasang', 'Flyback diode fitted'), true, ['view', 'flyback']),
  ],
  sim: (c) => {
    const { lab, hw } = c;
    const s = switches(num(lab, 'amps', 0.5), num(lab, 'rb', 1000));
    const d = diodeTest(num(lab, 'vd', 5));
    const test = lab.view === 'switch';
    const coil = Boolean(hw.pins[9]?.v) || hw.relay;
    const gate = hw.pins[10]?.v ?? 0;
    return {
      read: reads(c),
      heat: { q1: test ? s.bjt.temp : coil ? settle(COIL * 0.2, BJT.rth) : AMBIENT, q2: test ? s.mos.temp : AMBIENT, r1: settle(d.amps ** 2 * 220, 340), d1: settle(Math.max(0, d.amps * d.vd), DIODE['1N4007'].rth), coil: coil ? settle(5 * COIL, 60) : AMBIENT },
      glow: { ledP: { hex: LED.green.hex, level: 0.8 }, led1: { hex: LED.green.hex, level: Math.min(1, Math.max(d.amps, 0) / 0.015) } },
      tag: { d1: V(d.vd), q2: `D10 ${Math.round(gate * 100)}%`, coil: coil ? si(COIL, 'A') : '0 A', c1: lab.view === 'rc' ? si(tau(lab), 's') : '' },
      inputs: { v14: Math.max(0, Math.min(5, num(lab, 'vd', 5) - d.vd)), v15: 5 },
      relay: coil,
    };
  },
  notes: [
    note('BJT atau MOSFET?', 'BJT or MOSFET?', 'BJT dibuka oleh arus: basis harus diberi sekitar sepersepuluh arus beban supaya terbuka penuh. MOSFET dibuka oleh tegangan dan hampir tidak menarik arus gate. Di atas 200 mA, MOSFET logic level hampir selalu lebih cocok.', 'A BJT is opened by current: the base needs about a tenth of the load current to open fully. A MOSFET is opened by voltage and draws almost no gate current. Above 200 mA, a logic level MOSFET is nearly always the better fit.', 'Ib ≈ Ic / 10'),
    note('Kapasitor dan waktu', 'Capacitors and time', 'Setelah satu konstanta waktu kapasitor terisi 63%, dan setelah lima kalinya dianggap penuh. Dengan sifat ini kamu bisa membuat jeda, filter, dan debounce tanpa kode.', 'After one time constant a capacitor is 63% full, and after five it counts as full. You can use this for delays, filters and debouncing without any code.', 'V(t) = Vs × (1 − e^(−t / RC))'),
    note('Saat arus kumparan diputus', 'When a coil is switched off', 'Arus di dalam kumparan tidak bisa berhenti seketika. Begitu sakelarnya dibuka, tegangan kumparan naik sendiri sampai arusnya menemukan jalan, dan dioda flyback menyediakan jalan itu.', 'Current in a coil cannot stop at once. When the switch opens, the coil raises its own voltage until the current finds a way through, and the flyback diode gives it one.', 'V = L × di / dt'),
  ],
  sketches: [
    { id: 'relay', name: L('Relay dan MOSFET', 'Relay and MOSFET'), code: sk(`
// «D9 menggerakkan relay lewat Q1, D10 mengatur MOSFET Q2|D9 drives the relay through Q1, D10 controls MOSFET Q2»
const int COIL = 9;
const int GATE = 10;

void setup() {
  pinMode(COIL, OUTPUT);
  pinMode(GATE, OUTPUT);
  Serial.begin(9600);
}

void loop() {
  digitalWrite(COIL, HIGH);
  analogWrite(GATE, 200);
  Serial.println("«relay menarik, motor 78%|relay closed, motor 78%»");
  delay(1000);

  digitalWrite(COIL, LOW);
  analogWrite(GATE, 60);
  Serial.println("«relay lepas, motor 24%|relay open, motor 24%»");
  delay(1000);
}`) },
    { id: 'diode', name: L('Ukur jatuh tegangan dioda', 'Measure the diode drop'), code: sk(`
// «A0 membaca sisi keluar dioda. Geser tegangan uji di lab.|A0 reads the far side of the diode. Move the test voltage in the lab.»
void setup() {
  Serial.begin(9600);
}

void loop() {
  float out = analogRead(A0) * 5.0 / 1023.0;
  Serial.print("out:");
  Serial.println(out);
  delay(150);
}`) },
  ],
  faults: [
    {
      id: 'noFlyback', part: 'q2', fx: 'spark', stops: 'sketch', set: { view: 'flyback', fly: false }, temp: () => 140,
      name: L('Dioda flyback hilang', 'Missing flyback diode'), act: L('Lepas D2, lalu matikan relay', 'Remove D2, then switch the relay off'),
      cause: L('Energi di kumparan tidak punya jalan untuk mengalir, sehingga tegangan di drain naik sampai MOSFET jebol di sekitar 55 V dan arusnya lewat paksa. Sekali dua kali mungkin masih bertahan, tetapi setiap pemutusan membuatnya makin lemah. Lonjakannya juga mengganggu sensor di sekitarnya.', 'The energy in the coil has nowhere to go, so the drain voltage climbs until the MOSFET breaks down at about 55 V and the current is forced through it. It may survive once or twice, but every switch-off weakens it. The spike also disturbs nearby sensors.'),
      fix: L('Pasang 1N4007 sejajar kumparan dengan katoda (garis) ke arah positif', 'Fit a 1N4007 across the coil with its cathode (stripe) toward positive'),
      evidence: (lab) => { const s = spike(num(lab, 'mh', 100)); return [read('Puncak tanpa dioda', 'Peak without the diode', V(s.open, 0), 'bad'), read('Puncak dengan dioda', 'Peak with the diode', V(s.held, 1), 'ok'), read('Arus yang diputus', 'Current interrupted', si(s.amps, 'A')), read('Energi per pemutusan', 'Energy per switch-off', si(s.joules, 'J'))]; },
    },
    {
      id: 'noBase', part: 'q1', fx: 'smoke', stops: 'sketch', temp: () => 175,
      name: L('Tanpa resistor basis', 'Missing base resistor'), act: L('Sambungkan D9 langsung ke basis Q1', 'Wire D9 straight to the base of Q1'),
      cause: L('Dilihat dari pin, basis ke emitor hanyalah dioda ke ground, jadi arusnya tinggal dibatasi oleh hambatan pin itu sendiri, sekitar 25 Ω. Pin dan transistornya sama-sama kelebihan arus.', 'Seen from the pin, base to emitter is just a diode to ground. Only the pin itself, about 25 Ω, limits the current. The pin and the transistor are both overloaded.'),
      fix: L('Pasang 1 kΩ di antara pin dan basis. Arusnya turun ke sekitar 4 mA dan tetap cukup untuk relay.', 'Put 1 kΩ between the pin and the base. The current falls to about 4 mA, still plenty for the relay.'),
      evidence: () => { const i = (5 - 0.85) / MCU.uno.pinOhms; return [read('Arus dari D9', 'Current from D9', si(i, 'A'), 'bad'), read('Batas mutlak pin', 'Pin absolute limit', si(MCU.uno.pinMax, 'A')), read('Dengan 1 kΩ', 'With 1 kΩ', si((5 - 0.85) / 1025, 'A'), 'ok'), read('Kelipatan batas', 'Times the limit', `${fix(i / MCU.uno.pinMax)}×`, 'bad')]; },
    },
    {
      id: 'reversedCap', part: 'c1', fx: 'smoke', stops: 'power', set: { view: 'rc' }, temp: () => 120,
      name: L('Elektrolit terbalik', 'Reversed electrolytic'), act: L('Pasang C1 dengan garis negatif ke arah 5 V', 'Fit C1 with its negative stripe toward 5 V'),
      cause: L('Isolator di dalam elektrolit adalah lapisan oksida tipis yang hanya bertahan pada satu arah tegangan. Kalau terbalik, lapisan itu larut dan arus bocornya membesar. Cairannya lalu mendidih dan tutup atasnya pecah.', 'The insulator in an electrolytic is a thin oxide layer that only survives one polarity. Fitted backwards, the layer dissolves, leakage grows, the fluid boils and the vent on top bursts.'),
      fix: L('Garis pada badan selalu ke ground. Kalau arah tegangan bisa berbalik, pakai kapasitor keramik atau bipolar.', 'The stripe always goes to ground. If the voltage can reverse, use a ceramic or a bipolar capacitor.'),
      evidence: () => [read('Tegangan di C1', 'Voltage on C1', '−5.00 V', 'bad'), read('Batas balik umum', 'Typical reverse limit', '1 V'), read('Rating searah', 'Forward rating', '16 V', 'ok')],
    },
  ],
};
