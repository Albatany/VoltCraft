/** What a builder decides: wheel spacing, how far the sensor bar sits ahead of the axle, and what gears are on the motors. */
export interface Body {
  /** cm */
  base: number;
  /** cm */
  ahead: number;
  /** cm/s at full power */
  vmax: number;
}
export const BODY: Body = { base: 13, ahead: 7, vmax: 90 };
/** Within these the robot still fits the maze and a sensor bar still fits the robot. */
export const BUILD: Record<keyof Body, readonly [number, number, number]> = { base: [8, 20, 0.5], ahead: [3, 14, 0.5], vmax: [30, 200, 5] };
export type TrackId = 'scurve' | 'ukm' | 'maze';

export interface Gains {
  kp: number;
  ki: number;
  kd: number;
  /** Base speed, 0 to 255. */
  speed: number;
}
export const GAINS: Gains = { kp: 60, ki: 0, kd: 5, speed: 120 };
/** Least, most and step of every slider. A saved bench is held to the same limits. */
export const TUNE: Record<keyof Gains, readonly [number, number, number]> = { kp: [0, 250, 1], ki: [0, 100, 1], kd: [0, 30, 0.5], speed: [0, 255, 5] };
