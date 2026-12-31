import { N, view } from "./world.mjs";

export const steps = 16;
export const moods = [
  {
    name: "Dawn",
    scale: "D major pentatonic",
    root: 50,
    degrees: [0, 2, 4, 7, 9],
    bpm: 80,
    instrument: "Glass bells",
    attack: 0.008,
    decay: 4.5,
    partials: [
      [1, 1],
      [2.01, 0.32],
      [3.995, 0.15],
    ],
  },
  {
    name: "Drift",
    scale: "A minor pentatonic",
    root: 45,
    degrees: [0, 3, 5, 7, 10],
    bpm: 64,
    instrument: "Soft strings",
    attack: 0.14,
    decay: 2,
    partials: [
      [1, 0.7],
      [1.004, 0.52],
      [2, 0.2],
      [3, 0.08],
    ],
  },
  {
    name: "Grove",
    scale: "G Dorian",
    root: 43,
    degrees: [0, 2, 3, 5, 7, 9, 10],
    bpm: 108,
    instrument: "Marimba",
    attack: 0.005,
    decay: 6,
    partials: [
      [1, 1],
      [4.01, 0.38],
      [9.1, 0.09],
    ],
  },
  {
    name: "Velvet",
    scale: "F major sixth",
    root: 41,
    degrees: [0, 4, 7, 9],
    bpm: 92,
    instrument: "Electric keys",
    attack: 0.018,
    decay: 3.4,
    partials: [
      [1, 1],
      [2, 0.28],
      [3, 0.09],
      [5, 0.08],
    ],
  },
];
export const period = (mood) => 30 / mood.bpm;
export const noteSteps = 2.85;
export const polyphony = 6;

// Schedule against an absolute epoch. Skip missed attacks after a stalled UI.
export function clock(epoch, mood) {
  const dt = period(mood);
  let next = 0;
  return (now, play) => {
    next = Math.max(next, Math.ceil((now + 0.005 - epoch) / dt));
    while (epoch + next * dt <= now + 0.115) {
      play(next % steps, epoch + next * dt);
      next++;
    }
  };
}

function pitch(mood, row) {
  const scale = mood.degrees;
  const degree = Math.round(
    ((steps - 1 - row) * scale.length * 2.5) / (steps - 1),
  );
  return (
    mood.root +
    12 * Math.floor(degree / scale.length) +
    scale[degree % scale.length]
  );
}

// Each beat samples a strip of the current viewport. Keep a single point
// per pitch, choosing fresh births before survivors and avoiding close clusters.
export function strip(v, step) {
  return [
    v.x + Math.floor((step * v.span) / steps),
    v.x + Math.floor(((step + 1) * v.span) / steps),
  ];
}
export function chord(life, v, step, mood) {
  const [start, end] = strip(v, step),
    x0 = start - v.x,
    x1 = end - v.x;
  const byPitch = new Map();
  let count = 0;
  for (let y = 0; y < v.span; y++) {
    const row = Math.floor((y * steps) / v.span);
    const locked = life.locked.has(v.y + y);
    const midi = pitch(mood, row);
    for (let x = x0; x < x1; x++) {
      const i = (v.y + y) * N + v.x + x;
      if (!life.cells[i]) continue;
      count++;

      const fresh = life.generation > 0 && !life.next[i];
      const priority =
        (locked ? 200 : fresh ? 100 : 0) + ((row * 7 + step * 11) % 17);
      if (!byPitch.has(midi) || byPitch.get(midi).priority < priority)
        byPitch.set(midi, {
          locked,
          midi,
          x: v.x + x,
          y: v.y + y,
          pan: 1.44 * ((x + 0.5) / v.span - 0.5),
          priority,
        });
    }
  }
  const ranked = [...byPitch.values()].sort((a, b) => b.priority - a.priority);
  if (!ranked.length) return [];
  const notes = [ranked[0]];
  const harmony = ranked.filter((n) => Math.abs(n.midi - notes[0].midi) >= 4);
  // Reserve the second voice for changing cells whenever one fits.
  if (harmony.length) notes.push(harmony.find((n) => !n.locked) ?? harmony[0]);
  const weight = [1, 0.68, 0.83, 0.7][step % 4];
  const level =
    (0.4 * weight) /
    Math.sqrt(
      Math.max(1, notes.length) * (1 + 0.45 * Math.log2(1 + count / 6)),
    );
  return notes.map((n) => ({ ...n, level }));
}

// One 4x4 tile per pitch and beat. Even in the vertical phase a blinker
// stays inside its tile. A block sustains the bass on selected beats.
export const phrases = [
  {
    name: "Fireflies",
    rows: [7, 5, 3, null, 6, 4, 7, 8, 5, 3, 2, 4, 6, null, 8, 7],
    bass: [15, 12, 13, 15],
  },
  {
    name: "Moonrise",
    rows: [9, null, 6, 7, 4, null, 5, 2, 3, 6, null, 8, 7, 5, 9, null],
    bass: [14, 13, 15, 12],
  },
];
export function sequence(index) {
  const cells = new Uint8Array(N * N),
    v = view();
  const { rows, bass } = phrases[index];
  function tile(step, row, block) {
    const center = (v.y + row * 4 + 1) * N + v.x + step * 4 + 1;
    cells[center] = cells[center + 1] = 1;
    if (block) cells[center + N] = cells[center + N + 1] = 1;
    else cells[center - 1] = 1;
  }
  rows.forEach((row, step) => {
    if (row !== null) tile(step, row, false);
  });
  bass.forEach((row, i) => tile(i * 4, row, true));
  return { cells, v };
}
