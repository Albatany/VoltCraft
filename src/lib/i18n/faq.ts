import { LINKS } from '../site';
import { L, type L10n } from './types';

export interface QA { id: string; q: L10n; a: L10n }
/** Answers may hold `code`, {button names} and [links](/to). */
export const FAQ = {
  title: L('Pertanyaan yang sering muncul', 'Frequently asked questions'),
  lead: L('Tentang akun, penyimpanan, ketepatan simulasi, dan pemakaian di kelas', 'About accounts, saving, how exact the simulation is, and using it in class'),
  toc: L('Kelompok pertanyaan', 'Question groups'),
  more: L('Langkah demi langkahnya ada di [Panduan](/guide).', 'The [Guide](/guide) walks through everything step by step.'),
  groups: [
    {
      id: 'start', name: L('Mulai memakai', 'Getting started'), items: [
        { id: 'account', q: L('Apakah harus daftar akun?', 'Do I need an account?'), a: L('Tidak. Situs ini tidak punya halaman masuk, jadi kamu bisa langsung merakit begitu halamannya terbuka.', 'No. There is no sign-in page at all, so you can start building as soon as the page opens.') },
        { id: 'price', q: L('Berapa biayanya?', 'What does it cost?'), a: L('Gratis, termasuk semua alat, komponen, dan proyek jadinya.', 'Nothing. Every device, part and ready-made project is free.') },
        {
          id: 'offline', q: L('Bisa dipakai di HP atau tanpa internet?', 'Does it work on a phone, or offline?'),
          a: L('HP, tablet, dan laptop semuanya bisa. Internet hanya dibutuhkan untuk membuka situs ini dan alat yang belum pernah kamu buka, karena setelah itu semua hitungan dikerjakan oleh perangkatmu sendiri. Namun kalau halamannya dimuat ulang saat internet mati, situs ini tidak akan terbuka.', 'Phones, tablets and laptops all work. You need the internet to open the site and any device you have not opened yet. After that your own device does the calculations, although reloading the page while offline will not work.'),
        },
        {
          id: 'slow', q: L('Gambarnya tersendat di perangkatku, bagaimana?', 'The picture stutters on my device, what can I do?'),
          a: L('Situs ini mengukur dulu kekuatan perangkatmu, lalu gambarnya menyesuaikan. Di perangkat yang lemah, meja akan terlihat lebih lembut selama diputar dan tajam lagi begitu kamu lepas. Kalau masih berat, buka {menu}, masuk ke Setelan, lalu pilih Ringan pada bagian Kualitas gambar.', 'The site checks how strong your device is and adjusts the drawing to it. On a weak device the table looks softer while you turn it and sharp again once you let go. If it still feels heavy, open the {menu}, go to Settings and choose Light under Picture quality.'),
        },
        {
          id: 'zero', q: L('Aku belum pernah belajar elektronika, mulai dari mana?', 'I have never studied electronics, so where do I start?'),
          a: L('Dari meja kosong saja. Ketuk Breadboard, Arduino Uno R3, dan LED, lalu tekan {wireit}. Kamu akan melihat LED berkedip sebelum perlu memahami rumusnya, dan contoh lengkapnya ada di awal [Panduan](/guide).', 'Start with the empty table. Tap the breadboard, the Arduino Uno R3 and an LED, then press {wireit}. You will see an LED blink before you need any formula, and the start of the [Guide](/guide) shows every step.'),
        },
        {
          id: 'owl', q: L('Siapa burung hantu di pojok meja itu?', 'Who is the owl in the corner of the table?'),
          a: L('Namanya Albatany. Dia melihat komponen yang ada di mejamu, menebak apa yang sedang kamu buat, lalu memberi petunjuk berikutnya. Kadang tebakannya meleset, jadi abaikan saja kalau kamu punya rencana lain. Sakelar untuk menyembunyikannya ada di sebelah sakelar {jokes}.', 'That is Albatany. The owl looks at the parts on your table, guesses what you are making and offers the next hint. Some guesses miss, so ignore them if you have other plans. The switch that hides the owl is next to the {jokes} switch.'),
        },
        {
          id: 'quiet', q: L('Bagaimana cara mematikan suara dan lelucon?', 'How do I turn off the sound and the jokes?'),
          a: L('Efek suaranya menyala sejak awal, sedangkan musiknya baru berbunyi kalau kamu nyalakan. Matikan lewat sakelar Efek, dan pilihanmu akan diingat di perangkat ini. Untuk catatan lucu dari developer, geser sakelar {jokes}. Semua sakelarnya ada di bawah meja kerja, dan juga di {menu} pada bagian Setelan.', 'Sound effects are on from the start, while the music only plays once you turn it on. Use the Effects switch to silence them, and this device remembers your choice. For the joking notes from the developer, use the {jokes} switch. All of these sit below the table, and in the {menu} under Settings as well.'),
        },
      ],
    },
    {
      id: 'save', name: L('Menyimpan pekerjaan', 'Saving your work'), items: [
        {
          id: 'where', q: L('Di mana pekerjaanku disimpan?', 'Where is my work stored?'),
          a: L('Di browser yang sedang kamu pakai. Rakitan, sketsa, dan rangkaianmu tidak dikirim ke server mana pun. Karena itu pekerjaanmu ikut hilang kalau data browsernya dihapus atau jendela penyamarannya ditutup.', "In the browser you are using. Your builds, sketches and circuits are never sent to a server. That also means they disappear if you clear the browser's data or close a private window."),
        },
        {
          id: 'gone', q: L('Kenapa rakitanku hilang setelah dua hari?', 'Why did my build disappear after two days?'),
          a: L('Pekerjaanmu disimpan selama 48 jam sejak terakhir dipakai, lalu meja kerjanya dikosongkan supaya komputer lab yang dipakai bergantian selalu mulai dari awal. Kalau masih kamu perlukan, tekan {export} sebelum pergi. Berkasnya bisa dibuka lagi kapan saja lewat {import}. Nilai [kuis harianmu](/quiz) disimpan terpisah, jadi tidak ikut terhapus.', 'Work is kept for 48 hours after you last use it. Then the bench clears itself, so a shared lab computer always starts fresh. If you still need your build, press {export} before you leave. The file opens again at any time with {import}. Your scores in the [daily quiz](/quiz) are kept apart and stay.'),
        },
        {
          id: 'move', q: L('Bagaimana memindahkannya ke perangkat lain?', 'How do I move it to another device?'),
          a: L('Untuk satu rangkaian, tekan {share} lalu buka tautannya di perangkat lain. Tautannya memang panjang, karena seluruh rakitanmu ada di dalamnya. Kalau yang ingin dipindahkan semuanya, pakai {export} dan {import}.', 'For one circuit, press {share} and open the link on the other device. The link is long because your whole build is inside it. To move everything at once, use {export} and {import}.'),
        },
      ],
    },
    {
      id: 'sim', name: L('Simulasi dan kode', 'Simulation and code'), items: [
        {
          id: 'real', q: L('Seberapa mirip simulasinya dengan rangkaian asli?', 'How close is the simulation to a real circuit?'),
          a: L('Breadboardnya dihitung dengan analisis simpul (MNA), metode yang juga dipakai oleh simulator SPICE, sehingga hukum Ohm dan Kirchhoff berlaku di setiap lubangnya. Nilai komponennya memakai angka tipikal dari datasheet. Di papan asli hasilnya akan sedikit berbeda karena toleransi komponen dan sambungan yang kurang rapat.', "The breadboard is solved with modified nodal analysis (MNA), the method SPICE simulators use, so Ohm's and Kirchhoff's laws hold at every hole. Part values are typical figures from datasheets. A real board will differ a little because of component tolerance and loose contacts."),
        },
        {
          id: 'where-code', q: L('Kodeku dijalankan di mana?', 'Where does my code run?'),
          a: L('Di perangkatmu sendiri. Sketsa Arduino diterjemahkan ke JavaScript, lalu dijalankan di Web Worker, yaitu jalur kerja yang terpisah dari halamannya. Karena terpisah, `while(1){}` pun tidak membuat halamannya macet dan tombol {stop} tetap bisa ditekan.', 'On your own device. The Arduino sketch is translated to JavaScript and runs in a Web Worker, a thread separate from the page. The page stays responsive even during `while(1){}`, and {stop} keeps working.'),
        },
        {
          id: 'functions', q: L('Fungsi Arduino apa saja yang bisa dipakai?', 'Which Arduino functions can I use?'),
          a: L('Yang dipakai sehari-hari sudah ada, misalnya `digitalWrite()`, `analogRead()`, `tone()`, `millis()`, `pulseIn()`, `attachInterrupt()`, dan `Serial`, ditambah pustaka `Servo`, `DHT`, `Adafruit_SSD1306`, `LiquidCrystal_I2C`, `Adafruit_NeoPixel`, dan `Adafruit_PWMServoDriver`. Pointer, `struct`, dan `class` buatan sendiri tidak didukung. Kalau kamu memakainya, kompilernya akan menunjuk barisnya dan memberi tahu bahwa Arduino IDE bisa menjalankannya.', 'The everyday ones are here, such as `digitalWrite()`, `analogRead()`, `tone()`, `millis()`, `pulseIn()`, `attachInterrupt()` and `Serial`, plus the libraries `Servo`, `DHT`, `Adafruit_SSD1306`, `LiquidCrystal_I2C`, `Adafruit_NeoPixel` and `Adafruit_PWMServoDriver`. Pointers, `struct` and your own `class` are not supported. If you use one, the compiler points at the line and tells you that the Arduino IDE can run it.'),
        },
        {
          id: 'boards', q: L('Papan apa saja yang bisa dipakai?', 'Which boards can I use?'),
          a: L('Ada Arduino Uno, Nano, dan Mega, ESP32 DevKit V1, ESP32-S3, NodeMCU ESP8266, Wemos D1 mini, Raspberry Pi Pico, STM32 Blue Pill, dan Raspberry Pi 4. Satu meja memuat satu papan. Raspberry Pi 4 ditulis dengan Python, sedangkan yang lain memakai kode Arduino. Bedanya bisa dilihat di halaman [Bandingkan komponen](/compare).', 'There are the Arduino Uno, Nano and Mega, the ESP32 DevKit V1, ESP32-S3, NodeMCU ESP8266, Wemos D1 mini, Raspberry Pi Pico, STM32 Blue Pill and Raspberry Pi 4. A table holds one board. The Raspberry Pi 4 is written in Python and all others take Arduino code. The [Compare parts](/compare) page shows how they differ.'),
        },
        {
          id: 'board', q: L('Apakah sketsanya jalan di papan asli?', 'Will my sketch run on a real board?'),
          a: L('Umumnya bisa, asalkan sketsanya hanya memakai fungsi dan pustaka Arduino. Kode dari {easy} ditulis dengan cara itu, jadi bisa disalin ke Arduino IDE setelah pustakanya dipasang. Beberapa contoh memakai objek yang hanya ada di situs ini, misalnya `robot`, `motor`, atau `imu`. Bagian itu perlu kamu ganti dengan pustaka untuk modulmu.', 'Usually, as long as it only uses Arduino functions and libraries. Code from {easy} is written that way, so you can paste it into the Arduino IDE once the libraries are installed. Some examples use objects that exist only on this site, such as `robot`, `motor` or `imu`. Swap those for the library that belongs to your module.'),
        },
        {
          id: 'danger', q: L('Bolehkah percobaan yang meledak ditiru dengan komponen asli?', 'Can I try the explosions with real parts?'),
          a: L('Jangan. Di sini asapnya cuma gambar. Kapasitor elektrolit yang terbalik bisa meletus ke arah wajah, dan baterai litium yang korsleting bisa terbakar. Untuk rangkaian asli, mulailah dari tegangan rendah dengan batas arus kecil, pakai kacamata pelindung, dan minta ditemani orang yang sudah berpengalaman.', 'Please do not. Here the smoke is only a drawing. A reversed electrolytic capacitor can burst towards your face, and a shorted lithium battery can catch fire. With real circuits, start at a low voltage with a small current limit, wear safety glasses, and work with someone experienced.'),
        },
      ],
    },
    {
      id: 'club', name: L('Kelas dan UKM', 'Classes and the club'), items: [
        {
          id: 'class', q: L('Bolehkah dipakai untuk kelas, praktikum, atau pertemuan klub?', 'Can I use it for a class, a lab session or a club meeting?'),
          a: L('Boleh. Siapkan satu rakitan, tekan {share}, lalu kirim tautannya ke peserta. Setiap orang mendapat salinannya sendiri, jadi perubahan di satu perangkat tidak memengaruhi yang lain. Untuk laporan praktikum, peserta bisa melampirkan gambar dari {sheet}.', 'Yes. Prepare one build, press {share} and send the link to the group. Everyone gets their own copy, so changes on one device do not touch the others. For a lab report, people can attach the picture from {sheet}.'),
        },
        {
          id: 'ukm', q: L('Apa itu UKM Robotika dan Otomasi?', 'What is UKM Robotika dan Otomasi?'),
          a: L('UKM adalah singkatan dari Unit Kegiatan Mahasiswa. UKM Robotika dan Otomasi adalah unit di Universitas Jambi yang belajar elektronika, mikrokontroler, dan robot sambil langsung mempraktikkannya. Situs ini dipelopori oleh unit itu, dan ceritanya ada di [halaman UKM](/ukm).', 'UKM stands for Unit Kegiatan Mahasiswa, the Indonesian name for a student activity unit. UKM Robotika dan Otomasi is the one at Universitas Jambi that learns electronics, microcontrollers and robots by building them. It pioneered this site, and [the club page](/ukm) tells you more.'),
        },
        {
          id: 'maker', q: L('Siapa yang membuat situs ini, dan ke mana mengirim masukan?', 'Who made this site, and where do I send feedback?'),
          a: L('Pembuatnya mahasiswa Informatika Universitas Jambi. Nama, foto, dan tombol untuk mengirim kendala, masukan, atau kritik ada di [halaman pengembang](/developer).', 'It was made by an Informatics student at Universitas Jambi. The name, a photo and the buttons for problems, ideas and criticism are on the [developer page](/developer).'),
        },
        {
          id: 'channels', q: L('Di mana kanal resmi UKM?', 'Where are the official club channels?'),
          a: L(`Di [portal Universitas Jambi](${LINKS.portal}), [Instagram](${LINKS.instagram}), dan [Facebook](${LINKS.facebook}).`, `On the [Universitas Jambi portal](${LINKS.portal}), [Instagram](${LINKS.instagram}) and [Facebook](${LINKS.facebook}).`),
        },
      ],
    },
  ],
} as const satisfies { groups: readonly { id: string; name: L10n; items: readonly QA[] }[]; [k: string]: unknown };
