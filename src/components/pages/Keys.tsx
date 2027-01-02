'use client';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { CONTROLS as C } from '@/lib/i18n/controls';
import { hits, KEYS, typing, type KeyGroup, type KeyId } from '@/lib/keys';
import { Bi } from '../ui/Bi';
import { Icon, type IconName } from '../ui/Icon';
import { Say } from './Say';

const ARROW: Readonly<Record<string, IconName>> = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' };
const nothing = () => () => {};
/** A Mac writes Command where everybody else writes Ctrl. */
const useMac = () => useSyncExternalStore(nothing, () => /Mac|iPhone|iPad/.test(navigator.platform), () => false);
/** Face of a key: an arrow, a word, or the sign itself. */
function Face({ k, mac }: { k: string; mac: boolean }) { return ARROW[k] ? <><Icon n={ARROW[k]} size={16} /><span className="vh"><Bi t={C.arrows[ARROW[k]]} /></span></> : C.names[k] ? <Bi t={C.names[k]} /> : <>{k === 'Ctrl' && mac ? 'Cmd' : k}</>; }

/** The rows of a keyboard. A number after the name is its width in keys. */
const ROWS = [
  ['Escape', '1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '-', '+', 'Backspace:2.7'],
  ['Tab:1.5', 'Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P', '[', ']', 'Delete:2.2'],
  ['Caps:1.8', 'A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L', ';', "'", 'Enter:2.9'],
  ['Shift:2.3', 'Z', 'X', 'C', 'V', 'B', 'N', 'M', ',', '.', '/', 'ArrowUp', 'Shift~:2.4'],
  ['Ctrl:1.5', 'Alt:1.3', ' :7.9', 'Alt~:1', 'Ctrl~:1', 'ArrowLeft', 'ArrowDown', 'ArrowRight'],
].map((r) => r.map((s) => { const [id, w] = s.length > 1 ? s.split(':') : [s]; return { id, w: Number(w ?? 1) }; }));
const USED = new Set(KEYS.flatMap((k) => k.keys.flatMap((c) => c.split('+').map((p) => p || '+'))));
/** Names of the drawn keys that a press puts down. */
const parts = (e: KeyboardEvent) => [e.ctrlKey || e.metaKey ? 'Ctrl' : '', e.shiftKey ? 'Shift' : '', e.key === '=' ? '+' : e.key === 'Control' || e.key === 'Meta' ? 'Ctrl' : e.key.length === 1 ? e.key.toUpperCase() : e.key];

/** A keyboard that goes down with the one on the desk, and says what the keys do. */
export function KeyBoard() {
  const mac = useMac();
  const [now, set] = useState<{ down: readonly string[]; ids: readonly KeyId[]; any: boolean }>({ down: [], ids: [], any: false });
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const press = (e: KeyboardEvent) => {
      if (typing(e.target as Element)) return;
      const ids = hits(e);
      // Keys that would scroll or leave the page only count while the drawing has the focus.
      if (ids.length && box.current?.contains(document.activeElement) && e.key !== 'Tab') e.preventDefault();
      if (!['Shift', 'Control', 'Meta', 'Alt'].includes(e.key)) set({ down: parts(e), ids, any: true }); else set((s) => ({ ...s, down: parts(e) }));
    };
    const lift = () => set((s) => ({ ...s, down: [] }));
    addEventListener('keydown', press); addEventListener('keyup', lift); addEventListener('blur', lift);
    return () => { removeEventListener('keydown', press); removeEventListener('keyup', lift); removeEventListener('blur', lift); };
  }, []);
  const show = (id: string) => set({ down: [], ids: KEYS.filter((k) => k.keys.some((c) => c === id || c.split('+').includes(id))).map((k) => k.id), any: true });
  return (
    <div ref={box} className="keyboard">
      <div className="keycaps" role="group" aria-label={C.try.board.en}>
        {ROWS.map((row, i) => <div key={i}>{row.map(({ id, w }) => {
          const k = id.replace('~', ''), on = USED.has(k), props = { style: { flexGrow: w } as React.CSSProperties, 'data-down': now.down.includes(k) || undefined };
          return on ? <button key={id} type="button" {...props} onClick={() => show(k)}><Face k={k} mac={mac} /></button> : <span key={id} {...props} aria-hidden="true"><Face k={k} mac={mac} /></span>;
        })}</div>)}
      </div>
      <p className="key-says" role="status">{now.ids.length ? now.ids.map((id) => <span key={id}><Bi t={KEYS.find((k) => k.id === id)!.name} /></span>) : <Bi t={now.any ? C.try.none : C.try.idle} />}</p>
    </div>
  );
}
/** One combination, key by key. */
function Combo({ c, mac }: { c: string; mac: boolean }) {
  const keys = c === '+' ? ['+'] : c.split('+');
  return <span className="combo">{keys.map((k) => <kbd key={k}><Face k={k} mac={mac} /></kbd>)}</span>;
}
const ARROWS = 'ArrowLeft,ArrowUp,ArrowDown,ArrowRight';
/** What the four arrows do is one line, not four. */
const short = (keys: readonly string[]) => { const shift = keys[0].startsWith('Shift+'); return keys.map((k) => k.replace('Shift+', '')).join() === ARROWS ? { arrows: true, shift } : { arrows: false, shift: false }; };
/** All rows of one group: the keys, the mouse and the finger for the same thing. */
export function KeyRows({ at }: { at: KeyGroup }) {
  const mac = useMac();
  const head = [C.cols.keys, C.cols.mouse, C.cols.touch];
  return (
    <table className="table stack key-table">
      <thead><tr><th scope="col"><Bi t={C.cols.what} /></th>{head.map((h, i) => <th key={i} scope="col"><Bi t={h} /></th>)}</tr></thead>
      <tbody>{KEYS.filter((k) => k.at === at).map((k) => {
        const { arrows, shift } = short(k.keys);
        const caps = arrows ? <span className="combo">{shift && <kbd>Shift</kbd>}{k.keys.map((c) => <kbd key={c}><Face k={c.replace('Shift+', '')} mac={mac} /></kbd>)}</span>
          : k.keys.map((c, i) => <span key={c} className="combos">{i > 0 && <small><Bi t={k.id === 'leave' ? C.then : k.id === 'zoom' ? C.and : C.or} /></small>}<Combo c={c} mac={mac} /></span>);
        return (
          <tr key={k.id}>
            <th scope="row"><Bi t={k.name} /></th>
            <td><span className="lbl"><Bi t={C.cols.keys} /></span><span className="caps">{caps}</span></td>
            {[k.mouse, k.touch].map((t, i) => <td key={i}><span className="lbl"><Bi t={head[i + 1]} /></span><span><Say t={t} /></span></td>)}
          </tr>
        );
      })}</tbody>
    </table>
  );
}
