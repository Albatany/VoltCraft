'use client';
import { lazy, type ComponentType } from 'react';
import type { FigureId } from '@/lib/curriculum/ids';
import type { Figure } from '@/lib/curriculum/types';
import { UnoLab } from './UnoLab';

/** Only the first figure's lab ships with the page. The others arrive when they are opened, so `Study` waits for them. */
const VIEWS: Partial<Record<FigureId, ComponentType<{ fig: Figure }>>> = {
  uno: UnoLab,
  led: lazy(() => import('./LedLab').then((m) => ({ default: m.LedLab }))),
  active: lazy(() => import('./ActiveLab').then((m) => ({ default: m.ActiveLab }))),
  power: lazy(() => import('./PowerLab').then((m) => ({ default: m.PowerLab }))),
  esp32: lazy(() => import('./EspLab').then((m) => ({ default: m.EspLab }))),
  tb6612: lazy(() => import('./MotorLab').then((m) => ({ default: m.Tb6612Lab }))),
  l298n: lazy(() => import('./MotorLab').then((m) => ({ default: m.L298Lab }))),
  a4988: lazy(() => import('./MotorLab').then((m) => ({ default: m.StepperLab }))),
  pca9685: lazy(() => import('./ServoLab').then((m) => ({ default: m.ServoLab }))),
  mpu6050: lazy(() => import('./ImuLab').then((m) => ({ default: m.ImuLab }))),
  sense: lazy(() => import('./SenseLab').then((m) => ({ default: m.SenseLab }))),
  node: lazy(() => import('./NodeLab').then((m) => ({ default: m.NodeLab }))),
  display: lazy(() => import('./DisplayLab').then((m) => ({ default: m.DisplayLab }))),
  arena: lazy(() => import('../arena/BodyLab').then((m) => ({ default: m.BodyLab }))),
};
export function LabView({ fig }: { fig: Figure }) {
  const V = VIEWS[fig.id];
  return V ? <V fig={fig} /> : null;
}
