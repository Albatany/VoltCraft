# Robotics: VoltCraft

Meja kerja elektronika dan robotika yang berjalan di browser. Pengunjung mulai dari meja kosong, menaruh breadboard, papan, dan sensor, menyambung kabelnya, lalu menulis kode sendiri dan menyalakannya. Semua modelnya 3D, jadi rangkaiannya bisa diputar dan dilihat dari segala arah. Kalau ada yang gosong, Albatany si burung hantu akan menebak penyebabnya.

Situs ini dipelopori oleh UKM Robotika dan Otomasi, Universitas Jambi, dan dibuat oleh Muhammad Aziz Syah Dani dari Program Studi Informatika. Idenya datang dari [Robotics Lab](https://robotics-lab-app.vercel.app), situs simulator robotika yang lebih dulu ada.

Alamat situs: <https://robotics-voltcraft.vercel.app>

*In short: a browser workbench where you start with an empty table, place parts in 3D, wire them, write Arduino code or Python, run it and break things safely. It has 146 kinds of parts, 38 finished projects, 13 devices to take apart, a robot arena, a new quiz every day and a page that puts parts side by side, in Indonesian and English.*

## Yang ada di situsnya

| Bagian | Isinya |
| --- | --- |
| Meja rakit | 147 jenis komponen, termasuk 10 papan dari Arduino Uno sampai Raspberry Pi 4, dan 38 proyek jadi untuk dijadikan contoh |
| Alat dan arena | Tiga belas alat yang bisa dibongkar satu per satu, dan arena untuk menguji robot |
| Kuis harian | Sepuluh soal yang berganti setiap hari, dan empat di antaranya dijawab dengan memasang komponen, menyambung kabel, atau menyusun kode |
| Bandingkan komponen | Dua atau tiga komponen dalam satu tabel, disertai sumber angkanya |
| Teka-teki | Sepuluh rangkaian rusak yang harus dicari salahnya lalu diperbaiki, lengkap dengan petunjuk, waktu terbaik, dan lencana |
| Blok Visual | Menyusun logika dengan menyeret blok, dan kode C++-nya ikut tertulis saat itu juga |
| Solder dan lapisan | Solder ditahan sendiri di pad yang berkedip, dan papannya bisa dibuka lapis demi lapis dengan penggeser |
| Cari apa saja | `Ctrl` dan `K` untuk mencari alat, perintah, atau nilai resistor seperti `4.7k` |
| Sertifikat lab | Gambar blueprint yang bisa diunduh setelah ketujuh bagian lab selesai |
| Kontrol | Daftar pintasan keyboard dan gerakan jari |

## Menjalankan di komputer sendiri

Butuh Node.js 24.

```bash
git clone https://github.com/Albatany/VoltCraft.git
cd VoltCraft
npm install
npm run dev
```

Situsnya terbuka di <http://localhost:3000>. Perintah lainnya:

| Perintah | Kegunaan |
| --- | --- |
| `npm run typecheck` | Memeriksa tipe TypeScript |
| `npm run lint` | Memeriksa kode dengan ESLint |
| `npm run test` | Menjalankan semua tes |
| `npm run build`, lalu `npm run start` | Membuat dan menjalankan versi produksi |
| `npm run deploy:bersih` | Menerbitkan situs ke Vercel, sekaligus menghapus rakitan dan kode yang tersimpan di semua perangkat pengunjung |

Selalu pakai perintah `npm run`. Kalau nama foldernya mengandung titik dua, seperti `Robotics: VoltCraft`, `npx` akan gagal karena titik dua dipakai sebagai pemisah di `PATH`.

## Isi folder

| Folder | Isi |
| --- | --- |
| `src/app` | Halaman, gaya, gambar sosial, ikon, sitemap, dan manifest |
| `src/components` | Meja rakit, layar tiap alat, arena, editor, kuis, halaman perbandingan, menu, Albatany, dan animasi panduan |
| `src/lib/solid` | Mesin 3D dengan WebGL 2, untuk goresan tangan dan tampilan realistis, serta pengatur kualitas untuk perangkat lambat |
| `src/lib/render` | Bentuk setiap komponen dan papan, dipakai bersama oleh gambar 2D dan 3D |
| `src/lib/sandbox` | Meja bebas, penghitung rangkaian, katalog komponen, proyek jadi, dan mode mudah |
| `src/lib/quiz` | Soal kuis dan cara mengundinya setiap hari |
| `src/lib/compare` | Data dan sumber angka untuk halaman perbandingan |
| `src/lib/albatany` | Tebakan Albatany tentang apa yang sedang dirakit |
| `src/lib/physics` | Rumus komponen, batas dari datasheet, dan fisika robot |
| `src/lib/runtime` | Penerjemah Arduino C++ dan Python, serta papan virtualnya |
| `src/lib/curriculum` | Ketiga belas alat dan arena robot |
| `src/lib/i18n` | Teks antarmuka dalam bahasa Indonesia dan Inggris |
| `src/lib/storage` | Penyimpanan 48 jam, ekspor, dan tautan berbagi |
| `src/lib/v2`, `src/components/v2` | Teka-teki, blok visual, solder sendiri, penggeser lapisan, pencarian, sertifikat, dan penunjuk kode ke pin, beserta tesnya di `__tests__` |
| `scripts` | Perintah untuk menerbitkan situs |
| `src/assets` | Gambar proyek, gambar komponen, dan foto pengembang |
| `tests` | Tes untuk semua bagian di atas |

## Mengubah sesuatu

- **Alamat situs** ada di satu baris, yaitu `SITE` di `src/lib/site.ts`. Ganti di sana kalau nanti memakai domain sendiri.
- **Halaman pengembang** mengambil nama dan tautannya dari `MAKER` dan `MINE` di `src/lib/site.ts`, sedangkan teksnya ada di `src/lib/i18n/maker.ts`. Alamat emailnya ditulis di `src/components/developer/Contact.tsx`.
- **Isi header dan menu** diatur oleh `NAV` di `src/lib/site.ts`. Halaman dengan kelompok `main` selalu terlihat di header, dan yang lain masuk ke menu.
- **Teks** ditulis berpasangan dengan `L('Indonesia', 'English')`. Kalau salah satu bahasa kosong, `npm run typecheck` atau `npm run test` akan gagal. `tests/copy.test.ts` juga menjaga gaya tulisannya.
- **Komponen baru** ditambahkan di `src/lib/sandbox/extra`, sesuai kelompoknya. Satu entri memuat nama, kaki, bentuk, dan sifat listriknya. Angka untuk halaman perbandingan ditulis di `src/lib/compare/specs.ts`, dan tesnya akan menagih bagian yang terlewat.
- **Soal kuis** ada di `src/lib/quiz/bank.ts` untuk pilihan ganda dan `practice.ts` untuk yang dirakit. Setelah soalnya ditambah, undian hariannya ikut berubah, termasuk untuk hari itu juga.
- **Pintasan keyboard** didaftarkan di `src/lib/keys.ts`, dan halaman Kontrol menampilkannya sendiri.
- **Batas ukuran meja** ada di `LIMIT` pada `src/lib/sandbox/board.ts`. Kalau angkanya dinaikkan, jalankan `tests/load.test.ts` untuk memastikan meja terpenuhnya masih lancar.

- **Teka-teki** ada di `src/lib/v2/puzzles.ts`. Setiap teka-teki membawa rangkaian rusaknya, cara memperbaikinya, dan syarat selesainya, lalu tesnya memastikan versi rusaknya memang gagal dan versi yang diperbaiki memang jalan.
- **Menghapus simpanan semua perangkat** cukup dengan `npm run deploy:bersih`. Perintah itu menaikkan nomor di `src/lib/v2/generation.ts`, dan simpanan bernomor lama dibuang begitu pengunjung membuka situsnya lagi. Tambahkan `-- --semua` kalau skor kuis dan pilihan suara juga mau dihapus, atau `-- --coba` untuk melihat rencananya dulu tanpa menerbitkan apa pun.

## Hal yang perlu diketahui

- Tidak ada akun, basis data, atau server sendiri. Semua pekerjaan pengunjung tersimpan di browsernya dan terhapus setelah 48 jam tidak dipakai. Nilai kuis disimpan terpisah, jadi tidak ikut terhapus.
- Tampilan 3D butuh WebGL 2. Di perangkat yang belum punya, mejanya digambar dari atas dan rangkaiannya tetap bisa dirakit lewat daftar.
- Kalau gambarnya tersendat, situsnya mengurangi ketajaman, bayangan, dan arsiran sampai lancar lagi. Pilihannya juga ada di menu, pada bagian Setelan.
- Compilernya memakai sebagian bahasa Arduino C++, dan sebagian Python untuk Raspberry Pi 4. Pointer, `struct`, dan `class` buatan sendiri tidak didukung.
- Angka Arduino Uno dan ESP32-S3 sudah dicocokkan dengan datasheet resminya, dan tautannya ada di halaman Referensi. Untuk komponen lain dipakai nilai tipikal, jadi hasil di papan asli bisa sedikit berbeda.

## Gambar dan lisensi

Kodenya memakai lisensi MIT, isinya ada di `LICENSE`. Beberapa berkas di bawah ini tidak termasuk di dalamnya, jadi minta izin dulu kepada pemiliknya sebelum dipakai di tempat lain.

- `public/assets/voltcraft-logo.png`, `ukm-robotika-unja.png`, dan `logo-unja.png` adalah logo milik pemilik proyek, UKM, dan Universitas Jambi.
- `src/assets/developer/aziz.jpg` adalah foto pengembang.
- Huruf Recursive memakai lisensi SIL Open Font License, salinannya ada di `src/fonts/OFL.txt`.

Lambang `public/assets/voltcraft-logo.svg` digambar untuk ikon situs, dan semua ikon di `src/app` dan `public/icons` dibuat dari berkas ini. Gambar lain di `src/assets` diambil dari meja rakit situs ini sendiri.
