import { sheetOf, spritePos } from '@/lib/sandbox/sprites';
import '@/app/parts.css';

/** The part itself, drawn once and kept on a sheet that every page shares. */
export const Thumb = ({ id }: { id: string }) => <i className={sheetOf(id) ? 'thumb more' : 'thumb'} style={{ backgroundPosition: spritePos(id) }} aria-hidden="true" />;
