'use client';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { play } from '@/lib/audio/engine';
import type { FigureId } from '@/lib/curriculum/ids';
import { si } from '@/lib/format';
import { LAB } from '@/lib/i18n/labs';
import { fill, type L10n } from '@/lib/i18n/types';
import { UI } from '@/lib/i18n/ui';
import { autoBoard, autoPlace, box, openKit, openTemplate } from '@/lib/sandbox/session';
import { KITS } from '@/lib/sandbox/kits';
import { TEMPLATES } from '@/lib/sandbox/recipes';
import { entries, resistance, search, type Command, type Entry, type Group } from '@/lib/v2/find';
import { enter } from '@/lib/v2/riddle';
import { v2 } from '@/lib/v2/store';
import { V2 } from '@/lib/v2/text';
import { explode } from '@/lib/workbench/bench';
import { door, prefer, session, setLang, setTheme, toast, useOneLang, useText, useTheme, ws } from '@/lib/workbench/state';
import { Resistor } from '../pages/Resistor';
import { Thumb } from '../sandbox/Thumb';
import { Icon, type IconName } from '../ui/Icon';
import { T } from '../ui/T';
import { useDialog } from './dialog';
import '@/app/v2.css';

const F = V2.find;
const ICONS: Record<Group, IconName> = { device: 'chip', command: 'play', part: 'cube', project: 'pack', puzzle: 'puzzle', page: 'sheet' };
const MARKS: Partial<Record<string, IconName>> = { sandbox: 'bench', arena: 'flag', thermal: 'thermal', exploded: 'explode', puzzles: 'puzzle', dark: 'moon', light: 'sun', paper: 'award', english: 'swap', indonesia: 'swap', solder: 'solder', blocks: 'blocks', meter: 'meter', scope: 'scope', run: 'upload', power: 'power', sound: 'sound', projects: 'pack', '/quiz': 'quiz', '/compare': 'compare', '/learn': 'book', '/controls': 'keys', '/ukm': 'people', '/developer': 'person', '/guide': 'book', '/faq': 'help' };
const OFTEN: readonly Command[] = ['run', 'puzzles', 'blocks', 'thermal', 'exploded', 'paper', 'dark', 'light', 'english', 'indonesia'];
const TRY = ['220 ohm', '4.7k', 'esp32', 'oled', 'thermal'] as const;
const all = entries();

/** One box for everything: a value, a device, a part, a page, or something to do. */
export default function Palette({ open }: { open: boolean }) {
  const text = useText(), lang = useOneLang(), theme = useTheme(), id = useId();
  const router = useRouter(), path = usePathname();
  const ref = useDialog(open), field = useRef<HTMLInputElement>(null), list = useRef<HTMLUListElement>(null);
  const [asked, ask] = useState(''), [at, setAt] = useState(0);
  // Every opening starts with an empty box.
  const [was, setWas] = useState(open);
  if (open !== was) { setWas(open); if (open) { ask(''); setAt(0); } }
  const shown = useMemo(() => { const now = (e: Entry) => e.group !== 'command' || (e.id !== (theme === 'dark' ? 'dark' : 'light') && e.id !== (lang === 'id' ? 'indonesia' : 'english')), q = asked.trim(); return (q ? search(all, q, lang) : OFTEN.map((c) => all.find((e) => e.group === 'command' && e.id === c)!)).filter(now); }, [asked, lang, theme]);
  const value = useMemo(() => resistance(asked), [asked]);
  const count = shown.length + (value ? 1 : 0), here = Math.min(at, Math.max(0, count - 1));
  const shut = () => v2.set((s) => (s.panel === 'find' ? { panel: null } : {}));
  useEffect(() => { list.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' }); }, [here, shown]);

  /** Does something once the right bench is on the page, which may take a moment from somewhere else. */
  const onBench = (f: () => void, want?: FigureId) => {
    if (path !== '/') router.push(want && want !== 'sandbox' ? `/?fig=${want}` : '/'); else if (want && ws.get().figure !== want) door.open?.(want);
    let n = 0;
    const wait = setInterval(() => { if (document.querySelector('.stage') && (!want || ws.get().figure === want)) { clearInterval(wait); setTimeout(f, 80); } else if (++n > 80) clearInterval(wait); }, 90);
  };
  const press = (sel: string) => document.querySelector<HTMLButtonElement>(sel)?.click();
  const run: Record<Command, () => void> = {
    thermal: () => { const on = !ws.get().thermal; onBench(() => { ws.set({ thermal: on }); toast(on ? F.thermalOn : F.thermalOff); }); },
    exploded: () => onBench(() => explode()),
    puzzles: () => v2.set({ panel: 'puzzles' }), paper: () => v2.set({ panel: 'paper' }),
    dark: () => setTheme('dark'), light: () => setTheme('light'), english: () => setLang('en'), indonesia: () => setLang('id'),
    solder: () => { const f = ws.get().figure; onBench(() => ws.set({ holdToSolderMode: true }), f === 'sandbox' || f === 'arena' ? 'uno' : f); },
    blocks: () => { const f = ws.get().figure, off = !['uno', 'led', 'active', 'esp32', 'tb6612', 'l298n', 'sense', 'node', 'display'].includes(f); onBench(() => { session.set({ deck: 'code' }); press('[data-way="blocks"]'); document.getElementById('deck-code')?.scrollIntoView({ block: 'start', behavior: 'smooth' }); }, off ? 'sandbox' : f); },
    meter: () => onBench(() => box.set((b) => ({ meter: b.meter ?? 'V', tool: b.red && b.black ? null : { id: b.red ? 'black' : 'red' } })), 'sandbox'),
    scope: () => onBench(() => box.set((b) => ({ scope: true, tool: b.probes.some(Boolean) ? null : { id: 'ch', n: 0 } })), 'sandbox'),
    run: () => onBench(() => press('[data-act="upload"], [data-run]')), power: () => onBench(() => press('[data-act="usb"]')),
    sound: () => { const on = !ws.get().effects; prefer({ effects: on }); toast(on ? F.soundOn : F.soundOff); if (on) play('tick'); },
    projects: () => { if (path === '/' && door.open) door.open('sandbox', true); else router.push('/?projects=1'); },
  };
  const place = (kind: string, v?: Record<string, number>) => { if (path !== '/' && !v) router.push(`/?part=${kind}`); else onBench(() => { if (kind === 'slab') autoBoard(30); else autoPlace(kind, v); }, 'sandbox'); };
  const go = (e: Entry) => {
    shut();
    switch (e.group) {
      case 'command': run[e.id as Command](); break;
      case 'device': if (path === '/' && door.open) door.open(e.id as FigureId); else router.push(e.id === 'sandbox' ? '/' : `/?fig=${e.id}`); break;
      case 'part': place(e.id); break;
      case 'project': if (path !== '/') router.push(`/?template=${e.id}`); else onBench(() => { const t = TEMPLATES.find((x) => x.id === e.id), k = KITS.find((x) => x.id === e.id); if (t) openTemplate(t); else if (k) openKit(k); }, 'sandbox'); break;
      case 'puzzle': enter(e.id); if (path !== '/') router.push('/'); break;
      default: router.push(e.id);
    }
  };
  const choose = (i: number) => { if (value && i === 0) { shut(); place('res', { ohms: value.asked }); return; } const e = shown[i - (value ? 1 : 0)]; if (e) go(e); };
  const key = (e: KeyboardEvent) => {
    const to = e.key === 'ArrowDown' ? here + 1 : e.key === 'ArrowUp' ? here - 1 : e.key === 'Home' && !asked ? 0 : e.key === 'End' && !asked ? count - 1 : null;
    if (to !== null && count) { e.preventDefault(); setAt((to + count) % count); }
    if (e.key === 'Enter' && !e.nativeEvent.isComposing && count) { e.preventDefault(); choose(here); }
  };
  const row = (e: Entry, i: number) => (
    <li key={`${e.group} ${e.id}`} id={`${id}-${i}`} role="option" aria-selected={i === here} onPointerMove={() => { if (i !== here) setAt(i); }} onClick={() => choose(i)}>
      {e.group === 'part' ? <Thumb id={e.id} /> : <span className="v2-pic"><Icon n={MARKS[e.id] ?? ICONS[e.group]} size={21} /></span>}
      <span><b><T t={e.name} /></b><small><T t={e.hint} /></small></span>
      <em><T t={F.groups[e.group]} /></em>
    </li>
  );
  const bands = value && ({ id: value.bands.map((b) => LAB.hues[b].id).join(', '), en: value.bands.map((b) => LAB.hues[b].en).join(', ') } satisfies L10n);
  return (
    <dialog ref={ref} className="v2-find" aria-label={text(F.title)} onClose={shut} onClick={(e) => { if (e.target === e.currentTarget) shut(); }}>
      <div className="v2-ask">
        <Icon n="search" size={21} />
        <input ref={field} className="v2-q" type="text" role="combobox" aria-expanded={count > 0} aria-controls={`${id}-list`} aria-activedescendant={count ? `${id}-${here}` : undefined} aria-label={text(F.ask)} placeholder={text(F.ask)} value={asked} autoComplete="off" autoCapitalize="off" autoCorrect="off" spellCheck={false} enterKeyHint="go" autoFocus onChange={(e) => { ask(e.target.value); setAt(0); }} onKeyDown={key} />
        <button type="button" className="btn quiet square" aria-label={text(UI.close)} onClick={shut}><Icon n="close" size={19} /></button>
      </div>
      {!asked.trim() && <p className="v2-try"><span><T t={F.try} /></span>{TRY.map((w) => <button key={w} type="button" className="btn" onClick={() => { ask(w); setAt(0); field.current?.focus(); }}>{w}</button>)}</p>}
      <ul ref={list} id={`${id}-list`} role="listbox" aria-label={text(asked.trim() ? F.results : F.often)}>
        {value && bands && (
          <li id={`${id}-0`} role="option" aria-selected={here === 0} className="v2-value" onPointerMove={() => { if (here) setAt(0); }} onClick={() => choose(0)}>
            <Resistor bands={value.bands} name={text(bands)} />
            <span><b><T t={fill(F.resistor, { v: si(value.asked, 'Ω') })} /></b><small><T t={{ id: F.bands.id.replace('{list}', bands.id), en: F.bands.en.replace('{list}', bands.en) }} /></small>{!value.exact && <small><T t={fill(F.near, { v: si(value.ohms, 'Ω') })} /></small>}</span>
            <em><T t={F.place} /></em>
          </li>
        )}
        {shown.map((e, i) => row(e, i + (value ? 1 : 0)))}
      </ul>
      {!count && <p className="v2-empty" role="status"><T t={F.none} /></p>}
      <p className="v2-foot" aria-hidden="true"><span><kbd>↑</kbd><kbd>↓</kbd> <T t={F.move} /></span><span><kbd>Enter</kbd> <T t={F.open} /></span><span><kbd>Esc</kbd> <T t={F.shut} /></span></p>
    </dialog>
  );
}
