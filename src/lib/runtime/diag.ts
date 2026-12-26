import type { ChipId } from '../chips';
import { fill, L, type L10n } from '../i18n/types';

export type Board = ChipId;
export interface Diag {
  line: number;
  col: number;
  len: number;
  severity: 'error' | 'warning';
  msg: L10n;
}

export type Slots = Record<string, string | number | L10n>;
/** What a message says was expected or found, where it is a kind of thing instead of a sign. */
export const WANT = { value: L('nilai', 'a value'), name: L('nama', 'a name'), type: L('tipe', 'a type'), end: L('akhir kode', 'the end of the code'), line: L('akhir baris', 'the end of the line'), space: L('spasi', 'spaces') };
/** Plain-language compiler messages. `{x}` slots are filled at the call site. */
export const MSG = {
  semicolon: L('Kurang tanda `;` di akhir perintah ini', 'This statement is missing its `;` at the end'),
  expected: L('Di sini seharusnya ada `{want}`, tetapi yang ditemukan `{got}`', 'Expected `{want}` here, but found `{got}`'),
  unclosed: L('Tanda `{open}` ini belum ditutup dengan `{close}`', 'This `{open}` is never closed with `{close}`'),
  extraBrace: L('Ada `}` berlebih. Mungkin blok sebelumnya sudah ditutup.', 'There is an extra `}`. The block before it may already be closed.'),
  smartQuote: L('Ini tanda kutip melengkung dari dokumen atau chat. Ganti dengan kutip lurus `"`.', 'This is a curly quote from a document or chat. Replace it with a straight `"`.'),
  badChar: L('Karakter `{x}` tidak dikenal dalam kode Arduino', 'The character `{x}` has no meaning in Arduino code'),
  openString: L('Teks ini belum ditutup dengan tanda kutip `"`', 'This text is never closed with a `"`'),
  openComment: L('Komentar `/*` ini belum ditutup dengan `*/`', 'This `/*` comment is never closed with `*/`'),
  unknown: L('`{x}` belum dideklarasikan', '`{x}` was never declared'),
  unknownDid: L('`{x}` belum dideklarasikan. Maksudmu `{y}`?', '`{x}` was never declared. Did you mean `{y}`?'),
  unknownType: L('`{x}` bukan tipe data yang dikenal. Maksudmu `{y}`?', '`{x}` is not a known type. Did you mean `{y}`?'),
  notFunction: L('`{x}` bukan fungsi, jadi tidak bisa dipanggil dengan `()`', '`{x}` is not a function, so it cannot be called with `()`'),
  argCount: L('`{x}` butuh {want} argumen, tetapi diberi {got}', 'Wrong number of arguments for `{x}`: it needs {want} and got {got}'),
  noMethod: L('`{o}` tidak punya perintah `{x}`. Yang tersedia: {list}.', '`{o}` has no `{x}`. Available: {list}.'),
  noMembers: L('`{x}` tidak punya perintah dengan titik', '`{x}` has nothing to call with a dot'),
  textMath: L('C++ tidak bisa menggabungkan teks dengan `+` begitu saja. Tulis `String({x}) + ...`.', 'C++ cannot join plain text with `+`. Write `String({x}) + ...`.'),
  textToNumber: L('Teks tidak bisa langsung menjadi angka. Pakai `.toInt()` atau `.toFloat()`.', 'Text cannot become a number by itself. Use `.toInt()` or `.toFloat()`.'),
  numberToText: L('Angka tidak bisa langsung menjadi teks. Pakai `String(...)`.', 'A number cannot become text by itself. Use `String(...)`.'),
  badOperand: L('Operator `{x}` tidak bisa dipakai pada {t}', 'The operator `{x}` does not work on {t}'),
  voidValue: L('`{x}` tidak menghasilkan nilai, jadi hasilnya tidak bisa dipakai', '`{x}` returns nothing, so its result cannot be used'),
  notAssignable: L('Sisi kiri `=` harus sebuah variabel', 'The left side of `=` must be a variable'),
  constAssign: L('`{x}` adalah `const`, jadi nilainya tidak bisa diubah', '`{x}` is `const`, so it cannot be changed'),
  notArray: L('`{x}` bukan array, jadi tidak bisa memakai `[ ]`', '`{x}` is not an array, so it cannot use `[ ]`'),
  arraySize: L('Ukuran array harus berupa angka tetap yang lebih besar dari 0', 'An array size must be a fixed number above 0'),
  duplicate: L('`{x}` sudah dideklarasikan di tempat ini', '`{x}` is already declared here'),
  noSetup: L('Sketsa harus punya `void setup() { }`, yang dijalankan sekali saat papan menyala', 'A sketch must have `void setup() { }`, which runs once at power up'),
  noLoop: L('Sketsa harus punya `void loop() { }`, yang dijalankan berulang-ulang', 'A sketch must have `void loop() { }`, which runs over and over'),
  elseAlone: L('`else` ini tidak punya `if`. Cek apakah ada `;` setelah `if (...)`.', 'This `else` has no `if`. Check for a stray `;` after `if (...)`.'),
  outsideLoop: L('`{x}` hanya bisa dipakai di dalam perulangan', '`{x}` only works inside a loop'),
  returnValue: L('Fungsi `{x}` harus mengembalikan sebuah nilai', 'The function `{x}` must return a value'),
  returnVoid: L('Fungsi `{x}` bertipe `void`, jadi tidak boleh mengembalikan nilai', 'The function `{x}` is `void`, so it cannot return a value'),
  unsupported: L('`{x}` belum didukung di simulator ini. Di Arduino IDE asli fitur ini ada.', '`{x}` is not supported in this simulator. The real Arduino IDE has it.'),
  ready: L('Tipe `{x}` tidak ada di simulator ini. Pakai objek `{y}` yang sudah disiapkan.', 'The type `{x}` is not in this simulator. Use the ready-made object `{y}` instead.'),
  noLibrary: L('Pustaka `{x}` tidak ada di simulator ini', 'The library `{x}` is not in this simulator'),
  outsideFunction: L('Perintah harus berada di dalam `setup()`, `loop()`, atau fungsi lain', 'Statements must be inside `setup()`, `loop()` or another function'),
  caseLabel: L('`case` butuh angka tetap', '`case` needs a fixed number'),
  pinRange: L('Pin {x} tidak ada di {board}. Pakai {range}.', 'Pin {x} does not exist on the {board}. Use {range}.'),
  pinFlash: L('GPIO {x} tersambung ke memori flash atau PSRAM di dalam modul, jadi papannya macet kalau pin ini dipakai', 'GPIO {x} is wired to the flash or PSRAM inside the module, so using it crashes the board'),
  pinStrap: L('Pin {x} adalah pin strapping, dibaca saat boot. Beban di pin ini bisa membuat {board} gagal menyala.', 'Pin {x} is a strapping pin, read at boot. A load on it can stop the {board} from starting.'),
  pinRead: L('Pin {x} hanya bisa membaca, jadi tidak bisa menyalakan apa pun. Pakai pin lain untuk keluaran.', 'Pin {x} can only read, so it cannot switch anything. Use another pin for an output.'),
  pinPull: L('Pin {x} tidak punya pull-up di dalamnya. Pasang resistor 10 kΩ ke 3V3, atau pakai pin lain.', 'Pin {x} has no pull-up inside. Fit a 10 kΩ resistor to 3V3, or use another pin.'),
  pinIrq: L('Pin {x} tidak bisa memicu interrupt di {board}. Yang bisa: {list}.', 'Pin {x} cannot trigger an interrupt on the {board}. These can: {list}.'),
  pinNames: L('Di {board} pin ditulis dengan namanya, misalnya `PB12` atau `PC13`, karena angka {x} menunjuk ke pin lain', 'On the {board} pins are written by name, such as `PB12` or `PC13`, because the number {x} points to another pin'),
  pinUsb: L('GPIO {x} dipakai oleh jalur USB, jadi port USB bawaannya akan terputus', 'GPIO {x} carries USB, so the native USB port will drop out'),
  pinPwm: L('Pin {x} tidak punya PWM di {board}, jadi `analogWrite` hanya memberi 0 V atau {v}. Pin PWM: {list}.', 'Pin {x} has no PWM on the {board}, so `analogWrite` only gives 0 V or {v}. PWM pins: {list}.'),
  pinAnalog: L('Pin {x} tidak punya ADC. Pakai {range}.', 'Pin {x} has no ADC. Use {range}.'),
  pinAdc2: L('GPIO {x} memakai ADC2, yang tidak bisa dibaca saat Wi-Fi aktif. Pakai {range}.', 'GPIO {x} uses ADC2, which cannot be read while Wi-Fi is on. Use {range}.'),
  noPinMode: L('Pin {x} ditulis tanpa `pinMode({x}, OUTPUT)`. Arusnya hanya lewat pull-up, jadi LED menyala redup.', 'Pin {x} is written without `pinMode({x}, OUTPUT)`. Only the pull-up drives it, so an LED glows dimly.'),
  noSerialBegin: L('`Serial` dipakai tanpa `Serial.begin(9600)` di `setup()`, jadi tidak ada yang tampil', '`Serial` is used without `Serial.begin(9600)` in `setup()`, so nothing appears'),
  assignInIf: L('Tanda `=` mengisi nilai, sedangkan untuk membandingkan dipakai `==`. Di sini kondisinya hanya mengikuti nilai yang diisi.', 'A single `=` assigns a value, and `==` compares. Here the condition just follows the value that was assigned.'),
  emptyBody: L('Tanda `;` ini mengakhiri `{x}`, jadi blok di bawahnya selalu dijalankan', 'This `;` ends the `{x}`, so the block below it always runs'),
  uselessCompare: L('`==` hanya membandingkan dan tidak mengubah apa pun. Maksudmu `=`?', '`==` only compares and changes nothing. Did you mean `=`?'),
  overflow: L('Hasilnya {x}, melewati batas `int` 16-bit (32.767) di {board}, dan berubah menjadi {y}. Tulis salah satu angkanya dengan `UL`.', 'The result is {x}, past the 16-bit `int` limit (32,767) on the {board}, so it becomes {y}. Put `UL` after one of the numbers.'),
  narrow: L('Nilai {x} tidak muat di `{t}` dan berubah menjadi {y}', 'The value {x} does not fit in `{t}` and becomes {y}'),
  divideZero: L('Ada pembagian dengan nol. Di papan asli, Uno memberi hasil acak dan ESP32 akan restart.', 'This divides by zero. On real boards the Uno returns nonsense and the ESP32 restarts.'),
  outOfBounds: L('Indeks {x} di luar array yang berisi {n} elemen (0 sampai {last}). Di papan asli, isi memori lain bisa ikut rusak.', 'Index {x} is outside an array of {n} elements (0 to {last}). On a real board this can corrupt other memory.'),
  stackOverflow: L('Fungsi memanggil dirinya sendiri terlalu dalam dan menghabiskan RAM', 'A function calls itself too deeply and has used up the RAM'),
  internal: L('Sketsa berhenti: {x}', 'The sketch stopped: {x}'),
  // Python on the Raspberry Pi
  pyColon: L('Baris `{x}` ini butuh titik dua `:` di ujungnya', 'This `{x}` line needs a colon `:` at its end'),
  pyBlock: L('Baris di bawah `{x}` harus menjorok ke dalam, biasanya 4 spasi', 'The lines below `{x}` have to be indented, usually by 4 spaces'),
  pyIndent: L('Jarak di awal baris ini tidak sama dengan baris lain di bloknya', 'The space in front of this line does not match the other lines of its block'),
  pyMore: L('Baris ini menjorok padahal tidak berada di dalam blok', 'This line is indented although it is not inside a block'),
  pyBrace: L('Python tidak memakai `{ }` untuk blok. Pakai `:` lalu jorokkan baris di bawahnya.', 'Python does not use `{ }` for blocks. Use `:` and indent the lines below.'),
  pyEquals: L('Untuk membandingkan pakai `==`, karena satu `=` artinya mengisi nilai', 'Use `==` to compare, because a single `=` fills in a value'),
  pySketch: L('Ini kode Arduino, sedangkan Raspberry Pi memakai Python. Pilih contoh Python di menu atas, lalu ubah dari situ.', 'This is Arduino code, while a Raspberry Pi speaks Python. Pick a Python example from the menu above and change it from there.'),
  pyPrint: L('`print` butuh tanda kurung, jadi tulis `print(...)`', '`print` needs parentheses, so write `print(...)`'),
  pySemi: L('Python tidak butuh `;` di akhir baris', 'Python does not need a `;` at the end of a line'),
  pyStray: L('Titik dua ini tidak pada tempatnya. `:` hanya dipakai di akhir baris seperti `if`, `while`, dan `def`.', 'This colon is out of place. `:` only ends lines such as `if`, `while` and `def`.'),
  pyJoin: L('Ada sesuatu yang kurang sebelum `{x}`, misalnya koma atau tanda kurung', 'Something is missing before `{x}`, such as a comma or a parenthesis'),
  pyAlone: L('`{x}` ini tidak punya pasangan `{y}` di atasnya. Cek jarak di awal barisnya.', 'This `{x}` has no `{y}` above it. Check the space in front of the line.'),
  pyWord: L('Python memakai kata `{y}`, bukan `{x}`', 'Python uses the word `{y}` where other languages write `{x}`'),
  pyChar: L('Karakter `{x}` tidak dikenal dalam Python', 'The character `{x}` has no meaning in Python'),
  pyName: L('`{x}` bukan nama yang sah, karena nama tidak boleh diawali angka', '`{x}` is not a valid name, because a name cannot start with a digit'),
  pyWordTaken: L('`{x}` sudah punya arti di Python, jadi tidak bisa dipakai sebagai nama', '`{x}` already means something in Python, so it cannot be a name'),
  pyExtra: L('Ada `{x}` berlebih yang tidak punya pasangan', 'There is an extra `{x}` without a partner'),
  pyPlus: L('Python tidak punya `++` atau `--`. Tulis `{x} += 1`.', 'Python has no `++` or `--`. Write `{x} += 1`.'),
  pyOrder: L('Nilai yang bernama harus ditulis paling belakang', 'Values with a name have to come last'),
  pyImports: L('Tulis satu modul saja di setiap baris `import`', 'Write only one module on each `import` line'),
  pyLater: L('`{x}` belum didukung di simulator ini. Di Raspberry Pi asli bisa.', '`{x}` is not supported in this simulator. A real Raspberry Pi has it.'),
  pyNoModule: L('Modul `{x}` tidak ada di simulator ini. Yang paling sering dipakai: {list}.', 'The module `{x}` is not in this simulator. The most common ones are {list}.'),
  pyNoName: L('`{x}` dari `{m}` tidak ada di simulator ini', '`{x}` from `{m}` is not in this simulator'),
  pyNoNameDid: L('`{m}` tidak punya `{x}`. Maksudmu `{y}`?', '`{m}` has no `{x}`. Did you mean `{y}`?'),
  pyUnknown: L('`{x}` belum pernah diisi atau diimpor', '`{x}` was never filled in or imported'),
  pyImport: L('`{x}` belum diimpor. Tambahkan `{y}` di baris paling atas.', '`{x}` is not imported yet. Add `{y}` at the very top.'),
  pyUnbound: L('`{x}` dipakai sebelum diisi. Kalau maksudmu variabel di luar fungsi, tulis `global {x}` di baris pertama fungsinya.', '`{x}` is used before it has a value. If you mean the variable outside the function, write `global {x}` on its first line.'),
  pyReturn: L('`return` hanya bisa dipakai di dalam fungsi', '`return` only works inside a function'),
  pyCall: L('`{x}` baru disebut namanya. Tulis `{x}()` supaya benar-benar dijalankan.', 'This only names `{x}`. Write `{x}()` to make it happen.'),
  pyNoWait: L('Perulangan ini tidak punya `sleep`, jadi prosesornya bekerja penuh terus. Tambahkan `sleep(0.1)`.', 'This loop has no `sleep`, so the processor runs flat out. Add `sleep(0.1)`.'),
  pyRaise: L('Program berhenti: {x}', 'The program stopped: {x}'),
  pyDid: L('`{x}` tidak dikenal. Maksudmu `{y}`?', '`{x}` is unknown. Did you mean `{y}`?'),
  pyZero: L('Ada pembagian dengan nol, dan Python langsung menghentikan programnya', 'This divides by zero, and Python stops the program right there'),
  pyDeep: L('Fungsi ini memanggil dirinya sendiri terlalu dalam, jadi Python menghentikannya', 'This function calls itself too deeply, so Python stops it'),
  pyType: L('`{op}` tidak bisa dipakai untuk {a} dan {b}', '`{op}` does not work with {a} and {b}'),
  pyNotFor: L('`{op}` tidak bisa dipakai untuk {a}', '`{op}` does not work with {a}'),
  pyJoinText: L('Teks hanya bisa disambung dengan teks, sedangkan ini {t}. Tulis `str(...)` di sekelilingnya, atau pakai f-string.', 'Text only joins with text, and this is {t}. Put `str(...)` around it, or use an f-string.'),
  pyNumber: L('`{x}` butuh angka, tetapi yang diberikan {t}', '`{x}` needs a number, but it got {t}'),
  pyWhole: L('`{x}` butuh bilangan bulat. Pakai `int(...)` dulu.', '`{x}` needs a whole number. Put it through `int(...)` first.'),
  pyValue: L('`{x}` tidak bisa diubah menjadi {t}', '`{x}` cannot become {t}'),
  pyBetween: L('`{x}` harus antara {a} dan {b}', '`{x}` has to be between {a} and {b}'),
  pyIndex: L('Nomor {i} tidak ada, karena isinya hanya {n}. Hitungannya mulai dari 0.', 'There is no number {i}, because it only holds {n}. Counting starts at 0.'),
  pyKey: L('Kunci {x} tidak ada di dictionary ini', 'The key {x} is not in this dictionary'),
  pyAttr: L('`{o}` tidak punya `{x}`', '`{o}` has no `{x}`'),
  pyAttrDid: L('`{o}` tidak punya `{x}`. Maksudmu `{y}`?', '`{o}` has no `{x}`. Did you mean `{y}`?'),
  pyReadOnly: L('`{x}` di `{o}` hanya bisa dibaca', '`{x}` of `{o}` can only be read'),
  pyFixed: L('Isi {t} tidak bisa diganti satu per satu', 'The items of {t} cannot be changed one by one'),
  pyNoItem: L('Tidak ada isi yang bisa diambil dengan `[ ]` dari {t}', 'There is nothing to take with `[ ]` from {t}'),
  pyLoop: L('`for` tidak bisa berjalan di atas {t}. Untuk mengulang beberapa kali, pakai `range(...)`.', '`for` cannot walk over {t}. To repeat something a few times use `range(...)`.'),
  pyUnpack: L('Butuh {n} nilai, tetapi yang diberikan {got}', 'This needs {n} values, but {got} arrived'),
  pyFormat: L('Format `:{x}` tidak dikenal. Contoh yang benar: `:.2f`.', 'The format `:{x}` is unknown. One that works: `:.2f`.'),
  pyKeyword: L('`{f}` tidak mengenal `{x}=`', '`{f}` does not know `{x}=`'),
  pyMissing: L('`{f}` masih butuh nilai untuk `{x}`', '`{f}` still needs a value for `{x}`'),
  pyModuleCall: L('`{x}` adalah modul. Panggil salah satu isinya, misalnya `{x}.sesuatu()`.', '`{x}` is a module. Call something inside it, such as `{x}.something()`.'),
  pyWith: L('`with` tidak bisa dipakai untuk {t}', '`with` does not work with {t}'),
  pyFull: L('Daftarnya terlalu panjang. Mungkin perulangannya tidak pernah berhenti?', 'This list has grown too long. Maybe the loop never ends?'),
  pyPin: L('GPIO {x} tidak ada. Pakai nomor 2 sampai 27, yaitu angka di belakang tulisan GPIO.', 'There is no GPIO {x}. Use 2 to 27, the number after the word GPIO.'),
  pyNeo: L('NeoPixel di Raspberry Pi hanya bisa di GPIO 10, 12, 18, atau 21', 'On a Raspberry Pi a NeoPixel only works on GPIO 10, 12, 18 or 21'),
  pyUsed: L('GPIO {x} sudah dipakai alat lain di kode ini', 'GPIO {x} is already used by something else in this code'),
  pyMode: L('Tulis `GPIO.setmode(GPIO.BCM)` dulu sebelum memakai pin', 'Write `GPIO.setmode(GPIO.BCM)` before you use a pin'),
  pySetup: L('Pin {x} belum disiapkan dengan `GPIO.setup(...)`', 'Pin {x} has not been prepared with `GPIO.setup(...)`'),
  pyOutput: L('Pin {x} disiapkan untuk arah yang lain. Cek `GPIO.OUT` atau `GPIO.IN` di `GPIO.setup`.', 'Pin {x} was set up the other way round. Check `GPIO.OUT` or `GPIO.IN` in `GPIO.setup`.'),
} satisfies Record<string, L10n>;

export type MsgKey = keyof typeof MSG;
export const message = (k: MsgKey, v: Slots = {}) => fill(MSG[k], v);

/** Thrown while a sketch runs, carrying the line it happened on. */
export class SketchError extends Error {
  constructor(readonly key: MsgKey, readonly slots: Slots, public line: number) {
    super(key);
  }
}

/** Edit distance with swaps, used for spelling suggestions. */
export function closest(word: string, pool: Iterable<string>): string | null {
  const w = word.toLowerCase();
  let best: string | null = null;
  let score = Math.max(1, Math.floor(word.length / 3)) + 0.5;
  for (const c of pool) {
    if (c === word) continue;
    const t = c.toLowerCase();
    if (Math.abs(t.length - w.length) > 3) continue;
    const d: number[][] = Array.from({ length: w.length + 1 }, (_, i) => [i, ...Array<number>(t.length).fill(0)]);
    for (let j = 0; j <= t.length; j++) d[0][j] = j;
    for (let i = 1; i <= w.length; i++) for (let j = 1; j <= t.length; j++) {
      const cost = w[i - 1] === t[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && w[i - 1] === t[j - 2] && w[i - 2] === t[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
    const s = d[w.length][t.length] + (t === w ? 0 : 0.1);
    if (s < score) { score = s; best = c; }
  }
  return best;
}
