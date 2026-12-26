'use client';
import type { ReactNode } from 'react';
import type { Figure } from '@/lib/curriculum/types';
import { LAB } from '@/lib/i18n/labs';
import { source, useBench, useOneLang, useSession } from '@/lib/workbench/state';
import { Icon } from '../ui/Icon';
import { T } from '../ui/T';
import { usePick } from './kit';

/** The other end of the Wi-Fi link: shows what the sketch sends and sends switches back. */
export function Phone({ fig, children }: { fig: Figure; children: ReactNode }) {
  const running = useSession((s) => s.running);
  const lang = useOneLang();
  const talks = useBench(fig, (b) => /\biot\s*\./.test(source(fig, b, lang, null)));
  const net = usePick((l) => ({ online: l.hw.online, values: Object.entries(l.hw.iot) }));
  const up = running && net.online;
  return (
    <section className="phone" data-up={up ? '' : undefined}>
      <h4><Icon n="phone" size={18} /><T t={LAB.phone} /></h4>
      <p className="quiet" aria-live="polite"><T t={up ? LAB.phoneOn : running && !talks ? LAB.phoneWait : running ? LAB.phoneJoin : LAB.phoneOff} /></p>
      {up && net.values.length > 0 && <dl>{net.values.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>}
      <div className="phonekeys">{children}</div>
    </section>
  );
}
