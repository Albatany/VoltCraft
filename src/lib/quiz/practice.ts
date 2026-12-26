import { CHIP, chipOf, gpio } from '../chips';
import { si } from '../format';
import { fill, L, type L10n } from '../i18n/types';
import { compile } from '../runtime/compile';
import { Machine } from '../runtime/machine';
import { compilePython } from '../runtime/python';
import { Runner } from '../runtime/runner';
import { label, term } from '../sandbox/board';
import { defaults, KIND, legOfPin } from '../sandbox/catalog';
import { Circuit } from '../sandbox/circuit';
import { wantOf } from '../sandbox/hooks';
import type { SandboxPart } from '../storage/workspace';
import type { Dice } from './dice';
import { local, soft } from './make';
import type { Item, Joins, Level, Lines, Order, Placed, Put, Slots, Verdict, Wires } from './types';

const volt = (v: number) => local(`${v}`);
const nameOf = (kind: string) => KIND[kind].name;

// Designing a machine ------------------------------------------------------------
const [SENSES, BRAIN, DRIVER, ACTS, SHOWS, ENTERS, KEEPS] = [L('Yang merasakan', 'What senses'), L('Otaknya', 'The brain'), L('Penguat arusnya', 'What boosts the current'), L('Yang bekerja', 'What does the work'), L('Yang menampilkan', 'What shows it'), L('Yang menerima perintah', 'What takes orders'), L('Yang mencatat', 'What keeps the record')];
const BRAINS = ['uno', 'nano', 'mega', 'esp32', 'esp30', 'nodemcu', 'pico', 'rpi4'], WIFI = ['esp32', 'esp30', 'nodemcu', 'd1mini'], SWITCH = ['nmos', 'tip120', 'relaymod', 'mosmod'], MOTORS = ['l298', 'tb6612'], SCREENS = ['oled', 'lcd', 'lcd20', 'tm1637'], FAR = ['sonar', 'tof', 'sharp'], WARM = ['dht', 'dht11', 'ds18', 'lm35', 'ntc'];
interface Plan { id: string; goal: L10n; hint: L10n; why: L10n; slots: readonly (readonly [L10n, readonly string[]])[]; /** Kinds that would half fit, so nobody is asked to judge them. */ skip?: readonly string[] }
const plan = (id: string, goal: L10n, hint: L10n, why: L10n, slots: Plan['slots'], skip: readonly string[] = []): Plan => ({ id, goal, hint, why, slots, skip });
export const PLANS: readonly Plan[] = [
  plan('water', L('Rancang alat yang menyiram tanaman sendiri saat tanahnya kering', 'Design a device that waters a plant by itself when its soil is dry'), L('Mulai dari yang tahu tanahnya kering, lalu berakhir di yang mengalirkan air', 'Start with whatever knows that the soil is dry, and end with whatever moves the water'),
    L('Sensor tanah memberi tahu otaknya kapan harus menyiram. Pompa menarik arus lebih besar dari yang kuat diberikan satu pin, jadi ada penguat arus di antaranya.', 'The soil sensor tells the brain when to water. A pump draws more current than a pin can give, so something has to boost it in between.'), [[SENSES, ['soil']], [BRAIN, BRAINS], [DRIVER, SWITCH], [ACTS, ['pump']]], ['motor', 'servo', 'rain', 'water', ...WARM]),
  plan('avoid', L('Rancang robot beroda yang berhenti sebelum menabrak', 'Design a robot on wheels that stops before it hits something'), L('Motor butuh pengemudi yang bisa memutarnya maju dan mundur', 'A motor needs a driver that can turn it forwards and backwards'),
    L('Sensor jarak melihat halangan, otaknya memutuskan, dan driver motor memberi arus dua arah ke motornya', 'The distance sensor sees the obstacle, the brain decides, and the motor driver feeds the motor in both directions'), [[SENSES, FAR], [BRAIN, BRAINS], [DRIVER, MOTORS], [ACTS, ['motor']]], ['irob', 'line', 'pir', 'radar', 'limit', ...SWITCH]),
  plan('line', L('Rancang robot yang mengikuti garis hitam di lantai', 'Design a robot that follows a black line on the floor'), L('Garisnya dikenali dari pantulan cahaya, bukan dari jaraknya', 'The line is recognised by reflected light, not by distance'),
    L('Sensor garis membedakan hitam dan putih, lalu otaknya membelokkan robot lewat driver motor', 'The line sensor tells black from white, and the brain steers through the motor driver'), [[SENSES, ['line']], [BRAIN, BRAINS], [DRIVER, MOTORS], [ACTS, ['motor']]], ['irob', 'ldr', 'photo', 'tcs', ...SWITCH]),
  plan('door', L('Rancang kunci pintu yang terbuka dengan kartu', 'Design a door lock that opens with a card'), L('Solenoida pengunci bekerja di 12 V, jadi pinnya tidak boleh menggerakkannya sendiri', 'A solenoid lock runs on 12 V, so a pin cannot move it alone'),
    L('Pembaca RFID mengenali kartunya. Kumparan kunci menarik arus besar, sehingga transistor atau relay yang menyalakannya.', 'The RFID reader knows the card. The coil of the lock draws a large current, so a transistor or relay switches it.'), [[ENTERS, ['rfid']], [BRAIN, BRAINS], [DRIVER, SWITCH], [ACTS, ['lock']]], ['keypad', 'servo', 'bt', 'ir', 'btn']),
  plan('rain', L('Rancang jemuran yang menutup atapnya sendiri saat hujan', 'Design a clothes line that closes its roof when it rains'), L('Atapnya harus berhenti di posisi tertentu', 'The roof has to stop at a certain position'),
    L('Sensor hujan merasakan tetesan pertama, dan servo memutar atapnya ke sudut yang pasti', 'The rain sensor feels the first drops, and a servo turns the roof to an exact angle'), [[SENSES, ['rain']], [BRAIN, BRAINS], [ACTS, ['servo']]], ['motor', 'water', 'soil', 'dht', 'dht11', 'stepper', 'nema', 'servo360']),
  plan('night', L('Rancang lampu yang menyala sendiri saat gelap', 'Design a lamp that comes on by itself in the dark'), L('Cari alat yang bisa membedakan terang dan gelap', 'Look for something that tells light from dark'),
    L('Sensor cahaya membaca keadaan ruangan. Lampu pijar menarik arus terlalu besar untuk pin, jadi disambungkan lewat penguat arus.', 'The light sensor reads the room. A bulb draws too much current for a pin, so it goes through something that boosts it.'), [[SENSES, ['ldr', 'photo', 'bh1750']], [BRAIN, BRAINS], [DRIVER, SWITCH], [ACTS, ['lamp']]], ['led', 'neo', 'ring', 'uv', 'tcs', 'pir', 'radar']),
  plan('thief', L('Rancang alarm yang berbunyi saat ada orang bergerak', 'Design an alarm that sounds when somebody moves'), L('Orang bisa dikenali dari panas tubuhnya yang bergerak', 'People can be noticed by their moving body heat'),
    L('Sensor gerak menaikkan pinnya saat ada yang lewat, lalu otaknya membunyikan buzzer', 'The motion sensor raises its pin when somebody passes, and the brain sounds the buzzer'), [[SENSES, ['pir', 'radar']], [BRAIN, BRAINS], [ACTS, ['buzzer']]], ['sonar', 'irob', 'tof', 'sharp', 'vib', 'mic', 'speaker', 'reed', 'led', 'lamp']),
  plan('fan', L('Rancang kipas yang menyala sendiri saat ruangan panas', 'Design a fan that starts by itself when the room gets hot'), L('Otaknya perlu tahu suhu, dan kipasnya perlu arus besar', 'The brain needs a temperature, and the fan needs a large current'),
    L('Termometer memberi angka suhu. Kipas menarik arus jauh di atas batas satu pin, jadi transistor atau relay yang menyalakannya.', 'The thermometer gives a temperature. A fan draws far more than a pin allows, so a transistor or relay switches it.'), [[SENSES, WARM], [BRAIN, BRAINS], [DRIVER, SWITCH], [ACTS, ['fan']]], ['mlx', 'ktype', 'bmp', 'motor', 'flame', ...MOTORS]),
  plan('leak', L('Rancang alarm untuk gas elpiji yang bocor', 'Design an alarm for leaking cooking gas'), L('Cari alat yang bisa mencium', 'Look for something that can smell'),
    L('Sensor MQ-2 bereaksi pada gas dan asap, lalu otaknya membunyikan buzzer sebelum baunya tercium', 'An MQ-2 sensor reacts to gas and smoke, and the brain sounds the buzzer before anybody smells it'), [[SENSES, ['gas']], [BRAIN, BRAINS], [ACTS, ['buzzer']]], ['mq135', 'mq3', 'flame', 'speaker', 'led', 'lamp']),
  plan('weather', L('Rancang stasiun cuaca yang juga mengirim datanya lewat Wi-Fi', 'Design a weather station that also sends its data over Wi-Fi'), L('Tidak semua papan punya Wi-Fi', 'Not every board has Wi-Fi'),
    L('Suhu dan kelembapan datang dari satu sensor, papan ESP mengirimnya lewat Wi-Fi, dan layarnya menampilkan angkanya', 'One sensor gives temperature and humidity, an ESP board sends them over Wi-Fi, and the screen shows the numbers'), [[SENSES, ['dht', 'dht11']], [L('Otak yang punya Wi-Fi', 'A brain with Wi-Fi'), WIFI], [SHOWS, SCREENS]], ['bmp', 'lm35', 'ds18', 'ntc', 'rpi4', 'tft', 'matrix', 'seg7', 'rain', 'bt', 'led']),
  plan('park', L('Rancang sensor parkir yang berbunyi saat mobil terlalu dekat', 'Design a parking sensor that beeps when the car gets too close'), L('Yang perlu diketahui adalah jaraknya', 'What it needs to know is a distance'),
    L('Sensor jarak mengukur ruang yang tersisa, dan otaknya membunyikan buzzer makin rapat', 'The distance sensor measures the space that is left, and the brain makes the buzzer beep faster'), [[SENSES, FAR], [BRAIN, BRAINS], [ACTS, ['buzzer']]], ['irob', 'pir', 'radar', 'speaker', 'led', 'limit']),
  plan('pin', L('Rancang kunci laci yang terbuka dengan kode angka', 'Design a drawer lock that opens with a number code'), L('Kodenya harus bisa diketik', 'Somebody has to type the code'),
    L('Keypad menerima kodenya, otaknya mencocokkan, dan servo memutar palangnya', 'The keypad takes the code, the brain checks it, and a servo turns the bolt'), [[ENTERS, ['keypad']], [BRAIN, BRAINS], [ACTS, ['servo']]], ['lock', 'rfid', 'btn', 'ir', 'dipsw', 'enc', 'pot', 'bt', 'motor']),
  plan('bin', L('Rancang tempat sampah yang membuka tutupnya saat ada tangan mendekat', 'Design a bin that opens its lid when a hand comes near'), L('Tutupnya hanya perlu membuka sampai sudut tertentu', 'The lid only has to open to a certain angle'),
    L('Sensornya melihat tangan yang mendekat, dan servo mengangkat tutupnya tanpa perlu disentuh', 'The sensor sees the hand coming, and a servo lifts the lid without a touch'), [[SENSES, ['sonar', 'irob', 'tof', 'sharp']], [BRAIN, BRAINS], [ACTS, ['servo']]], ['pir', 'radar', 'motor', 'touch', 'stepper', 'nema', 'servo360', 'btn']),
  plan('track', L('Rancang pelacak yang mencatat posisi sepeda di kartu memori', 'Design a tracker that logs the position of a bicycle on a memory card'), L('Posisinya datang dari satelit', 'The position comes from satellites'),
    L('Penerima GPS memberi koordinatnya, dan otaknya menuliskannya ke kartu SD supaya bisa dibaca nanti', 'The GPS receiver gives the coordinates, and the brain writes them to an SD card to read later'), [[SENSES, ['gps']], [BRAIN, BRAINS], [KEEPS, ['sdcard']]], ['compass', 'rtc', 'imu', ...SCREENS]),
  plan('drive', L('Rancang mobil mainan yang dikendalikan dari HP', 'Design a toy car that you steer from a phone'), L('HP bisa bicara lewat Bluetooth', 'A phone can talk over Bluetooth'),
    L('Modul Bluetooth meneruskan perintah dari HP, dan driver motor memberi arus yang tidak sanggup diberikan pin', 'The Bluetooth module passes on the orders of the phone, and the motor driver gives the current a pin cannot'), [[ENTERS, ['bt']], [L('Otak tanpa radio', 'A brain without a radio'), ['uno', 'nano', 'mega']], [DRIVER, MOTORS], [ACTS, ['motor']]], ['ir', 'joy', 'servo360', ...WIFI, 'rpi4', ...SWITCH]),
  plan('quake', L('Rancang alarm gempa kecil untuk di rumah', 'Design a small earthquake alarm for the house'), L('Yang harus dirasakan adalah guncangannya', 'What it has to feel is the shaking'),
    L('Sensor getaran merasakan guncangan, dan buzzer membangunkan semua orang', 'The vibration sensor feels the shaking, and the buzzer wakes everybody up'), [[SENSES, ['vib', 'imu']], [BRAIN, BRAINS], [ACTS, ['buzzer']]], ['tilt', 'mic', 'speaker', 'led', 'lamp', 'vibro']),
  plan('soap', L('Rancang keran sabun yang mengalir tanpa disentuh', 'Design a soap tap that runs without being touched'), L('Tangannya cukup dikenali dari jarak beberapa sentimeter', 'It only has to notice a hand a few centimetres away'),
    L('Sensornya melihat tangan yang mendekat, dan penguat arus menyalakan pompa sabunnya sebentar', 'The sensor sees the hand, and whatever boosts the current runs the soap pump for a moment'), [[SENSES, ['irob', 'tof', 'sharp', 'sonar']], [BRAIN, BRAINS], [DRIVER, SWITCH], [ACTS, ['pump']]], ['pir', 'radar', 'motor', 'touch', 'servo', 'btn', ...MOTORS]),
  plan('scale', L('Rancang timbangan dapur digital', 'Design a digital kitchen scale'), L('Cari alat yang bisa merasakan berat', 'Look for something that feels weight'),
    L('Batang logamnya melentur sedikit saat diberi beban, HX711 memperbesar sinyalnya, dan layarnya menunjukkan gramnya', 'The metal bar bends a little under a load, the HX711 amplifies the signal, and the screen shows the grams'), [[SENSES, ['scale']], [BRAIN, BRAINS], [SHOWS, SCREENS]], ['fsr', 'flex', 'tft', 'matrix', 'seg7']),
  plan('clock', L('Rancang jam meja yang tetap tepat walaupun listriknya sempat padam', 'Design a desk clock that stays right through a power cut'), L('Ada yang harus terus menghitung waktu dengan baterai kecil', 'Something has to keep counting time on a small battery'),
    L('Modul RTC punya baterai koin sendiri, jadi waktunya terus berjalan saat papannya mati', 'The RTC module has a coin cell of its own, so its time goes on while the board is off'), [[L('Yang menjaga waktu', 'What keeps the time'), ['rtc']], [BRAIN, ['uno', 'nano', 'mega', 'pico']], [SHOWS, SCREENS]], ['tft', 'matrix', 'seg7', 'gps', 'ic555', 'cd4017', ...WIFI, 'rpi4']),
  plan('tank', L('Rancang pengisi tandon air yang berhenti saat penuh', 'Design a tank filler that stops when it is full'), L('Yang diukur adalah tinggi airnya', 'What you measure is how high the water stands'),
    L('Sensor tinggi air memberi tahu kapan tandonnya penuh, dan otaknya memutus daya pompanya', 'The water level sensor says when the tank is full, and the brain cuts the power of the pump'), [[SENSES, ['water']], [BRAIN, BRAINS], [DRIVER, SWITCH], [ACTS, ['pump']]], ['rain', 'soil', 'flow', 'sonar', 'tof', 'sharp', 'motor', ...MOTORS]),
];
/** What lies about on the bench besides the right parts. */
const AROUND = ['led', 'buzzer', 'res', 'pot', 'btn', 'sonar', 'ldr', 'dht', 'pir', 'soil', 'rain', 'flame', 'gas', 'line', 'servo', 'motor', 'lamp', 'oled', 'lcd', 'keypad', 'joy', 'rfid', 'batt', 'ecap', 'diode', 'gps', 'tm1637', 'speaker', 'fan', 'pump', 'mic', 'l298', 'nmos', 'uno', 'scale', 'compass'];
const item = (kind: string, id = kind): Item => ({ id, kind, label: nameOf(kind) });
const DESIGN = L('Merancang alat', 'Designing a device');
export function design(d: Dice, level: Level, p: Plan): Slots {
  const right = p.slots.map(([, ok]) => d.pick(ok)), no = new Set([...p.slots.flatMap(([, ok]) => ok), ...(p.skip ?? [])]);
  const tray = d.mix([...right, ...d.some(AROUND.filter((k) => !no.has(k)), p.slots.length > 3 ? 3 : 4)]).map((k) => item(k));
  return { type: 'slots', level, id: `plan.${p.id}.${right.join('-')}`, topic: DESIGN, ask: p.goal, hint: p.hint, why: p.why, more: right[0] in KIND ? `/?part=${right[0]}` : undefined, slots: p.slots.map(([n]) => n), tray, goal: { is: 'plan', accept: p.slots.map(([, ok]) => ok) }, solve: right.map((id) => ({ id })) };
}

// Rings of parts --------------------------------------------------------------------
const PLACE = [L('Tempat pertama', 'First place'), L('Tempat kedua', 'Second place'), L('Tempat ketiga', 'Third place')];
const ohms = (r: number): Item => ({ id: `r${r}`, kind: 'res', v: { ohms: r }, label: local(si(r, 'Ω')) });
const WIRE: Item = { id: 'wire', kind: 'wire', v: { color: 'green' }, label: L('Kabel', 'Wire') };
const lamp = (color: string, label: L10n): Item => ({ id: `led.${color}`, kind: 'led', v: { color }, label, polar: true });
const LIGHTS = [lamp('red', L('LED merah', 'Red LED')), lamp('green', L('LED hijau', 'Green LED')), lamp('yellow', L('LED kuning', 'Yellow LED'))];
const COOLER: Item = { id: 'ecap', kind: 'ecap', label: L('Kapasitor', 'Capacitor'), polar: true };
/** The ring runs from plus along the top, then back along the bottom, where left and right change sides. */
export const below = (slot: number) => slot === 2;
const RING = L('Menyusun rangkaian', 'Building a circuit');
export function loop(d: Dice, level: Level, n = d.below(4)): Slots {
  const [batt, v] = d.pick([['aa4', 6], ['9v', 9], ['li2', 7.4]] as const), led = d.pick(LIGHTS), good = ohms(v > 8 ? 470 : 330), bad = [ohms(d.pick([4.7, 10])), ohms(d.pick([47000, 100000]))];
  const make = (id: string, batt: string, v: number, want: 'light' | 'press' | 'beep' | 'spin', ask: L10n, hint: L10n, why: L10n, need: Item[], more: Item[]): Slots => {
    const order = d.mix(need), solve: Put[] = order.map((x, i) => ({ id: x.id, ...(x.polar && below(i) ? { flip: true } : {}) }));
    return { type: 'slots', level, id: `loop.${id}.${batt}.${need.map((x) => x.id).join('-')}`, topic: RING, ask: fill(ask, { v: volt(v), led: led.label }), hint, why, slots: PLACE, tray: d.mix([...need, ...more]), goal: { is: 'loop', batt, volts: v, want }, solve };
  };
  const btn = item('btn');
  if (n === 0) return make('light', batt, v, 'light', L('Susun lingkarannya supaya {led} menyala aman dari baterai {v} V', 'Complete the ring so that the {led} glows safely from a {v} V battery'), L('Arusnya harus mengalir dari plus kembali ke minus, dan ada yang harus menahannya sekitar 10 mA', 'Current has to run from plus back to minus, and something has to hold it at around 10 mA'), L('LED butuh resistor beberapa ratus ohm. Yang terlalu kecil membuatnya gosong, dan yang terlalu besar membuatnya nyaris padam.', 'An LED needs a resistor of a few hundred ohms. Too small burns it, and too large leaves it almost dark.'), [led, good, WIRE], [...bad, COOLER]);
  if (n === 1) return make('press', batt, v, 'press', L('Susun lingkarannya supaya {led} hanya menyala selama tombolnya ditekan. Baterainya {v} V.', 'Complete the ring so that the {led} only glows while the button is pressed. The battery gives {v} V.'), L('Tombolnya harus menjadi satu-satunya jalan untuk arusnya', 'The button has to be the only way for the current'), L('Dalam satu lingkaran, tombol yang terbuka menghentikan arus di mana-mana. Letaknya di mana pun hasilnya sama.', 'In a single ring, an open button stops the current everywhere, wherever it sits'), [led, good, btn], [...bad, WIRE]);
  if (n === 2) return make('beep', 'aa4', 6, 'beep', L('Susun lingkarannya supaya buzzer berbunyi selama tombolnya ditekan. Baterainya {v} V.', 'Complete the ring so that the buzzer sounds while the button is pressed. The battery gives {v} V.'), L('Buzzer aktif cukup diberi daya, asal plusnya menghadap plus', 'An active buzzer only needs power, with its plus towards plus'), L('Buzzer aktif sudah punya pengatur arus sendiri, jadi tempat yang tersisa cukup diisi kabel. Resistor besar akan membuatnya bisu.', 'An active buzzer limits its own current, so a wire is enough in the last place. A large resistor would silence it.'), [{ ...item('buzzer'), polar: true }, btn, WIRE], [ohms(10000), COOLER, led]);
  return make('spin', 'aa4', 6, 'spin', L('Susun lingkarannya supaya motor berputar selama tombolnya ditekan. Baterainya {v} V.', 'Complete the ring so that the motor turns while the button is pressed. The battery gives {v} V.'), L('Motor butuh arus besar, jadi jangan ada yang menahannya', 'A motor wants a large current, so nothing should hold it back'), L('Baterai sanggup memberi arusnya langsung. Resistor atau LED di jalurnya membuat motornya diam.', 'The battery can give that current directly. A resistor or an LED in the way keeps the motor still.'), [item('motor'), btn, WIRE], [ohms(1000), led, COOLER]);
}
/** Two resistors that have to make a certain voltage. */
export function divider(d: Dice, level: Level): Slots {
  const [volts, lo, hi, about] = d.pick([[5, 3, 3.5, '3.3'], [9, 4.6, 5.2, '5'], [12, 4.6, 5.3, '5'], [12, 2.9, 3.5, '3.3']] as const), pool = [470, 1000, 1200, 1500, 1800, 2200, 3300, 3900, 4700, 5600, 6800, 10000];
  const works = (l: readonly number[]) => l.flatMap((a) => l.filter((b) => b !== a && between((volts * b) / (a + b), lo, hi)).map((b) => [a, b] as const));
  let set = d.some(pool, 5);
  while (![1, 2].includes(works(set).length)) set = d.some(pool, 5);
  const [a, b] = works(set)[0];
  return {
    type: 'slots', level, id: `divider.${volts}.${about}.${[...set].sort((x, y) => x - y).join('-')}`, topic: L('Pembagi tegangan', 'Voltage divider'), slots: [L('Resistor atas', 'Upper resistor'), L('Resistor bawah', 'Lower resistor')], tray: set.map(ohms), goal: { is: 'divider', volts, lo, hi }, solve: [{ id: `r${a}` }, { id: `r${b}` }], more: '/learn#laws',
    ask: fill(L('Sinyal {v} V harus diturunkan menjadi sekitar {o} V sebelum masuk ke papan. Pilih kedua resistornya.', 'A {v} V signal has to come down to about {o} V before it reaches a board. Choose both resistors.'), { v: volts, o: local(about) }),
    hint: L('Tegangan di tengah adalah bagian resistor bawah dari jumlah keduanya', 'The voltage in the middle is the share of the lower resistor in the sum of both'),
    why: fill(L('Dengan {a} di atas dan {b} di bawah, {v} V menjadi {o}. Bagian bawahnya {p}% dari jumlah hambatannya.', 'With {a} on top and {b} below, {v} V becomes {o}. The lower one makes up {p}% of the total.'), { a: local(si(a, 'Ω')), b: local(si(b, 'Ω')), v: volts, o: local(si((volts * b) / (a + b), 'V')), p: Math.round((100 * b) / (a + b)) }),
  };
}
const between = (v: number, lo: number, hi: number) => v >= lo - 1e-9 && v <= hi + 1e-9;
/** Builds the ring on a table of its own and lets it run for three seconds. */
export function ring(q: Slots, a: Placed, press: boolean) {
  const g = q.goal as Extract<Slots['goal'], { is: 'loop' }>, c = new Circuit(), n = q.slots.length, hole = (k: number) => (r: string) => `${r}${2 + k * 6}`, parts: SandboxPart[] = [];
  const add = (id: string, kind: string, at: string[], v: SandboxPart['v'] = {}, on?: [number, number, number]) => parts.push({ id, kind, at, v: { ...defaults(KIND[kind]), ...v }, ...(on ? { on } : {}) });
  add('batt1', 'batt', [], { type: g.batt }, [0, 0, 0]);
  add('w1', 'wire', [term('batt1', '+'), hole(0)('a')]);
  add('w2', 'wire', [term('batt1', '-'), hole(n)('a')]);
  a.forEach((p, i) => {
    if (!p) return;
    const t = q.tray.find((x) => x.id === p.id)!, turned = !!p.flip !== below(i), [x, y] = turned ? [hole(i + 1), hole(i)] : [hole(i), hole(i + 1)];
    add(`s${i}`, t.kind, t.kind === 'btn' ? [x('b'), x('c'), y('d'), y('e')] : [x('b'), y('c')], t.v);
  });
  c.parts = parts; c.usb = true;
  if (press) parts.filter((p) => p.kind === 'btn').forEach((p) => c.pressed.add(p.id));
  for (let i = 0; i < 90; i++) c.step(33);
  const at = (kind: string) => parts.find((p) => p.kind === kind)?.id, amps = (kind: string) => { const id = at(kind); return id ? (c.sol.i[id] ?? 0) : 0; };
  return { c, amps, burnt: parts.find((p) => c.state.get(p.id)?.burnt), rpm: c.state.get(at('motor') ?? '')?.rpm ?? 0 };
}

// Wires -----------------------------------------------------------------------------
type Pair = readonly [part: string, boards: readonly string[]];
// A Mega prints SDA and SCL right next to its pins, which would give the answer away.
const ALL = ['uno', 'nano', 'mega', 'esp30', 'nodemcu', 'pico', 'rpi4'], BUS = ALL.filter((k) => k !== 'mega'), FIVE = ['uno', 'nano', 'mega'], ANALOG = ['uno', 'nano', 'mega', 'esp30', 'pico'];
const SIMPLE: readonly Pair[] = [['pir', ALL], ['servo', ALL], ['dht', ALL], ['touch', ALL], ['soil', ANALOG], ['pot', ANALOG], ['lm35', FIVE], ['irob', ALL], ['sonar', FIVE], ['relaymod', ALL], ['radar', ALL], ['hall', ALL], ['oled', BUS], ['lcd', BUS], ['bh1750', BUS], ['tm1637', ALL], ['dht11', ALL], ['vib', ALL]];
const TRICKY: readonly Pair[] = [['oled', BUS], ['lcd', BUS], ['bmp', BUS], ['imu', BUS], ['tof', BUS], ['mlx', BUS], ['bh1750', BUS], ['sonar', FIVE], ['joy', ANALOG], ['soil', ANALOG], ['pot', ANALOG], ['lm35', FIVE], ['pir', ALL], ['servo', ALL], ['enc', ALL], ['rtc', BUS], ['ktype', ALL], ['compass', BUS]];
export const WIRED = { simple: SIMPLE.flatMap(([p, l]) => l.map((b) => [p, b] as const)), tricky: TRICKY.flatMap(([p, l]) => l.map((b) => [p, b] as const)) };
/** Legs of a part that want a wire. */
export const legsOf = (part: string) => KIND[part].legs.filter((_, i) => wantOf(part)[i] !== '-');
const wish = (part: string, leg: string) => wantOf(part)[KIND[part].legs.indexOf(leg)].replace('~', '');
/** Whether a pin gives a leg what it asks for. Every pin that would really work counts, not only the usual one. */
export function fits(part: string, leg: string, mcu: string, pin: string): boolean {
  const want = wish(part, leg), c = CHIP[chipOf(mcu)], base = pin.split('~')[0], g = gpio(mcu, pin);
  if (want === 'GND' || want === '5V' || want === '3V3') return base === want;
  if (want === 'V') return base === '3V3' || (base === '5V' && c.top > 4);
  if (g === null) return false;
  const bus = ({ SDA: c.i2c[0], SCL: c.i2c[1], SCK: c.spi[0], MOSI: c.spi[1], MISO: c.spi[2] } as Record<string, number>)[want];
  if (bus !== undefined) return g === bus;
  return want === 'A' ? c.adc.has(g) : want === 'P' ? (c.pwm?.has(g) ?? true) : true;
}
const JOB: Readonly<Record<string, L10n>> = {
  D: L('pin digital mana saja', 'any digital pin'), S: L('pin digital mana saja', 'any digital pin'), T: L('pin digital mana saja', 'any digital pin'), SS: L('pin digital mana saja', 'any digital pin'), A: L('pin analog', 'an analog pin'), P: L('pin PWM', 'a PWM pin'), GND: L('GND', 'GND'), '5V': L('5V', '5V'), '3V3': L('3V3', '3V3'),
};
const listed = (l: readonly L10n[]): L10n => { const f = (k: 'id' | 'en', and: string) => (l.length < 2 ? (l[0]?.[k] ?? '') : `${l.slice(0, -1).map((x) => x[k]).join(', ')}${l.length > 2 && k === 'id' ? ',' : ''} ${and} ${l.at(-1)![k]}`); return { id: f('id', 'dan'), en: f('en', 'and') }; };
/** Where each leg belongs, in words. */
function told(part: string, mcu: string, pins: Joins): L10n {
  return listed(legsOf(part).map((l) => { const w = wish(part, l), c = CHIP[chipOf(mcu)], to = w === 'V' ? JOB[c.top > 4 ? '5V' : '3V3'] : (JOB[w] ?? { id: label(pins[l]), en: label(pins[l]) }); return fill(L('{leg} ke {to}', '{leg} to {to}'), { leg: label(l), to }); }));
}
/** The pins laid out for a puzzle, with those that are needed among them. */
function offer(d: Dice, part: string, mcu: string): { pins: string[]; solve: Record<string, string> } {
  const c = CHIP[chipOf(mcu)], legs = KIND[mcu].legs, leg = (g: number) => legs[legOfPin(mcu, g)], solve: Record<string, string> = {}, used = new Set<string>(), base = (k: string) => legs.find((l) => l === k) ?? legs.find((l) => l.split('~')[0] === k)!;
  const calm = c.hand.D.filter((g) => !c.adc.has(g) && g !== c.i2c[0] && g !== c.i2c[1] && !c.strap?.has(g) && legOfPin(mcu, g) >= 0), digital = d.mix(calm), analog = d.mix(c.hand.A.filter((g) => legOfPin(mcu, g) >= 0 && !c.i2c.includes(g)));
  for (const l of legsOf(part)) {
    const w = wish(part, l);
    if (w === 'GND' || w === '5V' || w === '3V3') solve[l] = base(w);
    else if (w === 'V') solve[l] = base(c.top > 4 ? '5V' : '3V3');
    else { const all = [...digital, ...analog, ...c.i2c, ...c.spi].map(leg), pin = (w === 'A' ? analog.map(leg) : all).find((x) => x && !used.has(x) && fits(part, l, mcu, x))!; solve[l] = pin; used.add(pin); }
  }
  // A few more to choose from: another digital pin or two, and an analog one where the board has any.
  const extra = [...digital.slice(0, 5), ...analog.slice(0, 2)].map(leg).filter((x) => !used.has(x)), room = Math.max(1, 5 - used.size), more = [...extra.filter((x) => /^A\d/.test(x)).slice(0, 1), ...extra.filter((x) => !/^A\d/.test(x))].slice(0, room);
  const order = (l: string) => gpio(mcu, l) ?? -1;
  return { pins: [base('5V'), base('3V3'), base('GND'), ...[...used, ...more].sort((a, b) => order(a) - order(b))], solve };
}
const CONNECT = L('Menyambung kabel', 'Wiring'), FIND = L('Mencari kesalahan', 'Finding the fault');
export function wires(d: Dice, level: Level, [part, mcu]: readonly [string, string]): Wires {
  const { pins, solve } = offer(d, part, mcu), power = legsOf(part).filter((l) => /^(V|5V|3V3|GND)$/.test(wish(part, l)));
  return {
    type: 'wires', level, id: `wires.${part}.${mcu}`, topic: CONNECT, mcu, part, pins, start: {}, solve, more: `/?part=${part}`,
    ask: fill(L('Sambungkan {part} ke {mcu}', 'Connect the {part} to the {mcu}'), { part: nameOf(part), mcu: nameOf(mcu) }),
    hint: fill(L('Mulai dari dayanya: {legs}', 'Start with its power: {legs}'), { legs: listed(power.map((l) => fill(L('{leg} ke {pin}', '{leg} to {pin}'), { leg: label(l), pin: label(solve[l]) }))) }),
    why: fill(L('Yang benar: {all}', 'This is how it goes: {all}'), { all: told(part, mcu, solve) }),
  };
}
/** The same table, wired already, with one mistake people really make. */
export function broken(d: Dice, level: Level, [part, mcu]: readonly [string, string]): Wires {
  const q = wires(d, level, [part, mcu]), legs = legsOf(part), c = CHIP[chipOf(mcu)], by = (r: RegExp) => legs.find((l) => r.test(wish(part, l))), base = (k: string) => q.pins.find((p) => p.split('~')[0] === k)!;
  const v = by(/^(V|5V|3V3)$/)!, g = by(/^GND$/)!, s = by(/^(D|S|T|SS|P)$/), a = by(/^A$/), sda = by(/^SDA$/), scl = by(/^SCL$/), w = wish(part, v), digital = q.pins.find((p) => { const n = gpio(mcu, p); return n !== null && !c.adc.has(n) && !Object.values(q.solve).includes(p); });
  const wrong: [Joins, L10n][] = [[{ [v]: q.solve[g], [g]: q.solve[v] }, L('Periksa dulu dayanya. Dari mana arusnya masuk?', 'Check the power first. Where does the current come in?')]];
  if (sda && scl) wrong.push([{ [sda]: q.solve[scl], [scl]: q.solve[sda] }, L('Dayanya sudah benar. Ada dua kabel data yang tempatnya tertukar.', 'The power is fine. Two data wires have changed places.')]);
  if (a && digital) wrong.push([{ [a]: digital }, L('Kaki yang memberi tegangan naik turun butuh pin yang bisa mengukur', 'A leg whose voltage goes up and down needs a pin that can measure it')]);
  if (w === '5V') wrong.push([{ [v]: base('3V3') }, L('Alat ini butuh tegangan yang lebih tinggi daripada chip kebanyakan', 'This one needs a higher voltage than most chips')]);
  if (w === '3V3') wrong.push([{ [v]: base('5V') }, L('Alat ini tidak tahan tegangan setinggi itu', 'This one cannot take that much voltage')]);
  if (s) wrong.push([{ [s]: q.solve[g] }, L('Salah satu kabel sinyalnya tidak sampai ke otaknya', 'One of the signal wires never reaches the brain')]);
  // Trouble with the power is easy to spot, so the subtler ones come up more often.
  const n = wrong.length > 1 && d.below(4) ? 1 + d.below(wrong.length - 1) : 0, [bad, hint] = wrong[n];
  return { ...q, id: `broken.${part}.${mcu}.${n}`, topic: FIND, start: { ...q.solve, ...bad }, hint, ask: fill(L('{part} di {mcu} ini tidak bekerja karena ada kabel yang salah tempat. Temukan, lalu pindahkan.', 'This {part} on the {mcu} does not work, because a wire sits in the wrong place. Find it and move it.'), { part: nameOf(part), mcu: nameOf(mcu) }) };
}

// Code ----------------------------------------------------------------------------------
interface Bug { id: string; py?: true; ask: L10n; code: (p: number, q: number) => string; /** The wrong line and what it should say. */ bad: (p: number, q: number) => readonly [wrong: string, right: string]; hint: L10n; why: L10n }
const blink = (p: number, a: string, b: string, m = 'OUTPUT') => `void setup() {\n  pinMode(${p}, ${m});\n}\n\nvoid loop() {\n  digitalWrite(${p}, HIGH);\n  delay(${a});\n  digitalWrite(${p}, LOW);\n  delay(${b});\n}`;
export const BUGS: readonly Bug[] = [
  { id: 'mode', ask: L('LED-nya cuma menyala sangat redup. Baris mana yang salah?', 'The LED only glows very faintly. Which line is wrong?'), code: (p) => blink(p, '500', '500'), bad: (p) => [`  pinMode(${p}, INPUT);`, `  pinMode(${p}, OUTPUT);`], hint: L('Pinnya harus mendorong arus keluar, bukan mendengarkan', 'The pin has to push current out, not listen'), why: L('Pin yang diatur sebagai `INPUT` hanya punya pull-up lemah, jadi arusnya nyaris tidak ada. `OUTPUT` memberinya tenaga.', 'A pin set to `INPUT` only has a weak pull-up, so there is hardly any current. `OUTPUT` gives it strength.') },
  { id: 'stuck', ask: L('LED-nya menyala terus dan tidak pernah berkedip. Baris mana yang salah?', 'The LED stays on and never blinks. Which line is wrong?'), code: (p) => blink(p, '400', '400'), bad: (p) => [`  digitalWrite(${p}, HIGH); // off`, `  digitalWrite(${p}, LOW); // off`], hint: L('Hitung berapa kali LED-nya disuruh padam', 'Count how often the LED is told to go dark'), why: L('Kedua perintahnya menulis `HIGH`, jadi tidak ada yang pernah memadamkannya', 'Both commands write `HIGH`, so nothing ever switches it off') },
  { id: 'fast', ask: L('LED ini seharusnya berkedip sekali setiap detik, tetapi kelihatan menyala terus. Baris mana yang salah?', 'This LED should blink once a second, but it seems to stay on. Which line is wrong?'), code: (p) => blink(p, '990', '10'), bad: () => ['  delay(10); // dark', '  delay(500); // dark'], hint: L('Mata kita tidak melihat gelap yang sesingkat itu', 'Our eyes do not see darkness that short'), why: L('Gelapnya hanya 10 milidetik, terlalu singkat untuk terlihat. Beri waktu ratusan milidetik.', 'It is only dark for 10 milliseconds, too short to notice. Give it hundreds of milliseconds.') },
  { id: 'pullup', ask: L('LED-nya menyala justru saat tombolnya tidak ditekan. Tombolnya tersambung ke GND. Baris mana yang salah?', 'The LED is on exactly while the button is not pressed. The button goes to GND. Which line is wrong?'), code: (p, q) => `void setup() {\n  pinMode(${p}, INPUT_PULLUP);\n  pinMode(${q}, OUTPUT);\n}\n\nvoid loop() {\n  if (digitalRead(${p}) == LOW) {\n    digitalWrite(${q}, HIGH);\n  } else {\n    digitalWrite(${q}, LOW);\n  }\n}`, bad: (p) => [`  if (digitalRead(${p}) == HIGH) {`, `  if (digitalRead(${p}) == LOW) {`], hint: L('Dengan `INPUT_PULLUP`, apa yang terbaca saat tombolnya ditekan?', 'With `INPUT_PULLUP`, what does a pressed button read?'), why: L('Tombol yang tersambung ke GND terbaca `LOW` saat ditekan, jadi itu yang harus ditanyakan', 'A button to GND reads `LOW` while pressed, so that is what the code has to ask for') },
  { id: 'equals', ask: L('Alarmnya berbunyi terus, sejauh apa pun bendanya. Baris mana yang salah?', 'The alarm never stops, however far away things are. Which line is wrong?'), code: (p) => `int distance = 80;\n\nvoid setup() {\n  pinMode(${p}, OUTPUT);\n}\n\nvoid loop() {\n  if (distance == 20) {\n    digitalWrite(${p}, HIGH);\n  }\n  delay(50);\n}`, bad: () => ['  if (distance = 20) {', '  if (distance < 20) {'], hint: L('Satu tanda sama dengan dan dua tanda sama dengan artinya beda', 'One equals sign and two equals signs mean different things'), why: L('Satu `=` mengisi variabelnya dengan 20, dan nilai itu dianggap benar. Untuk membandingkan dipakai `<` atau `==`.', 'A single `=` puts 20 into the variable, and that counts as true. Comparing takes `<` or `==`.') },
  { id: 'never', ask: L('Tidak ada satu angka pun yang tercetak, padahal seharusnya muncul 0 sampai 9. Baris mana yang salah?', 'Not a single number appears, although 0 to 9 should. Which line is wrong?'), code: () => 'void setup() {\n  Serial.begin(9600);\n  for (int i = 0; i < 10; i++) {\n    Serial.println(i);\n  }\n}\n\nvoid loop() {\n}', bad: () => ['  for (int i = 0; i > 10; i++) {', '  for (int i = 0; i < 10; i++) {'], hint: L('Perulangan berjalan selama syarat di tengahnya benar', 'The loop runs as long as the condition in the middle holds'), why: L('Nol tidak lebih besar dari 10, jadi perulangannya berhenti sebelum mulai. Yang benar `i < 10`.', 'Zero is not above 10, so the loop stops before it starts. It should say `i < 10`.') },
  { id: 'edge', ask: L('Programnya kadang bertingkah aneh setelah mencetak ketiga pinnya. Baris mana yang salah?', 'The program sometimes acts up after printing its three pins. Which line is wrong?'), code: (p, q) => `int pins[3] = {${p}, ${q}, 13};\n\nvoid setup() {\n  Serial.begin(9600);\n  for (int i = 0; i < 3; i++) {\n    Serial.println(pins[i]);\n  }\n}\n\nvoid loop() {\n}`, bad: () => ['  for (int i = 0; i <= 3; i++) {', '  for (int i = 0; i < 3; i++) {'], hint: L('Array berisi tiga angka punya nomor 0, 1, dan 2', 'An array of three has the numbers 0, 1 and 2'), why: L('Dengan `<=`, perulangannya juga mengambil `pins[3]` yang tidak ada, lalu membaca memori milik orang lain', 'With `<=` the loop also takes `pins[3]`, which does not exist, and reads memory that belongs to something else') },
  { id: 'range', ask: L('Lampunya terang dan redup empat kali dalam satu putaran knob. Baris mana yang salah?', 'The lamp goes from dark to bright four times in one turn of the knob. Which line is wrong?'), code: (p) => `void setup() {\n  pinMode(9, OUTPUT);\n}\n\nvoid loop() {\n  int knob = analogRead(A0);\n  int light = map(knob, 0, 1023, 0, 255);\n  analogWrite(9, light);\n  delay(${10 + p});\n}`, bad: () => ['  int light = knob;', '  int light = map(knob, 0, 1023, 0, 255);'], hint: L('Bandingkan angka terbesar `analogRead()` dan `analogWrite()`', 'Compare the largest numbers of `analogRead()` and `analogWrite()`'), why: L('Knobnya memberi 0 sampai 1023, sedangkan `analogWrite()` hanya mengenal sampai 255 dan mulai lagi dari nol setelahnya. `map()` mengecilkannya.', 'The knob gives 0 to 1023, while `analogWrite()` only knows up to 255 and starts again from zero after that. `map()` scales it down.') },
  { id: 'milli', py: true, ask: L('Di Raspberry Pi, LED ini menyala lalu seperti macet. Baris mana yang salah?', 'On a Raspberry Pi this LED comes on and then seems stuck. Which line is wrong?'), code: (p) => `from gpiozero import LED\nfrom time import sleep\n\nled = LED(${p})\n\nwhile True:\n    led.on()\n    sleep(0.5)\n    led.off()\n    sleep(0.5)`, bad: () => ['    sleep(500)', '    sleep(0.5)'], hint: L('Python menghitung waktu tunggunya dalam detik', 'Python counts its waiting time in seconds'), why: L('`sleep(500)` menunggu lebih dari delapan menit. Setengah detik ditulis `sleep(0.5)`.', '`sleep(500)` waits for more than eight minutes. Half a second is `sleep(0.5)`.') },
  { id: 'count', py: true, ask: L('Hitungannya selalu berhenti di 1. Baris mana yang salah?', 'The count never gets past 1. Which line is wrong?'), code: () => 'from time import sleep\n\ncount = 0\nwhile count < 5:\n    count = count + 1\n    print(count)\n    sleep(0.05)', bad: () => ['    count = 0 + 1', '    count = count + 1'], hint: L('Dari mana hitungan sebelumnya diambil?', 'Where does the previous count come from?'), why: L('Baris itu selalu mengisi 1 karena tidak memakai nilai `count` yang lama. Tulis `count = count + 1` atau `count += 1`.', 'That line always gives 1, because it never uses the old `count`. Write `count = count + 1` or `count += 1`.') },
  { id: 'global', py: true, ask: L('Program ini berhenti begitu fungsinya dipanggil. Baris mana yang salah?', 'This program stops as soon as its function is called. Which line is wrong?'), code: () => 'total = 0\n\ndef add(n):\n    global total\n    total = total + n\n\nadd(5)\nadd(7)\nprint(total)', bad: () => ['    # global total', '    global total'], hint: L('Variabel di dalam fungsi dianggap milik fungsi itu sendiri', 'A variable that is set inside a function belongs to that function'), why: L('Karena `total` diisi di dalam fungsi, Python menganggapnya variabel baru yang belum punya nilai. `global total` harus benar-benar dijalankan, bukan jadi komentar.', 'As `total` is set inside the function, Python takes it for a new variable without a value. `global total` has to be real code, not a comment.') },
];
const PINS = [3, 4, 5, 6, 7, 8, 10, 11, 12];
export function bug(d: Dice, level: Level, n: number): Lines {
  const b = BUGS[n], [p, q] = d.some(PINS, 2), [wrong, right] = b.bad(p, q), good = b.code(p, q).split('\n');
  // The last line that says the same is the one that breaks, so a blink loses its LOW and not its HIGH.
  const plain = (s: string) => s.replace(/ *(\/\/|#) .*$/, ''), at = b.id === 'fast' ? good.lastIndexOf('  delay(10);') : good.findLastIndex((l) => l === right || l === plain(right) || (b.id === 'equals' && l.includes('distance ==')));
  return { type: 'lines', level, id: `bug.${b.id}.${p}.${q}`, topic: L('Mencari kesalahan di kode', 'Finding a bug'), ask: b.ask, code: good.map((l, i) => (i === at ? (b.id === 'global' ? wrong : plain(wrong)) : l)), ...(b.py ? { py: true } : {}), right: at, hint: b.hint, why: b.why };
}
interface Recipe { id: string; py?: true; ask: L10n; code: (p: number, n: number) => string; hint: L10n; why: L10n }
export const RECIPES: readonly Recipe[] = [
  { id: 'blink', ask: L('Susun supaya LED-nya menyala 1 detik dulu, lalu padam 0,2 detik, dan begitu terus', 'Arrange it so the LED is on for 1 second first, then off for 0.2 seconds, over and over'), code: (p) => `void setup() {\n  pinMode(${p}, OUTPUT);\n}\nvoid loop() {\n  digitalWrite(${p}, HIGH);\n  delay(1000);\n  digitalWrite(${p}, LOW);\n  delay(200);\n}`, hint: L('Mulai dari `void setup() {`, dan setiap perintah nyala atau padam diikuti waktu tunggunya', 'Start with `void setup() {`, and follow every on or off with its waiting time'), why: L('Pinnya disiapkan sekali di `setup()`. Di `loop()`, setiap keadaan ditahan oleh `delay()` di bawahnya.', 'The pin is prepared once in `setup()`. In `loop()` each state is held by the `delay()` below it.') },
  { id: 'count', ask: L('Susun supaya tercetak 1, 2, 3, dan seterusnya, satu angka setiap 0,1 detik', 'Arrange it so it prints 1, 2, 3 and so on, one number every 0.1 seconds'), code: () => 'int count = 0;\nvoid setup() {\n  Serial.begin(9600);\n}\nvoid loop() {\n  count = count + 1;\n  Serial.println(count);\n  delay(100);\n}', hint: L('Angkanya harus bertambah dulu sebelum dicetak, karena mulainya dari 0', 'The number has to grow before it is printed, because it starts at 0'), why: L('Variabelnya dibuat di luar supaya nilainya tidak hilang setiap putaran. Di dalam `loop()` angkanya naik, dicetak, lalu programnya menunggu.', 'The variable lives outside, so its value survives every round. Inside `loop()` it grows, gets printed, and then the program waits.') },
  { id: 'sonar', ask: L('Susun kode yang meminta sensor ultrasonik mengukur, lalu mencetak jaraknya', 'Arrange the code that asks an ultrasonic sensor to measure and then prints the distance'), code: () => 'void setup() {\n  Serial.begin(9600);\n  pinMode(9, OUTPUT);\n}\nvoid loop() {\n  digitalWrite(9, HIGH);\n  delayMicroseconds(10);\n  digitalWrite(9, LOW);\n  float cm = pulseIn(10, HIGH) * 0.01715;\n  Serial.println(cm);\n  delay(100);\n}', hint: L('Sensornya baru menjawab setelah TRIG naik selama 10 mikrodetik lalu turun lagi', 'The sensor only answers after TRIG has gone up for 10 microseconds and down again'), why: L('Pulsa 10 mikrodetik di pin 9 menyuruh sensor berteriak. Setelah itu `pulseIn()` mengukur gemanya, dan hasilnya dicetak.', 'A 10 microsecond pulse on pin 9 makes the sensor shout. Then `pulseIn()` times the echo, and the result is printed.') },
  { id: 'fade', ask: L('Susun supaya lampu di pin 9 makin terang sedikit demi sedikit, sekali saja', 'Arrange it so the lamp on pin 9 gets brighter step by step, just once'), code: (_, n) => `void setup() {\n  for (int i = 0; i <= 250; i += ${n * 10}) {\n    analogWrite(9, i);\n    delay(30);\n  }\n}\nvoid loop() {\n}`, hint: L('Kalau hanya sekali, tempatnya di `setup()`', 'What happens only once belongs in `setup()`'), why: L('Perulangannya menaikkan nilai terangnya, dan jeda kecil di dalamnya membuat perubahannya terlihat', 'The loop raises the brightness, and the short pause inside it makes the change visible') },
  { id: 'pyblink', py: true, ask: L('Susun program Raspberry Pi yang menyalakan LED 1 detik, lalu memadamkannya 0,2 detik, dan begitu terus', 'Arrange the Raspberry Pi program that lights an LED for 1 second, then turns it off for 0.2 seconds, over and over'), code: (p) => `from gpiozero import LED\nfrom time import sleep\nled = LED(${p})\nwhile True:\n    led.on()\n    sleep(1)\n    led.off()\n    sleep(0.2)`, hint: L('Yang diimpor selalu di atas, dan yang menjorok adalah isi perulangannya', 'Imports always come first, and whatever is indented belongs to the loop'), why: L('Pustakanya diambil dulu, LED-nya dibuat, lalu perulangan tanpa akhir menyalakan dan memadamkannya', 'First the libraries come in, then the LED is made, and an endless loop switches it on and off') },
  { id: 'pyfn', py: true, ask: L('Susun supaya program ini mencetak 12, yaitu hasil dari dua fungsi yang bekerja sama', 'Arrange it so this program prints 12, the result of a function put to work'), code: () => 'def triple(x):\n    return x * 3\nnumber = 4\nresult = triple(number)\nprint(result)', hint: L('Fungsi harus sudah dibuat sebelum dipanggil', 'A function has to exist before anybody calls it'), why: L('Python membaca dari atas ke bawah. Fungsinya dibuat, angkanya disiapkan, lalu hasilnya disimpan dan dicetak.', 'Python reads from top to bottom. The function is made, the number is prepared, and then the result is stored and printed.') },
];
export function order(d: Dice, level: Level, n: number): Order {
  const r = RECIPES[n], p = d.pick(PINS), k = 1 + d.below(2), code = r.code(p, k * 5 === 5 ? 5 : 2).split('\n');
  let start = d.mix(code.map((_, i) => i));
  // It has to need some work, so a lucky shuffle is dealt again.
  for (let i = 0; i < 20 && start.filter((x, j) => x === j).length > 2; i++) start = d.mix(start);
  return { type: 'order', level, id: `order.${r.id}.${p}.${k}`, topic: L('Menyusun kode', 'Putting code in order'), ask: r.ask, code, ...(r.py ? { py: true } : {}), start, hint: r.hint, why: r.why };
}
/** What a program does in its first two and a half seconds: every change of a pin and every line it prints. Null when it does not even compile. */
export function trace(lines: readonly string[], py = false): string | null {
  const c = py ? compilePython(lines.join('\n')) : compile(lines.join('\n'), 'uno');
  if (!c.ok) return null;
  const m = new Machine(py ? 'rpi' : 'uno', {}, { pulse10: 1166 }), r = new Runner(m, c.js), seen: string[] = [];
  for (let t = 0; t < 2500 && !r.crash; t += 25) { r.run(t * 1000, 200); seen.push(Object.entries(m.pins).filter(([, q]) => q.m === 1 || q.m === 3).map(([p, q]) => `${p}=${Math.round(q.v * 50)}`).join()); }
  if (r.crash) return null;
  return [seen.join(' '), m.edges.map((e) => `${e.pin}:${e.v}@${Math.round(e.t / 2000)}`).join(' '), m.serial.out].join('|');
}

// Judging --------------------------------------------------------------------------------
const EMPTY = L('Masih ada tempat yang kosong', 'There is still an empty place');
const GOOD = L('Benar!', 'That is right!');
export function judge(q: Slots | Wires | Lines | Order, a: unknown): Verdict {
  if (q.type === 'lines') return a === q.right ? { ok: true, say: GOOD } : { ok: false, say: L('Baris itu sudah benar', 'That line is fine'), at: a as number };
  if (q.type === 'order') return sorted(q, a as readonly number[]);
  return q.type === 'wires' ? joined(q, a as Joins) : placed(q, a as Placed);
}
function sorted(q: Order, a: readonly number[]): Verdict {
  const got = a.map((i) => q.code[i]);
  if (got.join('\n') === q.code.join('\n')) return { ok: true, say: GOOD };
  const mine = trace(got, q.py), good = trace(q.code, q.py);
  if (mine !== null && mine === good) return { ok: true, say: GOOD };
  const at = got.findIndex((l, i) => l !== q.code[i]);
  return mine === null ? { ok: false, say: L('Kodenya belum bisa dijalankan dengan urutan ini', 'The code cannot run in this order yet'), at } : { ok: false, say: L('Kodenya jalan, tetapi hasilnya belum seperti yang diminta', 'The code runs, but it does not do what was asked yet'), at };
}
function joined(q: Wires, a: Joins): Verdict {
  const legs = legsOf(q.part), left = legs.find((l) => !a[l]);
  if (left) return { ok: false, say: fill(L('Kaki {leg} belum tersambung', 'The {leg} leg is not connected yet'), { leg: label(left) }), at: left };
  const wrong = legs.find((l) => !fits(q.part, l, q.mcu, a[l])), twice = legs.find((l, i) => gpio(q.mcu, a[l]) !== null && legs.findIndex((x) => a[x] === a[l]) !== i);
  if (!wrong && !twice) return { ok: true, say: GOOD };
  if (!wrong) return { ok: false, say: fill(L('Dua kaki memakai pin {pin}, jadi keduanya saling mengganggu', "Two legs share pin {pin}, so they get in each other's way"), { pin: label(a[twice!]) }), at: twice! };
  // What the real table would do with it says more than a red cross.
  const c = new Circuit(), parts: SandboxPart[] = [{ id: 'm', kind: q.mcu, at: [], on: [0, 0, 0], v: defaults(KIND[q.mcu]) }, { id: 'p', kind: q.part, at: [], on: [200, 0, 0], v: defaults(KIND[q.part]) }];
  legs.forEach((l, i) => parts.push({ id: `w${i}`, kind: 'wire', at: [term('p', l), term('m', a[l])], v: {} }));
  c.parts = parts; c.usb = true;
  for (let i = 0; i < 60; i++) c.step(33);
  const want = wish(q.part, wrong), slots = { leg: label(wrong), pin: label(a[wrong]), part: nameOf(q.part) };
  if (c.state.get('p')?.burnt) return { ok: false, say: fill(L('Kalau dinyalakan begini, {part} langsung rusak', 'Switched on like this, the {part} breaks at once'), slots), at: wrong };
  const say = want === 'GND' || /^(V|5V|3V3)$/.test(want) ? L('{part} tidak mendapat daya dengan {leg} di {pin}', 'The {part} gets no proper power with {leg} on {pin}') : want === 'A' ? L('{leg} memberi tegangan yang naik turun, sedangkan {pin} hanya mengenal HIGH dan LOW', '{leg} gives a voltage that goes up and down, while {pin} only knows HIGH and LOW') : L('{leg} belum cocok dengan {pin}', '{leg} does not fit {pin}');
  return { ok: false, say: fill(say, slots), at: wrong };
}
function placed(q: Slots, a: Placed): Verdict {
  const hole = q.slots.findIndex((_, i) => !a[i]);
  if (hole >= 0) return { ok: false, say: EMPTY, at: hole };
  const { goal } = q, thing = (i: number) => q.tray.find((x) => x.id === a[i]!.id)!;
  if (goal.is === 'plan') {
    const at = q.slots.findIndex((_, i) => !goal.accept[i].includes(thing(i).kind));
    if (at < 0) return { ok: true, say: GOOD };
    const k = KIND[thing(at).kind];
    return { ok: false, say: fill(L('{slot} belum pas. Tugas {name}: {plain}.', '{slot} is not right yet. This is what the {name} does: {plain}.'), { slot: q.slots[at], name: k.name, plain: soft(k.plain) }), at };
  }
  if (goal.is === 'divider') {
    const [x, y] = [0, 1].map((i) => Number(thing(i).v!.ohms)), out = (goal.volts * y) / (x + y);
    return between(out, goal.lo, goal.hi) ? { ok: true, say: fill(L('Benar! Di tengahnya ada {v}.', 'That is right! The middle sits at {v}.'), { v: local(si(out, 'V')) }) } : { ok: false, say: fill(out > goal.hi ? L('Di tengahnya masih {v}, terlalu tinggi', 'The middle is still at {v}, which is too high') : L('Di tengahnya hanya {v}, terlalu rendah', 'The middle is only at {v}, which is too low'), { v: local(si(out, 'V')) }) };
  }
  const on = ring(q, a, true), name = (id: string) => q.tray.find((x) => x.id === a[Number(id.slice(1))]?.id)!.label;
  if (on.burnt) return { ok: false, say: fill(L('{part} rusak karena arusnya terlalu besar atau arahnya terbalik', 'The {part} breaks, because of too much current or because it sits the wrong way round'), { part: name(on.burnt.id) }), at: Number(on.burnt.id.slice(1)) };
  const led = on.amps('led'), kinds = q.slots.map((_, i) => thing(i).kind), polar = q.slots.findIndex((_, i) => thing(i).polar && ['led', 'buzzer'].includes(thing(i).kind)), ma = local(`${Number((led * 1000).toPrecision(2))} mA`);
  const need = { light: 'led', press: 'led', beep: 'buzzer', spin: 'motor' }[goal.want];
  if (!kinds.includes(need)) return { ok: false, say: fill(L('{part} belum ada di rangkaiannya', 'The {part} is not in the ring yet'), { part: q.tray.find((x) => x.kind === need)!.label }) };
  const works = need === 'led' ? led > 0.004 && led < 0.021 : need === 'buzzer' ? Math.abs(on.amps('buzzer')) > 0.008 : Math.abs(on.rpm) > 40;
  if (works && goal.want !== 'light') {
    const off = ring(q, a, false), still = need === 'led' ? off.amps('led') > 1e-4 : need === 'buzzer' ? Math.abs(off.amps('buzzer')) > 1e-3 : Math.abs(off.rpm) > 5;
    if (still) return { ok: false, say: L('Sudah hidup, tetapi tidak menunggu tombolnya', 'It runs, but it does not wait for the button') };
  }
  if (works) return { ok: true, say: need === 'led' ? fill(L('Benar! LED-nya menyala dengan {ma}.', 'That is right! The LED runs at {ma}.'), { ma }) : GOOD };
  if (need === 'led' && led > 1e-5) return { ok: false, say: fill(L('Hanya {ma} yang lewat, jadi LED-nya nyaris padam', 'Only {ma} gets through, so the LED is almost dark'), { ma }) };
  return { ok: false, say: polar >= 0 ? fill(L('Belum ada arus yang mengalir. Coba balik {part}, atau cari yang menutup jalannya.', 'No current flows yet. Try turning the {part} round, or look for what blocks the way.'), { part: thing(polar).label }) : L('Belum ada arus yang cukup. Cari yang menghalangi jalannya.', 'There is not enough current yet. Look for what blocks the way.') };
}
