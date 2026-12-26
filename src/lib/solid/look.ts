import { ws } from '../workbench/state';
import type { Look } from './view';

/** Theme, board colour and line style, as set by the visitor. */
export const lookNow = (): Look => { const w = ws.get(); return { theme: document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light', pcb: w.pcb, k: w.wobble / 100, real: w.look === 'real' }; };
