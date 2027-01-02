'use client';
import { lazy, Suspense, useEffect, useState } from 'react';
import { FIGURE_IDS, type FigureId } from '@/lib/curriculum/ids';
import { UI } from '@/lib/i18n/ui';
import { unpack } from '@/lib/storage/share';
import { comeBack } from '@/lib/v2/aside';
import { mount, open, useFigure } from '@/lib/workbench/bench';
import { boot, door, session, toast, useWs, ws } from '@/lib/workbench/state';
import Sandbox from '../sandbox/Sandbox';
import { hideSheet } from '../shell/Sheet';
import { Loading } from './Loading';
import { Rail } from './Rail';

/** Thirteen devices and the arena come when somebody opens one. */
const Device = lazy(() => import('./Device'));
/** Until the device is there. An empty row keeps the place of the buttons on a phone, or the ribbon would look out from under it. */
const waiting = <><Loading /><div className="dock" aria-hidden="true" /></>;

/** After a reload the browser goes back to the old place once more when the last picture is in. By then the device is long there, and the visitor at the top. */
function stayUp() {
  if (document.readyState === 'complete') return;
  history.scrollRestoration = 'manual';
  addEventListener('load', () => setTimeout(() => { history.scrollRestoration = 'auto'; }), { once: true });
}
/** Opens what the address asks for: a shared bench, a figure, or the empty table. */
async function arrive() {
  delete document.documentElement.dataset.wait;
  // Next.js starts to listen to the address right after this round of effects. Anything written before that is lost to the Back button.
  await null;
  const { hash, search } = location;
  if (hash.startsWith('#s=')) {
    const shot = await unpack(hash.slice(3));
    history.replaceState(null, '', '/');
    if (shot) {
      // A puzzle on the table makes way for a shared build, and undo brings back the visitor's own.
      const now = ws.get(), old = { ...now, ...(shot.sandbox ? comeBack(now) : null) };
      ws.set({ aside: old.aside, benches: { ...old.benches, [shot.figure]: shot.bench }, ...(shot.sandbox ? { sandbox: shot.sandbox } : {}), ...(shot.arena ? { arena: shot.arena } : {}) });
      await open(shot.figure);
      toast(UI.shared, { undo: () => { ws.set({ benches: old.benches, sandbox: old.sandbox, arena: old.arena }); void open(old.figure); } });
      return;
    }
    toast(UI.shareBroken, { bad: true });
  }
  const wish = new URLSearchParams(search), ask = wish.get('fig') as FigureId | null;
  // A bare address is the empty table. The address keeps the name of a figure, so a reload stays there.
  const to = ask && FIGURE_IDS.includes(ask) ? ask : 'sandbox';
  if (to !== 'sandbox') { stayUp(); await open(to); return; }
  if (ws.get().figure !== 'sandbox') ws.set({ figure: 'sandbox' });
  if (search) history.replaceState(null, '', '/');
  if (wish.has('projects')) { session.set({ projects: true }); return; }
  if (!['template', 'say', 'part'].some((k) => wish.has(k))) return;
  // The other pages link straight to a finished project, a message or one part.
  const [box, { TEMPLATES }, { KITS }, { KIND }] = await Promise.all([import('@/lib/sandbox/session'), import('@/lib/sandbox/recipes'), import('@/lib/sandbox/kits'), import('@/lib/sandbox/catalog')]);
  const t = TEMPLATES.find((x) => x.id === wish.get('template')), kit = KITS.find((x) => x.id === wish.get('template')), part = wish.get('part') ?? '';
  if (t) box.openTemplate(t); else if (kit) box.openKit(kit); else if (wish.has('say')) box.spell(wish.get('say')!); else if (part === 'slab') box.autoBoard(30); else if (part === 'wire') box.take('wire'); else if (Object.hasOwn(KIND, part)) box.autoPlace(part);
}
export function Workbench() {
  const fig = useFigure();
  const id = useWs((w) => w.figure);
  // The first thing on the bench is simply there. Whatever replaces it comes in like a new page.
  const [was, setWas] = useState(id), [swap, setSwap] = useState(false);
  if (id !== was) { setWas(id); setSwap(true); }
  useEffect(() => {
    boot();
    const off = mount();
    door.open = (to, projects) => { void open(to).then(() => { if (projects) session.set({ projects: true }); }); };
    void arrive();
    return () => { door.open = null; off(); };
  }, []);
  // Ctrl and Enter upload whatever is on the bench, also in the middle of typing the sketch.
  useEffect(() => {
    const go = (e: KeyboardEvent) => { const b = e.key === 'Enter' && (e.ctrlKey || e.metaKey) && !e.repeat && document.querySelector<HTMLButtonElement>('[data-act="upload"], [data-run]'); if (b) { e.preventDefault(); b.click(); } };
    addEventListener('keydown', go);
    return () => removeEventListener('keydown', go);
  }, []);
  // Sheets belong to the bench they were opened on.
  useEffect(() => () => hideSheet(), [id]);
  return (
    <main id="main" className="wb" data-fig={id} data-swap={swap || undefined}>
      <Rail />
      {id === 'sandbox' ? <Sandbox /> : fig && fig.id === id ? <Suspense fallback={waiting}><Device key={fig.id} fig={fig} /></Suspense> : waiting}
    </main>
  );
}
