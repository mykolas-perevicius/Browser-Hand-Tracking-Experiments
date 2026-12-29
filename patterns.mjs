import { N } from "./world.mjs";

export function parseRLE(text) {
  const fail = () => {
    throw Error("Use valid B3/S23 RLE up to 512 × 512 cells.");
  };
  if (text.length > 1000000) fail();
  const [header, ...lines] = text
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter((s) => s && !s.startsWith("#"));
  const match =
    /^x\s*=\s*(\d+)\s*,\s*y\s*=\s*(\d+)(?:\s*,\s*rule\s*=\s*(?:B3\/S23|23\/3))?$/i.exec(
      header,
    );
  if (!match) fail();
  const w = Number(match[1]),
    h = Number(match[2]);
  if (w > N || h > N) fail();
  const body = lines.join("").replace(/\s/g, "");
  if (!body.endsWith("!")) fail();
  let x = 0,
    y = 0,
    count = 0;
  const points = [];
  for (const c of body.slice(0, -1).toLowerCase()) {
    if (c >= "0" && c <= "9") {
      count = count * 10 + Number(c);
      if (!count || count > N) fail();
      continue;
    }
    const n = count || 1;
    count = 0;
    if (c === "$") {
      y += n;
      x = 0;
      if (y > h) fail();
    } else {
      if ((c !== "b" && c !== "o") || x + n > w || y >= h) fail();
      if (c === "o") for (let i = 0; i < n; i++) points.push([x + i, y]);
      x += n;
    }
  }
  if (count) fail();
  return { w, h, points };
}

export function exportRLE(cells) {
  // Keep the world origin so export followed by import is lossless.
  const rows = [];
  for (let y = 0; y < N; y++) {
    let row = "";
    for (let x = 0; x < N; x++) row += cells[y * N + x] ? "o" : "b";
    rows.push(row.replace(/b+$/, ""));
  }
  const body = rows.join("$").replace(/\$+$/, "") + "!";
  let line = "";
  const lines = [`x = ${N}, y = ${N}, rule = B3/S23`];
  for (const [run] of body.matchAll(/(.)\1*/g)) {
    const token = (run.length === 1 ? "" : String(run.length)) + run[0];
    if (line.length + token.length > 70) {
      lines.push(line);
      line = "";
    }
    line += token;
  }
  return [...lines, line].join("\n");
}

export const library = [
  [
    "Glider",
    "Five cells sail diagonally, one square every four steps.",
    3,
    3,
    "bob$2bo$3o!",
  ],
  [
    "Pulsar",
    "This fourfold star pulses every three steps.",
    13,
    13,
    "2b3o3b3o2$o4bobo4bo$o4bobo4bo$o4bobo4bo$2b3o3b3o2$2b3o3b3o$o4bobo4bo$o4bobo4bo$o4bobo4bo2$2b3o3b3o!",
  ],
  [
    "Acorn",
    "Seven cells take 5,206 generations to settle in open space.",
    7,
    3,
    "bo$3bo$2o2b3o!",
  ],
  [
    "LWSS",
    "A lightweight spaceship flies sideways in four phases.",
    5,
    4,
    "bo2bo$o$o3bo$4o!",
  ],
  [
    "Gosper gun",
    "The first known glider gun launches a glider every 30 steps.",
    36,
    9,
    "24bo$22bobo$12b2o6b2o12b2o$11bo3bo4b2o12b2o$2o8bo5bo3b2o$2o8bo3bob2o4bobo$10bo5bo7bo$11bo3bo$12b2o!",
  ],
].map(([name, description, w, h, data]) => ({
  name,
  description,
  points: parseRLE(`x = ${w}, y = ${h}\n${data}`).points,
}));
