// Run the same deterministic checks in Node and in each browser engine.
import { N, view } from "../world.mjs";
import { Life } from "../life.mjs";
import { today, puzzle, budget, target } from "../daily.mjs";
import {
  moods,
  chord,
  period,
  clock,
  steps,
  noteSteps,
  polyphony,
  sequence,
} from "../score.mjs";
function check(ok, reason) {
  if (!ok) throw Error(reason);
}

// Find straight lines from the board alone. This deliberately does not use
// the generator's shuffle, site positions, orientations or seed.
export function solution(day) {
  const cells = day.cells,
    picks = [];
  for (let i = 2 * N; i < cells.length - 2 * N; i++) {
    if (!cells[i]) continue;
    for (const d of [1, N]) {
      if (cells[i - d] && cells[i + d] && !cells[i + 2 * d])
        picks.push(i + 2 * d);
    }
    if (picks.length === budget) break;
  }
  return picks;
}

export function dates() {
  const start = Date.parse(today());
  const seen = new Set(),
    life = new Life(N, N);
  for (let i = 0; i <= 60; i++) {
    const date = new Date(start + i * 86400000).toISOString().slice(0, 10);
    const day = puzzle(date),
      answer = solution(day);
    check(
      puzzle(date).cells.every((a, j) => a === day.cells[j]),
      "unstable seed",
    );
    check(
      answer.length === budget && new Set(answer).size === budget,
      "insufficient moves",
    );
    life.cells.set(day.cells);
    check(life.cells.reduce((a, b) => a + b) === 185, "unexpected start");
    const positions = [];
    life.cells.forEach((value, i) => {
      if (value) positions.push(i);
    });
    seen.add(positions.join(","));
    for (const index of answer) {
      check(!life.cells[index], "move already occupied");
      life.cells[index] = 1;
    }
    life.step();
    check(life.cells.reduce((a, b) => a + b) === target, date + " unsolved");
  }
  check(seen.size === 61, "repeated puzzle");
  return seen.size;
}

export function timing() {
  for (const mood of moods) {
    const epoch = 0.072,
      dt = period(mood),
      schedule = clock(epoch, mood);
    let calls = 0;
    const life = new Life(N, N);
    life.cells.fill(1);
    const chords = Array.from({ length: steps }, (_, i) =>
      chord(life, view(0, 0, N), i, mood),
    );
    let ends = [];
    for (let t = 0; t < 600; t += 0.031) {
      schedule(t, (step, when) => {
        check(Math.abs(when - epoch - calls * dt) < 1e-9, "timer drift");
        check(step === calls % steps, "missing or extra beat");
        check(when >= t && when < t + 0.116, "invalid lookahead");
        const notes = chords[step];
        check(notes.length === 2, "dense strip cap");
        ends = ends.filter((end) => end > when);
        for (const note of notes) {
          ends.push(when + dt * noteSteps);
          check(
            mood.degrees.includes((note.midi - mood.root) % 12),
            "off scale",
          );
          check(step < 8 ? note.pan < 0 : note.pan > 0, "incorrect pan");
        }
        check(ends.length <= polyphony, "voice limit exceeded");
        calls++;
      });
    }
    check(calls > 1200, "scheduler stopped");
    let late = 0;
    schedule(900, (_, time) => {
      check(time >= 900, "stale attack");
      late++;
    });
    check(late <= 1, "late burst");
  }
  return true;
}

export function phrasesRepeat() {
  for (const id of [0, 1]) {
    const { v, cells } = sequence(id),
      game = new Life(N, N);
    game.cells.set(cells);
    const pitches = () =>
      moods.map((m) =>
        Array.from({ length: steps }, (_, s) =>
          chord(game, v, s, m)
            .map((n) => n.midi)
            .sort(),
        ),
      );
    const original = JSON.stringify(pitches());
    game.step();
    check(
      !cells.every((value, i) => value === game.cells[i]),
      "missing oscillator",
    );
    check(
      JSON.stringify(pitches()) === original,
      "blinker phase changed phrase",
    );
    game.step();
    check(
      cells.every((value, i) => value === game.cells[i]),
      "sequence did not repeat",
    );
  }
  return true;
}
