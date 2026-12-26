'use client';
import type { ReactNode } from 'react';
import type { Control } from '@/lib/curriculum/types';
import { BOX } from '@/lib/i18n/box';
import type { L10n } from '@/lib/i18n/types';
import { PSU } from '@/lib/physics/ratings';
import { KEYS, KIND, REMOTE } from '@/lib/sandbox/catalog';
import { EXTRA } from '@/lib/sandbox/extra';
import { adjust, partName, rig, useBox, useSaved } from '@/lib/sandbox/session';
import type { LabValue, SandboxPart } from '@/lib/storage/workspace';
import { live, useText } from '@/lib/workbench/state';
import { Setting } from '../bench/Controls';
import { T } from '../ui/T';

/** A button that works for as long as it is held down. */
export function Push({ hold, children, label, className = 'btn push' }: { hold: (on: boolean) => void; children: ReactNode; label?: string; className?: string }) {
  const off = () => hold(false);
  return (
    <button type="button" className={className} aria-label={label} onPointerDown={() => hold(true)} onPointerUp={off} onPointerLeave={off} onPointerCancel={off} onBlur={off} onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (!e.repeat) hold(true); } }} onKeyUp={off}>{children}</button>
  );
}
/** What the world does to each part: the settings worth having right next to the table. */
const WORLD: Record<string, readonly string[]> = {
  supply: ['volts'], pot: ['pos'], ldr: ['sky'], sonar: ['dist'], soil: ['wet'], gas: ['ppm'], dht: ['temp', 'hum'], pir: ['move'], sw: ['right'], irob: ['dist'], line: ['dark'], rain: ['wet'], water: ['level'],
  flame: ['fire'], lm35: ['temp'], ds18: ['temp'], bmp: ['hpa'], imu: ['pitch', 'roll'], reed: ['near'], tilt: ['over'], joy: ['x', 'y'], enc: ['pos'], rfid: ['card'],
};
const PUSH: Record<string, { label: L10n; on?: Record<string, LabValue>; off?: Record<string, LabValue> }> = {
  btn: { label: BOX.pressNow }, touch: { label: BOX.touchNow }, vib: { label: BOX.knock, on: { shake: 90 }, off: { shake: 0 } }, mic: { label: BOX.clapNow, on: { loud: 95 }, off: { loud: 10 } },
};
const VOLTS: Control = { id: 'volts', label: KIND.supply.name, kind: 'range', min: 0, max: PSU.volts, step: 0.5, unit: 'V', init: 5 };
export const isLive = (kind: string) => kind in WORLD || kind in PUSH || kind === 'keypad' || kind === 'ir' || !!(EXTRA[kind]?.world || EXTRA[kind]?.push);
const press = (key: string, on: boolean) => { if (on) rig.pressed.add(key); else rig.pressed.delete(key); live.set({}); };
/** Keys of a keypad or a remote. */
function Pad({ p, keys, wide, name }: { p: SandboxPart; keys: readonly string[]; wide: number; name: L10n }) {
  const text = useText();
  const down = useBox(() => rig.keyOf(p));
  return <div className="pad" role="group" aria-label={text(name)} style={{ gridTemplateColumns: `repeat(${wide}, minmax(0, 1fr))` }}>{keys.map((k) => <Push key={k} className={down === k ? 'on' : ''} label={k} hold={(on) => press(`${p.id}:${k}`, on)}>{k}</Push>)}</div>;
}
/** Everything the world can do to one part. */
export function World({ p }: { p: SandboxPart }) {
  if (p.kind === 'keypad') return <Pad p={p} keys={[...KEYS]} wide={4} name={BOX.keys} />;
  if (p.kind === 'ir') return <Pad p={p} keys={REMOTE.map(([n]) => n)} wide={7} name={BOX.remote} />;
  const push = PUSH[p.kind] ?? EXTRA[p.kind]?.push;
  if (push) return <Push hold={(on) => { if (!push.on) { press(p.id, on); return; } const v = on ? push.on : push.off!; if (Object.keys(v).some((k) => p.v[k] !== v[k])) adjust(p.id, v); }}><T t={push.label} /></Push>;
  return (WORLD[p.kind] ?? EXTRA[p.kind]?.world ?? []).map((id) => { const c = p.kind === 'supply' ? VOLTS : KIND[p.kind].set.find((x) => x.id === id)!; return <Setting key={id} c={c} value={p.v[id]} onValue={(v) => adjust(p.id, { [id]: v })} />; });
}
const MOST = 6;
export function Live() {
  const text = useText();
  const parts = useSaved((s) => s.parts);
  const list = parts.filter((p) => isLive(p.kind)).slice(0, MOST);
  if (!list.length) return null;
  const twice = (p: SandboxPart) => list.filter((q) => q.kind === p.kind).length > 1 || p.kind === 'keypad' || p.kind === 'ir';
  return <div className="live" role="group" aria-label={text(BOX.live)}><h3 aria-hidden="true"><T t={BOX.live} /></h3>{list.map((p) => <div key={p.id} className="one" data-kind={p.kind}>{twice(p) && <b><T t={partName(p)} /></b>}<World p={p} /></div>)}</div>;
}
