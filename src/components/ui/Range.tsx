'use client';
import type { CSSProperties, InputHTMLAttributes } from 'react';

/** Native slider whose track shows how full it is. */
export function Range({ value, min, max, onValue, ...rest }: { value: number; min: number; max: number; onValue: (v: number) => void } & Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'min' | 'max'>) {
  return <input type="range" min={min} max={max} value={value} style={{ '--fill': `${((value - min) / (max - min)) * 100}%` } as CSSProperties} onChange={(e) => onValue(Number(e.target.value))} {...rest} />;
}
export function Switch({ on, set, children }: { on: boolean; set: (v: boolean) => void; children: React.ReactNode }) {
  return <button type="button" role="switch" aria-checked={on} className="switch" onClick={() => set(!on)}><i aria-hidden="true" /><span>{children}</span></button>;
}
