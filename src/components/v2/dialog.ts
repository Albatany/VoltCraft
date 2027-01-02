import { useEffect, useRef } from 'react';

/** A dialog that follows a piece of state, so nothing else has to know the element. */
export function useDialog(open: boolean) {
  const box = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = box.current; if (!d) return; if (open && !d.open) d.showModal(); if (!open && d.open) d.close(); }, [open]);
  return box;
}
