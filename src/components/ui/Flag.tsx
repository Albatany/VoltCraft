import { useId } from 'react';

/** Flat flags for the language switch. */
export function Flag({ of }: { of: 'id' | 'en' }) {
  const u = useId();
  if (of === 'id') return <svg className="nation" viewBox="0 0 60 40" width="30" height="20" aria-hidden="true"><path fill="#f7f4ec" d="M0 0h60v40H0z" /><path fill="#ce1126" d="M0 0h60v20H0z" /></svg>;
  return (
    <svg className="nation" viewBox="0 0 60 40" width="30" height="20" aria-hidden="true">
      <clipPath id={u}><path d="M30 20h30v20zv20H0zH0V0zV0h30z" /></clipPath>
      <path fill="#012169" d="M0 0h60v40H0z" />
      <path stroke="#fff" strokeWidth="8" d="m0 0 60 40M60 0 0 40" />
      <path stroke="#c8102e" strokeWidth="5" clipPath={`url(#${u})`} d="m0 0 60 40M60 0 0 40" />
      <path stroke="#fff" strokeWidth="13" d="M30 0v40M0 20h60" />
      <path stroke="#c8102e" strokeWidth="8" d="M30 0v40M0 20h60" />
    </svg>
  );
}
