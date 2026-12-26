import { CHIP, type ChipId } from '../chips';
import { L, type L10n } from '../i18n/types';
import { si } from '../format';
import { read, sk } from '../curriculum/common';
import type { Fault, Note, Sketch } from '../curriculum/types';
import { DIODE, LED_MAX } from '../physics/ratings';
import type { LabValue, SandboxPart } from '../storage/workspace';
import { GRID, stack, type Slab } from './board';
import { defaults, KIND } from './catalog';
import { desk } from './recipes';

type Row = [kind: string, at: string, v?: Record<string, LabValue>, on?: [number, number, number]];
export interface Starter {
  id: string;
  name: L10n;
  text: L10n;
  parts: SandboxPart[];
  /** Sketch loaded with it. */
  sketch?: string;
  probes?: readonly string[];
  boards: Slab[];
}
/** One ordinary board of 30 columns. */
const HALF = stack(GRID);
const DESK = desk(GRID.cols);
export const make = (rows: readonly Row[]): SandboxPart[] => rows.map(([kind, at, v, on], i) => ({ id: on ? `${kind}1` : `${kind}${i + 1}`, kind, at: at ? at.split(' ') : [], v: { ...defaults(KIND[kind]), ...v }, ...(on ? { on } : {}) }));
const wire = (at: string, color: string): Row => ['wire', at, { color }];
const [RED, BLK, YEL, GRN, ORG] = ['red', 'black', 'yellow', 'green', 'orange'];

export const STARTERS: readonly Starter[] = [
  {
    id: 'led', name: L('LED pertama', 'First LED'), text: L('Satu LED yang menyala dari catu daya 5 V, lengkap dengan resistornya', 'One LED lit by a 5 V supply, with its resistor in place'),
    parts: make([['supply', 'L+1 L-1'], wire('L+3 a5', RED), ['res', 'b5 b9'], ['led', 'c9 c10'], wire('a10 L-8', BLK)]), probes: ['b5', 'b9'], boards: HALF,
  },
  {
    id: 'dim', name: L('Peredup dengan potensiometer', 'Potentiometer dimmer'), text: L('Putar potensiometer dan amati tegangan di kaki tengahnya', 'Turn the potentiometer and watch the voltage on its middle leg'),
    parts: make([['supply', 'L+1 L-1'], wire('L+3 a5', RED), ['pot', 'd5 d6 d7', { ohms: 1000, pos: 70 }], wire('a7 L-6', BLK), ['res', 'b6 b11', { ohms: 330 }], ['led', 'c11 c12', { color: 'green' }], wire('a12 L-10', BLK)]), probes: ['a6', 'a11'], boards: HALF,
  },
  {
    id: 'motor', name: L('Transistor menggerakkan motor', 'A transistor drives a motor'), text: L('Tahan tombolnya, dan arus 4 mA di basis mengendalikan arus motor yang puluhan kali lebih besar', 'Hold the button, and 4 mA into the base controls a motor current dozens of times larger'),
    parts: make([['supply', 'L+1 L-1'], wire('L+2 a4', RED), ['btn', 'e4 e6 f4 f6'], ['res', 'h6 h10', { ohms: 1000 }], wire('g10 d15', YEL), ['npn', 'b14 b15 b16'], wire('a14 L-12', BLK), ['motor', 'c21 c16'], ['diode', 'd16 d21'], wire('a21 L+17', RED)]), probes: ['e16', 'e15'], boards: HALF,
  },
  {
    id: 'charge', name: L('Kapasitor mengisi', 'A capacitor charging'), text: L('Tahan tombolnya lalu lepas untuk melihat kurva pengisian dan pengosongannya di osiloskop', 'Hold the button, then let go to see the charge and discharge curves on the oscilloscope'),
    parts: make([['supply', 'L+1 L-1'], wire('L+2 a4', RED), ['btn', 'e4 e6 f4 f6'], ['res', 'h6 h11', { ohms: 10000 }], ['ecap', 'g11 g14', { farads: 1e-4 }], ['res', 'i11 i14', { ohms: 22000 }], wire('j14 L-14', BLK)]), probes: ['f11', 'f6'], boards: HALF,
  },
  {
    id: 'and', name: L('Dua tombol, satu gerbang AND', 'Two buttons, one AND gate'), text: L('LED menyala hanya saat kedua tombol ditekan. Resistor 10 kΩ menahan masukannya di LOW saat tombol dilepas.', 'The LED lights only while both buttons are pressed. The 10 kΩ resistors hold the inputs LOW when you let go.'),
    parts: make([
      ['supply', 'L+1 L-1'], wire('L+25 R+25', RED), wire('j8 R+7', RED), ['and', 'e8 e9 e10 e11 e12 e13 e14 f14 f13 f12 f11 f10 f9 f8'], wire('a14 L-12', BLK),
      ['btn', 'e2 e4 f2 f4'], wire('L+2 a2', RED), wire('g4 d8', YEL), ['res', 'b8 L-7', { ohms: 10000 }],
      ['btn', 'e17 e19 f17 f19'], wire('L+15 a17', RED), wire('g17 d9', GRN), ['res', 'b9 L-8', { ohms: 10000 }],
      wire('d10 d22', ORG), ['res', 'b22 b26'], ['led', 'c26 c27', { color: 'green' }], wire('a27 L-23', BLK),
    ]), probes: ['e8', 'e10'], boards: HALF,
  },
  {
    id: 'blink', name: L('Arduino dan LED', 'Arduino and an LED'), text: L('LED di pin D9 yang terang dan redup perlahan setelah sketsanya diunggah', 'An LED on pin D9 that fades in and out once you upload the sketch'), sketch: 'fade',
    parts: make([['uno', '', {}, DESK.uno], wire('uno1.D9 a10', YEL), ['res', 'b10 b14'], ['led', 'c14 c15', { color: 'blue' }], wire('a15 L-13', BLK), wire('uno1.GND~3 L-1', BLK)]), probes: ['uno1.D9', 'e14'], boards: DESK.boards,
  },
  {
    id: 'pixel', name: L('ESP32-S3 dan NeoPixel', 'ESP32-S3 and NeoPixels'), text: L('Dua piksel berwarna di satu jalur data, dengan DOUT piksel pertama tersambung ke DIN piksel kedua', 'Two colour pixels on one data line, with DOUT of the first wired to DIN of the second'), sketch: 'pixel',
    parts: make([
      ['esp32', '', {}, [DESK.uno[0] + 8, 0, 1]], wire('esp321.5V L+1', RED), wire('esp321.GND L-1', BLK), wire('esp321.IO4 e8', YEL),
      ['neo', 'b7 b8 b9 b10', { count: 1 }], wire('L+6 c7', RED), wire('c10 L-8', BLK), ['neo', 'b17 b18 b19 b20', { count: 1 }], wire('d9 d18', GRN), wire('L+14 c17', RED), wire('c20 L-16', BLK),
    ]), boards: DESK.boards,
  },
  {
    id: 'pi', name: L('Raspberry Pi dan tombol', 'Raspberry Pi and a button'), text: L('Setiap kali tombolnya ditekan, LED-nya menyala atau padam. Kodenya ditulis dengan Python.', 'Every press of the button switches the LED on or off. Its code is written in Python.'), sketch: 'button',
    parts: make([
      ['rpi4', '', {}, [DESK.uno[0] - 2, 0, 1]], wire('rpi41.GND L-1', BLK),
      wire('rpi41.IO17~GPIO17 a8', YEL), ['res', 'b8 b12'], ['led', 'c12 c13', { color: 'green' }], wire('a13 L-11', BLK),
      wire('rpi41.IO27~GPIO27 a19', GRN), ['btn', 'e19 e21 f19 f21'], wire('h21 L-20', BLK),
    ]), boards: DESK.boards,
  },
];

const fade = (name: L10n, pin: string): Sketch => ({ id: 'fade', name, code: sk(`
const int LED = ${pin};

void setup() {
  pinMode(LED, OUTPUT);
  Serial.begin(115200);
}

void loop() {
  int duty = 127 + 127 * sin(millis() / 400.0);
  analogWrite(LED, duty);
  Serial.print("duty:");
  Serial.println(duty);
  delay(20);
}`) });
const knob = (name: L10n, pin: string, chip: ChipId): Sketch => ({ id: 'read', name, code: sk(`
// «Sambungkan kaki tengah potensiometer ke ${pin}|Wire the middle leg of a potentiometer to ${pin}»
void setup() {
  Serial.begin(9600);
}

void loop() {
  float volt = analogRead(${pin}) * ${CHIP[chip].top.toFixed(1)} / ${2 ** CHIP[chip].bits - 1}.0;
  Serial.print("volt:");
  Serial.println(volt);
  delay(100);
}`) });
const blink = (name: L10n, pin: string, on = 'HIGH', off = 'LOW'): Sketch => ({ id: 'blink', name, code: sk(`
const int LED = ${pin};

void setup() {
  pinMode(LED, OUTPUT);
}

void loop() {
  digitalWrite(LED, ${on});${on === 'LOW' ? '   // «LED di papan ini menyala saat pinnya LOW|the LED on this board lights when its pin is LOW»' : ''}
  delay(400);
  digitalWrite(LED, ${off});
  delay(400);
}`) });
const OWN = L('Kedip LED di papan', 'Blink the LED on the board');

/** Sketches for whichever controller is on the table. */
export const SKETCHES: Readonly<Record<ChipId, readonly Sketch[]>> = {
  uno: [fade(L('Terang redup di D9', 'Fade on D9'), '9'), knob(L('Baca A0', 'Read A0'), 'A0', 'uno')],
  mega: [fade(L('Terang redup di D9', 'Fade on D9'), '9'), knob(L('Baca A0', 'Read A0'), 'A0', 'mega'), blink(OWN, 'LED_BUILTIN')],
  esp32: [
    { id: 'pixel', name: L('Pelangi dua piksel', 'Two-pixel rainbow'), code: sk(`
#include <Adafruit_NeoPixel.h>

const int DIN = 4;
Adafruit_NeoPixel strip(2, DIN);

int wave(float t) {
  return 90 + 90 * sin(t);
}

void setup() {
  strip.begin();
}

void loop() {
  float t = millis() / 600.0;
  for (int i = 0; i < 2; i++) {
    float p = t + i * 2.0;
    strip.setPixelColor(i, strip.Color(wave(p), wave(p + 2.09), wave(p + 4.19)));
  }
  strip.show();
  delay(30);
}`) },
    blink(L('Kedip di IO5', 'Blink on IO5'), '5'),
  ],
  esp32c: [blink(OWN, 'LED_BUILTIN'), fade(L('Terang redup di D16', 'Fade on D16'), '16'), knob(L('Baca D34', 'Read D34'), '34', 'esp32c')],
  esp8266: [blink(OWN, 'LED_BUILTIN', 'LOW', 'HIGH'), fade(L('Terang redup di D5', 'Fade on D5'), 'D5'), knob(L('Baca A0', 'Read A0'), 'A0', 'esp8266')],
  rp2040: [blink(OWN, 'LED_BUILTIN'), fade(L('Terang redup di GP15', 'Fade on GP15'), '15'), knob(L('Baca GP26', 'Read GP26'), 'A0', 'rp2040')],
  stm32: [blink(OWN, 'PC13', 'LOW', 'HIGH'), fade(L('Terang redup di PA8', 'Fade on PA8'), 'PA8'), knob(L('Baca PA0', 'Read PA0'), 'PA0', 'stm32')],
  rpi: [
    { id: 'blink', name: L('Kedip LED di GPIO17', 'Blink an LED on GPIO17'), code: sk(`
from gpiozero import LED
from time import sleep

led = LED(17)   # «angka di belakang tulisan GPIO|the number after GPIO»

while True:
    led.on()
    sleep(0.5)
    led.off()
    sleep(0.5)`) },
    { id: 'pulse', name: L('Terang redup di GPIO18', 'Fade on GPIO18'), code: sk(`
from gpiozero import PWMLED
from signal import pause

led = PWMLED(18)
led.pulse(fade_in_time=1, fade_out_time=1)

# «Kedipnya jalan sendiri di latar, jadi programnya cukup menunggu|The fading runs by itself, so the program only has to wait»
pause()`) },
    { id: 'button', name: L('Tombol di GPIO27', 'Button on GPIO27'), code: sk(`
from gpiozero import Button, LED
from signal import pause

led = LED(17)
button = Button(27)   # «kaki satunya ke GND|its other leg goes to GND»

def pressed():
    led.toggle()
    print("«ditekan|pressed»")

button.when_pressed = pressed
pause()`) },
    { id: 'gpio', name: L('Kedip dengan RPi.GPIO', 'Blink with RPi.GPIO'), code: sk(`
import RPi.GPIO as GPIO
import time

LED = 17   # «angka di belakang GPIO, bukan urutan kaki di papan|the number after GPIO, not the place on the header»

GPIO.setmode(GPIO.BCM)
GPIO.setup(LED, GPIO.OUT)

try:
    while True:
        GPIO.output(LED, GPIO.HIGH)
        time.sleep(0.5)
        GPIO.output(LED, GPIO.LOW)
        time.sleep(0.5)
finally:
    GPIO.cleanup()`) },
    { id: 'print', name: L('Python tanpa komponen', 'Python without any parts'), code: sk(`
from math import sin
from time import sleep

print("«Halo dari Raspberry Pi|Hello from a Raspberry Pi»")

# «Buka tab Serial untuk melihat grafiknya|Open the Serial tab to see the graph»
step = 0
while True:
    wave = 50 + 40 * sin(step / 10)
    print(f"wave:{wave:.1f},step:{step % 100}")
    step += 1
    sleep(0.1)`) },
  ],
};

export const NOTES: readonly Note[] = [
  { title: L('Cara lubang tersambung', 'How the holes connect'), body: L('Lima lubang di satu kolom, yaitu a sampai e atau f sampai j, tersambung oleh satu klip logam. Celah di tengah memisahkan kedua sisi itu, sedangkan rel merah dan biru tersambung di sepanjang papan. Ketuk lubang mana pun untuk melihat sambungannya.', 'Five holes in a column, a to e or f to j, share one metal clip. The channel in the middle separates the two sides, while the red and blue rails run the length of the board. Tap any hole to see what it is joined to.') },
  { title: L('Memakai multimeter', 'Using the multimeter'), body: L('Untuk mengukur tegangan, tempelkan kedua probe di kedua sisi komponen. Untuk mengukur arus, lepas satu kabel lalu pasang kedua probe di celahnya. Kalau dalam mode arus kedua probe dipasang langsung ke catu daya, sekering alatnya putus.', 'To measure voltage, put one probe on each side of a part. To measure current, take out a wire and bridge the gap with the probes. If you connect the probes straight across the supply in current mode, the fuse of the meter blows.') },
  { title: L('Dari breadboard ke solder', 'From breadboard to solder'), body: L('Kaki komponen di breadboard hanya dijepit oleh pegas, jadi sambungannya bisa longgar kalau robotnya bergetar. Setelah rangkaiannya terbukti jalan, tombol Solder sambungan memindahkannya ke papan proto dengan tata letak yang sama.', 'A breadboard only holds the legs with springs, so contacts can work loose on a shaking robot. Once your circuit works, the Solder joints button moves it to a proto board with the same layout.') },
  { title: L('Dari mana angkanya', 'Where the numbers come from'), body: L('Setiap ada perubahan, rangkaiannya dihitung ulang dengan analisis simpul (MNA), yang berpegang pada aturan bahwa jumlah arus di setiap titik harus nol. LED dan transistor punya kurva eksponensial, jadi hitungannya diulang sampai hasilnya seimbang.', 'After every change the circuit is solved again with nodal analysis (MNA), based on the rule that the currents at each point add up to zero. LEDs and transistors follow an exponential curve, so the calculation repeats until it balances.'), math: 'I1 + I2 + I3 = 0' },
];

/** Ready-made mistakes. Each replaces the board, and `Undo` brings yours back. */
export const WRECKS: readonly (Omit<Fault, 'part' | 'fx'> & { parts: SandboxPart[]; /** The same circuit, built correctly. */ good: SandboxPart[] })[] = [
  {
    id: 'noRes', name: L('LED tanpa resistor', 'LED without a resistor'), act: L('Pasang LED langsung di catu 5 V', 'Put an LED straight across a 5 V supply'),
    parts: make([['supply', 'L+1 L-1'], wire('L+3 a5', RED), wire('b5 b9', RED), ['led', 'c9 c10'], wire('a10 L-8', BLK)]),
    good: make([['supply', 'L+1 L-1'], wire('L+3 a5', RED), ['res', 'b5 b9'], ['led', 'c9 c10'], wire('a10 L-8', BLK)]),
    cause: L('Arusnya hanya dibatasi oleh hambatan dalam LED yang sangat kecil, sehingga bagian dalamnya kepanasan dalam sekejap lalu putus', 'Only the very small internal resistance of the LED limits the current, so its junction overheats in an instant and opens'),
    fix: L('Ganti kabel di antara baris 5 dan 9 dengan resistor 220 Ω', 'Replace the wire between columns 5 and 9 with a 220 Ω resistor'),
    evidence: () => [read('Batas LED', 'LED limit', si(LED_MAX, 'A')), read('Hambatan di jalur', 'Resistance in the path', '≈ 6 Ω', 'bad'), read('Dengan 220 Ω', 'With 220 Ω', si((5 - 1.9) / 220, 'A'), 'ok')],
  },
  {
    id: 'short', name: L('Hubung singkat rel', 'Shorted rails'), act: L('Sambungkan rel merah ke rel biru dengan satu kabel', 'Join the red rail to the blue rail with a single wire'),
    parts: make([['supply', 'L+1 L-1'], wire('L+3 a5', RED), ['res', 'b5 b9'], ['led', 'c9 c10'], wire('a10 L-8', BLK), wire('L+15 L-15', ORG)]),
    good: make([['supply', 'L+1 L-1'], wire('L+3 a5', RED), ['res', 'b5 b9'], ['led', 'c9 c10'], wire('a10 L-8', BLK)]),
    cause: L('Kabel hampir tidak punya hambatan, jadi arusnya langsung mencapai batas 2 A yang diatur di catu daya. Tegangan di kedua rel jatuh hampir ke nol dan LED-nya padam. Baterai lithium tidak punya batas seperti ini, sehingga kabelnya bisa terbakar.', 'A wire has almost no resistance, so the current goes straight to the 2 A limit set on the supply. The voltage on the rails falls to almost nothing and the LED goes dark. A lithium cell has no such limit, so there the wire can catch fire.'),
    fix: L('Cabut kabel oranyenya. Sebelum menyalakan daya lagi, ukur hambatan di antara kedua rel dan pastikan angkanya tidak mendekati nol.', 'Remove the orange wire. Before you power up again, measure the resistance between the rails and make sure it is not close to zero.'),
    evidence: () => [read('Hambatan hubung singkat', 'Resistance of the short', '0.04 Ω', 'bad'), read('Arus yang mengalir', 'Current that flows', '2 A', 'bad'), read('Tegangan yang tersisa', 'Voltage that is left', si(2 * 0.04, 'V'), 'bad')],
  },
  {
    id: 'cap', name: L('Kapasitor elektrolit terbalik', 'Reversed electrolytic'), act: L('Pasang kapasitor 470 μF dengan kaki minus ke 12 V', 'Fit a 470 μF capacitor with its minus leg to 12 V'),
    parts: make([['supply', 'L+1 L-1', { volts: 12 }], wire('L+4 a6', RED), ['ecap', 'c9 c6', { farads: 4.7e-4 }], wire('a9 L-8', BLK)]),
    good: make([['supply', 'L+1 L-1', { volts: 12 }], wire('L+4 a6', RED), ['ecap', 'c6 c9', { farads: 4.7e-4 }], wire('a9 L-8', BLK)]),
    cause: L('Lapisan oksida tipis di dalamnya hanya menahan satu arah. Kalau terbalik, lapisan itu larut dan arus bocornya memanaskan cairan elektrolit, sehingga tekanannya naik sampai tutupnya terbuka.', 'The thin oxide layer inside only blocks one way. When the capacitor is reversed the layer dissolves and the leakage current heats the electrolyte, so the pressure rises until the top opens.'),
    fix: L('Pasang kaki panjangnya ke positif. Garis di badan kapasitor menandai kaki minus.', 'Connect the long leg to positive. The stripe on the can marks the minus leg.'),
    evidence: () => [read('Tegangan di kapasitor', 'Voltage on the capacitor', '−12 V', 'bad'), read('Tahan balik', 'Reverse rating', '≈ 1 V'), read('Panas bocoran', 'Leakage heat', si(144 / 33, 'W'), 'bad'), read('Dioda 1N4007 menahan', 'A 1N4007 blocks', `${DIODE['1N4007'].volts} V`)],
  },
];
