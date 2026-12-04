// The motion of a work folder (components/WorkFolders.tsx). No DOM in here.
//
// The order comes from conditions, not from a clock: opening, the clip comes off,
// then the cover swings and lands with a small bounce, then the prints leave from the
// top of the stack. Closing runs it all backwards. simulate() plays the springs out
// in one go when you click, and the result is handed to the browser as keyframes, so
// no script runs while anything moves. The samples are kept: a click halfway through
// picks up from exactly where everything is, at the speed it has.

/** Seconds of spring time between two keyframes. */
const SAMPLE = 0.024;
const STEP = 0.008;
/** The springs run faster than real time, so a folder is open in about a second. */
const SPEED_OPEN = 1.4;
const SPEED_CLOSE = 1.75;

/** Folder height ÷ width, and how much of the width is the spine. */
export const FOLDER_RATIO = 4 / 3;
export const SPINE = 0.07;

/** The prints in the folder, top one first: sideways offset and drop (of the folder's width), and angle. */
export const STACK = [
  { dx: 0.0, dy: 0, r: -2.2 },
  { dx: 0.05, dy: -0.035, r: 3.4 },
  { dx: -0.045, dy: -0.055, r: -5 },
  { dx: 0.015, dy: -0.02, r: 1 },
];
/** Where a print's top edge sits, and its middle (of the folder's width). Just above the cover, so it peeks out. */
export const PRINT_TOP = -0.05;
export const PRINT_X = 0.535;

/** How wide a print is inside the folder, from its height ÷ width. */
export const printWidth = (ratio: number) => Math.min(0.72, 1.08 / ratio);

/** The binder clip: from its place on the edge, out to the side, down to where it rests (of the folder's width). */
export const CLIP_VIA = { x: 0.3, y: 0.06 };
export const CLIP_REST = { x: -0.09, y: 0.64, r: 22 };

export interface Motion {
  clip: number;
  vClip: number;
  cover: number;
  vCover: number;
  prints: number[];
  vPrints: number[];
}

export function atRest(n: number, open: boolean): Motion {
  const v = open ? 1 : 0;
  return { clip: v, vClip: 0, cover: v, vCover: 0, prints: Array(n).fill(v), vPrints: Array(n).fill(0) };
}

const copy = (m: Motion): Motion => ({ ...m, prints: [...m.prints], vPrints: [...m.vPrints] });

function step(m: Motion, open: boolean, dt: number) {
  const n = m.prints.length;

  const clipTo = open || m.cover > 0.02 ? 1 : 0;
  m.vClip += ((clipTo - m.clip) * 110 - m.vClip * 19) * dt;
  m.clip += m.vClip * dt;

  // The cover heads for a point just past the table, so it lands with some speed left and bounces.
  let home = true;
  for (const p of m.prints) if (p > 0.12) home = false;
  const coverTo = open ? (m.clip > 0.4 || m.cover > 0.001 ? 1.07 : -0.07) : home ? -0.07 : 1.07;
  m.vCover += ((coverTo - m.cover) * 24 - m.vCover * 5.4) * dt;
  m.cover += m.vCover * dt;
  if (m.cover > 1) {
    m.cover = 1;
    m.vCover = m.vCover > 0.3 ? -m.vCover * 0.28 : 0;
  } else if (m.cover < 0) {
    m.cover = 0;
    m.vCover = m.vCover < -0.3 ? -m.vCover * 0.22 : 0;
  }

  // Each print waits for its neighbour to get going. The top one leaves first and comes home last.
  for (let i = 0; i < n; i++) {
    const p = m.prints[i];
    let to: number;
    if (open) to = (m.cover > 0.52 && (i === 0 || m.prints[i - 1] > 0.1)) || p > 0.02 ? 1 : 0;
    else to = i === n - 1 || m.prints[i + 1] < 0.9 || p < 0.98 ? 0 : 1;
    m.vPrints[i] += ((to - p) * 90 - m.vPrints[i] * 16) * dt;
    m.prints[i] = p + m.vPrints[i] * dt;
  }
}

function settled(m: Motion, open: boolean) {
  const goal = open ? 1 : 0;
  const near = (v: number, speed: number) => Math.abs(v - goal) < 0.002 && Math.abs(speed) < 0.03;
  return m.cover === goal && m.vCover === 0 && near(m.clip, m.vClip) && m.prints.every((p, i) => near(p, m.vPrints[i]));
}

export interface Run {
  open: boolean;
  samples: Motion[];
  /** How long the keyframes should take, in ms. */
  duration: number;
}

export function simulate(from: Motion, open: boolean): Run {
  const m = copy(from);
  const samples = [copy(m)];
  // 6 s of spring time is far more than it ever needs; it only stops a runaway loop.
  for (let t = 0; t < 6 && !settled(m, open); t += SAMPLE) {
    for (let s = 0; s < SAMPLE - 1e-6; s += STEP) step(m, open, STEP);
    samples.push(copy(m));
  }
  samples.push(atRest(from.prints.length, open));
  return { open, samples, duration: ((samples.length - 1) * SAMPLE * 1000) / (open ? SPEED_OPEN : SPEED_CLOSE) };
}

/** Where a run is after `ms`. */
export function motionAt(run: Run, ms: number): Motion {
  const last = run.samples.length - 1;
  const at = Math.max(0, Math.min(last, (ms / run.duration) * last));
  const a = run.samples[Math.floor(at)];
  const b = run.samples[Math.ceil(at)];
  const t = at % 1;
  const m = copy(a);
  // Between two keyframes the browser goes in a straight line, so this does too.
  m.clip += (b.clip - a.clip) * t;
  m.cover += (b.cover - a.cover) * t;
  for (let i = 0; i < m.prints.length; i++) m.prints[i] += (b.prints[i] - a.prints[i]) * t;
  return m;
}

/** How long the folders take to shuffle along the shelf, in ms. */
export const TRIP = 680;

/** Packing up, the shelf waits until the cover is well on its way shut. */
export function tripStart(run: Run): number {
  if (run.open) return 0;
  const i = run.samples.findIndex((m) => m.cover <= 0.6);
  return (Math.max(0, i) / (run.samples.length - 1)) * run.duration;
}

/** 0 to 1: a folder's way between two places, `ms` after it set off. A critically damped spring, so no overshoot. */
export function trip(ms: number): number {
  const f = (t: number) => 1 - (1 + t) * Math.exp(-t);
  return ms <= 0 ? 0 : ms >= TRIP ? 1 : f((ms / TRIP) * 7.5) / f(7.5);
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

export const coverTransform = (m: Motion) => `rotateY(${(-180 * clamp01(m.cover)).toFixed(2)}deg)`;
/** Light on the plastic, strongest when the cover is edge-on. */
export const glare = (m: Motion) => Math.sin(clamp01(m.cover) * Math.PI).toFixed(3);

/** `w` is the folder's width in px. */
export function clipTransform(m: Motion, w: number) {
  const u = Math.max(0, Math.min(1.02, m.clip));
  const x = (2 * (1 - u) * u * CLIP_VIA.x + u * u * CLIP_REST.x) * w;
  const y = (2 * (1 - u) * u * CLIP_VIA.y + u * u * CLIP_REST.y) * w;
  return `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) rotate(${(CLIP_REST.r * u).toFixed(2)}deg)`;
}

export interface Place {
  x: number;
  y: number;
  /** Scale, angle and opacity. */
  s: number;
  r: number;
  o: number;
}

export const mix = (a: Place, b: Place, t: number): Place => ({
  x: a.x + (b.x - a.x) * t,
  y: a.y + (b.y - a.y) * t,
  s: a.s + (b.s - a.s) * t,
  r: a.r + (b.r - a.r) * t,
  o: a.o + (b.o - a.o) * clamp01(t),
});

export const placeTransform = (p: Place) => `translate(${p.x.toFixed(2)}px, ${p.y.toFixed(2)}px) rotate(${p.r.toFixed(3)}deg) scale(${p.s.toFixed(4)})`;

/** A print on its way between the folder and its spot on the table. `home` is the offset from the spot to the stack. */
export function printTransform(m: Motion, i: number, home: { x: number; y: number; s: number; r: number }) {
  const p = m.prints[i];
  const left = 1 - p;
  // It swings a little against its direction of travel, and straightens as it stops.
  const swing = Math.max(-5, Math.min(5, m.vPrints[i] * 1.5)) * (home.x > 0 ? 1 : -1) * Math.sin(clamp01(p) * Math.PI);
  return `translate(${(home.x * left).toFixed(2)}px, ${(home.y * left).toFixed(2)}px) rotate(${(home.r * left + swing).toFixed(3)}deg) scale(${(home.s + (1 - home.s) * p).toFixed(4)})`;
}
