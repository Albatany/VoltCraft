import birthdayDark from './birthday-dark.webp';
import birthdayLight from './birthday-light.webp';
import firstDark from './first-dark.webp';
import firstLight from './first-light.webp';
import raceDark from './race-dark.webp';
import raceLight from './race-light.webp';
import unoDark from './uno-dark.webp';
import unoLight from './uno-light.webp';

/** Drawings captured from the workbench itself, on a clear background, once per theme. */
export const SHOTS = {
  first: { light: firstLight, dark: firstDark },
  uno: { light: unoLight, dark: unoDark },
  birthday: { light: birthdayLight, dark: birthdayDark },
  race: { light: raceLight, dark: raceDark },
} as const;
