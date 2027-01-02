// Terbitkan situs ke Vercel, dan minta semua perangkat memulai dari meja yang kosong.
//
//   npm run deploy:bersih               situs baru, rakitan dan kode yang tersimpan di semua perangkat dihapus
//   npm run deploy:bersih -- --semua    sama, ditambah skor kuis dan pilihan suara
//   npm run deploy:bersih -- --coba     hanya menunjukkan apa yang akan dilakukan
//
// Setiap simpanan di perangkat pengunjung membawa nomor. Perintah ini menaikkan nomor itu di kode situsnya, jadi
// simpanan dengan nomor lama langsung dibuang saat pengunjung membuka situsnya lagi, tanpa menunggu 48 jam.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..'), file = join(root, 'src/lib/v2/generation.ts');
const known = ['--semua', '--coba'], asked = process.argv.slice(2), strange = asked.filter((a) => !known.includes(a));
const all = asked.includes('--semua'), dry = asked.includes('--coba');
const stop = (text) => { console.error(`\n${text}\n`); process.exit(1); };

if (strange.length) stop(`Pilihan ${strange.join(' ')} tidak dikenal. Yang ada hanya ${known.join(' dan ')}.`);
if (!existsSync(join(root, '.vercel/project.json'))) stop('Folder ini belum tersambung ke proyek Vercel. Jalankan "vercel link" dulu, lalu ulangi.');

const before = readFileSync(file, 'utf8');
/** Menit sejak 1970, supaya nomor baru selalu lebih besar walaupun perubahan sebelumnya tidak ikut disimpan di git. */
const minute = Math.floor(Date.now() / 60_000);
const raise = (text, name) => {
  const line = new RegExp(`(export const ${name} = )(\\d+);`), found = line.exec(text);
  if (!found) stop(`Baris ${name} tidak ditemukan di src/lib/v2/generation.ts, jadi tidak ada yang diubah.`);
  return text.replace(line, `$1${Math.max(minute, Number(found[2]) + 1)};`);
};
const after = all ? raise(raise(before, 'GENERATION'), 'EVERYTHING') : raise(before, 'GENERATION');
const number = /GENERATION = (\d+)/.exec(after)[1];

console.log(`\nNomor simpanan baru: ${number}`);
console.log(all ? 'Yang dihapus: rakitan, kode, teka-teki, kemajuan sertifikat, skor kuis, dan pilihan suara' : 'Yang dihapus: rakitan, kode, teka-teki, dan kemajuan sertifikat. Skor kuis, bahasa, dan tema tetap ada.');
if (dry) { console.log('Ini hanya percobaan. Tidak ada yang diubah dan tidak ada yang diterbitkan.\n'); process.exit(0); }

writeFileSync(file, after);
const back = () => writeFileSync(file, before);
process.on('SIGINT', () => { back(); process.exit(130); });
const { status, error } = spawnSync('vercel', ['deploy', '--prod', '--yes'], { cwd: root, stdio: 'inherit', shell: process.platform === 'win32' });
if (error || status !== 0) {
  back();
  stop(error?.code === 'ENOENT' ? 'Perintah vercel belum terpasang di komputer ini.' : 'Gagal diterbitkan, jadi nomornya dikembalikan seperti semula. Situs yang lama masih berjalan.');
}
console.log('\nSelesai. Simpanan lama di setiap perangkat akan terhapus begitu situsnya dibuka atau dimuat ulang.');
console.log('Supaya nomornya ikut tercatat di GitHub, simpan juga perubahan di src/lib/v2/generation.ts.\n');
