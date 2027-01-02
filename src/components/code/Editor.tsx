'use client';
import { useEffect, useId, useMemo, useRef, type CSSProperties } from 'react';
import { UI } from '@/lib/i18n/ui';
import type { Diag } from '@/lib/runtime/diag';
import { useText } from '@/lib/workbench/state';
import { T } from '../ui/T';
import { highlight } from './highlight';

interface Props { /** Python, where the space in front of a line is part of the code. */ py?: boolean; code: string; onCode: (s: string) => void; diags: readonly Diag[]; stopped?: number; locked?: boolean; goto?: { line: number; n: number } | null; /** Lines that belong to what was tapped on the board. */ lit?: readonly number[] }

/** A plain text area over a coloured copy of itself, so typing, undo and screen readers all behave. */
export function Editor({ py = false, code, onCode, diags, stopped, locked, goto, lit }: Props) {
  const text = useText();
  const help = useId();
  const area = useRef<HTMLTextAreaElement>(null);
  const leaving = useRef(false);
  const bits = useMemo(() => highlight(code, py), [code, py]);
  const lines = useMemo(() => code.split('\n'), [code]);
  const marks = useMemo(() => {
    const m = new Map<number, 'error' | 'warning'>();
    for (const d of diags) if (m.get(d.line) !== 'error') m.set(d.line, d.severity);
    if (stopped) m.set(stopped, 'error');
    return m;
  }, [diags, stopped]);
  useEffect(() => {
    const el = area.current;
    if (!el || !goto) return;
    const from = lines.slice(0, goto.line - 1).join('\n').length + (goto.line > 1 ? 1 : 0);
    el.focus({ preventScroll: true });
    el.setSelectionRange(from, from + (lines[goto.line - 1]?.length ?? 0));
    const box = el.closest('.editor')!;
    const tall = parseFloat(getComputedStyle(el).lineHeight);
    box.scrollTo({ top: Math.max(0, (goto.line - 4) * tall) });
    box.scrollIntoView({ block: 'nearest' });
    // Only a new request moves the caret, not every keystroke.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [goto]);
  /** Goes through the browser's own editing command, which keeps undo working. */
  const insert = (s: string) => { if (!document.execCommand('insertText', false, s)) { const el = area.current!; el.setRangeText(s, el.selectionStart, el.selectionEnd, 'end'); onCode(el.value); } };
  const key = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (locked) return;
    if (e.key === 'Escape') { leaving.current = true; return; }
    if (e.key === 'Tab' && !leaving.current && !e.shiftKey) { e.preventDefault(); insert(py ? '    ' : '  '); }
    if (e.key === 'Enter' && !e.nativeEvent.isComposing && !e.ctrlKey && !e.metaKey) {
      const el = e.currentTarget;
      const row = el.value.slice(0, el.selectionStart).split('\n').pop()!;
      e.preventDefault();
      const pad = /^\s*/.exec(row)![0];
      if (py) insert(`\n${/:\s*(#.*)?$/.test(row) ? `${pad}    ` : /^\s*(return|break|continue|pass|raise)\b/.test(row) ? pad.slice(4) : pad}`);
      else insert(`\n${pad}${/[{(]\s*(\/\/.*)?$/.test(row) ? '  ' : ''}`);
    }
    // In Python a step back out of a block is one key, like in other editors.
    if (py && e.key === 'Backspace' && e.currentTarget.selectionStart === e.currentTarget.selectionEnd) {
      const el = e.currentTarget, at = el.selectionStart, row = el.value.slice(0, at).split('\n').pop()!;
      if (/^ {2,}$/.test(row)) { e.preventDefault(); el.setSelectionRange(at - (row.length % 4 || 4), at); if (!document.execCommand('delete')) insert(''); }
    }
    if (!py && e.key === '}' && /^\s+$/.test(e.currentTarget.value.slice(0, e.currentTarget.selectionStart).split('\n').pop()!)) {
      const el = e.currentTarget;
      const row = el.value.slice(0, el.selectionStart).split('\n').pop()!;
      e.preventDefault();
      el.setSelectionRange(el.selectionStart - Math.min(2, row.length), el.selectionEnd);
      insert('}');
    }
    leaving.current = false;
  };
  return (
    <div className="editor" data-locked={locked || undefined} style={{ '--rows': lines.length, '--digits': String(lines.length).length } as CSSProperties}>
      <div className="sheet">
        <ol aria-hidden="true">{lines.map((_, i) => <li key={i} data-m={marks.get(i + 1)}>{i + 1}</li>)}</ol>
        <div className="paper">
          {lit?.map((n) => <i key={n} className="v2-lit" style={{ '--n': n } as CSSProperties} />)}
          <pre aria-hidden="true">{bits.map((b, i) => (b.k ? <span key={i} className={b.k}>{b.s}</span> : b.s))}{'\n'}</pre>
          <textarea ref={area} value={code} readOnly={locked} wrap="off" spellCheck={false} autoCapitalize="off" autoCorrect="off" autoComplete="off" aria-label={text(UI.editor)} aria-describedby={help} onChange={(e) => onCode(e.target.value)} onKeyDown={key} onBlur={() => { leaving.current = false; }} />
        </div>
      </div>
      <p id={help} className="vh"><T t={UI.editorHelp} /></p>
    </div>
  );
}
