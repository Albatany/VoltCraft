'use client';
import { useEffect, useRef, useState } from 'react';
import { play } from '@/lib/audio/engine';
import { ME, TOPICS } from '@/lib/i18n/maker';
import { calm } from '@/lib/calm';
import { langNow, toast, useText } from '@/lib/workbench/state';
import { Icon } from '../ui/Icon';
import { T } from '../ui/T';
import type { Desk } from './scene';

/** Put together here, so the address is not lying around in the page for robots to collect. */
const address = () => ['aziz929476', 'gmail.com'].join('@');

/** Choose a topic, press the button, and the light goes on before the email app opens. */
export function Contact() {
  const text = useText();
  const [topic, setTopic] = useState(0);
  const [down, setDown] = useState(false);
  const [mail, setMail] = useState('');
  const el = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), cap = useRef<HTMLButtonElement>(null);
  const [desk, setDesk] = useState<Desk | null>(null);
  const [flat, setFlat] = useState(false);
  const t = TOPICS[topic];
  useEffect(() => {
    let mine: Desk | null = null, gone = false;
    queueMicrotask(() => setMail(address()));
    // The scene is further down the page, so it waits until somebody comes near it.
    const eye = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      eye.disconnect();
      void Promise.all([import('./scene'), document.fonts.ready]).then(([{ Desk }]) => {
        if (gone) return;
        try { mine = new Desk(el.current!, canvas.current!, cap.current!); setDesk(mine); } catch { setFlat(true); }
      });
    }, { rootMargin: '400px' });
    eye.observe(el.current!);
    return () => { gone = true; eye.disconnect(); mine?.destroy(); };
  }, []);
  useEffect(() => desk?.show(t.light, down), [desk, t.light, down]);
  const press = () => {
    if (down) return;
    setDown(true);
    play('tick');
    const lang = langNow(), to = `mailto:${address()}?subject=${encodeURIComponent(t.subject[lang])}&body=${encodeURIComponent(t.body[lang])}`;
    setTimeout(() => { location.href = to; }, calm() ? 0 : 650);
    setTimeout(() => setDown(false), 1500);
  };
  const copy = async () => { try { await navigator.clipboard.writeText(address()); toast(ME.copied); } catch { toast(ME.noApp); } };
  return (
    <div className="contact" data-down={down || undefined}>
      <div className="contact-say">
        <div className="topics" role="group" aria-label={text(ME.topic)}>{TOPICS.map((x, i) => <button key={x.id} type="button" className="btn" aria-pressed={i === topic} onClick={() => setTopic(i)}><i style={{ background: `var(--${x.light}-t)` }} aria-hidden="true" /><T t={x.name} /></button>)}</div>
        <div className="row">
          <button type="button" className="btn primary big" onClick={press}><Icon n="mail" size={22} /><T t={ME.send} /></button>
          <button type="button" className="btn big" onClick={() => void copy()}><Icon n="copy" size={20} /><T t={ME.copy} /></button>
        </div>
        <p className="mail">{mail || '\u00a0'}</p>
        <p className="quiet"><T t={ME.noApp} /></p>
      </div>
      <div ref={el} className="contact-table" hidden={flat}>
        <canvas ref={canvas} role="img" aria-label={text(ME.scene)} />
        <button ref={cap} type="button" className="cap" tabIndex={-1} aria-hidden="true" onClick={press} />
      </div>
    </div>
  );
}
