import type { L10n } from './i18n/types';
import { L } from './i18n/types';

/** Change this one line when a custom domain is attached. */
export const SITE = 'https://robotics-voltcraft.vercel.app';
export const NAME = 'Robotics: VoltCraft';
export const CLUB = 'UKM Robotika dan Otomasi';
export const UNIVERSITY = 'Universitas Jambi';
/** The person behind the site, and the name everybody knows them by. */
export const MAKER = 'Muhammad Aziz Syah Dani';
export const COPYRIGHT = '© Albatany 2026';
export const LINKS = {
  portal: 'https://www.unja.ac.id/ukm-unja/#robotik',
  instagram: 'https://www.instagram.com/robotikaotomasi.unja/',
  facebook: 'https://www.facebook.com/robotikunja/',
} as const;
/** The developer elsewhere, and the site that gave the idea. */
export const MINE = { github: 'https://github.com/Albatany', web: 'https://albatany.site/', idea: 'https://robotics-lab-app.vercel.app' } as const;
/** Where the numbers of the two boards come from. */
export const DOCS = {
  atmega: 'https://ww1.microchip.com/downloads/en/DeviceDoc/Atmel-7810-Automotive-Microcontrollers-ATmega328P_Datasheet.pdf',
  uno: 'https://docs.arduino.cc/resources/datasheets/A000066-datasheet.pdf',
  esp32: 'https://documentation.espressif.com/esp32-s3_datasheet_en.pdf',
  devkit: 'https://dl.espressif.com/dl/PCB_ESP32-S3-DevKitC-1_V1_20210312CB.pdf',
} as const;
export interface Place { href: string; label: L10n; /** For places with little room. */ short?: L10n; /** One line for the menu. */ hint?: L10n; group: 'main' | 'learn' | 'about' }
/** `main` is always in sight. Everything else is for the curious and waits in the menu. */
export const NAV: readonly Place[] = [
  { href: '/', group: 'main', label: L('Meja kerja', 'Workbench'), short: L('Meja', 'Bench') },
  { href: '/guide', group: 'main', label: L('Panduan', 'Guide') },
  { href: '/faq', group: 'main', label: L('FAQ', 'FAQ') },
  { href: '/quiz', group: 'learn', label: L('Kuis harian', 'Daily quiz'), hint: L('Sepuluh soal baru setiap hari', 'Ten new questions every day') },
  { href: '/compare', group: 'learn', label: L('Bandingkan komponen', 'Compare parts'), hint: L('Dua atau tiga alat berdampingan', 'Two or three parts side by side') },
  { href: '/learn', group: 'learn', label: L('Referensi', 'Reference'), hint: L('Pin, kode warna, dan daftar alat', 'Pins, colour codes and parts') },
  { href: '/controls', group: 'learn', label: L('Kontrol keyboard dan sentuhan', 'Keyboard and touch controls'), short: L('Kontrol', 'Controls'), hint: L('Pintasan keyboard dan gerakan jari', 'Keyboard shortcuts and finger gestures') },
  { href: '/ukm', group: 'about', label: L('Tentang UKM Robotika', 'About the robotics club'), short: L('UKM Robotika', 'Robotics club'), hint: L('Klub robotika Universitas Jambi', 'The club of Universitas Jambi') },
  { href: '/developer', group: 'about', label: L('Tentang pengembang', 'About the developer'), short: L('Pengembang', 'Developer'), hint: L('Yang membuat situs ini', 'Who made this site') },
];
