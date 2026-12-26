import { BANK } from './bank';
import { dayNo, dealt, Dice } from './dice';
import { fromCard, known, part, reading, reads, sum, sums } from './make';
import { broken, bug, BUGS, design, divider, loop, order, PLANS, RECIPES, WIRED, wires } from './practice';
import type { Level, Question } from './types';

/** The ten questions of a day. The same words give the same ten on every device. */
export function daily(day: string): Question[] {
  const n = dayNo(day), dice = (name: string) => new Dice(`${day} ${name}`), odd = (k: number) => (n + k) % 2 === 1, half = Math.floor(n / 2);
  const from = <T>(name: string, list: readonly T[], at = n) => list[dealt(name, list.length, at)], card = (l: Level, at: number) => fromCard(dice(`card ${l}`), l, from(`cards ${l}`, BANK[l], at));
  return [
    odd(0) ? part(dice('part'), 1, from('parts', known(1), half)) : card(1, half),
    sum(dice('easy sum'), 1, dealt('easy sums', sums(1), n)),
    design(dice('plan'), 1, from('plans', PLANS)),
    n % 3 === 0 ? part(dice('rare part'), 2, from('rare parts', known(2), n / 3)) : card(2, n - Math.floor(n / 3)),
    sum(dice('sum'), 2, dealt('sums', sums(2), n)),
    odd(1) ? wires(dice('wires'), 2, from('wires', WIRED.simple, half)) : loop(dice('loop'), 2, dealt('loops', 4, half)),
    odd(half) ? reading(dice('read'), dealt('reads', reads, half)) : card(3, half),
    odd(1) ? bug(dice('bug'), 3, dealt('bugs', BUGS.length, half)) : broken(dice('broken'), 3, from('broken', WIRED.tricky, half)),
    odd(half + 1) ? sum(dice('hard sum'), 4, dealt('hard sums', sums(4), half)) : card(4, half),
    n % 3 === 1 ? divider(dice('divider'), 4) : order(dice('order'), 4, dealt('orders', RECIPES.length, n - Math.floor((n + 1) / 3))),
  ];
}
