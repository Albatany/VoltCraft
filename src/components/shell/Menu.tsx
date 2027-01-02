'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react';
import type { FigureId } from '@/lib/curriculum/ids';
import { DEVICES } from '@/lib/curriculum/meta';
import { fill, type L10n } from '@/lib/i18n/types';
import { UI } from '@/lib/i18n/ui';
import { COPYRIGHT, NAV, type Place } from '@/lib/site';
import { door, note, prefer, setLang, setTheme, useLang, useText, useTheme, useWs, ws } from '@/lib/workbench/state';
import { v2, type Panel } from '@/lib/v2/store';
import { Flag } from '../ui/Flag';
import { Icon, type IconName } from '../ui/Icon';
import { Switch } from '../ui/Range';
import { T } from '../ui/T';
import { Quality, Style, Swatches, Wobble } from './looks';
import { Out } from './Out';
import { Saved } from './Saved';

export function Langs() {
  const lang = useLang();
  const text = useText();
  return (
    <div className="langs" role="group" aria-label={text(UI.language)}>
      <button type="button" value="id" aria-pressed={lang === 'id'} aria-label="Bahasa Indonesia" title="Bahasa Indonesia" onClick={() => setLang('id')}><Flag of="id" /></button>
      <button type="button" value="en" aria-pressed={lang === 'en'} aria-label="English" title="English" onClick={() => setLang('en')}><Flag of="en" /></button>
    </div>
  );
}
type View = 'main' | 'devices' | 'settings';
const TITLES: Record<View, L10n> = { main: UI.menu, devices: UI.devices, settings: UI.settings };
const ICONS: Record<string, IconName> = { '/quiz': 'quiz', '/compare': 'compare', '/learn': 'book', '/controls': 'keys', '/ukm': 'people', '/developer': 'person' };
/** One row of the menu: a place to go, or a second page of the menu. */
function Row({ icon, name, hint, more }: { icon?: IconName; name: L10n; hint?: L10n; more?: boolean }) {
  return <>{icon && <Icon n={icon} size={22} />}<span className="what"><b><T t={name} /></b>{hint && <small><T t={hint} /></small>}</span>{more && <Icon n="right" size={18} />}</>;
}
/** Everything that is not on the bench itself, one swipe away. It slides in from the right, and its second pages slide in after it. */
export function Menu() {
  const text = useText();
  const box = useRef<HTMLDialogElement>(null);
  const [view, setView] = useState<View>('main');
  const [up, setUp] = useState(false);
  const path = usePathname();
  const figure = useWs((w) => w.figure);
  const theme = useTheme();
  const { coach, lofi, effects, jokes, look } = useWs((w) => w);
  const shut = () => setUp(false);
  useEffect(() => { door.menu = () => { setView('main'); setUp(true); }; return () => { door.menu = null; }; }, []);
  // The dialog follows the state, so nothing else has to know the element.
  useEffect(() => { const d = box.current; if (!d) return; if (up && !d.open) d.showModal(); if (!up && d.open) d.close(); }, [up]);
  const [was, setWas] = useState(path);
  if (path !== was) { setWas(path); setUp(false); }
  const here = path === '/' ? figure : null;
  /** On the bench itself nothing has to load again. */
  const go = (id: FigureId, projects = false) => (e: MouseEvent) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey) return;
    shut();
    if (path === '/' && door.open) { e.preventDefault(); door.open(id, projects); }
  };
  /** A panel of its own takes over, so the menu steps aside first. */
  const panel = (id: Panel) => () => { shut(); v2.set({ panel: id }); };
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const places = (group: Place['group']) => <ul>{NAV.filter((n) => n.group === group).map((n) => <li key={n.href}><Link href={n.href} aria-current={path === n.href ? 'page' : undefined}><Row icon={ICONS[n.href]} name={n.short ?? n.label} hint={n.hint} /></Link></li>)}</ul>;
  const part = (title: L10n, children: ReactNode) => <section><h3><T t={title} /></h3>{children}</section>;
  return (
    <dialog ref={box} id="menu" className="menu" aria-label={text(UI.menu)} onClose={() => setUp(false)} onClick={(e) => { if (e.target === e.currentTarget) shut(); }}
      onPointerDown={(e) => { swipe.current = e.pointerType === 'touch' && !(e.target as Element).closest('input') ? { x: e.clientX, y: e.clientY } : null; }}
      onPointerUp={(e) => { const s = swipe.current; swipe.current = null; if (s && e.clientX - s.x > 70 && Math.abs(e.clientY - s.y) < 60) { if (view !== 'main') setView('main'); else shut(); } }}>
      {up && (
        <div className="menu-in">
          <div className="menu-head">
            {view !== 'main' && <button type="button" className="btn quiet square" aria-label={text(UI.back)} onClick={() => setView('main')}><Icon n="left" /></button>}
            <h2><T t={TITLES[view]} /></h2>
            <button type="button" className="btn quiet square" aria-label={text(UI.close)} onClick={shut}><Icon n="close" /></button>
          </div>
          {view === 'main' ? (
            <div key="main" className="menu-page">
              <div className="sets quick"><Langs /><Switch on={theme === 'dark'} set={(v) => setTheme(v ? 'dark' : 'light')}><T t={UI.dark} /></Switch></div>
              {part(UI.doWhat, (
                <ul>
                  <li><button type="button" onClick={panel('find')}><Row icon="search" name={UI.findAny} hint={UI.findHint} /></button></li>
                  <li><Link href="/" aria-current={here === 'sandbox' ? 'page' : undefined} onClick={go('sandbox')}><Row icon="bench" name={UI.build} hint={UI.buildHint} /></Link></li>
                  <li><button type="button" onClick={() => setView('devices')}><Row icon="chip" name={UI.devices} hint={fill(UI.devicesHint, { n: DEVICES.length })} more /></button></li>
                  <li><Link href="/?projects=1" onClick={go('sandbox', true)}><Row icon="pack" name={UI.projects} hint={UI.projectsHint} /></Link></li>
                  <li><Link href="/?fig=arena" aria-current={here === 'arena' ? 'page' : undefined} onClick={go('arena')}><Row icon="flag" name={UI.arena} hint={UI.arenaHint} /></Link></li>
                  <li><button type="button" onClick={panel('puzzles')}><Row icon="puzzle" name={UI.puzzles} hint={UI.puzzlesHint} /></button></li>
                  <li><button type="button" onClick={panel('paper')}><Row icon="award" name={UI.paper} hint={UI.paperHint} /></button></li>
                </ul>
              ))}
              {part(UI.curious, places('learn'))}
              {part(UI.behind, places('about'))}
              <ul><li><button type="button" onClick={() => setView('settings')}><Row icon="tune" name={UI.settings} hint={UI.settingsHint} more /></button></li></ul>
              <div className="menu-foot"><Out /><p>{COPYRIGHT}</p></div>
            </div>
) : view === 'settings' ? (
            <div key="settings" className="menu-page second">
              <div className="sets">
                <div className="wide"><span><T t={UI.look} /></span><Style /></div>
                {look === 'ink' && <Wobble />}
                <Swatches />
                <div className="wide"><span><T t={UI.quality} /></span><Quality /><small><T t={UI.qualityHint} /></small></div>
                <Switch on={coach} set={(v) => ws.set({ coach: v })}><T t={UI.owl} /></Switch>
                <Switch on={effects} set={(v) => prefer({ effects: v })}><T t={UI.effectsLong} /></Switch>
                <Switch on={lofi} set={(v) => ws.set({ lofi: v })}><T t={UI.lofiLong} /></Switch>
                <Switch on={jokes} set={(v) => { ws.set({ jokes: v }); if (!v) note.set({ egg: null }); }}><T t={UI.jokes} /></Switch>
              </div>
              {part(UI.yours, <Saved onReset={shut} />)}
            </div>
          ) : (
            <ol key="devices" className="menu-page stories">
              {DEVICES.map((m) => <li key={m.id}><Link href={`/?fig=${m.id}`} aria-current={here === m.id ? 'page' : undefined} onClick={go(m.id)}><span className="no">{m.no}</span><span className="what"><b><T t={m.name} /></b><small><T t={m.track} /></small></span></Link></li>)}
            </ol>
          )}
        </div>
      )}
    </dialog>
  );
}
