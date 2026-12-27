'use client';
import { useEffect } from 'react';
import { setEffects, setLofi } from '@/lib/audio/engine';
import { UI } from '@/lib/i18n/ui';
import { note, prefer, useText, useWs, ws } from '@/lib/workbench/state';
import { Style, Swatches, Wobble } from '../shell/looks';
import { Switch } from '../ui/Range';
import { T } from '../ui/T';

/** How the drawing looks and sounds. On a phone the same settings live in the menu. */
export function Strip() {
  const text = useText();
  const labels = useWs((w) => w.labels);
  const look = useWs((w) => w.look);
  const lofi = useWs((w) => w.lofi);
  const effects = useWs((w) => w.effects);
  const jokes = useWs((w) => w.jokes);
  const coach = useWs((w) => w.coach);
  useEffect(() => setLofi(lofi), [lofi]);
  useEffect(() => setEffects(effects), [effects]);
  useEffect(() => () => { setLofi(false); setEffects(false); }, []);
  return (
    <div className="strip" role="group" aria-label={text(UI.controls)}>
      <div className="look"><Style />{look === 'ink' && <Wobble />}<Swatches /></div>
      <div className="flips">
        <Switch on={labels} set={(v) => ws.set({ labels: v })}><T t={UI.labels} /></Switch>
        <Switch on={coach} set={(v) => ws.set({ coach: v })}><T t={UI.owlShort} /></Switch>
        <div className="sound" role="group" aria-label={text(UI.sound)}>
          <span aria-hidden="true"><T t={UI.sound} /></span>
          <Switch on={lofi} set={(v) => ws.set({ lofi: v })}><T t={UI.lofi} /> <svg className="bars" data-on={lofi || undefined} viewBox="0 0 16 14" width="16" height="14" aria-hidden="true"><path d="M3 2v10" /><path d="M8 2v10" /><path d="M13 2v10" /></svg></Switch>
          <Switch on={effects} set={(v) => prefer({ effects: v })}><T t={UI.effects} /></Switch>
        </div>
        <Switch on={jokes} set={(v) => { ws.set({ jokes: v }); if (!v) note.set({ egg: null }); }}><T t={UI.jokes} /></Switch>
      </div>
    </div>
  );
}
