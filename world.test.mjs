import test from "node:test";
import assert from "node:assert/strict";
import {
  N,
  cell,
  zoom,
  view,
  History,
  pack,
  unpack,
  stamp,
  transform,
} from "./world.mjs";
import { library, parseRLE, exportRLE } from "./patterns.mjs";
import { Life } from "./life.mjs";
import { gestureGate } from "./gestures.mjs";

test("wheel anchor and moving pinch midpoint preserve the same cell", () => {
  const a = { x: 0.25, y: 0.5 },
    b = { x: 0.5, y: 0.75 },
    v = view();
  assert.deepEqual(cell(zoom(v, 2, a), a), cell(v, a));
  assert.deepEqual(cell(zoom(v, 2, a, b), b), cell(v, a));
  assert.deepEqual(zoom(v, 0.01), view(0, 0, N));
  assert.deepEqual(view(-1, 999, 1), { x: 0, y: 496, span: 16 });
});

test("patterns have expected sizes, rotations and reflections", () => {
  assert.deepEqual(
    library.slice(0, 5).map((x) => x.points.length),
    [5, 48, 7, 9, 36],
  );
  for (const { points: p } of library) {
    assert.deepEqual(transform(transform(p, true), true), p);
    assert.deepEqual(transform(transform(transform(transform(p)))), p);
  }
  assert.deepEqual(
    transform([
      [0, 0],
      [1, 0],
      [0, 2],
    ]),
    [
      [2, 0],
      [2, 1],
      [0, 0],
    ],
  );
  assert.deepEqual(
    stamp(
      [
        [0, 0],
        [2, 0],
      ],
      0,
      0,
    ),
    [
      [511, 0],
      [1, 0],
    ],
  );
  const life = new Life(64, 64);
  for (const [x, y] of stamp(library[1].points, 32, 32))
    life.cells[y * 64 + x] = 1;
  const before = life.cells.slice();
  for (let i = 0; i < 3; i++) life.step();
  assert.deepEqual(life.cells, before);
});

test("RLE supports comments, counted rows and rejects invalid input", () => {
  assert.deepEqual(
    parseRLE("#N test\nx = 4, y = 3, rule = 23/3\n2o2$\n3bo!").points,
    [
      [0, 0],
      [1, 0],
      [3, 2],
    ],
  );
  for (const body of [
    "5o!",
    "o",
    "2!",
    "b3$2o!",
    "-2o!",
    "99999999999999$!",
    "0o!",
    "!o!",
  ]) {
    assert.throws(() => parseRLE("x=4,y=3\n" + body));
  }
  assert.throws(() => parseRLE("x=513,y=1\no!"));
  assert.throws(() => parseRLE("x=4,y=3,rule=B36/S23\no!"));
});

test("RLE and share links round trip empty, sparse and dense worlds", async () => {
  const a = new Uint8Array(N * N);
  for (const step of [0, 15000, 2, 1]) {
    if (step) for (let i = 0; i < a.length; i += step) a[i] = 1;
    const rle = exportRLE(a),
      b = new Uint8Array(N * N);
    assert.ok(rle.split("\n").every((line) => line.length <= 70));
    for (const [x, y] of parseRLE(rle).points) b[y * N + x] = 1;
    assert.deepEqual(a, b);
    const v = view(0, 39, 160);
    assert.deepEqual(await unpack(await pack(a, v)), { cells: a, v });
  }
  await assert.rejects(unpack("#life1=invalid"));
  await assert.rejects(unpack("#life1=" + "a".repeat(46000)));
});

test("undo is a bounded stack of independent snapshots", () => {
  const h = new History(),
    life = new Life(8, 8);
  for (let i = 0; i < 40; i++) {
    life.cells[i] = 1;
    h.save(life, view(i));
    life.step();
  }
  life.clear();
  assert.equal(h.entries.length, 32);
  assert.deepEqual(h.restore(life), view(39));
  assert.equal(life.generation, 39);
  assert.equal(life.cells[39], 1);
});

test("brief or interrupted gestures do nothing and a held palm pauses once", () => {
  const gate = gestureGate();
  for (const [name, time] of [
    ["pinch", 0],
    ["pinch", 80],
    ["", 160],
    ["pinch", 240],
    ["palm", 340],
    ["palm", 940],
  ])
    assert.equal(gate(name, time), "");
  assert.deepEqual(
    Array.from({ length: 10 }, (_, i) => gate("palm", 1040 + i * 100)).filter(
      Boolean,
    ),
    ["pause"],
  );
  assert.deepEqual(
    [2100, 2200, 2300, 2400].map((t) => gate("pinch", t)),
    ["", "", "paint", "paint"],
  );
  assert.equal(gate("", 2500), "");
});

test("consecutive slow frames still paint, but a stall drops the stroke", () => {
  const gate = gestureGate();
  assert.equal(gate("pinch", 900, 100), "");
  assert.equal(gate("pinch", 1800, 970), "");
  assert.equal(gate("pinch", 2700, 1870), "paint");
  assert.equal(gate("pinch", 5700, 2770), "");
  assert.equal(gate("pinch", 6600, 5800), "");
});
