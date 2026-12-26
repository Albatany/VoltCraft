import { useSyncExternalStore } from 'react';

export interface Store<T> {
  get(): T;
  set(patch: Partial<T> | ((s: T) => Partial<T>)): void;
  sub(f: () => void): () => void;
  /** What the server rendered, used while hydrating. */
  readonly first: T;
}
export function store<T extends object>(first: T): Store<T> {
  let s = first;
  const subs = new Set<() => void>();
  return {
    first,
    get: () => s,
    set(patch) {
      const p = typeof patch === 'function' ? patch(s) : patch;
      if ((Object.keys(p) as (keyof T)[]).every((k) => Object.is(p[k], s[k]))) return;
      s = { ...s, ...p };
      subs.forEach((f) => f());
    },
    sub(f) { subs.add(f); return () => void subs.delete(f); },
  };
}
/** `pick` must return a value that keeps its identity until it changes. */
export const useStore = <T, S>(st: Store<T>, pick: (s: T) => S): S => useSyncExternalStore(st.sub, () => pick(st.get()), () => pick(st.first));
