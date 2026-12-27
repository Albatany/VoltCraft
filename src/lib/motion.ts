import { calm } from './calm';

/** The same curve as `--ease`, for the few things a stylesheet cannot start. */
const EASE = 'cubic-bezier(.2, .8, .2, 1)';
/** Lets something that already stands in its place come in from elsewhere. Only the compositor moves, nothing is laid out again. */
export function comeIn(el: Element | null, transform: string, ms = 240) {
  if (el && !calm()) el.animate([{ transform }, { transform: 'none' }], { duration: ms, easing: EASE });
}
/** The back button changes the page without a view transition, and older browsers have none at all. Both get the second half of it, the new page coming in. */
export function turnPage() {
  try { if (document.documentElement.matches(':active-view-transition')) return; } catch { /* a browser that does not know the word has no transition running */ }
  const m = document.getElementById('main');
  if (!m || calm()) return;
  m.style.animation = 'page-up .24s';
  m.addEventListener('animationend', (e) => { if (e.target === m) m.style.animation = ''; });
}
