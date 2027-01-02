import { L, type L10n } from './i18n/types';

/** What the keyboard can do. Only keys people know from other programs, and none that a browser needs itself. */
export type KeyId = 'find' | 'undo' | 'redo' | 'remove' | 'copy' | 'paste' | 'move' | 'turn' | 'cancel' | 'search' | 'wire' | 'aim' | 'pick' | 'look' | 'slide' | 'zoom' | 'all' | 'run' | 'indent' | 'leave';
export type KeyGroup = 'build' | 'wires' | 'view' | 'code';
export interface Key { id: KeyId; at: KeyGroup; /** Combinations written like `Ctrl+Z`, each of them enough by itself. */ keys: readonly string[]; name: L10n; mouse: L10n; touch: L10n }

const ARROWS = ['ArrowLeft', 'ArrowUp', 'ArrowDown', 'ArrowRight'] as const;
export const KEYS: readonly Key[] = [
  { id: 'move', at: 'build', keys: ARROWS, name: L('Memindahkan yang dipilih satu lubang', 'Move what is selected by one hole'), mouse: L('Seret komponennya', 'Drag the part'), touch: L('Tahan sebentar lalu geser, atau pakai empat panah di kartunya', 'Hold for a moment and slide, or use the four arrows on its card') },
  { id: 'turn', at: 'build', keys: ['R'], name: L('Memutar komponen', 'Turn a part'), mouse: L('{turn}', '{turn}'), touch: L('{turn}', '{turn}') },
  { id: 'remove', at: 'build', keys: ['Delete', 'Backspace'], name: L('Menghapus komponen, kabel, atau papan yang dipilih', 'Delete the selected part, wire or board'), mouse: L('{remove}', '{remove}'), touch: L('{remove}', '{remove}') },
  { id: 'undo', at: 'build', keys: ['Ctrl+Z'], name: L('Mengurungkan langkah terakhir', 'Undo the last step'), mouse: L('{undo}', '{undo}'), touch: L('{undo}', '{undo}') },
  { id: 'redo', at: 'build', keys: ['Ctrl+Y', 'Ctrl+Shift+Z'], name: L('Mengulangi langkah yang diurungkan', 'Bring back what was undone'), mouse: L('{redo}', '{redo}'), touch: L('{redo}, muncul setelah ada yang diurungkan', '{redo}, which shows up once something was undone') },
  { id: 'copy', at: 'build', keys: ['Ctrl+C'], name: L('Menyalin komponen terpilih beserta setelannya', 'Copy the selected part with its settings'), mouse: L('Ambil lagi dari daftar {parts}', 'Take another one from {parts}'), touch: L('Ambil lagi dari daftar {parts}', 'Take another one from {parts}') },
  { id: 'paste', at: 'build', keys: ['Ctrl+V'], name: L('Menaruh salinannya di tempat yang kosong', 'Put the copy down where there is room'), mouse: L('Ketuk kartunya sekali', 'Click its card once'), touch: L('Ketuk kartunya sekali', 'Tap its card once') },
  { id: 'cancel', at: 'build', keys: ['Escape'], name: L('Membatalkan, atau melepas pilihan', 'Cancel, or let go of the selection'), mouse: L('{cancel}, atau klik meja yang kosong', '{cancel}, or click an empty spot'), touch: L('{cancel}, atau ketuk meja yang kosong', '{cancel}, or tap an empty spot') },
  { id: 'search', at: 'build', keys: ['/'], name: L('Mencari komponen', 'Search for a part'), mouse: L('Klik kotak pencarian', 'Click the search box'), touch: L('Buka daftar {parts}, lalu ketuk kotak pencarian', 'Open {parts}, then tap the search box') },

  { id: 'wire', at: 'wires', keys: ['W'], name: L('Mengambil kabel', 'Take a wire'), mouse: L('Tarik langsung dari satu lubang ke lubang lain', 'Pull straight from one hole to another'), touch: L('{wire}', '{wire}') },
  { id: 'aim', at: 'wires', keys: ARROWS, name: L('Berpindah dari lubang ke lubang', 'Go from hole to hole'), mouse: L('Arahkan tetikus, kaca pembesarnya muncul sendiri', 'Point at it, and a magnifier shows up by itself'), touch: L('Geser jarimu, kaca pembesarnya ikut', 'Slide your finger, and the magnifier follows') },
  { id: 'pick', at: 'wires', keys: ['Enter', ' '], name: L('Mencolokkan ujungnya', 'Plug the end in'), mouse: L('Klik lubangnya', 'Click the hole'), touch: L('Lepas jarimu', 'Let go') },

  { id: 'find', at: 'view', keys: ['Ctrl+K'], name: L('Mencari apa saja, dari halaman mana pun', 'Find anything, from any page'), mouse: L('Klik Cari apa saja di daftar samping', 'Click Find anything in the list beside the bench'), touch: L('Buka menu, lalu ketuk Cari apa saja', 'Open the menu, then tap Find anything') },
  { id: 'look', at: 'view', keys: ARROWS, name: L('Memutar meja, kalau tidak ada yang dipilih', 'Turn the table, while nothing is selected'), mouse: L('Seret dari bagian yang kosong', 'Drag from an empty spot'), touch: L('Geser satu jari', 'Slide one finger') },
  { id: 'slide', at: 'view', keys: ARROWS.map((k) => `Shift+${k}`), name: L('Menggeser pandangan', 'Move the view'), mouse: L('Seret dengan tombol kanan', 'Drag with the right button'), touch: L('Geser dua jari', 'Slide two fingers') },
  { id: 'zoom', at: 'view', keys: ['+', '-'], name: L('Memperbesar dan memperkecil', 'Zoom in and out'), mouse: L('Tahan Ctrl sambil memutar roda gulir', 'Hold Ctrl and turn the scroll wheel'), touch: L('Cubit dengan dua jari', 'Pinch with two fingers') },
  { id: 'all', at: 'view', keys: ['0'], name: L('Melihat semuanya lagi', 'See everything again'), mouse: L('{fit}', '{fit}'), touch: L('{fit}', '{fit}') },

  { id: 'run', at: 'code', keys: ['Ctrl+Enter'], name: L('Mengunggah kode, juga saat sedang mengetik', 'Upload the code, also while you are typing'), mouse: L('{upload}', '{upload}'), touch: L('{upload}', '{upload}') },
  { id: 'indent', at: 'code', keys: ['Tab'], name: L('Menjorokkan baris kode', 'Indent a line of code'), mouse: L('Tidak ada', 'None'), touch: L('Dua kali spasi', 'Two spaces') },
  { id: 'leave', at: 'code', keys: ['Escape', 'Tab'], name: L('Keluar dari editor, tekan satu per satu', 'Leave the editor, one after the other'), mouse: L('Klik di luarnya', 'Click outside it'), touch: L('Ketuk di luarnya', 'Tap outside it') },
];

type Press = Pick<KeyboardEvent, 'key' | 'ctrlKey' | 'metaKey' | 'shiftKey' | 'altKey'>;
/** A key press written like the combinations above. Shift only counts where it does not already change the sign. */
export function combo(e: Press): string | null {
  if (e.altKey) return null;
  const k = e.key === '=' && !e.ctrlKey && !e.metaKey ? '+' : e.key.length === 1 ? e.key.toUpperCase() : e.key;
  return `${e.ctrlKey || e.metaKey ? 'Ctrl+' : ''}${e.shiftKey && (k.length > 1 || /[A-Z]/.test(k)) ? 'Shift+' : ''}${k}`;
}
/** Everything a key press can mean, the most common first. */
export const hits = (e: Press): KeyId[] => { const c = combo(e); return c === null ? [] : KEYS.filter((k) => k.keys.includes(c)).map((k) => k.id); };
/** Somebody is writing there, so letters and Delete belong to the text. */
export const typing = (el: Element | null): boolean => !!el && (/^(TEXTAREA|SELECT)$/.test(el.tagName) || (el as HTMLElement).isContentEditable === true || (el.tagName === 'INPUT' && !/^(range|checkbox|radio|button)$/.test((el as HTMLInputElement).type)));
