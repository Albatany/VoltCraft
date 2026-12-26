import { L } from '../../i18n/types';
import { AMBIENT, LED } from '../../physics/ratings';
import type { Hw } from '../../runtime/hw';
import { display as board } from '../boards/display';
import { note, P, part, read, sk } from '../common';
import type { Figure } from '../types';

export const lit = (hw: Hw) => { const f = hw.oled; if (!f?.on) return 0; let n = 0; for (const b of f.px) for (let v = b; v; v &= v - 1) n++; return f.invert ? 8192 - n : n; };

export const display: Figure = {
  id: 'display', board, mcu: 'uno', wiring: { i2c: [0x3c, 0x27] }, need: ['usb'],
  hook: [['SDA (A4)', 'SDA'], ['SCL (A5)', 'SCL'], ['5V', 'VCC'], ['GND', 'GND']],
  parts: {
    usb: P.usb, pull: P.pullI2c, cs: P.c100, ledP: P.ledP, q1: part(L('Resistor transistor lampu latar', 'Backlight transistor resistor'), 'Mengatur arus basis transistor, yang menyalakan dan mematikan lampu latar LCD dari kode', 'Sets the base current of the transistor that switches the LCD backlight from your code'),
    oled: part('OLED SSD1306', 'Punya 128 × 64 titik yang bercahaya sendiri, jadi tidak perlu lampu latar. Seluruh gambarnya disimpan di RAM sebesar 1 KB.', 'Has 128 × 64 dots that make their own light, so it needs no backlight. The whole picture takes 1 KB of RAM.'),
    lcd: part('LCD 16x2', 'Dua baris berisi enam belas huruf. Modelnya sudah lama, tetapi harganya murah dan tulisannya tetap terbaca di bawah matahari.', 'Two rows of sixteen letters. It is an old design, but it is cheap and you can still read it in sunlight.'),
    exp: part('PCF8574', 'Mengubah dua kabel I2C menjadi delapan keluaran, supaya LCD tidak menghabiskan enam pin Arduino', 'Turns two I2C wires into eight outputs, so the LCD does not take up six Arduino pins'),
    trim: part(L('Trimpot kontras', 'Contrast trimmer'), 'Kalau LCD-nya menyala tetapi kosong, coba putar trimpot ini dulu', 'If the LCD is lit but blank, try turning this first'),
    adr: part(L('Jumper alamat', 'Address jumpers'), 'Mengubah alamat PCF8574 dari 0x27 ke 0x20', 'Change the PCF8574 address from 0x27 down to 0x20'),
    jbl: part(L('Jumper lampu latar', 'Backlight jumper'), 'Kalau jumper ini dilepas, lampu latarnya tetap mati', 'While this jumper is off, the backlight stays off'), hdr: part(L('Header I2C', 'I2C header'), 'Kedua layar berbagi dua kabel yang sama karena alamatnya berbeda', 'Both screens share the same two wires because their addresses differ'),
  },
  controls: [],
  sim: ({ hw }) => {
    const n = lit(hw);
    return {
      read: [read('Titik OLED menyala', 'OLED dots lit', `${n} / 8192`), read('Alamat OLED', 'OLED address', '0x3C', 'ok'), read('Alamat LCD', 'LCD address', '0x27', 'ok'), read('Arus OLED', 'OLED current', `${(3 + (n / 8192) * 17).toFixed(1)} mA`)],
      heat: { oled: AMBIENT + 2 + (n / 8192) * 10, lcd: hw.lcd?.light ? AMBIENT + 8 : AMBIENT, exp: AMBIENT + 3 },
      glow: { ledP: { hex: LED.green.hex, level: 0.8 } }, tag: { oled: '0x3C', lcd: '0x27', usb: '5.00 V' }, inputs: {},
    };
  },
  notes: [
    note('Kapan layar berubah', 'When the screen changes', 'Setiap perintah menggambar hanya mengubah 1024 byte di RAM Arduino, yang disebut framebuffer. Layarnya baru berubah saat display.display() mengirim semuanya sekaligus.', 'Every drawing command only changes 1024 bytes in the Arduino RAM, called the framebuffer. The screen changes when display.display() sends all of it at once.', '128 × 64 / 8 = 1024 byte'),
    note('Mencari alamat layar', 'Finding the screen address', 'Kalau layarnya tidak menyala, jalankan pemindai I2C. Label di belakang modul OLED sering mencantumkan 0x78, yaitu 0x3C yang digeser satu bit.', 'Run an I2C scanner when a screen stays dark. The label on the back of OLED modules often says 0x78, which is 0x3C shifted by one bit.'),
    note('Jangan terlalu sering menggambar', 'Do not redraw too often', 'Mengirim satu layar penuh butuh sekitar 23 milidetik pada 400 kHz, jadi kalau dilakukan di setiap loop() robotmu ikut melambat. Memperbarui layar 5 kali per detik sudah cukup.', 'Sending a full screen takes about 23 milliseconds at 400 kHz, so doing it in every loop() slows your robot down. Refreshing the screen 5 times per second is enough.'),
  ],
  sketches: [
    { id: 'splash', name: L('Layar pembuka UKM', 'UKM boot splash'), code: sk(`
#include <Wire.h>
#include <Adafruit_SSD1306.h>

Adafruit_SSD1306 oled(128, 64, &Wire, -1);
int frame = 0;

void setup() {
  oled.begin(SSD1306_SWITCHCAPVCC, 0x3C);
  lcd.init();
  lcd.backlight();
  lcd.setCursor(0, 0);
  lcd.print("UKM Robotika UNJA");
}

void loop() {
  oled.clearDisplay();
  oled.drawRoundRect(0, 0, 128, 64, 6, SSD1306_WHITE);
  oled.setTextColor(SSD1306_WHITE);

  oled.setTextSize(2);
  oled.setCursor(10, 8);
  oled.print("VOLTCRAFT");

  oled.setTextSize(1);
  oled.setCursor(16, 30);
  oled.print("UKM ROBOTIKA UNJA");

  // «bilah pemuatan|loading bar»
  int w = (frame * 4) % 108;
  oled.drawRect(8, 46, 112, 9, SSD1306_WHITE);
  oled.fillRect(10, 48, w, 5, SSD1306_WHITE);
  oled.display();

  lcd.setCursor(0, 1);
  lcd.print("«memuat|loading» ");
  lcd.print(w * 100 / 108);
  lcd.print("%  ");
  frame++;
  delay(80);
}`) },
    { id: 'shapes', name: L('Bentuk dan gerak', 'Shapes and motion'), code: sk(`
// «Bola memantul di dalam kotak|A ball bouncing in a box»
float x = 20, y = 20, vx = 2.4, vy = 1.7;

void setup() {
  display.begin(SSD1306_SWITCHCAPVCC, 0x3C);
}

void loop() {
  x += vx;
  y += vy;
  if (x < 7 || x > 120) vx = -vx;
  if (y < 7 || y > 56) vy = -vy;

  display.clearDisplay();
  display.drawRect(0, 0, 128, 64, WHITE);
  display.fillCircle(x, y, 6, WHITE);
  display.drawLine(64, 1, 64, 62, INVERSE);
  display.display();
  delay(30);
}`) },
    { id: 'scan', name: L('Pemindai I2C', 'I2C scanner'), code: sk(`
#include <Wire.h>
// «Tanya setiap alamat, catat yang menjawab|Ask every address and note who answers»
void setup() {
  Wire.begin();
  Serial.begin(9600);
}

void loop() {
  int found = 0;
  for (byte a = 1; a < 127; a++) {
    Wire.beginTransmission(a);
    if (Wire.endTransmission() == 0) {
      Serial.print("0x");
      Serial.println(a, HEX);
      found++;
    }
  }
  Serial.print("«perangkat: |devices: »");
  Serial.println(found);
  delay(2000);
}`) },
  ],
  faults: [
    {
      id: 'address', part: 'oled', fx: 'dead', patch: (c) => c.replace(/0x3[Cc]/g, '0x3D').replace(/(\b(?:oled|display)\.begin\()\s*\)/g, '$1SSD1306_SWITCHCAPVCC, 0x3D)'),
      name: L('Alamat I2C salah', 'Wrong I2C address'), act: L('Ganti 0x3C menjadi 0x3D di kode, seperti contoh bawaan Adafruit', 'Change 0x3C to 0x3D in the code, as in the stock Adafruit example'),
      cause: L('Contoh dari Adafruit memakai 0x3D untuk modul 128 × 64 buatannya, sedangkan sebagian besar modul murah memakai 0x3C. Karena tidak ada yang menjawab di 0x3D, begin() gagal dan layarnya tetap gelap tanpa pesan kesalahan.', 'The Adafruit example uses 0x3D for its own 128 × 64 module, while most low-cost modules use 0x3C. Nothing answers at 0x3D, so begin() fails and the screen stays dark without an error message.'),
      fix: L('Pakai 0x3C, dan periksa nilai balik begin() supaya kesalahan ini terlihat di Serial', 'Use 0x3C, and check the return value of begin() so this shows up on Serial'),
      evidence: () => [read('Alamat di kode', 'Address in code', '0x3D', 'bad'), read('Yang menjawab', 'Answering', '0x3C, 0x27', 'ok'), read('begin()', 'begin()', 'false', 'bad'), read('Titik menyala', 'Dots lit', '0 / 8192', 'bad')],
    },
    {
      id: 'noDisplay', part: 'oled', fx: 'dead', patch: (c) => c.replace(/^([ \t]*)(oled|display)\.display\(\);/gm, '$1// $2.display();'),
      name: L('Lupa display.display()', 'Forgetting display.display()'), act: L('Hapus baris display() di akhir loop()', 'Delete the display() line at the end of loop()'),
      cause: L('print() dan drawRect() menggambar di RAM Arduino dulu. Tanpa display(), 1024 byte itu tidak pernah dikirim, sehingga layarnya tetap kosong walaupun kodenya berjalan tanpa kesalahan.', 'print() and drawRect() draw into the Arduino RAM first. Without display() those 1024 bytes are never sent, so the screen stays empty even though the code runs without errors.'),
      fix: L('Panggil display() satu kali setelah semua gambarnya selesai', 'Call display() once, after all the drawing is done'),
      evidence: () => [read('begin()', 'begin()', 'true', 'ok'), read('Byte di RAM', 'Bytes in RAM', '1024', 'ok'), read('Byte terkirim', 'Bytes sent', '0', 'bad'), read('Titik menyala', 'Dots lit', '0 / 8192', 'bad')],
    },
  ],
};
