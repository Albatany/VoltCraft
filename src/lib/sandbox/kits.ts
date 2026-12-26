import { L, type L10n } from '../i18n/types';
import type { SandboxPart } from '../storage/workspace';
import { GRID } from './board';
import { defaults, KIND } from './catalog';
import { wireUp } from './hooks';
import { settled, spare, type Bench } from './table';

/** A finished project around a part people rarely start with. It is put together by the same hands as "Wire it up for me". */
export interface Kit { id: string; name: L10n; text: L10n; parts: readonly (string | readonly [kind: string, v: SandboxPart['v']])[]; /** The outputs are on until the sensor says yes. */ unless?: true }
const GREEN = ['led', { color: 'green' }] as const;

export const KITS: readonly Kit[] = [
  { id: 'lock', name: L('Kunci pintu pakai PIN', 'Door lock with a PIN'), text: L('Ketik 1234 di keypad, lalu servonya memutar palang pintu', 'Type 1234 on the keypad and the servo turns the bolt'), parts: ['keypad', 'servo', GREEN] },
  { id: 'card', name: L('Kunci pintu pakai kartu', 'Door lock with a card'), text: L('Tempelkan kartu putih ke pembaca RFID dan pintunya terbuka', 'Hold the white card up to the RFID reader and the door opens'), parts: ['rfid', 'servo', GREEN] },
  { id: 'bin', name: L('Tempat sampah otomatis', 'Bin that opens by itself'), text: L('Tutupnya terbuka saat ada tangan yang lebih dekat dari 20 cm', 'The lid opens when a hand comes closer than 20 cm'), parts: ['sonar', 'servo'] },
  { id: 'dry', name: L('Jemuran antihujan', 'Clothes line that fears rain'), text: L('Teteskan air ke pelat sensornya dan servo menutup atap jemuran', 'Drip water on the sensor plate and the servo closes the roof'), parts: ['rain', 'servo', 'buzzer'] },
  { id: 'tank', name: L('Penjaga tandon air', 'Water tank guard'), text: L('Buzzer berbunyi begitu airnya terlalu tinggi, jadi tandon tidak meluap lagi', 'The buzzer sounds once the water stands too high, so the tank never overflows again'), parts: ['water', 'buzzer', ['led', { color: 'blue' }]] },
  { id: 'fire', name: L('Alarm kebakaran', 'Fire alarm'), text: L('Dekatkan api ke sensornya dan alarmnya langsung ribut', 'Bring a flame near the sensor and the alarm goes off at once'), parts: ['flame', 'buzzer', 'led'] },
  { id: 'door', name: L('Alarm pintu', 'Door alarm'), text: L('Magnet di daun pintu menahan sakelar reed, dan buzzer berbunyi begitu magnetnya menjauh', 'A magnet on the door holds a reed switch, and the buzzer sounds when the magnet moves away'), parts: [['reed', { near: true }], 'buzzer', 'led'], unless: true },
  { id: 'thermo', name: L('Termometer digital', 'Digital thermometer'), text: L('Probe tahan air mengukur suhu dan angkanya tampil di layar tujuh ruas', 'A waterproof probe takes the temperature and a seven-segment display shows it'), parts: ['ds18', 'tm1637'] },
  { id: 'arm', name: L('Lengan dengan joystick', 'Arm on a joystick'), text: L('Gerakkan tuasnya dan lengan servo mengikuti', 'Move the stick and the servo arm follows'), parts: ['joy', 'servo'] },
  { id: 'remote', name: L('Lampu hias dengan remote', 'Mood light with a remote'), text: L('Tekan tombol apa pun di remote untuk menyalakan atau mematikan pita NeoPixel', 'Press any button on the remote to switch the strip of NeoPixels on or off'), parts: ['ir', 'neo'] },
  { id: 'level', name: L('Alarm miring', 'Tilt alarm'), text: L('Miringkan sensor gerak lebih dari 20 derajat dan alarmnya berbunyi', 'Tilt the motion sensor by more than 20 degrees and the alarm sounds'), parts: ['imu', 'buzzer', 'led'] },
  { id: 'count', name: L('Penghitung putaran', 'Knob counter'), text: L('Setiap klik knobnya menambah atau mengurangi angka di layar', 'Every click of the knob counts the number on the display up or down'), parts: ['enc', 'tm1637'] },
  { id: 'mood', name: L('Wajah yang tersenyum', 'Face that smiles'), text: L('Sentuh pelatnya dan wajah di matriks LED berubah jadi senyum', 'Touch the pad and the face on the LED matrix breaks into a smile'), parts: ['touch', 'matrix'] },
  { id: 'turn', name: L('Meja putar', 'Turntable'), text: L('Tahan tombolnya dan motor stepper berputar pelan dan presisi', 'Hold the button and the stepper motor turns slowly and exactly'), parts: ['btn', 'stepper'] },
  { id: 'rover', name: L('Robot antitabrak', 'Robot that will not crash'), text: L('Kedua motornya maju selama jalannya kosong, lalu berhenti kalau ada benda lebih dekat dari 20 cm', 'Both motors drive on while the way is clear and stop when something is closer than 20 cm'), parts: ['sonar', 'l298', ['motor', { use: 'wheel' }], ['motor', { use: 'wheel' }]], unless: true },
];
const built = new Map<string, Bench>();
/** The project on its table. Worked out once, because the wires have to find their own way. */
export function kitBench(k: Kit): Bench {
  const had = built.get(k.id);
  if (had) return had;
  let b: Bench = { parts: [], boards: [spare({ parts: [], boards: [] }, GRID.cols)!], soldered: false };
  const put = (kind: string, v: SandboxPart['v'] = {}) => { const to = settled(kind, { ...defaults(KIND[kind]), ...v }, b)!; b = { ...b, boards: to.boards, parts: [...b.parts, to.part] }; return to.part.id; };
  put('uno');
  for (const x of k.parts) { const id = typeof x === 'string' ? put(x) : put(x[0], x[1]), w = wireUp(id, b); if (typeof w !== 'string') b = { ...b, parts: w.parts, boards: w.boards }; }
  built.set(k.id, b);
  return b;
}
