'use client';
import Image, { type StaticImageData } from 'next/image';
import type { L10n } from '@/lib/i18n/types';
import { useText } from '@/lib/workbench/state';

/** A drawing from the bench, once per theme. The browser only downloads the one on show. */
export function Pic({ light, dark, alt }: { light: StaticImageData; dark: StaticImageData; alt?: L10n }) {
  const text = useText();
  return <>{[light, dark].map((src, i) => <Image key={src.src} className={i ? 'when-dark' : 'when-light'} src={src} alt={alt ? text(alt) : ''} unoptimized />)}</>;
}
