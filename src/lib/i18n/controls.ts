import type { KeyGroup } from '../keys';
import { L, type L10n } from './types';

/** Texts of the page about keys, mouse and fingers. The rows themselves are in `src/lib/keys.ts`. */
export const CONTROLS = {
  title: L('Kontrol', 'Controls'),
  lead: L('Semua yang bisa dilakukan dengan keyboard, tetikus, dan jari. Tombolnya sengaja dibuat sama dengan program lain, jadi yang sudah kamu hafal langsung terpakai.', 'Everything you can do with a keyboard, a mouse or a finger. The keys are the same as in other programs on purpose, so what you already know works right away.'),
  toc: L('Yang ingin dilakukan', 'What you want to do'),
  heads: {
    try: L('Coba di sini dulu', 'Try them here first'),
    build: L('Merakit', 'Building'),
    wires: L('Memasang kabel', 'Running wires'),
    view: L('Melihat meja', 'Looking around'),
    code: L('Menulis kode', 'Writing code'),
  } satisfies Record<KeyGroup | 'try', L10n>,
  try: {
    text: L('Tombol berwarna biru punya tugas di meja kerja. Tekan salah satunya di keyboardmu, dan gambar di bawah akan ikut turun lalu menyebutkan tugasnya.', 'The blue keys have a job on the workbench. Press one on your own keyboard, and the drawing goes down with it and tells you what it does.'),
    touch: L('Perangkatmu tidak punya keyboard? Lewati bagian ini, karena semua yang ada di sini juga bisa dilakukan dengan jari.', 'No keyboard on your device? Skip this part, because everything here also works with a finger.'),
    board: L('Gambar keyboard', 'Drawing of a keyboard'),
    idle: L('Belum ada tombol yang ditekan', 'No key pressed yet'),
    none: L('Tombol itu tidak punya tugas di sini', 'That key has no job here'),
  },
  cols: { what: L('Yang terjadi', 'What happens'), keys: L('Keyboard', 'Keyboard'), mouse: L('Tetikus', 'Mouse'), touch: L('Jari', 'Finger') },
  or: L('atau', 'or'),
  then: L('lalu', 'then'),
  and: L('dan', 'and'),
  arrows: { left: L('Panah kiri', 'Left arrow'), right: L('Panah kanan', 'Right arrow'), up: L('Panah atas', 'Up arrow'), down: L('Panah bawah', 'Down arrow') } as Readonly<Record<string, L10n>>,
  names: { ' ': L('Spasi', 'Space'), Delete: L('Delete', 'Delete'), Backspace: L('Backspace', 'Backspace'), Escape: L('Esc', 'Esc') } as Readonly<Record<string, L10n>>,
  note: L('Pintasan ini berhenti bekerja selama kamu mengetik di kolom teks, supaya hurufnya tidak hilang. Di Mac, pakai Command untuk Ctrl.', 'These keys take a break while you type in a text field, so no letter gets lost. On a Mac, use Command for Ctrl.'),
  go: L('Coba di meja kerja', 'Try it on the workbench'),
} as const;
