import { L } from './types';

export const COMPARE = {
  title: L('Bandingkan komponen', 'Compare parts'),
  lead: L('Taruh dua atau tiga komponen berdampingan, lalu lihat bedanya, dari ukuran sampai angka di datasheet', 'Put two or three parts side by side and see how they differ, from their size to the numbers in the datasheet'),
  swap: L('Ganti', 'Swap'),
  swapOne: L('Ganti {part} dengan komponen lain', 'Swap {part} for another part'),
  drop: L('Keluarkan {part}', 'Take {part} out'),
  add: L('Tambah satu lagi', 'Add one more'),
  pick: L('Pilih komponennya', 'Pick a part'),
  pickHint: L('Cari namanya, atau ambil dari raknya', 'Search for it, or take it from its shelf'),
  scene: L('{parts} berdampingan di satu meja', '{parts} side by side on one table'),
  scale: L('Digambar dengan skala yang sama. Satu kotak besar lebarnya 2,5 cm, dan gambarnya bisa diputar.', 'Drawn to the same scale. A large square is 2.5 cm wide, and the picture can be turned.'),
  differ: L('Yang berbeda saja', 'Only what differs'),
  allSame: L('Tidak ada angka yang berbeda', 'None of the numbers differ'),
  use: L('Cocok untuk', 'Good for'),
  none: L('Tidak ada', 'Does not apply'),
  only: L('Cuma ada di {part}', 'Only on the {part}'),
  open: L('Coba di meja', 'Try it on the bench'),
  sources: L('Angkanya dari', 'The numbers come from'),
  generic: L('{part} dibuat banyak pabrik, jadi angkanya bisa berbeda sedikit', '{part} comes from many makers, so its numbers can differ a little'),
  sets: L('Yang sering ditanyakan', 'What people often ask'),
} as const;
