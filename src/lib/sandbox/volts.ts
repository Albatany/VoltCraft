import type { Circuit } from './circuit';

/** Highest voltage a colour scale has to reach. */
export const topVolts = (rig: Circuit): number => Math.max(5, ...rig.parts.flatMap((p) => (p.kind === 'supply' ? [Number(p.v.volts)] : p.kind === 'batt' ? [Math.abs(rig.between(p, 0, 1))] : [])));
