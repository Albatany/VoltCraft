/**
 * Numbers that `npm run deploy:bersih` raises before it publishes. Work that a device saved under an older number is
 * put away the next time somebody opens the site, long before its 48 hours are over. An ordinary deploy leaves both alone.
 */
export const GENERATION = 0;
/** The same for what outlives the 48 hours: quiz scores and the choices about sound and the panel. */
export const EVERYTHING = 0;
