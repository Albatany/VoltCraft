import type { IconName } from '@/components/ui/Icon';

/** The ten badges in the order of their puzzles, each with its sign. The list of puzzles itself is heavy, and the certificate only needs these. */
export const MARKS = [['band', 'list'], ['ground', 'flag'], ['sleep', 'power'], ['address', 'mail'], ['vent', 'save'], ['light', 'sun'], ['weak', 'meter'], ['pullup', 'up'], ['strap', 'reset'], ['brownout', 'usb']] as const satisfies readonly (readonly [string, IconName])[];
export const markOf = (id: string): IconName => MARKS.find(([x]) => x === id)?.[1] ?? 'check';
