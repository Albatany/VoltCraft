import { stack } from '@/lib/sandbox/board';
import { defaults, KIND } from '@/lib/sandbox/catalog';
import type { SandboxPart } from '@/lib/storage/workspace';
import { PosedTable, type Pose } from '../demo/posed';

const BOARD = stack({ cols: 17, boards: 1 });
const part = (id: string, kind: string, at: string, v: SandboxPart['v'] = {}): SandboxPart => ({ id, kind, at: at.split(' '), v: { ...defaults(KIND[kind]), ...v } });
/** A supply, a button, a resistor and a light: the smallest circuit that answers. */
const circuit = (light: string) => [
  part('in', 'supply', 'L+1 L-1'), part('w1', 'wire', 'L+3 a5', { color: 'red' }), part('btn', 'btn', 'e5 e7 f5 f7'), part('w2', 'wire', 'g7 e10', { color: 'yellow' }),
  part('r', 'res', 'c10 c14'), part('led', 'led', 'b14 b15', { color: light }), part('w3', 'wire', 'a15 L-13', { color: 'black' }),
];
/** The table with the button on it. It loads after the page, which is about a person and not about a circuit. */
export class Desk {
  private table: PosedTable;
  private poses = new Map<string, Pose>();
  constructor(el: HTMLElement, canvas: HTMLCanvasElement, cap: HTMLElement) {
    this.table = new PosedTable(el, canvas, getComputedStyle(document.body).fontFamily, true);
    this.table.space.pin(cap, () => this.table.tip('btn'));
  }
  show(light: string, down: boolean) {
    const key = `${light}${down}`, pose = this.poses.get(key) ?? { parts: circuit(light), boards: BOARD, usb: true, pressed: down ? ['btn'] : [], shoot: { on: ['L-1', 'L-13', 'g1', 'g15'], gap: 0, pitch: 0.8, yaw: -0.42, most: 40 } };
    this.poses.set(key, pose);
    this.table.show(pose, down, false);
  }
  destroy() { this.table.destroy(); }
}
