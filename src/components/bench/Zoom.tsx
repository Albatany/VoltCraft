'use client';
import { UI } from '@/lib/i18n/ui';
import { useText } from '@/lib/workbench/state';
import { Icon } from '../ui/Icon';
import { T } from '../ui/T';

export function Zoom({ zoom, fit, by }: { zoom: number; fit: () => void; by: (f: number) => void }) {
  const text = useText();
  return (
    <div className="zoom">
      <button type="button" onClick={() => by(1 / 1.35)} aria-label={text(UI.zoomOut)}><Icon n="minus" /></button>
      <button type="button" onClick={() => fit()} aria-label={text(UI.fitLong)}><Icon n="fit" /><span><T t={UI.fit} /></span></button>
      <button type="button" onClick={() => by(1.35)} aria-label={text(UI.zoomIn)}><Icon n="plus" /></button>
      <output className="vh">{Math.round(zoom * 100)}%</output>
    </div>
  );
}
