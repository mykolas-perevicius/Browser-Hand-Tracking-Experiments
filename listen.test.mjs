import test from "node:test";
import assert from "node:assert/strict";
import { N, pack, unpack, view } from "./world.mjs";
import { Life } from "./life.mjs";
import { chord, moods } from "./score.mjs";
import { timing, dates, phrasesRepeat } from "./tests/verify.mjs";

test("ten minutes of audio time, dense strips and a stalled clock", () =>
  assert.ok(timing()));
test("both sequencers are period-two and preserve the musical phrase", () =>
  assert.ok(phrasesRepeat()));
test("UTC daily board is solvable today and for the next 60 dates", () =>
  assert.equal(dates(), 61));
test("only visible cells play, births win, crowds are softer, high rows play higher", () => {
  const game = new Life(N, N),
    v = view(),
    first = v.y * N + v.x;
  game.cells[0] = 1;
  const notes = () => chord(game, v, 0, moods[0]);
  assert.equal(notes().length, 0);
  game.generation = 1;
  game.cells[first] = 1;
  const high = notes()[0];
  game.cells.fill(1);
  game.next.fill(1);
  game.next[first + 63 * N] = 0;
  const low = notes()[0];
  assert.equal(low.y, v.y + 63);
  assert.ok(low.midi < high.midi && low.level < high.level);
});
test("each mood survives a link round trip", async () => {
  const cells = new Uint8Array(N * N);
  cells[7] = 1;
  for (const mood of moods.keys())
    assert.deepEqual(await unpack(await pack(cells, view(), mood)), {
      cells,
      v: view(),
      mood,
    });
});
