import quakeLight from './quake-light.webp';
import quakeDark from './quake-dark.webp';
import parkLight from './park-light.webp';
import parkDark from './park-dark.webp';
import nightLight from './night-light.webp';
import nightDark from './night-dark.webp';
import weatherLight from './weather-light.webp';
import weatherDark from './weather-dark.webp';
import guardLight from './guard-light.webp';
import guardDark from './guard-dark.webp';
import plantLight from './plant-light.webp';
import plantDark from './plant-dark.webp';
import gateLight from './gate-light.webp';
import gateDark from './gate-dark.webp';
import trafficLight from './traffic-light.webp';
import trafficDark from './traffic-dark.webp';
import bellLight from './bell-light.webp';
import bellDark from './bell-dark.webp';
import gasLight from './gas-light.webp';
import gasDark from './gas-dark.webp';
import clapLight from './clap-light.webp';
import clapDark from './clap-dark.webp';
import dimmerLight from './dimmer-light.webp';
import dimmerDark from './dimmer-dark.webp';
import fanLight from './fan-light.webp';
import fanDark from './fan-dark.webp';
import aimLight from './aim-light.webp';
import aimDark from './aim-dark.webp';
import rainbowLight from './rainbow-light.webp';
import rainbowDark from './rainbow-dark.webp';
import lockLight from './lock-light.webp';
import lockDark from './lock-dark.webp';
import cardLight from './card-light.webp';
import cardDark from './card-dark.webp';
import binLight from './bin-light.webp';
import binDark from './bin-dark.webp';
import dryLight from './dry-light.webp';
import dryDark from './dry-dark.webp';
import tankLight from './tank-light.webp';
import tankDark from './tank-dark.webp';
import fireLight from './fire-light.webp';
import fireDark from './fire-dark.webp';
import doorLight from './door-light.webp';
import doorDark from './door-dark.webp';
import thermoLight from './thermo-light.webp';
import thermoDark from './thermo-dark.webp';
import armLight from './arm-light.webp';
import armDark from './arm-dark.webp';
import remoteLight from './remote-light.webp';
import remoteDark from './remote-dark.webp';
import levelLight from './level-light.webp';
import levelDark from './level-dark.webp';
import countLight from './count-light.webp';
import countDark from './count-dark.webp';
import moodLight from './mood-light.webp';
import moodDark from './mood-dark.webp';
import turnLight from './turn-light.webp';
import turnDark from './turn-dark.webp';
import roverLight from './rover-light.webp';
import roverDark from './rover-dark.webp';
import piLight from './pi-light.webp';
import piDark from './pi-dark.webp';
import ledLight from './led-light.webp';
import ledDark from './led-dark.webp';
import dimLight from './dim-light.webp';
import dimDark from './dim-dark.webp';
import motorLight from './motor-light.webp';
import motorDark from './motor-dark.webp';
import chargeLight from './charge-light.webp';
import chargeDark from './charge-dark.webp';
import andLight from './and-light.webp';
import andDark from './and-dark.webp';
import blinkLight from './blink-light.webp';
import blinkDark from './blink-dark.webp';
import pixelLight from './pixel-light.webp';
import pixelDark from './pixel-dark.webp';

/** Every ready-made project and basic circuit as it stands on the table, once per theme. Keys are template and starter ids. */
export const PROJECTS: Readonly<Record<string, { light: typeof quakeLight; dark: typeof quakeLight }>> = {
  quake: { light: quakeLight, dark: quakeDark },
  park: { light: parkLight, dark: parkDark },
  night: { light: nightLight, dark: nightDark },
  weather: { light: weatherLight, dark: weatherDark },
  guard: { light: guardLight, dark: guardDark },
  plant: { light: plantLight, dark: plantDark },
  gate: { light: gateLight, dark: gateDark },
  traffic: { light: trafficLight, dark: trafficDark },
  bell: { light: bellLight, dark: bellDark },
  gas: { light: gasLight, dark: gasDark },
  clap: { light: clapLight, dark: clapDark },
  dimmer: { light: dimmerLight, dark: dimmerDark },
  fan: { light: fanLight, dark: fanDark },
  aim: { light: aimLight, dark: aimDark },
  rainbow: { light: rainbowLight, dark: rainbowDark },
  lock: { light: lockLight, dark: lockDark },
  card: { light: cardLight, dark: cardDark },
  bin: { light: binLight, dark: binDark },
  dry: { light: dryLight, dark: dryDark },
  tank: { light: tankLight, dark: tankDark },
  fire: { light: fireLight, dark: fireDark },
  door: { light: doorLight, dark: doorDark },
  thermo: { light: thermoLight, dark: thermoDark },
  arm: { light: armLight, dark: armDark },
  remote: { light: remoteLight, dark: remoteDark },
  level: { light: levelLight, dark: levelDark },
  count: { light: countLight, dark: countDark },
  mood: { light: moodLight, dark: moodDark },
  turn: { light: turnLight, dark: turnDark },
  rover: { light: roverLight, dark: roverDark },
  pi: { light: piLight, dark: piDark },
  led: { light: ledLight, dark: ledDark },
  dim: { light: dimLight, dark: dimDark },
  motor: { light: motorLight, dark: motorDark },
  charge: { light: chargeLight, dark: chargeDark },
  and: { light: andLight, dark: andDark },
  blink: { light: blinkLight, dark: blinkDark },
  pixel: { light: pixelLight, dark: pixelDark },
};
