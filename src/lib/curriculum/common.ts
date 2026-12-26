import { both, L, type L10n } from '../i18n/types';
import type { Control, Lab, Note, PartInfo, Reading, State } from './types';
import type { LabValue } from '../storage/workspace';

export const part = (name: L10n | string, id: string, en: string): PartInfo => ({ name: typeof name === 'string' ? both(name) : name, text: L(id, en) });
export const note = (idTitle: string, enTitle: string, id: string, en: string, math?: string): Note => ({ title: L(idTitle, enTitle), body: L(id, en), ...(math ? { math } : {}) });
export const read = (id: string, en: string, value: string | L10n, state?: State): Reading => ({ label: L(id, en), value, ...(state ? { state } : {}) });
export const num = (lab: Lab, k: string, d = 0) => { const v = Number(lab[k]); return Number.isFinite(v) ? v : d; };

type When = readonly [string, LabValue];
export const range = (id: string, label: L10n, min: number, max: number, step: number, unit: string, init: number, when?: When): Control => ({ id, label, kind: 'range', min, max, step, unit, init, ...(when ? { when } : {}) });
export const amount = (id: string, label: L10n, min: number, max: number, unit: string, init: number, common: readonly number[], log = false): Control => ({ id, label, kind: 'num', min, max, unit, init, common, log });
export const pick = (id: string, label: L10n, options: readonly (readonly [string | number, L10n | string])[], init: string | number, when?: When): Control =>
  ({ id, label, kind: 'pick', options: options.map(([v, l]) => ({ v, label: typeof l === 'string' ? both(l) : l })), init, ...(when ? { when } : {}) });
export const toggle = (id: string, label: L10n, init: boolean, when?: When): Control => ({ id, label, kind: 'toggle', init, ...(when ? { when } : {}) });
export const own = (id: string, label: L10n, init: LabValue): Control => ({ id, label, kind: 'own', init });

/** Sketch source with `«Indonesian|English»` slots in its comments and strings. */
export const sk = (src: string): L10n => {
  const side = (i: 0 | 1) => src.trim().replace(/«([^|»]*)\|([^»]*)»/g, (_, a: string, b: string) => (i ? b : a)) + '\n';
  return { id: side(0), en: side(1) };
};

/** Parts that turn up on several boards. */
export const P = {
  usb: part('USB-C', 'Membawa masuk 5 V dan data. Bodi logamnya disolder ke ground supaya steker yang tersenggol tidak mencabut jalur tembaga.', 'Brings in 5 V and data. Its metal shell is soldered to ground so a knocked plug does not tear the copper.'),
  rcc: part(L('Resistor CC 5,1 kΩ', 'CC resistors, 5.1 kΩ'), 'Menandai ke charger USB-C bahwa papan ini butuh 5 V. Tanpa kedua resistor ini, kabel USB-C ke USB-C tidak mengeluarkan tegangan sama sekali.', 'Signal to a USB-C charger that this board needs 5 V. Without them a cable with USB-C on both ends delivers no voltage at all.'),
  ptc: part(L('Sekering pulih otomatis', 'Resettable fuse'), 'Memanas saat ada hubung singkat sehingga arusnya dibatasi, lalu pulih setelah dingin. Port USB laptopmu ikut terlindungi.', 'Heats up during a short, which limits the current, then recovers as it cools. It protects the USB port of your laptop as well.'),
  ledP: part(L('LED daya', 'Power LED'), 'Menyala selama rel 5 V hidup. Kalau padam, periksa kabel dan sekering sebelum menyalahkan kode.', 'Lit while the 5 V rail is alive. If it is dark, check the cable and the fuse before blaming the code.'),
  rp: part(L('Resistor LED', 'LED resistor'), 'Membatasi arus LED indikator ke beberapa miliampere, sudah cukup terang dan hemat daya', 'Holds the indicator LED to a few milliamps, which is bright enough and saves power'),
  c100: part(L('Kapasitor decoupling 100 nF', 'Decoupling capacitor, 100 nF'), 'Menyuplai lonjakan arus sesaat tepat di samping chip. Tanpa kapasitor ini tegangannya bergetar setiap kali transistor di dalam chip berpindah, dan chip bisa reset tiba-tiba.', 'Feeds short current spikes from right beside the chip. Without it the supply wobbles each time the chip switches, and the chip can reset at random.'),
  bulk: part(L('Kapasitor bulk', 'Bulk capacitor'), 'Cadangan muatan untuk beban besar. Saat motor atau relay mulai menarik arus, kapasitor ini menahan tegangan supaya tidak anjlok.', 'A reserve of charge for heavy loads. When a motor or relay starts to pull, it keeps the voltage from collapsing.'),
  pullI2c: part(L('Resistor pull-up I2C 4,7 kΩ', 'I2C pull-ups, 4.7 kΩ'), 'Chip hanya bisa menarik jalur I2C turun, lalu kedua resistor ini menariknya naik lagi. Tanpa keduanya, jalurnya tetap rendah dan tidak ada data yang lewat.', 'Chips can only pull an I2C line down, and these resistors bring it back up. Without them the line stays low and no data gets through.'),
  relay: part(L('Relay 5 V', '5 V relay'), 'Sakelar mekanis yang digerakkan magnet. Kumparannya menarik sekitar 70 mA, terlalu besar untuk pin mikrokontroler.', 'A mechanical switch moved by a magnet. Its coil needs about 70 mA, too much for a microcontroller pin.'),
  opto: part(L('Optokopler PC817', 'PC817 optocoupler'), 'Meneruskan sinyal lewat cahaya, jadi gangguan dari sisi relay tidak punya jalan balik ke chip', 'Passes the signal as light, so noise from the relay side has no path back to the chip'),
  flyback: part(L('Dioda flyback', 'Flyback diode'), 'Menyediakan jalan bagi arus kumparan saat sakelarnya dibuka. Tanpa dioda ini, tegangannya melonjak sampai transistornya jebol.', 'Gives the coil current a path when the switch opens. Without it the voltage climbs until the transistor breaks down.'),
  npn: part(L('Transistor NPN 2N2222', '2N2222 NPN transistor'), 'Arus kecil di basis membuka arus besar di kolektor, seperti keran. Selalu beri resistor di basisnya.', 'A small base current opens a large collector current, like a tap. Always give its base a resistor.'),
  led: part('LED', 'Menyala saat arus mengalir dari anoda (kaki panjang) ke katoda. Selalu butuh pembatas arus.', 'Lights when current flows from the anode (long leg) to the cathode. It always needs a current limit.'),
  btn: part(L('Tombol tekan', 'Push button'), 'Menghubungkan dua titik selama ditekan. Kontaknya memantul beberapa milidetik, jadi kode yang baik menunggu sebentar.', 'Joins two points while pressed. Its contacts bounce for a few milliseconds, so good code waits a moment.'),
} as const;

export const V = (v: number, d = 2) => `${v.toFixed(d)} V`;
export const C = (t: number) => `${Math.round(t)} °C`;
export const pct = (v: number) => `${Math.round(v * 100)}%`;
/** Red above the limit, amber above the comfortable value. */
export const grade = (v: number, warn: number, bad: number): State => (v > bad ? 'bad' : v > warn ? 'warn' : 'ok');
