import { L } from './types';

/** The club page. Only facts from the project brief: no dates, member counts or awards. */
export const UKM = {
  place: L('Universitas Jambi, Indonesia', 'Universitas Jambi, Indonesia'),
  lead: L('Mahasiswa yang belajar elektronika, mikrokontroler, dan robot dengan langsung memegang perangkatnya', 'Students who learn electronics, microcontrollers and robots with the hardware in their hands'),
  about: {
    name: L('Tentang UKM', 'About the club'),
    text: L(
      'UKM adalah singkatan dari Unit Kegiatan Mahasiswa, sebutan untuk unit resmi kegiatan mahasiswa di kampus Indonesia. Di UKM Robotika dan Otomasi, belajarnya dimulai dari menyalakan LED pertama dan berlanjut sampai menyiapkan robot untuk lomba. Robotics: VoltCraft dipelopori oleh unit ini supaya cara belajar yang sama bisa diikuti oleh siapa saja, termasuk yang belum punya komponennya.',
      'UKM stands for Unit Kegiatan Mahasiswa, the Indonesian name for an official student activity unit. At UKM Robotika dan Otomasi, learning starts with lighting a first LED and goes on until a robot is ready for a competition. The club pioneered Robotics: VoltCraft so that anyone can learn the same way, even before they own a single part.',
    ),
  },
  path: {
    name: L('Dari LED pertama sampai robot', 'From a first LED to a robot'),
    text: L('Tiga belas alat ini berada di satu jalur tembaga, dan setiap titik soldernya membuka alat itu di meja kerja. Urutannya dari yang paling dasar, tetapi kamu boleh mulai dari mana saja.', 'These thirteen devices sit on one copper trace, and every solder pad opens its device on the workbench. They run from the most basic one up, but you can start anywhere you like.'),
  },
  race: {
    name: L('Latihan lomba', 'Practice for competitions'),
    text: L(
      'Arena robotnya punya lintasan garis dengan tikungan siku, jalur zig-zag, dan garis yang terputus, ditambah sebuah labirin. Di sana kamu bisa menyetel PID, mengejar waktu putaran, atau menulis sendiri kode robotnya. Lintasannya dibuat khusus untuk situs ini, jadi ukurannya tidak sama dengan arena lomba resmi.',
      'The robot arena has a line track with right-angle corners, a zig-zag and a gap in the tape, plus a maze. You can tune a PID there, chase a lap time or write the robot code yourself. The track was made for this site, so its measurements do not match any official arena.',
    ),
    go: L('Buka arena robot', 'Open the robot arena'),
  },
  join: {
    name: L('Belajar bersama', 'Learn with us'),
    text: L(
      'Situs ini terbuka untuk semua orang, di dalam maupun di luar kampus. Kalau rangkaianmu belum jalan, tekan {share} di meja kerja lalu kirim tautannya ke mentor UKM atau temanmu. Rangkaian dan kode yang terbuka di layar mereka akan sama persis dengan punyamu.',
      'This site is open to everyone, on campus and off. If your circuit will not work, press {share} on the workbench and send the link to a UKM mentor or a friend. The circuit and code on their screen will be exactly the same as yours.',
    ),
    go: L('Buka meja kerja', 'Open the workbench'),
  },
  ribbon: {
    // The owner's own sentence, full stop included.
    text: L('Dipelopori oleh {club}, {university}.', 'Pioneered by {club}, {university}.'),
    ukm: L('Kenalan dengan UKM', 'Meet the club'),
    guide: L('Baca panduan', 'Read the guide'),
    learn: L('Buka referensi', 'Open the reference'),
  },
} as const;
