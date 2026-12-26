import { L } from '../../i18n/types';
import { si } from '../../format';
import { linear } from '../../physics/models';
import { AMBIENT, LED, MCU } from '../../physics/ratings';
import { esp32 as board } from '../boards/esp32';
import { C, grade, note, num, own, P, part, range, read, sk, toggle, V } from '../common';
import type { Figure } from '../types';

export const esp32: Figure = {
  id: 'esp32', board, mcu: 'esp32', wiring: { rgb: 48, relay: 5, i2c: [0x3c, 0x68] }, need: ['usbUart', 'ldo', 'module'],
  hook: [['GPIO48', 'RGB'], ['GPIO1', 'Pot'], ['GPIO4', 'Touch'], ['GPIO0', 'BOOT']],
  parts: {
    usbUart: part(L('Port USB UART', 'USB UART port'), 'Port Micro-USB untuk mengunggah dan Serial Monitor. Jalurnya melewati chip CP2102N, jadi tetap bisa dipakai walaupun sketsamu macet.', 'The Micro-USB port for uploads and the Serial Monitor. It goes through the CP2102N, so it works even when your sketch hangs.'),
    usbOtg: part(L('Port USB OTG', 'USB OTG port'), 'Port Micro-USB yang tersambung langsung ke GPIO19 dan 20. Lewat port ini ESP32-S3 bisa dikenali laptop sebagai keyboard atau mouse.', 'A Micro-USB port wired straight to GPIO19 and 20. Through it the ESP32-S3 can act as a keyboard or mouse.'),
    bridge: part('CP2102N', 'Menerjemahkan USB ke serial', 'Translates USB to serial'),
    auto: part(L('Transistor auto-program', 'Auto-program transistors'), 'Menekan BOOT dan RST untukmu pada saat yang tepat, sehingga unggahan berjalan tanpa menyentuh papan', 'Press BOOT and RST for you at the right moment, so uploads work without touching the board'),
    ldo: part(L('Regulator 3,3 V', '3.3 V regulator'), 'Menurunkan 5 V ke 3,3 V untuk modul. Panas saat Wi-Fi memancar karena arus puncaknya ratusan miliampere.', 'Drops 5 V to 3.3 V for the module. It warms up while Wi-Fi transmits, because the peaks reach hundreds of milliamps.'),
    caps: P.bulk, ledP: P.ledP,
    esd: part(L('Pelindung ESD', 'ESD protection'), 'Menyerap percikan statis dari jari dan kabel sebelum sampai ke chip', 'Absorbs static sparks from fingers and cables before they reach the chip'),
    rgb: part(L('LED RGB WS2812 (GPIO48)', 'WS2812 RGB LED (GPIO48)'), 'Tiga warna lewat satu kabel data. digitalWrite() hanya menghasilkan putih, dan warnanya dipilih dengan rgbLedWrite(). Di papan versi 1.1 LED ini pindah ke GPIO38.', 'Three colours on one data wire. digitalWrite() only gives white, so pick a colour with rgbLedWrite(). Version 1.1 of the board moved it to GPIO38.'),
    boot: part(L('Tombol BOOT (GPIO0)', 'BOOT button (GPIO0)'), 'Kalau ditahan saat reset, chip masuk mode unduh. Setelah papannya menyala, tombol ini menjadi tombol biasa di GPIO0.', 'Held during reset, it puts the chip in download mode. Once the board is running it is an ordinary button on GPIO0.'),
    rst: part(L('Tombol RST', 'RST button'), 'Memulai ulang chip', 'Restarts the chip'),
    module: part('ESP32-S3-WROOM-1', 'Dua inti 240 MHz, Wi-Fi, dan Bluetooth LE. Jauhkan logam dan kabel dari ujung antenanya.', 'Two 240 MHz cores, Wi-Fi and Bluetooth LE. Keep metal and wires away from the antenna end.'),
    hL: part(L('Header kiri', 'Left header'), 'Berisi pin ADC dan sensor sentuh. GPIO3 dan 46 dibaca saat papan menyala, jadi jangan sampai ditarik oleh sensor.', 'Carries ADC and touch pins. GPIO3 and GPIO46 are read at power-up, so no sensor should pull on them.'),
    hR: part(L('Header kanan', 'Right header'), 'GPIO35 sampai 37 terpakai oleh PSRAM pada modul N8R8. GPIO0 dan 45 juga dibaca saat papan menyala.', 'GPIO35 to 37 are taken by the PSRAM on N8R8 modules. GPIO0 and GPIO45 are read at power-up as well.'),
  },
  controls: [
    range('pot', L('Potensiometer di GPIO1', 'Potentiometer on GPIO1'), 0, 3.3, 0.01, 'V', 1.65),
    range('temp', L('Suhu ruangan', 'Room temperature'), 15, 45, 0.5, '°C', 29),
    toggle('touch', L('Sentuh GPIO4', 'Touch GPIO4'), false), toggle('boot', L('Tekan BOOT', 'Press BOOT'), false),
    own('lamp', L('Sakelar lampu di ponsel', 'Lamp switch on the phone'), true), own('level', L('Terang di ponsel', 'Brightness on the phone'), 60),
  ],
  sim: ({ lab, hw }) => {
    const amps = 0.08 + (hw.online ? MCU.esp32.wifiPeak * 0.35 : 0);
    const ldo = linear('AMS1117', 5, amps);
    const px = hw.rgb[48]?.[0] ?? 0;
    const top = Math.max((px >> 16) & 255, (px >> 8) & 255, px & 255);
    const on = `#${[16, 8, 0].map((s) => Math.round((((px >> s) & 255) / (top || 1)) * 255).toString(16).padStart(2, '0')).join('')}`;
    return {
      read: [
        read('Rel 3,3 V', '3.3 V rail', V(ldo.vout)), read('Arus rata-rata', 'Average current', si(amps, 'A')), read('Puncak saat memancar', 'Peak while transmitting', si(MCU.esp32.wifiPeak, 'A'), 'warn'),
        read('Suhu regulator', 'Regulator temperature', C(ldo.temp), grade(ldo.temp, 70, 120)), read('Wi-Fi', 'Wi-Fi', hw.online ? '192.168.4.27' : 'offline', hw.online ? 'ok' : undefined),
      ],
      heat: { ldo: ldo.temp, module: AMBIENT + (hw.online ? 28 : 12), bridge: 34, rgb: AMBIENT + (top / 255) * 20 },
      glow: { ledP: { hex: LED.red.hex, level: 0.8 }, rgb: { hex: top ? on : '#ffffff', level: Math.min(1, (top / 255) ** 0.5) } },
      tag: { usbUart: '5.00 V', ldo: V(ldo.vout), hR: `GPIO1 ${V(num(lab, 'pot'))}`, module: hw.online ? 'Wi-Fi' : '' },
      inputs: { v1: num(lab, 'pot'), v0: lab.boot ? 0 : 3.3, t4: lab.touch ? 1 : 0, temp: num(lab, 'temp', 29), hum: 70, 'iot:lamp': lab.lamp ? 1 : 0, 'iot:level': num(lab, 'level', 60) },
    };
  },
  notes: [
    note('Semua pin 3,3 V', 'Every pin is 3.3 V', 'Tidak ada pin ESP32-S3 yang tahan 5 V. Sensor 5 V seperti HC-SR04 butuh pembagi tegangan atau level shifter di jalur keluarannya.', 'No ESP32-S3 pin tolerates 5 V. A 5 V sensor such as the HC-SR04 needs a divider or a level shifter on its output.'),
    note('Pin yang perlu dihindari', 'Pins to stay away from', 'GPIO0, 3, 45, dan 46 dibaca saat menyala untuk menentukan mode boot, tegangan flash, dan jalur JTAG. GPIO19 dan 20 milik USB. GPIO26 sampai 32 terhubung ke flash. Mulailah dari GPIO4 sampai 18.', 'GPIO0, 3, 45 and 46 are read at power-up to set the boot mode, the flash voltage and the JTAG source. GPIO19 and 20 belong to USB. GPIO26 to 32 go to the flash chip. Start with GPIO4 to 18.'),
    note('Pembagian kerja kedua inti', 'What each core does', 'Wi-Fi berjalan di inti 0 dan sketsamu di inti 1. Karena itu, robot tetap bergerak mulus saat mengirim data, selama loop() tidak menahan prosesor terlalu lama.', 'Wi-Fi runs on core 0 and your sketch on core 1, so a robot keeps moving smoothly while it sends data, as long as loop() does not block for long.'),
  ],
  sketches: [
    { id: 'iot', name: L('Dasbor IoT', 'IoT dashboard'), code: sk(`
// «Ponsel virtual mengirim lamp dan level, kode ini membalas dengan suhu|The virtual phone sends lamp and level, this code answers with the temperature»
void setup() {
  Serial.begin(115200);
  iot.begin("UKM-Robotika", "voltcraft");
  while (!iot.connected()) {
    Serial.println("«menyambung ke Wi-Fi...|connecting to Wi-Fi...»");
    delay(300);
  }
  Serial.println(WiFi.localIP());
}

void loop() {
  float suhu = dht.readTemperature();
  iot.send("«suhu|temp»", suhu);
  iot.send("pot", analogRead(1));

  if (iot.read("lamp") > 0) {
    int v = iot.read("level") * 255 / 100;
    rgbLedWrite(RGB_BUILTIN, v, v / 2, 0);
  } else {
    rgbLedWrite(RGB_BUILTIN, 0, 0, 0);
  }
  delay(100);
}`) },
    { id: 'rgb', name: L('Pelangi RGB', 'RGB rainbow'), code: sk(`
// «LED RGB bawaan berputar melewati semua warna|The built-in RGB LED walks through every colour»
void setup() {
  Serial.begin(115200);
}

void loop() {
  float t = millis() / 1000.0;
  int r = 128 + 127 * sin(t);
  int g = 128 + 127 * sin(t + 2.09);
  int b = 128 + 127 * sin(t + 4.19);
  rgbLedWrite(RGB_BUILTIN, r, g, b);

  Serial.print("r:"); Serial.print(r);
  Serial.print(",g:"); Serial.print(g);
  Serial.print(",b:"); Serial.println(b);
  delay(30);
}`) },
    { id: 'touch', name: L('Sentuh dan ADC', 'Touch and ADC'), code: sk(`
// «Sentuh GPIO4 di lab, putar potensiometer, tekan BOOT|Touch GPIO4 in the lab, turn the pot, press BOOT»
const int POT = 1;
const int PAD = 4;
const int BOOT = 0;

void setup() {
  Serial.begin(115200);
  pinMode(BOOT, INPUT_PULLUP);
}

void loop() {
  bool touched = touchRead(PAD) > 50000;
  int level = analogRead(POT) / 16;

  if (digitalRead(BOOT) == LOW) rgbLedWrite(RGB_BUILTIN, 255, 0, 0);
  else if (touched) rgbLedWrite(RGB_BUILTIN, 0, 255, 0);
  else rgbLedWrite(RGB_BUILTIN, 0, 0, level);

  Serial.print("level:"); Serial.print(level);
  Serial.print(",touch:"); Serial.println(touched ? 255 : 0);
  delay(50);
}`) },
  ],
  faults: [
    {
      id: 'fiveVolt', part: 'module', fx: 'smoke', stops: 'power', temp: () => 145,
      name: L('5 V ke GPIO', '5 V on a GPIO'), act: L('Sambungkan pin ECHO dari HC-SR04 5 V langsung ke GPIO4', 'Wire the ECHO pin of a 5 V HC-SR04 straight to GPIO4'),
      cause: L('Menurut datasheet, sebuah pin hanya boleh menerima tegangan dayanya ditambah 0,3 V, yaitu 3,6 V. Tegangan 5 V mendorong arus lewat dioda pelindung ke rel 3,3 V. Papannya kadang masih tampak normal, lalu pin itu mati beberapa hari kemudian.', 'According to the datasheet a pin may only receive its supply plus 0.3 V, which is 3.6 V. 5 V pushes current through the protection diode into the 3.3 V rail. Sometimes the board seems fine and the pin dies days later.'),
      fix: L('Pasang pembagi 1 kΩ dan 2 kΩ di jalur ECHO, atau pakai versi HC-SR04 yang bekerja di 3,3 V', 'Put a 1 kΩ and 2 kΩ divider on ECHO, or use an HC-SR04 version that runs on 3.3 V'),
      evidence: () => [read('Tegangan di GPIO4', 'Voltage on GPIO4', '5.00 V', 'bad'), read('Batas di datasheet', 'Datasheet limit', V(MCU.esp32.pinAbsVolts, 1)), read('Arus dioda pelindung', 'Protection diode current', si((5 - 3.3 - 0.6) / 25, 'A'), 'bad'), read('Lewat pembagi 1k + 2k', 'Through a 1k + 2k divider', '3.33 V', 'ok')],
    },
    {
      id: 'brownout', part: 'ldo', fx: 'glitch', stops: 'sketch', temp: () => 88,
      name: L('Reset karena tegangan turun', 'USB brownout reset'), act: L('Nyalakan Wi-Fi sambil memberi daya lewat kabel USB tipis dan hub tanpa catu', 'Start Wi-Fi while powered through a thin USB cable and an unpowered hub'),
      cause: L('Saat radio memancar, arus melonjak ke ratusan miliampere. Tegangan di kabel yang tipis turun, regulator kehabisan selisih tegangan, lalu detektor brownout mereset chip. Di Serial muncul "Brownout detector was triggered" berulang kali.', 'When the radio transmits, the current jumps to hundreds of milliamps. The voltage sags along the thin cable, the regulator runs out of headroom, and the brownout detector resets the chip. Serial shows "Brownout detector was triggered" over and over.'),
      fix: L('Pakai kabel pendek dan tebal langsung ke port laptop, lalu tambahkan kapasitor 470 μF di antara 5 V dan GND', 'Use a short, thick cable straight into the laptop and add a 470 μF capacitor between 5 V and GND'),
      evidence: () => { const lead = 3.5, i = MCU.esp32.wifiPeak + 0.08, v = 5 - i * lead; const out = linear('AMS1117', v, i).vout; return [read('Arus puncak', 'Peak current', si(i, 'A'), 'warn'), read('Hambatan kabel dan hub', 'Cable and hub resistance', si(lead, 'Ω')), read('Masukan regulator', 'Regulator input', V(v), 'bad'), read('Rel 3,3 V saat itu', '3.3 V rail at that moment', V(out), 'bad'), read('Batas brownout', 'Brownout threshold', V(MCU.esp32.brownout))]; },
    },
    {
      id: 'strap', part: 'boot', fx: 'dead', stops: 'sketch', set: { boot: true },
      name: L('Pin strapping salah level', 'Strapping pin held wrong'), act: L('Sambungkan sensor yang menarik GPIO0 ke LOW, lalu nyalakan papan', 'Connect a sensor that pulls GPIO0 LOW, then power up'),
      cause: L('Chip membaca GPIO0 tepat saat reset. LOW berarti "tunggu unggahan", jadi sketsamu tidak pernah dijalankan. Serial berhenti di "waiting for download". Setelah kabel sensor dicabut, semuanya normal lagi dan penyebabnya sulit ditebak.', 'The chip reads GPIO0 at the instant of reset. LOW means "wait for an upload", so your sketch never runs. Serial stops at "waiting for download". Unplug the sensor and everything works again, which makes it hard to spot.'),
      fix: L('Pindahkan sensor ke GPIO lain. Kalau terpaksa memakai GPIO0, pastikan levelnya HIGH saat menyala.', 'Move the sensor to another GPIO. If you must use GPIO0, make sure it is HIGH at power-up.'),
      evidence: () => [read('GPIO0 saat reset', 'GPIO0 at reset', 'LOW', 'bad'), read('Mode boot', 'Boot mode', 'DOWNLOAD(USB/UART0)', 'bad'), read('Sketsa berjalan', 'Sketch running', '0', 'bad'), read('Seharusnya', 'Should be', 'HIGH → SPI_FAST_FLASH_BOOT', 'ok')],
    },
  ],
};
