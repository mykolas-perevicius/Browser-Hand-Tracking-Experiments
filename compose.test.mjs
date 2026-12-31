import test from "node:test";
import assert from "node:assert/strict";
import { Life } from "./life.mjs";
import { N, view, History, pack, unpack } from "./world.mjs";
import { chord, moods } from "./score.mjs";
import { library, parseRLE } from "./patterns.mjs";

test("all 32 stored patterns parse and declared oscillators repeat", () => {
  assert.equal(new Set(library.map((p) => p.name)).size, 32);
  let checked = 0;
  for (const item of library) {
    assert.deepEqual(parseRLE(item.rle).points, item.points);
    const period =
      item.description === "Still life"
        ? 1
        : item.name==="Pulsar"?3:Number(item.description.match(/(\d+) steps\.?$/)?.[1]);
    if (!period || period > 30) continue;
    checked++;
    const board = new Life(96, 96);
    for (const [x, y] of item.points) board.cells[(y + 30) * 96 + x + 30] = 1;
    const original = board.cells.slice();
    for (let i = 0; i < period; i++) board.step();
    if (item.name === "Gosper gun") {
      assert.equal(
        board.cells.reduce((a, b) => a + b),
        41,
      );
      continue;
    }
    assert.ok(
      original.every((x, i) => x === board.cells[i]),
      item.name,
    );
  }
  assert.equal(checked,22);
});
test("bad RLE reports the problem before import", () => {
  for (const s of [
    "x=0,y=2\n!",
    "x=3,y=1\no$2o!",
    "x=2,y=2\n2 o!",
    "x=2,y=2\n2b!!",
  ])
    assert.throws(() => parseRLE(s));
});
test("locked percussion repeats under an evolving melody and undo restores it", () => {
  const life = new Life(N, N),
    v = view(0, 0, 64),
    history = new History();
  life.cells[60 * N] = 1;
  for (const x of [0, 1, 2]) life.cells[4 * N + x] = 1;
  life.locked.add(60);
  history.save(life, v);
  for (let t = 0; t < 32; t++) {
    const [beat, melody] = chord(life, v, 0, moods[0]);
    assert.equal(beat.y, 60);
    assert.equal(melody.locked, false);
    assert.equal(life.cells[4 * N], t % 2 === 0 ? 1 : 0);
    life.step();
  }
  life.clear();
  assert.equal(life.locked.size, 0);
  history.restore(life);
  assert.ok(life.locked.has(60));
  life.locked.clear();
  life.step();
  assert.equal(life.cells[60 * N], 0);
});
test("links preserve the first and last rows, speed, mode and cells", async () => {
  const locked = new Set([0, 1, 255, 511]),
    speed = 60,
    cells = new Uint8Array(N * N),
    v = view();
  cells[0] = 1;
  cells[N * N - 1] = 1;
  assert.deepEqual(await unpack(await pack(cells, v, 3, { locked, speed })), {
    v,
    cells,
    mood: 3,
    locked,
    speed,
  });
});
