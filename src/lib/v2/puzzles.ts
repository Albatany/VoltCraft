import { L, type L10n, type Lang } from '../i18n/types';
import { fix } from '../format';
import { GRID, net, railHoles, stack } from '../sandbox/board';
import { defaults, ends, KIND } from '../sandbox/catalog';
import { Circuit } from '../sandbox/circuit';
import { wireUp } from '../sandbox/hooks';
import { desk } from '../sandbox/recipes';
import { make } from '../sandbox/starters';
import { settled, spare, type Bench } from '../sandbox/table';
import { Trace } from '../sandbox/trace';
import type { LabValue, SandboxPart } from '../storage/workspace';
import { bootLoops } from './bootloop';

/** What a puzzle is judged by: the circuit as it runs right now. */
export interface Watch {
  c: Circuit;
  /** The sketch runs. */
  running: boolean;
  /** Seconds since the last look. */
  dt: number;
  /** Notes a puzzle keeps while the power is on. They are gone after every stop. */
  m: Record<string, number>;
}
/** Whether it works, and what a meter on the spot that matters would show. */
export interface Seen { ok: boolean; now: L10n }
export type Aid = 'meter' | 'thermal' | 'code' | 'serial' | 'wires';
export interface Puzzle {
  id: string;
  level: 1 | 2 | 3;
  name: L10n;
  /** What the owner of the circuit says about it. */
  story: L10n;
  goal: L10n;
  /** From a nudge to the answer. */
  hints: readonly [L10n, L10n, L10n];
  /** What to remember from it. */
  why: L10n;
  badge: L10n;
  aids: readonly Aid[];
  bench: () => Bench;
  /** Left out when the circuit has nothing to program. */
  code?: (lang: Lang) => string;
  /** The answer, applied to the broken circuit and its sketch. */
  mend: (b: Bench) => Bench;
  cure?: (code: string) => string;
  /** Seconds it has to keep working. */
  hold: number;
  look: (w: Watch) => Seen;
}

// Building ------------------------------------------------------------------
type Put = string | readonly [kind: string, v: Record<string, LabValue>];
const built = new Map<string, Bench>();
/** A healthy circuit, wired by the same hands as "Wire it up for me". Worked out once. */
function stand(key: string, mcu: string, list: readonly Put[], cols: number = GRID.cols): Bench {
  const had = built.get(key);
  if (had) return had;
  let b: Bench = { parts: [], boards: [spare({ parts: [], boards: [] }, cols)!], soldered: false };
  const put = (kind: string, v: Record<string, LabValue> = {}) => { const to = settled(kind, { ...defaults(KIND[kind]), ...v }, b)!; b = { ...b, boards: to.boards, parts: [...b.parts, to.part] }; return to.part.id; };
  put(mcu);
  for (const x of list) { const id = typeof x === 'string' ? put(x) : put(x[0], x[1]), w = wireUp(id, b); if (typeof w !== 'string') b = { ...b, parts: w.parts, boards: w.boards }; }
  built.set(key, b);
  return b;
}
const DESK = desk(GRID.cols), [RED, BLK, YEL, BLU] = ['red', 'black', 'yellow', 'blue'];
const wire = (at: string, color: string): [string, string, Record<string, LabValue>] => ['wire', at, { color }];
const fresh = (b: Bench) => { let n = 1; while (b.parts.some((p) => p.id === `wire${n}`)) n++; return `wire${n}`; };
const add = (b: Bench, kind: string, at: string, v: Record<string, LabValue> = {}): Bench => { let n = 1; while (b.parts.some((p) => p.id === `${kind}${n}`)) n++; return { ...b, parts: [...b.parts, { id: kind === 'wire' ? fresh(b) : `${kind}${n}`, kind, at: at.split(' '), v: { ...defaults(KIND[kind]), ...v } }] }; };
const link = (b: Bench, at: string, color: string) => add(b, 'wire', at, { color });
/** Takes away the wires between two points, named by the metal they end on. */
const cut = (b: Bench, a: string, z: string): Bench => ({ ...b, parts: b.parts.filter((p) => p.kind !== 'wire' || ![[a, z], [z, a]].some(([x, y]) => net(p.at[0]) === net(x) && net(p.at[1]) === net(y))) });
const change = (b: Bench, kind: string, f: (p: SandboxPart) => SandboxPart): Bench => ({ ...b, parts: b.parts.map((p) => (p.kind === kind ? f(p) : p)) });
const set = (b: Bench, kind: string, v: Record<string, LabValue>) => change(b, kind, (p) => ({ ...p, v: { ...p.v, ...v } }));
/** Last place on the front rails where both holes are still free. */
const roomOnRail = (b: Bench, cols: number) => { const used = new Set(b.parts.flatMap((p) => p.at)); for (let n = railHoles(cols); n > 1; n--) if (!used.has(`L+${n}`) && !used.has(`L-${n}`)) return n; return 1; };
const JOINTS = ['hip1', 'knee1', 'hip2', 'knee2', 'hip3', 'knee3', 'hip4', 'knee4'];
/** Two breadboards full of servos. The second one takes its 5 V from the first, so one red wire feeds them all. */
function spider(): Bench {
  const b = stand('brownout', 'uno', JOINTS.map(() => 'servo'), 63), n = roomOnRail(b, 63);
  return { ...b, parts: b.parts.map((p) => (p.kind === 'wire' && p.at.some((h) => h.startsWith('2L+')) && p.at.some((h) => h.startsWith('uno1.')) ? { ...p, at: p.at.map((h) => (h.startsWith('uno1.') ? `L+${n}` : h)) } : p)) };
}
const say = (lang: Lang) => (id: string, en: string) => (lang === 'id' ? id : en);

// Looking -------------------------------------------------------------------
const all = (c: Circuit, kind: string) => c.parts.filter((p) => p.kind === kind);
const healthy = (c: Circuit, p: SandboxPart) => !c.state.get(p.id)?.burnt;
/** Numbers with a comma in Indonesian. */
const both = (f: (n: (v: number, d?: number) => string) => string): L10n => ({ id: f((v, d = 1) => fix(v, d).replace('.', ',')), en: f((v, d = 1) => fix(v, d)) });
const OFF = L('belum dinyalakan', 'not switched on yet'), STILL = L('kodenya belum jalan', 'the code is not running yet');

export const PUZZLES: readonly Puzzle[] = [
  {
    id: 'band', level: 1,
    name: L('LED yang selalu gosong', 'The LED that always burns'),
    story: L('LED lampu daya ini sudah tiga kali diganti, dan tiga kali juga gosong. Pemiliknya yakin resistornya sudah benar.', 'The LED of this power light was replaced three times, and it burnt out three times. Its owner is sure that the resistor is right.'),
    goal: L('LED menyala dengan arus 5 sampai 20 mA', 'The LED lights with a current of 5 to 20 mA'),
    hints: [
      L('Ada satu komponen yang tugasnya menahan arus. Ketuk resistornya dan baca nilainya.', 'One part is there to hold the current back. Tap the resistor and read its value.'),
      L('Gelang merah, merah, emas berarti 2,2 Ω. Padahal (5 V dikurangi 2 V) dibagi 15 mA hasilnya 200 Ω.', 'Red, red and gold bands mean 2.2 Ω. But 5 V minus 2 V, divided by 15 mA, makes 200 Ω.'),
      L('Ubah resistornya jadi 220 Ω, lalu ganti LED yang gosong dengan yang baru', 'Change the resistor to 220 Ω, then swap the burnt LED for a new one'),
    ],
    why: L('Merah merah emas itu 2,2 Ω, sedangkan 220 Ω gelangnya merah merah cokelat. Emas dan cokelat gampang tertukar di bawah lampu kuning, padahal nilainya beda seratus kali. Kebiasaan yang aman adalah mengukur resistor dengan multimeter dulu sebelum dipasang.', 'Red, red, gold is 2.2 Ω, and 220 Ω has red, red, brown. Gold and brown are easy to mix up under a yellow lamp, yet the values are a hundred times apart. A safe habit is to measure a resistor with the multimeter before it goes in.'),
    badge: L('Pembaca gelang', 'Band reader'), aids: ['meter', 'thermal'],
    bench: () => ({ parts: make([['uno', '', {}, DESK.uno], wire('uno1.5V L+13', RED), wire('uno1.GND~3 L-11', BLK), wire('L+5 a6', RED), ['res', 'c6 c10', { ohms: 2.2 }], ['led', 'd10 d11', { color: 'red' }], wire('a11 L-9', BLK)]), boards: DESK.boards, soldered: false }),
    mend: (b) => set(b, 'res', { ohms: 220 }), hold: 1,
    look: ({ c }) => {
      const led = all(c, 'led').find((p) => healthy(c, p)), amps = led ? Math.max(0, c.sol.i[led.id] ?? 0) : 0;
      return { ok: c.usb && amps >= 0.005 && amps <= 0.0205, now: !c.usb ? OFF : !led ? L('LED-nya gosong', 'the LED is burnt') : both((n) => `${n(amps * 1000)} mA`) };
    },
  },
  {
    id: 'ground', level: 1,
    name: L('Roda yang diam saja', 'Wheels that stand still'),
    story: L('Baterainya penuh, kodenya jalan, dan semua kabel sinyalnya terpasang. Kedua rodanya tetap tidak mau berputar.', 'The battery is full, the code runs, and every signal wire is in place. Both wheels still refuse to turn.'),
    goal: L('Kedua roda berputar saat kodenya jalan', 'Both wheels turn while the code runs'),
    hints: [
      L('Ukur IN1 terhadap GND di L298N, lalu ukur lagi terhadap GND di Uno. Hasilnya tidak sama.', 'Measure IN1 against the GND of the L298N, then again against the GND of the Uno. The two do not agree.'),
      L('Uno dan L298N punya titik nol masing-masing. Sinyal 5 V dari Uno jadi tidak terbaca 5 V di seberang.', 'The Uno and the L298N each have a zero of their own. The 5 V signal from the Uno does not read as 5 V on the other side.'),
      L('Sambungkan GND L298N ke GND Uno dengan satu kabel', 'Join the GND of the L298N to the GND of the Uno with one wire'),
    ],
    why: L('Tegangan selalu diukur terhadap sesuatu. Uno mengirim 5 V terhadap GND miliknya, lalu L298N membandingkannya dengan GND baterai. Karena itu semua GND harus disatukan, walaupun sumber listriknya berbeda.', 'A voltage is always measured against something. The Uno sends 5 V above its own GND, and the L298N compares that with the GND of the battery. So every GND has to be joined, even when the power comes from different places.'),
    badge: L('Penyatu GND', 'Ground keeper'), aids: ['meter', 'wires'],
    bench: () => {
      const b = stand('ground', 'uno', ['l298', ['motor', { use: 'wheel' }], ['motor', { use: 'wheel' }]]);
      return cut(link(link(set(b, 'l298', { jump: false }), 'l2981.ENA uno1.D5', BLU), 'l2981.ENB uno1.D6', YEL), 'l2981.GND', 'L-1');
    },
    code: (lang) => { const t = say(lang); return `// ${t('Dua roda maju bersamaan lewat L298N', 'Two wheels drive forward through an L298N')}
const int ENA = 5, IN1 = 2, IN2 = 3;
const int ENB = 6, IN3 = 4, IN4 = 7;

void setup() {
  pinMode(ENA, OUTPUT);
  pinMode(IN1, OUTPUT);
  pinMode(IN2, OUTPUT);
  pinMode(ENB, OUTPUT);
  pinMode(IN3, OUTPUT);
  pinMode(IN4, OUTPUT);
}

void loop() {
  digitalWrite(IN1, HIGH);
  digitalWrite(IN2, LOW);
  digitalWrite(IN3, HIGH);
  digitalWrite(IN4, LOW);
  analogWrite(ENA, 220);
  analogWrite(ENB, 220);
  delay(100);
}
`; },
    mend: (b) => link(b, 'l2981.GND L-1', BLK), hold: 1,
    look: ({ c, running }) => {
      const t = new Trace(c.parts), m = c.mcu, wheels = all(c, 'motor'), spin = wheels.map((p) => Math.abs(c.of(p.id).rpm)), shared = !!m && c.parts.filter((p) => ['l298', 'tb6612', 'l293d'].includes(p.kind)).every((p) => t.same(t.leg(p, 'GND'), t.leg(m, 'GND')));
      return { ok: running && shared && wheels.length >= 2 && Math.min(...spin) > 40, now: !running ? STILL : both((n) => `${spin.map((x) => n(x, 0)).join(' / ')} rpm`) };
    },
  },
  {
    id: 'sleep', level: 1,
    name: L('Driver yang tertidur', 'The driver that sleeps'),
    story: L('Rodanya dipasangi driver baru, TB6612. Kodenya jalan dan baterainya penuh, tetapi rodanya tidak bereaksi sama sekali.', 'This wheel got a new driver, a TB6612. The code runs and the battery is full, but nothing at all happens.'),
    goal: L('Roda berputar saat kodenya jalan', 'The wheel turns while the code runs'),
    hints: [
      L('Ketuk TB6612, lalu buka daftar kaki dan sambungannya. Cari kaki yang belum ke mana-mana.', 'Tap the TB6612 and open the list of its legs. Look for one that goes nowhere.'),
      L('STBY itu singkatan dari standby. Selama kaki ini LOW, seluruh chipnya tidur.', 'STBY is short for standby. While that leg is LOW, the whole chip is asleep.'),
      L('Sambungkan STBY ke 5V', 'Join STBY to 5V'),
    ],
    why: L('TB6612 baru bangun kalau STBY-nya HIGH. Di dalam chip kaki ini ditarik ke GND, jadi dibiarkan menggantung sama saja dengan dimatikan. Kalau disambungkan ke pin Uno, kedua motor bisa kamu hentikan sekaligus dari kode.', 'A TB6612 only wakes up when STBY is HIGH. Inside the chip that leg is pulled to GND, so leaving it open is the same as switching the driver off. Wire it to a pin of the Uno and your code can stop both motors at once.'),
    badge: L('Pembangun chip', 'Chip waker'), aids: ['wires', 'meter'],
    bench: () => { const b = stand('sleep', 'uno', ['tb6612', ['motor', { use: 'wheel' }]]), t = new Trace(b.parts), h = t.leg(b.parts.find((p) => p.kind === 'tb6612')!, 'STBY'); return { ...b, parts: b.parts.filter((p) => p.kind !== 'wire' || !p.at.some((x) => net(x) === net(h))) }; },
    code: (lang) => { const t = say(lang); return `// ${t('Satu roda lewat TB6612FNG', 'One wheel through a TB6612FNG')}
const int PWMA = 6, AIN2 = 2, AIN1 = 3;

void setup() {
  pinMode(PWMA, OUTPUT);
  pinMode(AIN1, OUTPUT);
  pinMode(AIN2, OUTPUT);
}

void loop() {
  digitalWrite(AIN1, HIGH);
  digitalWrite(AIN2, LOW);
  analogWrite(PWMA, 200);
  delay(100);
}
`; },
    mend: (b) => { const t = new Trace(b.parts), p = b.parts.find((x) => x.kind === 'tb6612')!, h = t.leg(p, 'STBY'), [row, col] = [h[0], h.slice(1)]; return link(b, `${row === 'd' ? 'a' : 'j'}${col} L+4`, RED); }, hold: 1,
    look: ({ c, running }) => { const spin = Math.max(0, ...all(c, 'motor').map((p) => Math.abs(c.of(p.id).rpm))); return { ok: running && spin > 40, now: !running ? STILL : both((n) => `${n(spin, 0)} rpm`) }; },
  },
  {
    id: 'address', level: 1,
    name: L('Layar yang tetap gelap', 'The screen that stays dark'),
    story: L('Kabelnya sudah dicek dua kali dan kodenya diambil dari contoh. Layar OLED ini tetap tidak menampilkan apa pun.', 'The wires were checked twice and the code comes from an example. This OLED still shows nothing at all.'),
    goal: L('Layar OLED menampilkan tulisan', 'The OLED shows some text'),
    hints: [
      L('Unggah kodenya, lalu baca serial monitor', 'Upload the code, then read the serial monitor'),
      L('Setiap alat di jalur I2C punya alamat. Ketuk layarnya untuk melihat alamatnya, lalu cocokkan dengan kodenya.', 'Every device on an I2C bus has an address. Tap the screen to see its address and compare it with the code.'),
      L('Ubah 0x3D di kode menjadi 0x3C', 'Change 0x3D in the code to 0x3C'),
    ],
    why: L('Semua alat I2C berbagi dua kabel yang sama, jadi sebuah alat hanya menjawab saat alamatnya dipanggil. Contoh dari Adafruit memakai 0x3D, sedangkan modul OLED yang banyak dijual beralamat 0x3C. Sketsa pemindai I2C bisa mencarikan alamatnya untukmu.', 'All I2C devices share the same two wires, so each one only answers when its own address is called. The Adafruit example uses 0x3D, while most OLED modules on sale listen to 0x3C. An I2C scanner sketch will find the address for you.'),
    badge: L('Pencari alamat', 'Address finder'), aids: ['serial', 'code'],
    bench: () => stand('address', 'uno', ['oled']),
    code: (lang) => { const t = say(lang); return `#include <Wire.h>
#include <Adafruit_GFX.h>
#include <Adafruit_SSD1306.h>

Adafruit_SSD1306 display(128, 64, &Wire, -1);

void setup() {
  Serial.begin(9600);
  if (!display.begin(SSD1306_SWITCHCAPVCC, 0x3D)) {
    Serial.println("${t('Layar tidak menjawab', 'The screen does not answer')}");
    while (true) delay(100);
  }
  display.clearDisplay();
  display.setTextSize(2);
  display.setTextColor(SSD1306_WHITE);
  display.setCursor(10, 24);
  display.println("${t('Halo!', 'Hello!')}");
  display.display();
  Serial.println("${t('Layar siap', 'The screen is ready')}");
}

void loop() {
}
`; },
    mend: (b) => b, cure: (code) => code.replace('0x3D', '0x3C'), hold: 0.7,
    look: ({ c, running }) => { const on = running && !!c.hw.oled?.on && c.hw.oled.px.some((x) => x > 0) && all(c, 'oled').some((p) => c.supply(p) > 2.9); return { ok: on, now: !running ? STILL : on ? L('layarnya menyala', 'the screen is lit') : L('layarnya gelap', 'the screen is dark') }; },
  },
  {
    id: 'vent', level: 2,
    name: L('Kapasitor yang meletus', 'The capacitor that pops'),
    story: L('Rangkaian ini menurunkan 12 V jadi 5 V untuk sebuah LED. LED-nya menyala, tetapi setiap kali dinyalakan ada bunyi letusan dan bau gosong.', 'This circuit turns 12 V into 5 V for an LED. The LED works, but every time it is switched on something pops and it smells burnt.'),
    goal: L('Kapasitor di jalur 12 V tetap utuh dan LED-nya menyala', 'The capacitor on the 12 V side survives and the LED is lit'),
    hints: [
      L('Nyalakan tampilan termal, lalu lihat komponen mana yang paling cepat panas', 'Switch on the thermal view and see which part heats up first'),
      L('Kapasitor elektrolit punya arah. Kaki minusnya ditandai garis di badannya.', 'An electrolytic capacitor has a direction. A stripe on its side marks the minus leg.'),
      L('Balik kapasitor di jalur 12 V, lalu ganti yang sudah meletus dengan yang baru', 'Turn the capacitor on the 12 V side around, then swap the burst one for a new one'),
    ],
    why: L('Lapisan oksida di dalam kapasitor elektrolit hanya tahan tegangan satu arah. Kalau terbalik, arusnya bocor lewat lapisan itu, isinya mendidih, lalu tutup kalengnya pecah. Kaki panjang selalu ke plus, dan garis di badannya menandai minus.', 'The oxide layer inside an electrolytic capacitor only holds a voltage one way round. Fitted backwards, current leaks through that layer, the contents boil, and the lid of the can bursts. The long leg always goes to plus, and the stripe marks minus.'),
    badge: L('Penyelamat kapasitor', 'Capacitor saver'), aids: ['thermal', 'meter'],
    bench: () => ({ parts: make([['supply', 'L+1 L-1', { volts: 12, amps: 2 }], wire('L+3 a5', RED), wire('a6 L-5', BLK), ['reg7805', 'e5 e6 e7'], ['ecap', 'c6 c5', { farads: 1e-4 }], wire('b7 b11', RED), ['ecap', 'g11 g12', { farads: 1e-5 }], wire('e11 f11', RED), wire('j12 R-10', BLK), wire('L-24 R-24', BLK), ['res', 'c11 c15', { ohms: 220 }], ['led', 'd15 d16', { color: 'green' }], wire('a16 L-14', BLK)]), boards: stack(GRID), soldered: false }),
    mend: (b) => ({ ...b, parts: b.parts.map((p) => (p.kind === 'ecap' && p.at[0] === 'c6' ? { ...p, at: ['c5', 'c6'] } : p)) }), hold: 1.5,
    look: ({ c }) => {
      const caps = all(c, 'ecap'), high = caps.find((p) => healthy(c, p) && Math.abs(c.between(p, 0, 1)) > 8), bad = caps.some((p) => !healthy(c, p)), lit = all(c, 'led').some((p) => healthy(c, p) && (c.sol.i[p.id] ?? 0) > 0.004);
      return { ok: c.usb && lit && !bad && !!high && c.between(high, 0, 1) > 8, now: !c.usb ? OFF : bad ? L('ada kapasitor yang meletus', 'a capacitor has burst') : high ? both((n) => `${n(c.between(high, 0, 1))} V`) : L('jalur 12 V belum berkapasitor', 'no capacitor on the 12 V side') };
    },
  },
  {
    id: 'light', level: 2,
    name: L('Lampu taman yang lupa malam', 'The garden light that misses the night'),
    story: L('Lampu ini harusnya menyala sendiri saat gelap. Angka sensornya selalu di atas 900, siang maupun malam.', 'This lamp should switch itself on in the dark. Its sensor reads above 900 all the time, day and night.'),
    goal: L('Tegangan di A0 berubah lebih dari 3 V dari gelap ke terang', 'The voltage on A0 moves by more than 3 V from dark to light'),
    hints: [
      L('Geser cahayanya dari gelap ke terang sambil melihat serial monitor', 'Slide the light from dark to bright while you watch the serial monitor'),
      L('LDR dan resistornya membagi 5 V berdua. Yang hambatannya jauh lebih besar selalu mendapat hampir semuanya.', 'The LDR and its resistor share 5 V between them. Whichever has far more resistance always takes nearly all of it.'),
      L('Ubah resistor 1 MΩ menjadi 10 kΩ', 'Change the 1 MΩ resistor to 10 kΩ'),
    ],
    why: L('Di dalam ruangan LDR ini hambatannya hanya beberapa kΩ, jadi pasangannya juga harus beberapa kΩ. Dengan 1 MΩ, A0 tertahan di dekat 5 V berapa pun cahayanya. Pilih resistor yang kira-kira sama dengan hambatan LDR saat cahayanya pas di batas yang kamu mau.', 'Indoors this LDR has only a few kΩ, so its partner should have a few kΩ too. With 1 MΩ, A0 is stuck near 5 V whatever the light does. Choose a resistor about equal to the LDR at the brightness where you want it to switch.'),
    badge: L('Penyetel cahaya', 'Light tuner'), aids: ['serial', 'meter'],
    bench: () => { const b = stand('light', 'uno', ['ldr', ['led', { color: 'yellow' }]]); return { ...b, parts: b.parts.map((p) => (p.kind === 'res' && Number(p.v.ohms) > 1000 ? { ...p, v: { ...p.v, ohms: 1e6 } } : p)) }; },
    code: (lang) => { const t = say(lang); return `// ${t('Lampu yang menyala sendiri saat gelap', 'A light that switches itself on in the dark')}
const int SENSOR = A0;
const int LAMP = 6;
const int DARK = 400;

void setup() {
  pinMode(LAMP, OUTPUT);
  Serial.begin(9600);
}

void loop() {
  int light = analogRead(SENSOR);
  digitalWrite(LAMP, light < DARK ? HIGH : LOW);
  Serial.print("${t('cahaya', 'light')}:");
  Serial.println(light);
  delay(100);
}
`; },
    mend: (b) => ({ ...b, parts: b.parts.map((p) => (p.kind === 'res' && Number(p.v.ohms) > 1000 ? { ...p, v: { ...p.v, ohms: 10000 } } : p)) }), hold: 0.7,
    look: ({ c, running }) => { const [dark, bright] = [swing(c, 0), swing(c, 3)], gap = Math.abs(bright - dark); return { ok: running && gap > 3, now: !running ? STILL : both((n) => `${n(Math.min(dark, bright), 2)} ${'→'} ${n(Math.max(dark, bright), 2)} V`) }; },
  },
  {
    id: 'weak', level: 2,
    name: L('Robot yang lemas di tanjakan', 'The robot that tires uphill'),
    story: L('Motornya butuh 5 sampai 6 V dan baterainya 6 V, jadi harusnya pas. Kenyataannya robot ini hampir berhenti di tanjakan.', 'The motor wants 5 to 6 V and the battery gives 6 V, so it should fit. In real life this robot almost stops on a slope.'),
    goal: L('Motor mendapat 4,8 sampai 6,3 V saat menanjak', 'The motor gets 4.8 to 6.3 V while it climbs'),
    hints: [
      L('Ukur tegangan di kedua kaki motor, lalu bandingkan dengan tegangan di baterai', 'Measure the voltage across the motor and compare it with the battery'),
      L('Sekitar 2 V hilang di dalam L298N. Coba lihat tampilan termalnya.', 'About 2 V goes missing inside the L298N. Have a look at the thermal view.'),
      L('Ganti baterainya jadi Li-ion 7,4 V, atau ganti driver-nya dengan TB6612', 'Change the battery to 7.4 V Li-ion, or swap the driver for a TB6612'),
    ],
    why: L('L298N memakai transistor bipolar yang mengambil sekitar 2 V untuk dirinya sendiri, lalu membuangnya jadi panas. Jadi baterainya harus sekitar 2 V di atas kebutuhan motor. Driver MOSFET seperti TB6612 hanya mengambil sekitar 0,3 V pada arus yang sama.', 'The L298N is built from bipolar transistors that keep about 2 V for themselves and turn it into heat. So the battery has to sit about 2 V above what the motor needs. A MOSFET driver such as the TB6612 takes only about 0.3 V at the same current.'),
    badge: L('Pemburu volt', 'Volt hunter'), aids: ['meter', 'thermal'],
    bench: () => set(stand('weak', 'uno', ['l298', ['motor', { use: 'wheel', load: 60 }]]), 'batt', { type: 'aa4' }),
    code: (lang) => { const t = say(lang); return `// ${t('Maju dengan tenaga penuh', 'Full power ahead')}
const int IN1 = 2, IN2 = 3;

void setup() {
  pinMode(IN1, OUTPUT);
  pinMode(IN2, OUTPUT);
}

void loop() {
  digitalWrite(IN1, HIGH);
  digitalWrite(IN2, LOW);
  delay(100);
}
`; },
    mend: (b) => set(b, 'batt', { type: 'li2' }), hold: 1,
    look: ({ c, running }) => { const p = all(c, 'motor')[0], v = p ? Math.abs(c.between(p, 0, 1)) : 0; return { ok: running && !!p && Number(p.v.load) >= 60 && Math.abs(c.of(p.id).rpm) > 30 && v >= 4.8 && v <= 6.3, now: !running ? STILL : both((n) => `${n(v)} V`) }; },
  },
  {
    id: 'pullup', level: 2,
    name: L('Suhu yang selalu gagal dibaca', 'The temperature that never comes'),
    story: L('DHT22 berkaki empat ini dibeli tanpa papan modulnya. Kodenya sama persis dengan yang dipakai di modul, tetapi yang muncul hanya tulisan gagal.', 'This four-leg DHT22 came without its little board. The code is the same as for the module, yet all it prints is that reading failed.'),
    goal: L('Suhu dari DHT22 muncul di serial monitor', 'The temperature of the DHT22 shows up in the serial monitor'),
    hints: [
      L('Ukur tegangan di kaki DATA. Selama tidak ada yang bicara, jalur ini harusnya HIGH.', 'Measure the voltage on the DATA leg. While nobody talks, that line should be HIGH.'),
      L('Sensor ini hanya bisa menarik jalurnya turun. Harus ada yang menariknya naik lagi.', 'The sensor can only pull its line down. Something has to pull it back up.'),
      L('Pasang resistor 10 kΩ dari DATA ke 5V', 'Fit a 10 kΩ resistor from DATA to 5V'),
    ],
    why: L('DHT22 bicara dengan cara menghubungkan DATA ke GND, lalu melepasnya lagi. Resistor pull-up yang mengembalikan jalurnya ke 5 V. Pull-up di dalam pin Uno nilainya 20 sampai 50 kΩ, jadi tanpa resistor luar sensornya kadang terbaca dan kadang tidak. Modul DHT22 biasanya sudah membawa resistor ini.', 'A DHT22 talks by tying DATA to GND and letting go again. The pull-up resistor is what brings the line back to 5 V. The pull-up inside a pin of the Uno is 20 to 50 kΩ, so without one of your own the sensor answers at times and stays silent at others. A DHT22 module usually carries this resistor already.'),
    badge: L('Penarik jalur', 'Line lifter'), aids: ['serial', 'meter'],
    bench: () => { const b = stand('pullup', 'uno', ['dht22']), r = b.parts.find((p) => p.kind === 'res')!, far = new Trace(b.parts), d = far.leg(b.parts.find((p) => p.kind === 'dht22')!, 'DATA'), end = r.at.find((h) => net(h) !== net(d))!; return { ...b, parts: b.parts.filter((p) => p !== r && !(p.kind === 'wire' && p.at.some((h) => net(h) === net(end)))) }; },
    code: (lang) => { const t = say(lang); return `#include <DHT.h>

const int DHTPIN = 2;
DHT dht(DHTPIN, DHT22);

void setup() {
  Serial.begin(9600);
  dht.begin();
}

void loop() {
  delay(2000);
  float temperature = dht.readTemperature();
  if (isnan(temperature)) {
    Serial.println("${t('Gagal membaca sensor', 'Could not read the sensor')}");
  } else {
    Serial.print("${t('suhu', 'temperature')}:");
    Serial.println(temperature);
  }
}
`; },
    mend: (b) => { const t = new Trace(b.parts), d = t.leg(b.parts.find((p) => p.kind === 'dht22')!, 'DATA'); return add(b, 'res', `${d[0] <= 'e' ? 'a' : 'j'}${d.slice(1)} L+${Number(d.slice(1)) + 2}`, { ohms: 10000 }); }, hold: 2.2,
    look: ({ c, running }) => { const q = c.signals().inputs, p = all(c, 'dht22')[0] ?? all(c, 'dht')[0], g = p ? c.driver(c.leg(p, 'DATA')) : null, seen = running && g !== null && q[`dk${g}`] !== undefined; return { ok: seen, now: !running ? STILL : seen ? both((n) => `${n(q[`dt${g}`])} °C`) : L('sensornya tidak menjawab', 'the sensor does not answer') }; },
  },
  {
    id: 'strap', level: 3,
    name: L('ESP32 yang menyala ulang terus', 'The ESP32 that keeps restarting'),
    story: L('Sejak tombolnya dipasang, ESP32 ini tidak pernah selesai menyala. Serial monitornya hanya mengulang pesan yang sama.', 'Ever since the button went in, this ESP32 never finishes starting up. Its serial monitor only repeats the same message.'),
    goal: L('Lampunya menyala selama tombol ditahan', 'The light is on while the button is held'),
    hints: [
      L('Baca serial monitor. Di sana tertulis boot:0x33, padahal ESP32 yang sehat menulis boot:0x13.', 'Read the serial monitor. It says boot:0x33, while a healthy ESP32 writes boot:0x13.'),
      L('Selisihnya 0x20, yaitu tanda bahwa IO12 sedang HIGH saat ESP32 dinyalakan', 'The difference is 0x20, the mark of IO12 being HIGH while the ESP32 starts'),
      L('Pindahkan kabel tombol dari IO12 ke IO13, lalu ubah nomor pinnya di kode', 'Move the button wire from IO12 to IO13, then change the pin number in the code'),
    ],
    why: L('Sesaat setelah dinyalakan, ESP32 membaca IO12 untuk memilih tegangan memorinya. Kalau pin itu HIGH, memorinya diberi 1,8 V padahal butuh 3,3 V, sehingga program tidak pernah terbaca. IO0, IO2, IO5, dan IO15 juga dibaca saat menyala, jadi pakai pin lain dulu untuk tombol dan sensor.', 'Right after power-on the ESP32 reads IO12 to choose the voltage of its memory. When that pin is HIGH the memory gets 1.8 V while it needs 3.3 V, so the program is never read. IO0, IO2, IO5 and IO15 are read at power-on as well, so give buttons and sensors other pins first.'),
    badge: L('Penjinak bootloop', 'Boot loop tamer'), aids: ['serial', 'code', 'wires'],
    bench: () => { const b = stand('strap', 'esp30', ['btn', ['led', { color: 'green' }]]), move = b.parts.map((p) => (p.kind === 'wire' && p.at.some((h) => h.startsWith('esp301.IO4')) ? { ...p, at: p.at.map((h) => (h.startsWith('esp301.IO4') ? 'esp301.IO12~D12' : h)) } : p)); return add(link({ ...b, parts: move }, 'esp301.3V3 L+16', RED), 'res', 'b1 L+3', { ohms: 10000 }); },
    code: (lang) => { const t = say(lang); return `// ${t('Lampu menyala selama tombol ditahan', 'The light is on while the button is held')}
const int BUTTON = 12;
const int LAMP = 16;

void setup() {
  pinMode(BUTTON, INPUT);   // ${t('pull-up 10k sudah ada di breadboard', 'a 10k pull-up sits on the breadboard')}
  pinMode(LAMP, OUTPUT);
  Serial.begin(115200);
  Serial.println("${t('siap', 'ready')}");
}

void loop() {
  digitalWrite(LAMP, digitalRead(BUTTON) == LOW ? HIGH : LOW);
  delay(20);
}
`; },
    mend: (b) => ({ ...b, parts: b.parts.map((p) => (p.at.includes('esp301.IO12~D12') ? { ...p, at: p.at.map((h) => (h === 'esp301.IO12~D12' ? 'esp301.IO13~D13' : h)) } : p)) }), cure: (code) => code.replace('BUTTON = 12', 'BUTTON = 13'), hold: 0.3,
    look: ({ c, running, m }) => {
      const btn = all(c, 'btn')[0], held = !!btn && (c.pressed.has(btn.id) || btn.v.hold === true), lit = all(c, 'led').some((p) => healthy(c, p) && (c.sol.i[p.id] ?? 0) > 0.002);
      if (running && !held && !lit) m.dark = 1;
      return { ok: running && held && lit && m.dark === 1, now: bootLoops(c.parts) ? L('menyala ulang terus', 'restarting over and over') : !running ? STILL : lit ? L('lampunya menyala', 'the light is on') : L('ESP32 sudah jalan, sekarang tahan tombolnya', 'the ESP32 runs, now hold the button') };
    },
  },
  {
    id: 'brownout', level: 3,
    name: L('Robot laba-laba yang pingsan', 'The spider robot that faints'),
    story: L('Robot berkaki empat ini punya delapan servo. Saat diam semuanya baik-baik saja, tetapi begitu semua sendinya bergerak bersamaan, Uno-nya langsung mati.', 'This four-legged robot has eight servos. At rest all is well, but as soon as every joint moves at once, the Uno dies.'),
    goal: L('Kedelapan servo bergerak bersama selama 3 detik tanpa Uno mati', 'All eight servos move together for 3 seconds without the Uno dying'),
    hints: [
      L('Satu servo yang sedang bergerak menarik sekitar 180 mA. Sekarang kalikan delapan.', 'One moving servo draws about 180 mA. Now multiply by eight.'),
      L('Semua servo mengambil listrik dari pin 5V Uno, sedangkan USB ada sekeringnya. Servo butuh sumber 5 V sendiri.', 'Every servo takes its power from the 5V pin of the Uno, and USB has a fuse. Servos need a 5 V source of their own.'),
      L('Cabut kabel merah dari 5V Uno ke rel, lalu pasang catu daya 5 V di rel itu. GND-nya tetap disatukan dengan Uno.', 'Pull the red wire between 5V of the Uno and the rail, then plug a 5 V power supply into that rail. Leave its GND joined to the Uno.'),
    ],
    why: L('Pin 5V di Uno hanya meneruskan listrik dari USB, dan jatahnya sekitar 500 mA untuk semuanya. Delapan servo yang bergerak bersama menarik lebih dari 1 A, belum termasuk lonjakan saat ada yang macet. Karena itu motor dan servo diberi sumber sendiri, lalu GND-nya disatukan dengan papan supaya sinyalnya tetap terbaca.', 'The 5V pin of an Uno only passes on what USB gives, and that is about 500 mA for everything. Eight servos moving together draw more than 1 A, not counting the surge when one of them jams. So motors and servos get a source of their own, with GND joined to the board so the signals still make sense.'),
    badge: L('Juru listrik robot', 'Robot electrician'), aids: ['meter', 'wires'],
    bench: spider,
    code: (lang) => { const t = say(lang), pins = servoPins(); return `#include <Servo.h>

// ${t('Delapan sendi bergerak bersamaan', 'Eight joints move at the same time')}
Servo ${JOINTS.join(', ')};

void pose(int angle) {
${JOINTS.map((j) => `  ${j}.write(angle);`).join('\n')}
}

void setup() {
${JOINTS.map((j, i) => `  ${j}.attach(${pins[i]});`).join('\n')}
}

void loop() {
  pose(30);
  delay(600);
  pose(150);
  delay(600);
}
`; },
    mend: (b) => { const off = { ...b, parts: b.parts.filter((p) => !(p.kind === 'wire' && p.at.some((h) => h.startsWith('uno1.5V')))) }, n = roomOnRail(off, 63); return add(off, 'supply', `L+${n} L-${n}`, { volts: 5, amps: 3 }); }, hold: 3,
    look: ({ c, running, m, dt }) => {
      const legs = all(c, 'servo'), uno = c.mcu, fed = uno ? Math.abs(c.sol.i[uno.id] ?? 0) : 0;
      if (!running || c.tripped) { m.t = 0; m.peak = 0; return { ok: false, now: !c.usb ? OFF : c.tripped ? L('Uno-nya mati', 'the Uno is dead') : STILL }; }
      m.t = (m.t ?? 0) + dt;
      m.peak = Math.max(m.peak ?? 0, fed);
      if (legs.filter((p) => c.of(p.id).on).length >= JOINTS.length) m.last = m.t;
      // Half of what the USB fuse takes, so the board itself has nothing to do with the servos any more.
      return { ok: m.peak < 0.5 && m.last !== undefined && m.t - m.last < 0.8, now: both((n) => `${n(m.t)} s`) };
    },
  },
];
/** Volts on the sensor pin at a brightness of 1 lx or 1000 lx, tried on a copy of the circuit. */
function swing(c: Circuit, sky: number): number {
  const p = all(c, 'ldr')[0], t = new Trace(c.parts), at = p && [ends(p)[0], ends(p)[1]].find((h) => t.pins(h).some((x) => /^A\d/.test(x)));
  if (!p || !at) return 0;
  const q = new Circuit();
  q.parts = c.parts.map((x) => (x === p ? { ...x, v: { ...x.v, sky } } : x)); q.usb = true;
  q.step(33); q.step(33);
  return q.volts(at) - q.volts(q.zero);
}
/** Pins of the joints, read from the wires so the sketch always fits. */
function servoPins(): number[] { const b = spider(), t = new Trace(b.parts); return b.parts.filter((p) => p.kind === 'servo').map((p) => t.gpio(p, 'SIG')!); }
export const puzzleOf = (id: string) => PUZZLES.find((p) => p.id === id) ?? null;
