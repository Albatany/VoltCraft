import type { FigureId } from '../ids';
import type { Figure } from '../types';
import { uno } from './uno';

type Built = Exclude<FigureId, 'sandbox'>;
/** Every figure but the first loads when it is opened. */
const LOAD: Record<Exclude<Built, 'uno'>, () => Promise<Figure>> = {
  led: () => import('./led').then((m) => m.led), active: () => import('./active').then((m) => m.active), power: () => import('./power').then((m) => m.power),
  esp32: () => import('./esp32').then((m) => m.esp32), tb6612: () => import('./tb6612').then((m) => m.tb6612), l298n: () => import('./l298n').then((m) => m.l298n),
  a4988: () => import('./a4988').then((m) => m.a4988), pca9685: () => import('./pca9685').then((m) => m.pca9685), mpu6050: () => import('./mpu6050').then((m) => m.mpu6050),
  sense: () => import('./sense').then((m) => m.sense), node: () => import('./node').then((m) => m.node), display: () => import('./display').then((m) => m.display),
  arena: () => import('./arena').then((m) => m.arena),
};
const ready = new Map<FigureId, Figure>([['uno', uno]]);
export const figureNow = (id: FigureId) => ready.get(id);
export async function loadFigure(id: Built): Promise<Figure> {
  const hit = ready.get(id);
  if (hit) return hit;
  const f = await LOAD[id as Exclude<Built, 'uno'>]();
  ready.set(id, f);
  return f;
}
