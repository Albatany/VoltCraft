/** One moment of a demonstration: how long it lasts, what the hand goes to, and what it does on arrival. */
export interface Beat { ms: number; to?: string; act?: 'tap' | 'hold' }
export type Script = readonly (readonly Beat[])[];
const wait = (ms: number): Beat => ({ ms });
const go = (to: string, ms = 680): Beat => ({ ms, to });
const tap = (to: string, ms = 340): Beat => ({ ms, to, act: 'tap' });
const hold = (to: string, ms = 900): Beat => ({ ms, to, act: 'hold' });
const times = (n: number, b: Beat) => Array.from({ length: n }, () => b);

/** The message in the letters demonstration, and the second each letter burns on the real breadboard. `tests/guide.test.ts` checks them. */
export const SAYS = 'HAPPY BIRTHDAY';
export const BURNS = [4.8, 5.2, 5.7, 6.2, 6.8, 7.5, 8.1, 9, 9.9, 11, 12, 13.3, 14.8] as const;
/** How much faster than the real thing the letters burn. */
export const RUSH = 2.5;

/** What happens in every demonstration, step by step. The scenes only ask how far along it is. */
export const SCRIPTS = {
  uno: [
    [wait(700), go('smd'), tap('smd'), wait(2100)],
    [go('place'), ...times(10, tap('place', 360)), wait(700)],
    [go('solder'), tap('solder'), ...times(9, wait(290)), wait(700)],
    [go('usb'), tap('usb'), wait(1900)],
    [go('upload'), tap('upload'), wait(1500), wait(2600)],
    [go('break'), tap('break'), wait(3400)],
  ],
  first: [
    [wait(500), go('slab'), tap('slab'), wait(800), go('uno'), tap('uno'), wait(1200)],
    [go('led'), hold('led', 420), hold('seat', 1000), tap('seat', 260), wait(1200)],
    [go('wireit'), tap('wireit'), wait(2600)],
    [go('upload'), tap('upload'), wait(1300), wait(4400)],
  ],
  turn: [
    [wait(500), wait(1500), wait(1300), wait(500)],
    [wait(450), wait(1300), wait(700)],
    [wait(450), wait(1300), wait(700)],
    [go('fit'), tap('fit'), wait(1300)],
    [go('led', 800), tap('led'), wait(2800)],
  ],
  map: times(9, wait(3600)).map((b) => [b]),
  wire: [
    [wait(500), go('wire'), tap('wire'), go('a10', 850), hold('a10', 520), hold('L-8', 1100), wait(1200)],
    [go('res', 750), tap('res'), go('1k'), tap('1k'), wait(1400)],
    [go('usb'), tap('usb'), wait(1000), go('b5', 750), tap('b5'), go('b9', 700), tap('b9'), wait(2600)],
  ],
  easy: [
    [wait(700), go('when'), tap('when'), go('pick', 560), tap('pick'), wait(1200)],
    [go('act'), tap('act'), go('pick', 560), tap('pick'), wait(1300)],
    [go('from'), tap('from'), go('pick', 560), tap('pick'), wait(2000)],
    [go('build'), tap('build'), wait(1900), wait(2300), wait(2700)],
  ],
  letters: [
    [wait(500), ...times(SAYS.length, wait(115)), wait(700)],
    [go('usb'), tap('usb'), wait((BURNS[0] * 1000) / RUSH)],
    [...BURNS.map((t, i) => wait(i ? ((t - BURNS[i - 1]) * 1000) / RUSH : 60)), wait(3000)],
  ],
  arena: [
    [wait(500), go('start'), tap('start'), wait(6500)],
    // Every drive starts from the line, so each setting shows the same thing every time.
    [go('kd5', 800), hold('kd0', 750), go('start', 600), tap('start'), wait(7900), go('kd0', 500), hold('kd5', 650)],
    [go('speed120', 800), hold('speed200', 750), go('start', 600), tap('start'), wait(6900), go('kp60', 600), hold('kp80', 600), go('kd5', 600), hold('kd12', 600), go('start', 600), tap('start'), wait(9300), wait(1200)],
    [go('sketch'), tap('sketch'), wait(3600)],
  ],
  burnt: [
    [wait(600), go('usb'), tap('usb'), wait(2300)],
    [wait(4600)],
    [go('b7', 700), tap('b7'), go('led', 650), tap('led'), go('new', 650), tap('new'), wait(2600)],
  ],
} satisfies Record<string, Script>;
export type DemoId = keyof typeof SCRIPTS;

/** Where a demonstration stands. */
export interface Now extends Beat {
  step: number;
  beat: number;
  playing: boolean;
  /** Showing the finished picture of a step, for people who asked for less motion. */
  still: boolean;
  /** Whether it has got as far as this step and beat. */
  past(step: number, beat?: number): boolean;
}
export const nowAt = (script: Script, step: number, beat: number, playing: boolean, still: boolean): Now => ({ ...script[step][beat], step, beat, playing, still, past: (s, b = 0) => step > s || (step === s && beat >= b) });
export const lengthOf = (step: readonly Beat[]) => step.reduce((t, b) => t + b.ms, 0);
