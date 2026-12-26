'use client';
import { UI } from '@/lib/i18n/ui';
import type { L10n } from '@/lib/i18n/types';
import { PCB_COLORS, PCBS, type PcbColor } from '@/lib/render/palette';
import { QUALITIES } from '@/lib/storage/workspace';
import { useText, useTheme, useWs, ws } from '@/lib/workbench/state';
import { Range } from '../ui/Range';
import { T } from '../ui/T';

const COLORS: Record<PcbColor, L10n> = { amber: UI.cAmber, crimson: UI.cCrimson, mint: UI.cMint, blue: UI.cBlue, sakura: UI.cSakura, stealth: UI.cStealth };

export function Wobble() {
  const wobble = useWs((w) => w.wobble);
  return <label className="wob"><span><b><T t={UI.wobble} /></b> <output>{Math.round(wobble)}%</output></span><Range min={0} max={100} value={wobble} onValue={(v) => ws.set({ wobble: v })} aria-valuetext={`${Math.round(wobble)}%`} /></label>;
}
/** Colour of the circuit boards. */
export function Swatches() {
  const text = useText();
  const theme = useTheme() ?? 'light';
  const pcb = useWs((w) => w.pcb);
  return (
    <div role="radiogroup" aria-label={text(UI.colour)} className="swatches">
      <span aria-hidden="true"><T t={UI.colour} /></span>
      {PCB_COLORS.map((c) => (
        <button key={c} type="button" role="radio" aria-checked={pcb === c} aria-label={text(COLORS[c])} title={text(COLORS[c])} style={{ background: PCBS[theme][c][0] }} onClick={() => ws.set({ pcb: c })}
          tabIndex={pcb === c ? 0 : -1}
          onKeyDown={(e) => {
            const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
            if (!d) return;
            e.preventDefault();
            const to = PCB_COLORS[(PCB_COLORS.indexOf(c) + d + PCB_COLORS.length) % PCB_COLORS.length];
            ws.set({ pcb: to });
            (e.currentTarget.parentElement!.querySelectorAll('button')[PCB_COLORS.indexOf(to)] as HTMLElement).focus();
          }} />
      ))}
    </div>
  );
}
/** For old phones that get warm, and for computers that want everything. */
export function Quality() {
  const text = useText();
  const quality = useWs((w) => w.quality);
  return <div className="seg style thirds" role="group" aria-label={text(UI.quality)}>{QUALITIES.map((q) => <button key={q} type="button" aria-pressed={quality === q} onClick={() => ws.set({ quality: q })}><T t={UI.qualities[q]} /></button>)}</div>;
}
/** Ink on paper, or the look of the real thing. */
export function Style() {
  const text = useText();
  const look = useWs((w) => w.look);
  return <div className="seg style" role="group" aria-label={text(UI.look)}>{(['ink', 'real'] as const).map((l) => <button key={l} type="button" aria-pressed={look === l} onClick={() => ws.set({ look: l })}><T t={l === 'ink' ? UI.lookInk : UI.lookReal} /></button>)}</div>;
}
