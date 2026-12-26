import { ViewTransition, type ReactNode } from 'react';

/** Every page comes in the same way: the old one fades, the new one rises a little. The header and the row at the bottom stay where they are. */
export default function Template({ children }: { children: ReactNode }) {
  return <ViewTransition enter="page" exit="page" default="none">{children}</ViewTransition>;
}
