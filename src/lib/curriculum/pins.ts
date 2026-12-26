/** Header pins of the ESP32-S3-DevKitC-1, listed from the antenna end. */
export const LEFT = ['3V3', '3V3', 'RST', '4', '5', '6', '7', '15', '16', '17', '18', '8', '3', '46', '9', '10', '11', '12', '13', '14', '5V', 'G'] as const;
export const RIGHT = ['G', 'TX', 'RX', '1', '2', '42', '41', '40', '39', '38', '37', '36', '35', '0', '45', '48', '47', '21', '20', '19', 'G', 'G'] as const;

export type Use = 'adc' | 'pwm' | 'i2c' | 'spi' | 'touch' | 'strap';
/** Arduino core defaults. Any free GPIO can take these roles instead. */
export const I2C: Readonly<Record<number, string>> = { 8: 'SDA', 9: 'SCL' };
export const SPI: Readonly<Record<number, string>> = { 10: 'SS', 11: 'MOSI', 12: 'SCK', 13: 'MISO' };
export const UART: Readonly<Record<number, string>> = { 43: 'TX', 44: 'RX' };
export const STRAP = [0, 3, 45, 46];
/** Wired to the octal PSRAM inside N8R8 modules. */
export const PSRAM = [35, 36, 37];
export const USB_PINS = [19, 20];

/** GPIO number behind a header label, or null for power and reset. */
export const gpio = (label: string) => (label === 'TX' ? 43 : label === 'RX' ? 44 : /^\d+$/.test(label) ? Number(label) : null);
export const adcOf = (n: number) => (n >= 1 && n <= 10 ? `ADC1_CH${n - 1}` : n >= 11 && n <= 20 ? `ADC2_CH${n - 11}` : null);
export const touchOf = (n: number) => (n >= 1 && n <= 14 ? `T${n}` : null);
export function usesOf(label: string): Use[] {
  const n = gpio(label);
  if (n === null) return [];
  const u: Use[] = [];
  if (adcOf(n)) u.push('adc');
  if (!PSRAM.includes(n)) u.push('pwm');
  if (n in I2C) u.push('i2c');
  if (n in SPI) u.push('spi');
  if (touchOf(n)) u.push('touch');
  if (STRAP.includes(n)) u.push('strap');
  return u;
}
