import { si } from '../format';
import { L, type L10n } from '../i18n/types';

/** A number in the unit of its row, a stretch between two numbers, or words. */
export type Fact = number | readonly [number, number] | string | L10n;
export interface Row {
  name: L10n;
  unit?: 'V' | 'A' | 'Hz' | 'B' | 's' | 'mm';
  /** Longer is more: worth drawing as a line below the number. */
  bar?: true;
  /** For people who see the word for the first time. */
  hint?: L10n;
}
const row = (id: string, en: string, o: Omit<Row, 'name'> = {}): Row => ({ name: L(id, en), ...o });

/** Everything two parts can be measured by, in the order it is shown. */
export const ROWS = {
  what: row('Yang dibaca', 'What it reads'),
  how: row('Caranya', 'How it does that'),
  reach: row('Jangkauannya', 'Range'),
  error: row('Selisih pembacaan', 'How far off it can be'),
  every: row('Pembacaan baru tiap', 'New reading every', { unit: 's' }),
  moves: row('Gerakannya', 'How it moves'),
  speed: row('Kecepatan putar', 'Turning speed'),
  force: row('Tenaga putar', 'Turning force'),
  stall: row('Arus saat macet', 'Current when it is stuck', { unit: 'A', bar: true }),
  runs: row('Yang digerakkan', 'What it drives'),
  shows: row('Isi layarnya', 'What fits on it'),
  hues: row('Warna', 'Colours'),
  rule: row('Aturannya', 'Its rule'),
  holds: row('Isi satu chip', 'Inside one chip'),
  opens: row('Dinyalakan dengan', 'Switched on by'),
  chip: row('Chip', 'Chip'),
  code: row('Bahasa di situs ini', 'Language on this site'),
  radio: row('Nirkabel', 'Wireless'),
  clock: row('Kecepatan', 'Clock speed', { unit: 'Hz', bar: true, hint: L('Banyaknya langkah tiap detik', 'Steps taken every second') }),
  ram: row('Memori kerja', 'Working memory', { unit: 'B', bar: true, hint: L('Tempat angka yang sedang dipakai program', 'Where a program keeps the numbers it is using') }),
  flash: row('Tempat program', 'Room for code', { unit: 'B', bar: true }),
  dio: row('Pin digital', 'Digital pins', { bar: true }),
  adc: row('Pin analog', 'Analog pins', { bar: true }),
  pwm: row('Saluran PWM', 'PWM channels', { bar: true, hint: L('Untuk meredupkan lampu dan mengatur motor', 'For dimming lights and controlling motors') }),
  logic: row('Tegangan di pinnya', 'Voltage on its pins', { unit: 'V' }),
  pin: row('Batas arus satu pin', 'Limit of one pin', { unit: 'A', bar: true }),
  ways: row('Jumlah saluran', 'Channels', { bar: true }),
  bits: row('Tingkat pembacaan', 'Reading steps', { bar: true, hint: L('Makin banyak, makin halus', 'More of them, finer readings') }),
  talk: row('Disambung lewat', 'Connects through'),
  pins: row('Pin papan yang terpakai', 'Board pins it takes', { bar: true }),
  volts: row('Tegangan kerja', 'Supply voltage', { unit: 'V' }),
  feed: row('Daya masuk', 'Power in'),
  amps: row('Arus yang dipakai', 'Current it draws', { unit: 'A', bar: true }),
  motor: row('Tegangan motornya', 'Motor voltage', { unit: 'V' }),
  gives: row('Tegangan keluar', 'Output voltage'),
  out: row('Arus keluar', 'Output current', { unit: 'A', bar: true }),
  cuts: row('Arus terbesar', 'Largest current', { unit: 'A', bar: true }),
  stands: row('Tegangan terbesar', 'Highest voltage', { unit: 'V', bar: true }),
  loss: row('Yang terbuang', 'What is lost'),
  size: row('Ukuran', 'Size', { unit: 'mm' }),
  legs: row('Jumlah kaki', 'Legs', { bar: true }),
  place: row('Dipasang di mana', 'Where it goes'),
} as const satisfies Record<string, Row>;
export type RowId = keyof typeof ROWS;
export const ORDER = Object.keys(ROWS) as RowId[];

const comma = (s: string): L10n => L(s.replace(/(\d)\.(\d)/g, '$1,$2'), s);
/** 1536 becomes 1.5 KB. Memory counts in steps of 1024. */
const memory = (n: number) => { const [k, u] = n >= 1024 ** 2 ? [1024 ** 2, 'MB'] : [1024, 'KB']; return `${Number((n / k).toPrecision(4))} ${u}`; };
/** A fact the way it is written in the table. */
export function written(id: RowId, f: Fact): L10n {
  const { unit } = ROWS[id] as Row;
  if (typeof f === 'string') return L(f, f);
  if (typeof f === 'number') return unit === 'B' ? comma(memory(f)) : unit ? comma(si(f, unit)) : L(f.toLocaleString('id-ID'), f.toLocaleString('en-GB'));
  if ('id' in f) return f;
  const [a, b] = f;
  if (id === 'size') return comma(`${a} × ${b} mm`);
  const x = comma(String(a)), y = comma(`${b}${unit ? ` ${unit}` : ''}`);
  return L(`${x.id} sampai ${y.id}`, `${x.en} to ${y.en}`);
}
