import { L, type L10n } from './types';

/** The page about the person behind the site. The owner wrote what it says and chose what it leaves out. */
export const ME = {
  study: L('Program Studi Informatika, Universitas Jambi', 'Informatics, Universitas Jambi'),
  about: L(
    'Saya suka membantu orang dan senang berkreasi, jadi saya membuat VoltCraft supaya siapa saja bisa belajar merakit tanpa harus punya alatnya dulu.',
    'I like helping people and I love making things, so I built VoltCraft to let anyone learn to put a circuit together before they own a single part.',
  ),
  goal: L(
    'Yang paling utama, situs ini saya buat untuk mengembangkan UKM Robotika dan Otomasi di kampus saya, Universitas Jambi.',
    'Above all I made it to help UKM Robotika dan Otomasi grow, the robotics club at my campus, Universitas Jambi.',
  ),
  whole: L('Lihat fotonya dalam ukuran asli', 'See the photo at its original size'),
  /** What the photo says when somebody clicks it, one line per click. The owner wrote these. */
  hello: [
    L('Hayo, ngapain kamu?', 'Hey, what are you up to?'),
    L('Kamu penasaran sama aku, ya?', "You're curious about me, aren't you?"),
    L('Ya, nama aku Aziz, bisa dipanggil Albatany.', "Well, I'm Aziz, and you can call me Albatany."),
    L('Aku dari Informatika Universitas Jambi. Aku juga anggota Robotika dan Otomasi Universitas Jambi.', "I'm from Informatics at Universitas Jambi. I'm also a member of Robotika dan Otomasi, the robotics club there."),
    L('Nice to meet you, brother! Kalau mau nanyain kontak, bisa ke website aku saja, di sana lebih lengkap.', 'Nice to meet you, brother! If you want my contacts, just head to my website. There is more over there.'),
  ],
  chat: L('Obrolan kecil', 'A little chat'),
  more: L('Terus?', 'Go on'),
  site: L('Buka albatany.site', 'Open albatany.site'),
  shut: L('Tutup obrolan', 'Close the chat'),
  mine: L('Saya di tempat lain', 'Me elsewhere'),
  github: L('Kode yang saya bagikan', 'Code I share'),
  web: L('Situs pribadi saya', 'My own website'),
  thanks: L('Terima kasih, Robotics Lab', 'Thank you, Robotics Lab'),
  credit: L('Ide membuat VoltCraft datang dari Robotics Lab, situs simulator robotika yang lebih dulu ada. Kalau kamu suka VoltCraft, coba juga situsnya.', 'The idea for VoltCraft came from Robotics Lab, a robotics simulator that was there first. If you like VoltCraft, give it a try as well.'),
  visit: L('Buka Robotics Lab', 'Open Robotics Lab'),
  write: L('Ada yang mau disampaikan?', 'Anything you want to tell me?'),
  how: L('Pilih dulu keperluanmu, lalu tekan tombolnya. Lampu di papan menyala, dan aplikasi email terbuka dengan pesan yang tinggal kamu isi.', 'Pick what it is about, then press the button. The light on the board comes on, and your email app opens with a message that only needs filling in.'),
  topic: L('Keperluan', 'What it is about'),
  send: L('Tulis email', 'Write an email'),
  copy: L('Salin alamat', 'Copy the address'),
  copied: L('Alamat emailnya sudah disalin', 'The email address is copied'),
  noApp: L('Kalau tidak ada yang terbuka, salin alamatnya lalu kirim dari email yang biasa kamu pakai', 'If nothing opens, copy the address and write from the email you normally use'),
  scene: L('Rangkaian kecil dengan satu tombol dan satu LED, yang menyala saat tombolnya ditekan', 'A small circuit with one button and one LED that lights when the button is pressed'),
} as const;

/** What people write about. The light on the board takes its colour from it. */
export const TOPICS: readonly { id: string; name: L10n; light: string; subject: L10n; body: L10n }[] = [
  {
    id: 'help', name: L('Ada kendala', 'Something is broken'), light: 'red', subject: L('Kendala di VoltCraft', 'A problem on VoltCraft'),
    body: L('Halo Aziz,\n\nSaya menemukan kendala di VoltCraft.\n\nHalaman atau alat yang sedang dibuka: \nYang saya lakukan: \nYang terjadi: \nHP atau laptop yang dipakai: \n\nTerima kasih!', 'Hi Aziz,\n\nI ran into a problem on VoltCraft.\n\nPage or device I had open: \nWhat I did: \nWhat happened: \nPhone or laptop I used: \n\nThank you!'),
  },
  {
    id: 'idea', name: L('Punya masukan', 'I have an idea'), light: 'green', subject: L('Masukan untuk VoltCraft', 'An idea for VoltCraft'),
    body: L('Halo Aziz,\n\nSaya punya masukan untuk VoltCraft: \n\nTerima kasih!', 'Hi Aziz,\n\nI have an idea for VoltCraft: \n\nThank you!'),
  },
  {
    id: 'critic', name: L('Mau mengkritik', 'I have criticism'), light: 'yellow', subject: L('Kritik untuk VoltCraft', 'Criticism of VoltCraft'),
    body: L('Halo Aziz,\n\nMenurut saya, yang perlu diperbaiki dari VoltCraft adalah: \n\nTerima kasih!', 'Hi Aziz,\n\nIn my view, this is what VoltCraft should improve: \n\nThank you!'),
  },
];
