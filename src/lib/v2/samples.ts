import { L, type L10n, type Lang } from '../i18n/types';
import { firstPin, type Block, type Job, type Place } from './blocks';

interface Sample { id: string; name: L10n; needs: readonly (Job | 'show')[]; make: (pin: (j: Job) => number, lang: Lang) => Block[] }
/** Stacks to start from. Each one only shows up where its parts make sense. */
const SAMPLES: readonly Sample[] = [
  { id: 'blink', name: L('Lampu berkedip', 'Blinking light'), needs: ['put'], make: (pin) => [{ k: 'b1', t: 'put', on: true, pin: pin('put') }, { k: 'b2', t: 'wait', ms: 500 }, { k: 'b3', t: 'put', on: false, pin: pin('put') }, { k: 'b4', t: 'wait', ms: 500 }] },
  { id: 'gate', name: L('Palang otomatis', 'Automatic gate'), needs: ['dist', 'servo', 'put'], make: (pin) => [{ k: 'b1', t: 'when', sense: 'dist', how: 'under', at: 15, pin: pin('dist'), then: [{ k: 'b2', t: 'servo', angle: 90, pin: pin('servo') }, { k: 'b3', t: 'put', on: true, pin: pin('put') }, { k: 'b4', t: 'wait', ms: 500 }], other: [{ k: 'b5', t: 'servo', angle: 0, pin: pin('servo') }, { k: 'b6', t: 'put', on: false, pin: pin('put') }] }] },
  { id: 'night', name: L('Lampu malam', 'Night light'), needs: ['light', 'put'], make: (pin) => [{ k: 'b1', t: 'when', sense: 'light', how: 'under', at: 40, pin: pin('light'), then: [{ k: 'b2', t: 'put', on: true, pin: pin('put') }], other: [{ k: 'b3', t: 'put', on: false, pin: pin('put') }] }, { k: 'b4', t: 'wait', ms: 100 }] },
  { id: 'bell', name: L('Bel pintu', 'Doorbell'), needs: ['btn', 'tone'], make: (pin) => [{ k: 'b1', t: 'when', sense: 'btn', how: 'yes', at: 0, pin: pin('btn'), then: [{ k: 'b2', t: 'tone', hz: 988, ms: 300, pin: pin('tone') }, { k: 'b3', t: 'tone', hz: 784, ms: 500, pin: pin('tone') }], other: [] }] },
  { id: 'drive', name: L('Maju, mundur, berhenti', 'Ahead, back, stop'), needs: ['motor'], make: (pin) => [{ k: 'b1', t: 'motor', way: 'ahead', level: 80, pin: pin('motor') }, { k: 'b2', t: 'wait', ms: 1500 }, { k: 'b3', t: 'motor', way: 'back', level: 80, pin: pin('motor') }, { k: 'b4', t: 'wait', ms: 1500 }, { k: 'b5', t: 'motor', way: 'stop', level: 0, pin: pin('motor') }, { k: 'b6', t: 'wait', ms: 1000 }] },
  { id: 'near', name: L('Penjaga jarak', 'Distance guard'), needs: ['dist'], make: (pin, lang) => [{ k: 'b1', t: 'when', sense: 'dist', how: 'under', at: 20, pin: pin('dist'), then: [{ k: 'b2', t: 'say', text: lang === 'id' ? 'Awas, terlalu dekat' : 'Careful, too close' }], other: [{ k: 'b3', t: 'say', text: lang === 'id' ? 'Aman' : 'All clear' }] }, { k: 'b4', t: 'wait', ms: 500 }] },
  { id: 'hello', name: L('Sapaan di layar', 'Greeting on screen'), needs: ['show'], make: (_, lang) => [{ k: 'b1', t: 'show', text: lang === 'id' ? 'Halo!' : 'Hello!' }, { k: 'b2', t: 'wait', ms: 1000 }, { k: 'b3', t: 'show', text: 'VoltCraft' }, { k: 'b4', t: 'wait', ms: 1000 }] },
];
export const samplesFor = (p: Place) => SAMPLES.filter((s) => s.needs.every((n) => (n === 'show' ? p.screen !== null : p.spots[n].length > 0)));
export const sample = (id: string, p: Place, lang: Lang): Block[] | null => { const s = samplesFor(p).find((x) => x.id === id); return s ? s.make((j) => firstPin(p, j), lang) : null; };
/** What a bench starts with: the first example that fits it. */
export const starter = (p: Place, lang: Lang): Block[] => { const [s] = samplesFor(p); return s ? s.make((j) => firstPin(p, j), lang) : []; };
