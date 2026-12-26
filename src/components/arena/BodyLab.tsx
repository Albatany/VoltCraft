'use client';
import { useMemo } from 'react';
import { fix } from '@/lib/format';
import { RACE } from '@/lib/i18n/box';
import type { L10n } from '@/lib/i18n/types';
import { BODY, BUILD, type Body } from '@/lib/physics/robot';
import { botMarks, CM } from '@/lib/render/arena';
import { tune } from '@/lib/workbench/bench';
import { useText, useWs } from '@/lib/workbench/state';
import { InkG } from '../bench/Ink';
import { Range } from '../ui/Range';
import { T } from '../ui/T';

const ROWS: readonly { k: keyof Body; name: L10n; unit: string }[] = [{ k: 'base', name: RACE.base, unit: 'cm' }, { k: 'ahead', name: RACE.ahead, unit: 'cm' }, { k: 'vmax', name: RACE.vmax, unit: 'cm/s' }];

/** The robot from above with its two measurements, and what a builder can change about them. */
export function BodyLab() {
  const text = useText();
  const body = useWs((w) => w.arena.body);
  const marks = useMemo(() => botMarks(body), [body]);
  const half = (body.base * CM) / 2, x = body.ahead * CM;
  const same = ROWS.every(({ k }) => body[k] === BODY[k]);
  return (
    <div className="bodylab">
      <svg className="labdraw" viewBox="-72 -50 152 116" role="img" aria-label={`${text(RACE.own)}: ${ROWS.map((r) => `${text(r.name)} ${fix(body[r.k], r.unit === 'cm' ? 1 : 0)} ${r.unit}`).join(', ')}`}>
        <InkG marks={marks} fill="none" />
        <g className="size">
          <path d={`M-44 ${-half}H-54M-44 ${half}H-54M-50 ${-half}V${half}`} />
          <text transform="translate(-55 0) rotate(-90)" textAnchor="middle">{fix(body.base, 1)} cm</text>
          <path d={`M0 ${half + 8}V${half + 17}M${x} ${half + 8}V${half + 17}M0 ${half + 13}H${x}`} />
          <text x={Math.max(x / 2, 0) + (x < 30 ? x / 2 + 5 : 0)} y={x < 30 ? half + 16 : half + 24} textAnchor={x < 30 ? 'start' : 'middle'}>{fix(body.ahead, 1)} cm</text>
        </g>
      </svg>
      <div className="settings">
        {ROWS.map(({ k, name, unit }) => {
          const shown = `${fix(body[k], unit === 'cm' ? 1 : 0)} ${unit}`;
          return <label key={k} className="field"><span><T t={name} /><output>{shown}</output></span><Range min={BUILD[k][0]} max={BUILD[k][1]} step={BUILD[k][2]} value={body[k]} onValue={(v) => tune({ body: { ...body, [k]: v } })} aria-valuetext={shown} /></label>;
        })}
      </div>
      <p className="quiet"><T t={RACE.ownText} /></p>
      <button type="button" className="btn quiet" disabled={same} onClick={() => tune({ body: BODY })}><T t={RACE.defaults} /></button>
    </div>
  );
}
