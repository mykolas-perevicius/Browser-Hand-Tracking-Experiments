import test from "node:test";
import assert from "node:assert/strict";
import { Life } from "./life.mjs";

function board(points) {
  const life = new Life(8, 6);
  for (const [x, y] of points) life.cells[y * 8 + x] = 1;
  return life;
}

for (const [name, points] of Object.entries({
  block: [
    [2, 2],
    [3, 2],
    [2, 3],
    [3, 3],
  ],
  beehive: [
    [2, 1],
    [3, 1],
    [1, 2],
    [4, 2],
    [2, 3],
    [3, 3],
  ],
  corners: [
    [0, 0],
    [7, 0],
    [0, 5],
    [7, 5],
  ],
})) {
  test(name + " stays still", () => {
    const life = board(points);
    life.step();
    assert.deepEqual(life.cells, board(points).cells);
  });
}

test("blinker crosses both seams and returns", () => {
  const line = [
    [7, 0],
    [0, 0],
    [1, 0],
  ];
  const life = board(line);
  life.step();
  assert.deepEqual(
    life.cells,
    board([
      [0, 5],
      [0, 0],
      [0, 1],
    ]).cells,
  );
  life.step();
  assert.deepEqual(life.cells, board(line).cells);
});

test("glider moves diagonally in four steps", () => {
  const points = [
    [1, 0],
    [2, 1],
    [0, 2],
    [1, 2],
    [2, 2],
  ];
  const life = board(points);
  for (let i = 0; i < 4; i++) life.step();
  assert.deepEqual(
    life.cells,
    board(points.map(([x, y]) => [x + 1, y + 1])).cells,
  );
  life.clear();
  life.step();
  assert.deepEqual(life.cells, board([]).cells);
});
