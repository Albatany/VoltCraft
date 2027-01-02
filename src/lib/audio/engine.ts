/**
 * Every sound on the bench, synthesised in the browser, so nothing is ever downloaded.
 * Effects are on from the start, `Lofi` plays once somebody switches it on.
 */
export type Sfx = 'snap' | 'lift' | 'sizzle' | 'plug' | 'unplug' | 'relay' | 'tick' | 'done' | 'servo' | 'zap' | 'pop' | 'error';

let ctx: AudioContext | null = null;
let out: AudioNode | null = null;
let fx: GainNode | null = null;
let music: GainNode | null = null;
let hiss: AudioBuffer | null = null;
let effects = false;
let lofi = false;
let timer: ReturnType<typeof setInterval> | null = null;

/** Browsers keep a page quiet until somebody clicks, taps or types. Asking earlier only earns a warning in the console. */
let touched = false;
const allowed = () => navigator.userActivation?.hasBeenActive ?? touched;
/** Starting the sound takes a slow phone a moment, so the page answers the first touch before that. */
let due = false;
function wake(): AudioContext | null {
  if (typeof window === 'undefined' || !('AudioContext' in window) || !allowed() || !due) return null;
  if (!ctx) {
    ctx = new AudioContext({ latencyHint: 'interactive' });
    out = ctx.createDynamicsCompressor();
    fx = ctx.createGain(); fx.gain.value = 0.5; fx.connect(out);
    // A compressor holds back the first thing it ever hears. So it warms up on a burst behind a closed door, and for that second effects go straight to the loudspeaker.
    const door = ctx.createGain(), past = ctx.createGain(), burst = ctx.createOscillator(), level = ctx.createGain();
    out.connect(door).connect(ctx.destination);
    fx.connect(past).connect(ctx.destination);
    for (const [g, from, to] of [[door, 0, 1], [past, 1.45, 0]] as const) { g.gain.setValueAtTime(from, 0); g.gain.setValueAtTime(from, 0.85); g.gain.linearRampToValueAtTime(to, 0.9); }
    level.gain.value = 0.18; burst.connect(level).connect(out); burst.start(0); burst.stop(0.05);
    music = ctx.createGain(); music.gain.value = 0; music.connect(out);
    hiss = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = hiss.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // A phone call or a locked screen puts the sound to sleep, and the next touch wakes it.
    for (const t of ['touchend', 'click', 'keydown'] as const) addEventListener(t, () => { if (effects || lofi) wake(); }, { capture: true, passive: true });
  }
  if (ctx.state !== 'running') ctx.resume().catch(() => { /* the next touch asks again */ });
  return ctx;
}

/** Gain that rises, holds nothing and falls away: the shape of every struck sound. */
function env(c: AudioContext, to: AudioNode, at: number, peak: number, attack: number, decay: number) {
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(peak, at + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, at + attack + decay);
  g.connect(to);
  return g;
}
function noise(c: AudioContext, at: number, len: number, type: BiquadFilterType, hz: number, q: number, peak: number, attack = 0.001) {
  const s = c.createBufferSource();
  s.buffer = hiss; s.loop = true;
  const f = c.createBiquadFilter();
  f.type = type; f.frequency.value = hz; f.Q.value = q;
  s.connect(f).connect(env(c, fx!, at, peak, attack, len));
  s.start(at, Math.random() * 0.8); s.stop(at + attack + len + 0.05);
  return f;
}
function tone(c: AudioContext, at: number, len: number, type: OscillatorType, hz: number, peak: number, to = hz, attack = 0.004) {
  const o = c.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(hz, at);
  if (to !== hz) o.frequency.exponentialRampToValueAtTime(to, at + len);
  o.connect(env(c, fx!, at, peak, attack, len));
  o.start(at); o.stop(at + attack + len + 0.05);
}

const PLAY: Record<Sfx, (c: AudioContext, t: number) => void> = {
  snap: (c, t) => { noise(c, t, 0.03, 'bandpass', 2600, 1.2, 0.5); tone(c, t, 0.06, 'sine', 210, 0.35, 120); },
  lift: (c, t) => { noise(c, t, 0.02, 'bandpass', 1500, 1.5, 0.3); tone(c, t, 0.05, 'sine', 140, 0.2, 200); },
  sizzle: (c, t) => {
    // Flux boiling: hiss whose level flickers, over a soft puff.
    for (let i = 0; i < 4; i++) noise(c, t + i * 0.018 + Math.random() * 0.01, 0.05 + Math.random() * 0.05, 'highpass', 4200 + Math.random() * 2600, 0.6, 0.07 + Math.random() * 0.06, 0.006);
  },
  plug: (c, t) => { noise(c, t, 0.05, 'lowpass', 900, 0.8, 0.6); tone(c, t + 0.07, 0.16, 'triangle', 587, 0.22); tone(c, t + 0.19, 0.3, 'triangle', 880, 0.24); },
  unplug: (c, t) => { noise(c, t, 0.05, 'lowpass', 700, 0.8, 0.5); tone(c, t + 0.05, 0.14, 'triangle', 880, 0.18); tone(c, t + 0.16, 0.24, 'triangle', 587, 0.18); },
  relay: (c, t) => { noise(c, t, 0.012, 'bandpass', 3100, 3, 0.9); tone(c, t, 0.02, 'square', 320, 0.12, 180); noise(c, t + 0.009, 0.02, 'bandpass', 1700, 4, 0.5); },
  tick: (c, t) => tone(c, t, 0.03, 'triangle', 1320, 0.08),
  done: (c, t) => [523, 659, 784].forEach((f, i) => tone(c, t + i * 0.07, 0.2, 'triangle', f, 0.14)),
  servo: (c, t) => { tone(c, t, 0.09, 'sawtooth', 260, 0.035, 340, 0.01); noise(c, t, 0.08, 'bandpass', 2100, 6, 0.05, 0.01); },
  zap: (c, t) => {
    for (let i = 0; i < 6; i++) { const at = t + i * 0.035 + Math.random() * 0.02; noise(c, at, 0.03, 'highpass', 2500, 0.7, 0.5); tone(c, at, 0.03, 'sawtooth', 90 + Math.random() * 900, 0.18); }
    tone(c, t, 0.35, 'sine', 95, 0.5, 40);
  },
  pop: (c, t) => { noise(c, t, 0.14, 'lowpass', 1800, 0.5, 0.9); tone(c, t, 0.18, 'sine', 160, 0.6, 45); noise(c, t + 0.05, 0.9, 'bandpass', 5200, 0.6, 0.06, 0.05); },
  error: (c, t) => { tone(c, t, 0.12, 'triangle', 330, 0.16); tone(c, t + 0.11, 0.2, 'triangle', 247, 0.16); },
};
/** Runs `f` once the audio clock has moved. After a busy click Firefox still shows the time from before it, and a sound planned for then is never heard. */
function onTime(c: AudioContext, f: (t: number) => void) {
  const was = c.currentTime;
  let left = 60;
  const look = () => { if (c.currentTime !== was || --left < 0) f(c.currentTime + 0.01); else setTimeout(look, 4); };
  setTimeout(look);
}
const last: Partial<Record<Sfx, number>> = {};
/** Asked for a moment before the browser allowed it, as happens while the very first finger is being lifted. */
let missed: { name: Sfx; at: number } | null = null;
export function play(name: Sfx) {
  if (!effects) return;
  const c = wake();
  if (!c) { missed = { name, at: performance.now() }; return; }
  // A sound repeated faster than this only turns into noise.
  if (c.currentTime - (last[name] ?? -1) < 0.03) return;
  last[name] = c.currentTime;
  onTime(c, (t) => { if (effects) PLAY[name](c, t); });
}

// Held tones: the piezo buzzer and the multimeter's continuity beep ---------
const held = new Map<string, { o: OscillatorNode; g: GainNode }>();
/** Zero stops the tone. */
export function hold(id: 'buzzer' | 'meter', hz: number) {
  const h = held.get(id);
  if (!effects || hz <= 0) {
    if (h && ctx) { h.g.gain.setTargetAtTime(0, ctx.currentTime, 0.008); h.o.stop(ctx.currentTime + 0.08); held.delete(id); }
    return;
  }
  const c = wake();
  if (!c) return;
  const f = Math.min(12000, Math.max(40, hz));
  if (h) { h.o.frequency.setTargetAtTime(f, c.currentTime, 0.004); return; }
  const o = c.createOscillator();
  const g = c.createGain();
  const lp = c.createBiquadFilter();
  o.type = 'square'; o.frequency.value = f; lp.frequency.value = 5200; g.gain.value = 0;
  g.gain.setTargetAtTime(0.07, c.currentTime, 0.004);
  o.connect(lp).connect(g).connect(fx!);
  o.start();
  held.set(id, { o, g });
}

// Lofi ----------------------------------------------------------------------
const note = (n: number) => 440 * 2 ** ((n - 69) / 12);
/** Minor seventh and ninth voicings, D dorian. Each lasts two bars. */
const CHORDS = [[50, 60, 65, 69, 76], [43, 59, 65, 69, 74], [48, 59, 64, 67, 74], [45, 60, 64, 67, 71], [41, 57, 64, 67, 72], [40, 59, 62, 67, 71]];
const SCALE = [74, 76, 79, 81, 84, 86];
const BEAT = 60 / 66;
let bar = 0;
let next = 0;

function pad(c: AudioContext, at: number, f: number, len: number, peak: number) {
  const g = c.createGain();
  const lp = c.createBiquadFilter();
  lp.frequency.setValueAtTime(420, at); lp.frequency.linearRampToValueAtTime(980, at + len * 0.4); lp.frequency.linearRampToValueAtTime(420, at + len);
  g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(peak, at + 0.7); g.gain.setValueAtTime(peak, at + len - 1); g.gain.linearRampToValueAtTime(0, at + len + 0.6);
  for (const cents of [-6, 5]) {
    const o = c.createOscillator();
    o.type = 'triangle'; o.frequency.value = f; o.detune.value = cents;
    // Tape flutter.
    o.detune.setValueCurveAtTime(Float32Array.from({ length: 24 }, (_, i) => cents + Math.sin(i * 0.9 + f) * 5), at, len + 0.6);
    o.connect(lp); o.start(at); o.stop(at + len + 0.7);
  }
  lp.connect(g).connect(music!);
}
function pluck(c: AudioContext, at: number, f: number) {
  const o = c.createOscillator();
  o.type = 'sine'; o.frequency.value = f;
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(0.05, at + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, at + 1.4);
  o.connect(g).connect(music!); o.start(at); o.stop(at + 1.5);
}
function brush(c: AudioContext, at: number, hz: number, peak: number, len: number) {
  const s = c.createBufferSource();
  s.buffer = hiss;
  const f = c.createBiquadFilter();
  f.type = 'bandpass'; f.frequency.value = hz; f.Q.value = 0.7;
  const g = c.createGain();
  g.gain.setValueAtTime(peak, at); g.gain.exponentialRampToValueAtTime(0.0001, at + len);
  s.connect(f).connect(g).connect(music!); s.start(at, Math.random() * 0.5); s.stop(at + len);
}
function compose() {
  const c = ctx;
  if (!c || !music) return;
  if (next < c.currentTime) next = c.currentTime + 0.1;
  while (next < c.currentTime + 6) {
    const len = BEAT * 8;
    const chord = CHORDS[bar % CHORDS.length];
    chord.forEach((n, i) => pad(c, next + i * 0.03, note(n), len, i ? 0.035 : 0.07));
    for (let b = 0; b < 8; b++) {
      if (b % 4 === 2) brush(c, next + b * BEAT, 1900, 0.02, 0.16);
      brush(c, next + (b + 0.56) * BEAT, 6500, 0.005, 0.05);
      if (Math.random() < 0.28) pluck(c, next + (b + (Math.random() < 0.5 ? 0 : 0.56)) * BEAT, note(SCALE[Math.floor(Math.random() * SCALE.length)]));
      if (Math.random() < 0.6) brush(c, next + (b + Math.random()) * BEAT, 3200, 0.008, 0.01);
    }
    next += len;
    bar++;
  }
}

/** A mouse counts as soon as it is pressed and a finger once it is lifted, and not every browser agrees on the event. */
const TOUCHES = ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown'] as const;
let waiting: (() => void)[] | null = null;
/** Runs `f` right after the first tap, or the first touch that has to be heard. */
function whenTouched(f: () => void) {
  if (allowed() && (due || lofi)) { due = true; f(); return; }
  if (waiting) { waiting.push(f); return; }
  waiting = [f];
  let down: PointerEvent | null = null;
  const go = (e: Event) => {
    const p = e as PointerEvent;
    touched ||= e.type !== 'pointerdown' || p.pointerType === 'mouse';
    if (e.type === 'pointerdown') down = p;
    else if (e.type === 'keydown' || (e.type === 'pointerup' && down && Math.hypot(p.clientX - down.clientX, p.clientY - down.clientY) < 9)) down = null;
    if (!allowed()) return;
    // Short enough for Safari, which counts a timer of up to a second as part of the touch that set it.
    setTimeout(() => {
      const now = missed && performance.now() - missed.at < 600 ? missed.name : null;
      // It holds the page up for a moment, which shows when a hand is only turning the table.
      if (!waiting || (down && !now && !lofi)) return;
      for (const t of TOUCHES) removeEventListener(t, go, true);
      const todo = waiting;
      waiting = null;
      due = true;
      for (const x of todo) x();
      if (now) play(now);
      missed = null;
    }, 100);
  };
  for (const t of TOUCHES) addEventListener(t, go, { capture: true, passive: true });
}
export function setEffects(on: boolean) {
  effects = on;
  if (on) whenTouched(() => { if (effects) wake(); });
  else { hold('buzzer', 0); hold('meter', 0); }
}
export function setLofi(on: boolean) {
  if (on === lofi) return;
  lofi = on;
  if (on) {
    whenTouched(() => {
      const c = lofi ? wake() : null;
      if (!c || timer) return;
      music!.gain.setTargetAtTime(0.75, c.currentTime, 0.8);
      next = c.currentTime + 0.15;
      compose();
      timer = setInterval(compose, 1500);
    });
  } else {
    if (timer) clearInterval(timer);
    timer = null;
    // Bars already scheduled fade out with the bus, then the bus is replaced.
    if (ctx && music && out) {
      const old = music;
      old.gain.setTargetAtTime(0, ctx.currentTime, 0.25);
      setTimeout(() => old.disconnect(), 1500);
      music = ctx.createGain(); music.gain.value = 0; music.connect(out);
    }
  }
}
