import { L, type L10n } from '../i18n/types';
import type { How, Kind, SenseId } from './blocks';

/** Words on and around the blocks. A name in braces is where a field of the block goes. */
export const SAY: Readonly<Record<Kind, L10n>> = {
  when: L('Ketika {sense} {how} {at} {pin}', 'When {sense} {how} {at} {pin}'),
  times: L('Ulangi {n} kali', 'Repeat {n} times'),
  wait: L('Tunggu {ms}', 'Wait {ms}'),
  put: L('{on} {pin}', '{on} {pin}'),
  dim: L('Atur daya {pin} jadi {level}', 'Set {pin} to {level} power'),
  servo: L('Putar servo ke {angle} {pin}', 'Turn the servo to {angle} {pin}'),
  tone: L('Bunyikan {pin} {hz} selama {ms}', 'Sound {pin} at {hz} for {ms}'),
  motor: L('Putar {pin} {way} {level}', 'Run {pin} {way} at {level}'),
  show: L('Tulis {text} di layar OLED', 'Write {text} on the OLED'),
  say: L('Kirim {text} ke serial monitor', 'Send {text} to the serial monitor'),
};
export const NAMES: Readonly<Record<Kind, L10n>> = {
  when: L('Ketika', 'When'), times: L('Ulangi', 'Repeat'), wait: L('Tunggu', 'Wait'), put: L('Nyala atau mati', 'On or off'), dim: L('Atur daya', 'Power level'), servo: L('Servo', 'Servo'), tone: L('Bunyi', 'Sound'), motor: L('Motor', 'Motor'), show: L('Tulis di layar', 'Screen text'), say: L('Kirim teks', 'Send text'),
};
export const SENSE: Readonly<Record<SenseId, { name: L10n; unit?: string; how: Readonly<Partial<Record<How, L10n>>> }>> = {
  dist: { name: L('jarak', 'distance'), unit: 'cm', how: { under: L('kurang dari', 'is under'), over: L('lebih dari', 'is over') } },
  light: { name: L('cahaya', 'light'), unit: '%', how: { under: L('kurang dari', 'is under'), over: L('lebih dari', 'is over') } },
  knob: { name: L('putaran knob', 'knob'), unit: '%', how: { under: L('kurang dari', 'is under'), over: L('lebih dari', 'is over') } },
  temp: { name: L('suhu', 'temperature'), unit: '°C', how: { under: L('kurang dari', 'is under'), over: L('lebih dari', 'is over') } },
  btn: { name: L('tombol', 'button'), how: { yes: L('ditekan', 'is pressed'), no: L('dilepas', 'is released') } },
  move: { name: L('sensor gerak', 'motion sensor'), how: { yes: L('melihat orang', 'sees someone'), no: L('tidak melihat siapa pun', 'sees nobody') } },
};
/** Parts a stack can ask for, by job. */
export const WANTS: Readonly<Record<string, L10n>> = { put: L('LED', 'an LED'), dim: L('LED', 'an LED'), servo: L('servo', 'a servo'), tone: L('buzzer', 'a buzzer'), motor: L('driver dan motornya', 'a driver with motors'), dist: L('sensor jarak', 'a distance sensor'), btn: L('tombol', 'a button'), light: L('LDR', 'an LDR'), knob: L('potensiometer', 'a potentiometer'), move: L('sensor gerak', 'a motion sensor'), temp: L('DHT22', 'a DHT22'), show: L('layar OLED', 'an OLED') };
export const BT = {
  kit: L('Tambah blok', 'Add a block'), kitHint: L('Ketuk untuk menambahkan, atau seret ke tempat yang kamu mau', 'Tap to add one, or drag it to where you want it'),
  decide: L('Atur alurnya', 'Steer'), act: L('Lakukan sesuatu', 'Do something'),
  stack: L('Tumpukan blok', 'Stack of blocks'), always: L('Diulang terus selama menyala', 'Runs again and again while the power is on'),
  then: L('maka', 'then'), other: L('kalau tidak', 'otherwise'), body: L('isi pengulangan', 'inside the loop'), empty: L('Taruh blok di sini', 'Put a block here'),
  none: L('Belum ada blok. Pilih satu di atas untuk memulai.', 'No blocks yet. Pick one above to start.'),
  grab: L('Pindahkan blok {name}. Pakai panah atas dan bawah, atau Delete untuk menghapus.', 'Move the block {name}. Use the up and down arrows, or Delete to remove it.'),
  up: L('Naikkan', 'Move up'), down: L('Turunkan', 'Move down'), copy: L('Gandakan', 'Duplicate'), drop: L('Hapus', 'Delete'), undo: L('Urungkan', 'Undo'),
  on: L('Nyalakan', 'Switch on'), off: L('Matikan', 'Switch off'), ahead: L('maju', 'ahead'), back: L('mundur', 'back'), stop: L('berhenti', 'stop'),
  pin: L('Pin', 'Pin'), here: L('Yang sudah terpasang', 'Already wired'), free: L('Pin yang masih kosong', 'Free pins'),
  sense: L('Yang dirasakan', 'What it senses'), how: L('Syarat', 'Condition'), value: L('Angka', 'Number'), words: L('Teks', 'Text'), way: L('Arah', 'Direction'), state: L('Keadaan', 'State'),
  made: L('Kode C++ dari blok ini', 'The C++ these blocks make'), take: L('Lanjutkan sebagai kode', 'Carry on in code'), takeHint: L('Salin ke editor supaya bisa kamu ubah sendiri. Bloknya tetap tersimpan.', 'Copies it into the editor so you can change it by hand. The blocks stay saved.'),
  lacks: L('Belum ada di meja: {list}', 'Not on the table yet: {list}'), gather: L('Rakitkan rangkaiannya', 'Build the circuit'), gathered: L('Rangkaiannya sudah dirakit dan pin di bloknya ikut menyesuaikan', 'The circuit is built, and the pins in the blocks follow it'),
  ready: L('Semua yang dipakai blok ini sudah terpasang', 'Everything these blocks use is wired up'), full: L('Mejanya sudah penuh, jadi rangkaiannya tidak muat', 'The table is full, so the circuit does not fit'),
  most: L('Paling banyak {n} blok, dan paling dalam empat tingkat', 'At most {n} blocks, nested four deep'),
  samples: L('Mulai dari contoh', 'Start from an example'), swapped: L('Tumpukan lama diganti contoh ini', 'This example took the place of your old stack'),
  moved: L('Blok dipindah', 'Block moved'),
} as const;
