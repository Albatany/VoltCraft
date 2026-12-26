import { L, type L10n } from './types';

/** What went wrong, as far as the notes from the developer care. */
export type Cause = 'current' | 'heat' | 'reverse' | 'volts' | 'pin' | 'short' | 'dark' | 'code' | 'crash' | 'huge' | 'many' | 'lab' | 'poke' | 'night' | 'party' | 'owl' | 'lost';

/** Notes hidden all over the site. Each one teases the person and leaves the fix to the line below it. */
export const JOKES: Record<Cause, readonly L10n[]> = {
  current: [
    L('Harga resistor lebih murah dari permen. LED ini baru saja membayar selisihnya', 'A resistor costs less than a sweet. This one just paid the difference'),
    L('Terang sekali ya. Sayangnya itu yang terakhir', 'That was bright. It was also the last time'),
    L('Arusnya masuk semua tanpa antre. Tukang atur antreannya bernama resistor', 'The current walked in without queueing. The person who runs the queue is called a resistor'),
    L('Resistornya sudah kusiapkan di katalog, gratis pula. Kamu memilih kembang api', 'I put resistors in the catalogue, free of charge. You chose fireworks'),
    L('Dia kuat menahan 20 mA dan sedikit harapan. Kamu memberinya terlalu banyak dua-duanya', 'It can take 20 mA and a little hope. You gave it too much of both'),
  ],
  heat: [
    L('Harum, tanda komponennya sudah matang. Sayang kita tidak sedang memasak', 'Smells like a well done component. Pity we are not cooking'),
    L('Suhu segitu pas untuk pisang goreng dan kurang pas untuk elektronik', 'That temperature is right for fried bananas and wrong for electronics'),
    L('Dia sudah bilang panas dari tadi. Tampilan termalnya saja yang belum kamu nyalakan', 'It did say it was getting hot. You just had the thermal view off'),
    L('Beban satu keluarga kamu titipkan ke badan sekecil itu. Wajar kalau dia mengundurkan diri', 'You handed a family sized load to something that small. It has resigned'),
    L('Selamat, kamu baru saja menciptakan pemanas ruangan sekali pakai', 'Congratulations, you have invented the single use space heater'),
  ],
  reverse: [
    L('Tanda plus dan minus itu dicetak supaya dibaca. Yang mencetak sekarang sedih', 'Somebody printed that plus and minus for you to read. They are sad now'),
    L('Kutubnya kamu tukar, nasibnya ikut tertukar', 'You swapped the polarity and its fate went along with it'),
    L('Pilihannya cuma dua dan kamu tetap mengambil yang satunya', 'It was a coin toss and you still picked the other side'),
    L('Dia tidak marah. Dia kecewa, lalu meletus', 'It was not angry. It was disappointed, and then it popped'),
    L('Kaki panjang ke plus. Hafalkan sambil menyapu serpihannya', 'Long leg to plus. Say it out loud while you sweep up'),
  ],
  volts: [
    L('Batasnya sudah tertulis di datasheet. Kamu membacanya sebagai tantangan', 'The limit is in the datasheet. You read it as a dare'),
    L('Modul ini lahir untuk 5 V. Kamu memberinya pengalaman spiritual', 'This module was born for 5 V. You gave it a spiritual experience'),
    L('Tegangan tinggi memang keren di film. Di breadboard hasilnya begini', 'High voltage looks great in films. On a breadboard it looks like this'),
    L('Knop tegangannya bisa diputar ke kiri juga, lho', 'The voltage knob turns to the left as well, you know'),
    L('Satu komponen gugur demi rasa penasaranmu. Catat angkanya supaya dia tidak gugur percuma', 'One part fell for your curiosity. Write the number down so it was worth it'),
  ],
  pin: [
    L('Pin itu tugasnya memberi perintah. Kamu menyuruhnya mengangkat galon', 'A pin is there to give orders. You asked it to carry the water jug'),
    L('Pin ini punya batas arus, dan kamu menganggapnya saran', 'This pin has a current limit, and you took it as a suggestion'),
    L('Satu pin gugur. Pin yang lain sekarang diam-diam takut padamu', 'One pin is gone. The others are quietly afraid of you now'),
    L('Transistor diciptakan untuk momen seperti ini. Dia menonton dari dalam laci', 'The transistor was invented for moments like this. It is watching from the drawer'),
  ],
  short: [
    L('Listrik selalu mengambil jalan paling gampang, persis mahasiswa menjelang deadline', 'Electricity always takes the easy way, just like students before a deadline'),
    L('Kamu berhasil membuat penghangat tangan. Rangkaiannya sendiri belum jalan', 'You have built a hand warmer. The circuit itself is still off'),
    L('Plus ketemu minus tanpa pendamping. Catu dayanya yang malu', 'Plus met minus without a chaperone. The power supply is blushing'),
    L('Untung di sini ada batas arus. Kalau pakai LiPo, bab berikutnya berjudul Pemadam Kebakaran', 'Lucky there is a current limit here. With a LiPo the next chapter is called Fire Brigade'),
  ],
  dark: [
    L('Mikrokontrolernya pingsan karena kelaparan listrik', 'The microcontroller fainted from hunger'),
    L('Papannya mati. Sudah cek kabel, atau langsung menyalahkan kodenya?', 'The board is off. Did you check the wires, or go straight to blaming the code?'),
    L('Port USB-nya menyerah duluan sebelum kamu', 'The USB port gave up before you did'),
  ],
  code: [
    L('Compiler tidak memusuhimu. Dia cuma terlalu jujur', 'The compiler has nothing against you. It is painfully honest, that is all'),
    L('Kodenya sudah bagus, tinggal dibuat benar', 'The code is lovely. All it needs now is to be correct'),
    L('Baris itu kelihatan benar sampai compiler ikut membaca', 'That line looked fine until the compiler read it too'),
    L('Coba jelaskan baris itu ke bebek karet. Kalau bebeknya ikut bingung, berarti ketemu', 'Explain that line to a rubber duck. If the duck looks confused, you found it'),
    L('Programmer senior juga salah ketik. Mereka membaca pesan error-nya, lalu pura-pura tenang', 'Senior programmers make typos too. They read the error message and pretend to be calm'),
  ],
  crash: [
    L('Sketsanya sempat lari kencang, lalu tersandung barisnya sendiri', 'The sketch was running nicely until it tripped over its own line'),
    L('Di papan asli gejala ini bernama restart misterius. Di sini kamu dapat nomor barisnya', 'On a real board this is called a mysterious restart. Here you get the line number'),
    L('Lolos compiler belum tentu lolos kenyataan. Sketsamu baru saja membuktikannya', 'Passing the compiler is one thing. Your sketch has just met reality'),
  ],
  huge: [
    L('Papan sebesar itu belum dijual di toko mana pun, jadi kuberi yang paling besar saja', 'No shop sells a board that size, so here is the biggest one I have'),
    L('Laptopmu memohon supaya aku tidak menuruti angka itu', 'Your laptop begged me not to go along with that number'),
    L('Ini mau breadboard atau lapangan futsal?', 'Is this going to be a breadboard or a football pitch?'),
  ],
  many: [
    L('Papannya sudah penuh sampai kabelnya susah bernapas', 'The board is so full that the wires can hardly breathe'),
    L('Kalau ditambah satu lagi, yang meledak giliran browsernya', 'Add one more and the next thing to explode is the browser'),
  ],
  lab: [
    L('Kamu menekan tombol bertuliskan Rusakkan, lalu kaget karena rusak', 'You pressed a button that says Break it, and now you look surprised'),
    L('Tenang, yang ini memang sengaja. Di bengkel sungguhan alasannya harus lebih kreatif', 'Relax, this one was on purpose. In a real workshop you would need a better excuse'),
    L('Merusak di sini gratis. Merusak di lab kampus ada formulirnya', 'Breaking it here is free. In the campus lab there is a form to fill in'),
    L('Asapnya cuma gambar, pelajarannya asli', 'The smoke is only a drawing, but the lesson is real'),
  ],
  poke: [
    L('Jangan ditowel, masih panas', 'Do not poke it, it is still hot'),
    L('Dia minta kamu meminta maaf ke semua resistor yang pernah kamu lewatkan', 'It wants an apology for every resistor you ever skipped'),
    L('Pesan rahasia dari developer: kalau sudah gosong, minimal kamu tahu batasnya', 'A secret note from the developer: now that it is burnt, at least you know the limit'),
    L('Psst. Tekan Ganti baru, nanti dia wangi lagi', 'Psst. Press Replace it and it will smell nice again'),
  ],
  party: [
    L('Selesai. Pesannya tersampaikan, resistornya tidak', 'Done. The message got through and the resistors did not'),
    L('Ucapan paling hangat yang pernah kubuat, sampai 263 °C', 'The warmest greeting I ever made, all the way to 263 °C'),
    L('Bilang ke yang dapat ucapan ini, para resistor itu gugur demi dia', 'Tell whoever this was for that the resistors fell for them'),
  ],
  owl: [
    L('Kamu mengetuk burung hantu ini lima kali. Dia nokturnal, jadi tolong pelan sedikit', 'You tapped this owl five times. It is nocturnal, so please keep it down'),
    L('Pesan rahasia ditemukan. Hadiahnya resistor 220 Ω, silakan ambil sendiri di katalog', 'Secret note found. Your prize is a 220 Ω resistor, help yourself in the catalogue'),
    L('Kalau sempat mengetuk logo, berarti rangkaianmu sudah beres semua, kan?', 'If there is time to tap the logo, your circuit must be finished, right?'),
  ],
  lost: [
    L('Robotnya memilih jalan hidup sendiri. Garisnya masih menunggu di belakang', 'The robot has chosen its own path in life. The line is still waiting behind it'),
    L('Keluar garis dengan penuh percaya diri. Percaya dirinya boleh ditiru, arahnya jangan', 'It left the line with total confidence. The confidence is worth copying, the direction less so'),
    L('Kata robotnya, ini jalan pintas', 'The robot insists this is a shortcut'),
    L('Di lomba sungguhan, juri sekarang pura-pura mencatat sesuatu', 'At a real race the judge would now pretend to write something down'),
  ],
  night: [
    L('Jam segini masih menyolder? Rangkaiannya masih ada besok pagi', 'Still soldering at this hour? The circuit will be here in the morning'),
  ],
};
/** For people who keep going. */
export const MILESTONES: Readonly<Record<number, L10n>> = {
  5: L('Lima komponen gosong. Kamu resmi menyandang gelar Sarjana Asap', 'Five parts burnt. You have earned a Bachelor of Smoke'),
  10: L('Sepuluh. Toko elektronik mengirim salam dan kartu anggota', 'Ten. The parts shop sends its regards and a loyalty card'),
  25: L('Dua puluh lima. Kucing tetangga ikut batuk', 'Twenty five. The cat next door has started coughing'),
  50: L('Lima puluh. Alarm asapnya sudah kami lepas karena kecapekan', 'Fifty. We took the smoke alarm down because it was tired'),
  100: L('Seratus komponen gosong. Edison juga sering gagal, tapi dia mencatat', 'A hundred parts burnt. Edison failed a lot too, but he took notes'),
};
export const EGG = {
  from: L('Catatan developer', 'Note from the developer'),
  tip: L('Cara membetulkannya', 'How to fix it'),
  count: L('Korban sejauh ini: {n}', 'Casualties so far: {n}'),
  close: L('Tutup catatan', 'Close the note'),
} as const;
