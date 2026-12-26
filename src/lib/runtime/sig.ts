/**
 * Call signatures, read by the checker and backed by the classes below.
 * n number, p digital pin, w PWM pin, a analog pin, s text, v any value,
 * t printable with an optional format, c writable char array, o another object, A a whole array, r a variable handed over with `&` for the library to fill, * more of the same; `?` starts the optional part.
 */
export interface Sig {
  a: string;
  r: Ty;
  /** The call can take simulated time, so it is a generator. */
  wait?: true;
  /** Class of the object it hands back. */
  o?: string;
}
export type Ty = 'void' | 'bool' | 'i8' | 'u8' | 'i16' | 'u16' | 'i32' | 'u32' | 'f32' | 'str';
export const f = (a: string, r: Ty = 'void'): Sig => ({ a, r });
export const w = (a: string, r: Ty = 'void'): Sig => ({ a, r, wait: true });
export type Wait<T = void> = Generator<undefined, T, undefined>;
export const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
