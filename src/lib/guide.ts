import { arena } from './curriculum/figures/arena';
import { si } from './format';
import { BOX } from './i18n/box';
import { JOKES } from './i18n/jokes';
import { fill, L, type Lang } from './i18n/types';
import { forLed } from './physics/resistor';
import { GRID, stack } from './sandbox/board';
import { defaults, KIND } from './sandbox/catalog';
import { Circuit, gpio } from './sandbox/circuit';
import { wireUp, type Wired } from './sandbox/hooks';
import { assemble, rule, SENSE, ACT, TEMPLATES, write, type Rule } from './sandbox/recipes';
import { sketchFor } from './sandbox/samples';
import { STARTERS, WRECKS } from './sandbox/starters';
import type { SandboxPart } from './storage/workspace';

/** A circuit after a second with the power on, as the breadboard works it out. */
function after(parts: readonly SandboxPart[]) {
  const c = new Circuit();
  Object.assign(c, { parts, module: true, usb: true });
  for (let i = 0; i < 30; i++) c.step(33);
  return c;
}
const amps = (c: Circuit) => Math.abs(c.sol.i.led4 ?? 0);
const led = STARTERS.find((s) => s.id === 'led')!.parts;
const with1k = led.map((p) => (p.kind === 'res' ? { ...p, v: { ...p.v, ohms: 1000 } } : p));
const bare = WRECKS.find((w) => w.id === 'noRes')!;
/** Current through the LED in the instant before it goes. */
function surge() {
  const c = new Circuit();
  Object.assign(c, { parts: bare.parts, module: true, usb: true });
  c.step(33);
  return amps(c);
}

/** The rule comments and their `if`, straight from the sketch the easy mode writes. */
export function excerpt(rules: readonly Rule[], lang: Lang) {
  const code = write(rules, lang);
  const from = code.indexOf('  // 1.', code.indexOf('void loop'));
  return code.slice(from, code.indexOf('\n\n', code.indexOf(`  // ${rules.length}.`, from))).replace(/^ {2}/gm, '');
}
const night = TEMPLATES.find((t) => t.id === 'night')!;
const stages: readonly Rule[][] = [[rule('btn', 'led')], [rule('dist', 'led')], [rule('dist', 'pixel')], [rule('dist', 'pixel'), ...night.rules]];
const built = assemble(stages[3])!;

/** The first circuit of the guide: a breadboard, an Uno and an LED, each put down with one tap, and then the button that wires them up. `tests/guide.test.ts` makes the same taps on the bench. */
const table = stack(GRID);
const first = wireUp('led1', {
  boards: table, soldered: false,
  parts: [{ id: 'uno1', kind: 'uno', v: {}, at: [], on: [0, 58.96, 0] }, { id: 'led1', kind: 'led', v: defaults(KIND.led), at: ['h1', 'h2'] }],
}) as Wired;
/** The two lines of its example that matter. */
const lines = (lang: Lang) => sketchFor(first.parts, lang)!.code.split('\n').filter((l) => /^const int|digitalWrite/.test(l)).map((l) => l.trim()).join('\n');
const lead = first.parts.flatMap((p) => (p.kind === 'wire' ? p.at : [])).find((h) => /\.D\d/.test(h))!;

/** What the demonstrations of the guide show. The simulator works it out once, while the page is built. */
export const SHOW = {
  first: { boards: first.boards, parts: first.parts, pin: gpio('uno', lead.split('.')[1])!, code: L(lines('id'), lines('en')) },
  wire: { boards: table, parts: led, ohms: [Number(led.find((p) => p.kind === 'res')!.v.ohms), 1000], amps: amps(after(with1k)), volts: si(after(with1k).measure('V', 'b5', 'b9').value, 'V', 4) },
  burnt: { boards: table, bad: bare.parts, good: bare.good, surge: si(surge(), 'A'), amps: amps(after(bare.good)), joke: JOKES.current[0], cure: fill(BOX.cureLed, { r: si(forLed(5, 'red'), 'Ω'), v: '5 V' }) },
  easy: {
    stages: stages.map((s) => ({ rules: s, code: L(excerpt(s, 'id'), excerpt(s, 'en')) })),
    build: { parts: built.parts, boards: built.boards, lamp: gpio('uno', built.pins.WHITE_LED)!, strip: gpio('uno', built.pins.PIXELS)!, count: Number(built.parts.find((p) => p.kind === 'neo')!.v.count) },
    when: (['dist', 'light', 'temp', 'shake'] as const).map((k) => SENSE[k].name),
    act: (['blink', 'pixel', 'servo', 'fan'] as const).map((k) => ACT[k].name),
    from: ['quake', 'park', 'night', 'weather'].map((id) => TEMPLATES.find((t) => t.id === id)!.name),
  },
  arena: { code: arena.sketches[0].code.en.split('\n').filter((l) => /^const \w+ (KP|KI|KD|SPEED) = /.test(l)).map((l) => l.replace(/(KP|KI|KD|SPEED) = [\d.]+/, (_, k: string) => `${k} = ${{ KP: 80, KI: 0, KD: 12, SPEED: 200 }[k]}`)).join('\n') },
} as const;
