import { UI } from '../i18n/ui';
import { L, type L10n } from '../i18n/types';
import type { BoardDef } from '../render/scene';
import type { DeepId } from './spread';

export interface DeepLayer {
  id: DeepId;
  /** On the tag beside the layer. */
  short: L10n;
  name: L10n;
  /** What it does for the board. */
  text: L10n;
  /** How a factory makes it. */
  made: L10n;
  facts: readonly (readonly [what: L10n, value: L10n])[];
}
const same = (s: string) => L(s, s);
/** The anatomy of a board from the top down, in the order the slider takes it apart. */
export const DEEP: readonly DeepLayer[] = [
  {
    id: 'top', short: UI.layerTop, name: UI.layerTop, text: UI.layerTopText,
    made: L('Plastiknya akan meleleh di oven reflow, jadi header biasanya disolder belakangan, dengan tangan atau dengan gelombang timah cair dari bawah papan', 'The plastic would melt in a reflow oven, so headers are usually soldered afterwards, by hand or by a wave of molten solder from below'),
    facts: [[L('Jarak antar pin', 'Pin spacing'), L('2,54 mm', '2.54 mm')]],
  },
  {
    id: 'th', short: UI.layerTh, name: UI.layerTh, text: UI.layerThText,
    made: L('Kakinya dimasukkan ke lubang yang dinding dalamnya dilapisi tembaga, lalu timahnya naik sendiri di celah itu sampai ke sisi atas', 'The legs go into holes whose walls are plated with copper, and the solder climbs that gap by itself up to the top side'),
    facts: [[L('Jarak kaki IC DIP', 'Leg spacing of a DIP chip'), L('2,54 mm', '2.54 mm')]],
  },
  {
    id: 'smd', short: UI.layerSmd, name: UI.layerSmd, text: UI.layerSmdText,
    made: L('Pasta timah dicetak lewat stensil baja, lalu mesin pick and place menaruh komponennya, dan satu kali masuk oven menyolder semuanya', 'Solder paste is printed through a steel stencil, a pick and place machine sets the parts down, and one trip through the oven solders them all'),
    facts: [[L('Puncak suhu oven', 'Peak in the oven'), same('≈ 245 °C')], [L('Ukuran chip 0603', 'Size of a 0603 chip'), L('1,6 × 0,8 mm', '1.6 × 0.8 mm')]],
  },
  {
    id: 'silk', short: L('Silkscreen', 'Silkscreen'), name: L('Silkscreen dan nama pin', 'Silkscreen and pin names'),
    text: L('Tulisan putih ini tidak punya tugas listrik. Ia memberi tahu orang yang merakit di mana komponennya duduk, ke arah mana kutubnya, dan pin mana yang sedang dipegang.', 'This white lettering has no electrical job. It tells whoever builds the board where a part sits, which way round it goes and which pin they are holding.'),
    made: L('Tintanya epoksi, dicetak di atas soldermask lalu dikeringkan. Huruf yang terlalu kecil akan melebur, karena itu pabrik memberi batas tebal garis dan tinggi huruf.', 'The ink is an epoxy, printed on top of the soldermask and then cured. Letters that are too small run together, so factories set a least line width and height.'),
    facts: [[L('Garis paling tipis', 'Thinnest line'), L('0,15 mm', '0.15 mm')], [L('Huruf paling kecil', 'Smallest letters'), same('1 mm')]],
  },
  {
    id: 'mask', short: L('Soldermask', 'Soldermask'), name: L('Lapisan soldermask', 'Soldermask layer'),
    text: L('Lapisan berwarna ini menutup semua tembaga kecuali tempat komponen disolder. Timah cair tidak mau menempel di sini, jadi dua pad yang berdekatan tidak mudah tersambung.', 'This coloured coat covers all the copper except where parts are soldered. Molten solder will not stick to it, so two pads close together do not bridge easily.'),
    made: L('Resin cair yang peka cahaya dituang ke seluruh papan. Sinar UV mengeraskannya, sedangkan bagian di atas pad ditutup dari cahaya sehingga bisa dicuci sampai tembaganya terbuka lagi.', 'A liquid resin that reacts to light is spread over the whole board. UV light hardens it, and the spots over the pads are kept dark so they wash off and the copper is bare again.'),
    facts: [[L('Tebal di atas tembaga', 'Thickness over copper'), L('10 sampai 25 μm', '10 to 25 μm')]],
  },
  {
    id: 'copper', short: L('Tembaga dan pad', 'Copper and pads'), name: L('Jalur tembaga dan pad ENIG', 'Copper tracks and ENIG pads'), text: UI.layerCopperText,
    made: L('Papan datang dengan tembaga utuh, lalu bagian yang tidak perlu dilarutkan sampai tinggal jalurnya. Pad yang terbuka dilapisi nikel dan emas tipis (ENIG) supaya tidak berkarat dan gampang disolder.', 'The board arrives covered in copper, and everything that is not a track is etched away. The open pads get a layer of nickel and a thin one of gold (ENIG) so they do not corrode and take solder well.'),
    facts: [[L('Tebal tembaga 1 oz', 'Thickness of 1 oz copper'), same('35 μm')], [L('Nikel pada ENIG', 'Nickel in ENIG'), L('3 sampai 6 μm', '3 to 6 μm')], [L('Emas pada ENIG', 'Gold in ENIG'), L('0,04 sampai 0,1 μm', '0.04 to 0.1 μm')]],
  },
  {
    id: 'core', short: L('Inti FR-4', 'FR-4 core'), name: UI.layerCore, text: UI.layerCoreText,
    made: L('Lembar serat kaca yang sudah direndam epoksi ditumpuk bersama foil tembaga, lalu ditekan panas sampai menjadi satu lempeng yang keras', 'Sheets of glass cloth soaked in epoxy are stacked with copper foil and pressed while hot, until they become one hard slab'),
    facts: [[L('Tebal papan pada umumnya', 'Usual board thickness'), L('1,6 mm', '1.6 mm')]],
  },
];
/** The layers a board really has, from the top down. */
export function layersOf(b: Pick<BoardDef, 'silk' | 'parts'>): DeepLayer[] {
  const has = new Set<DeepId>(['core', 'copper', 'mask', ...(b.silk ? ['silk' as const] : []), ...Object.values(b.parts).map((p) => p.lift ?? 'th')]);
  return DEEP.filter((l) => has.has(l.id));
}
