'use client';
import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';

interface Seal { size: number; alt?: string; priority?: boolean }

/** A picture that turns into a drawn crest when its file is missing, so no broken image is ever shown. */
function Framed({ src, w, h, size, alt = '', priority, fallback }: Seal & { src: string; w: number; h: number; fallback: React.ReactNode }) {
  const [gone, setGone] = useState(false);
  const ref = useRef<HTMLImageElement>(null);
  // The error can fire before React attaches its handler.
  useEffect(() => { const i = ref.current; if (i?.complete && !i.naturalWidth) i.dispatchEvent(new Event('error')); }, []);
  return (
    <span className="seal" style={{ width: size, height: size }}>
      {gone ? <svg viewBox="0 0 48 48" role={alt ? 'img' : undefined} aria-label={alt || undefined} aria-hidden={alt ? undefined : true}>{fallback}</svg>
        : <Image ref={ref} src={src} width={w} height={h} sizes={`${size}px`} alt={alt} priority={priority} onError={() => setGone(true)} />}
    </span>
  );
}
export const UkmLogo = (p: Seal) => (
  <Framed {...p} src="/assets/ukm-robotika-unja.png" w={512} h={512} fallback={
    <g fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="24" cy="24" r="21" /><circle cx="24" cy="24" r="16.5" strokeDasharray="1.5 3" />
      <path d="M16 19h16v12H16zM20 19v-3M24 19v-3M28 19v-3M20 34v-3M24 34v-3M28 34v-3M20.5 25h.1M27.5 25h.1M22 28.5h4" />
    </g>
  } />
);
/** The owner's owl. */
export const Owl = ({ size, priority }: { size: number; priority?: boolean }) => (
  <Image className="owl" src="/assets/voltcraft-logo.png" width={700} height={700} sizes={`${size}px`} style={{ width: size, height: size }} alt="" priority={priority} />
);
