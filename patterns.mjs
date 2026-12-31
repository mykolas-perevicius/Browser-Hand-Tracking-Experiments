import { N } from "./world.mjs";

export function parseRLE(text) {
  const fail = (message) => {
    throw Error(message);
  };
  if (text.length > 1000000)
    fail("RLE is too large. Limit input to one million characters.");
  const [header, ...lines] = text
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter((s) => s && !s.startsWith("#"));
  const match =
    /^x\s*=\s*(\d+)\s*,\s*y\s*=\s*(\d+)(?:\s*,\s*rule\s*=\s*(?:B3\/S23|23\/3))?$/i.exec(
      header,
    );
  if (!match)
    fail(
      "Start with x = width, y = height. Only Life rules B3/S23 and 23/3 are supported.",
    );
  const w = Number(match[1]),
    h = Number(match[2]);
  if (!w || !h || w > N || h > N)
    fail("Width and height must each be 1 to 512.");
  if (/\d\s/.test(lines.join("\n")))
    fail("Keep a run length together with its symbol.");
  const body = lines.join("").replace(/\s/g, "");
  if (!body.endsWith("!")) fail("End the RLE body with !");
  let x = 0,
    y = 0,
    count = 0;
  const points = [];
  for (const c of body.slice(0, -1).toLowerCase()) {
    if (c >= "0" && c <= "9") {
      count = count * 10 + Number(c);
      if (!count || count > N) fail("Use run lengths from 1 to 512.");
      continue;
    }
    const n = count || 1;
    count = 0;
    if (c === "$") {
      y += n;
      x = 0;
      if (y > h) fail("Too many rows for the declared height.");
    } else {
      if (c !== "b" && c !== "o")
        fail("Expected b, o, a run length, $ or a final !.");
      if (x + n > w || y >= h)
        fail("Row " + (y + 1) + " exceeds the declared dimensions.");
      if (c === "o") for (let i = 0; i < n; i++) points.push([x + i, y]);
      x += n;
    }
  }
  if (count) fail("A run length must be followed by b, o or $.");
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

// RLE encodings and attribution checked against the Life Lexicon (see README).
export const library = [
  [
    "Glider",
    "Sails diagonally every four steps.",
    3,
    3,
    "bob$2bo$3o!",
    "Richard Guy",
    1970,
  ],
  [
    "Pulsar",
    "Pulses every three steps.",
    13,
    13,
    "2b3o3b3o2$o4bobo4bo$o4bobo4bo$o4bobo4bo$2b3o3b3o2$2b3o3b3o$o4bobo4bo$o4bobo4bo$o4bobo4bo2$2b3o3b3o!",
    "John Conway",
  ],
  [
    "Acorn",
    "Settles after 5,206 steps in open space.",
    7,
    3,
    "bo$3bo$2o2b3o!",
    "Charles Corderman",
  ],
  [
    "LWSS",
    "Flies sideways in four phases.",
    5,
    4,
    "bo2bo$o$o3bo$4o!",
    "John Conway",
    1970,
  ],
  [
    "Gosper gun",
    "Fires a glider every 30 steps.",
    36,
    9,
    "24bo$22bobo$12b2o6b2o12b2o$11bo3bo4b2o12b2o$2o8bo5bo3b2o$2o8bo3bob2o4bobo$10bo5bo7bo$11bo3bo$12b2o!",
    "Bill Gosper",
    1970,
  ],
  ["Block", "Still life", 2, 2, "2o$2o!"],
  ["Beehive", "Still life", 4, 3, "b2o$o2bo$b2o!"],
  ["Loaf", "Still life", 4, 4, "b2o$o2bo$bobo$2bo!"],
  ["Boat", "Still life", 3, 3, "2o$obo$bo!"],
  ["Tub", "Still life", 3, 3, "bo$obo$bo!"],
  ["Ship", "Still life", 3, 3, "2o$obo$b2o!"],
  ["Pond", "Still life", 4, 4, "b2o$o2bo$o2bo$b2o!"],
  ["Eater 1", "Still life", 4, 4, "2o$o$b3o$3bo!"],
  ["Snake", "Still life", 4, 2, "2obo$ob2o!"],
  ["Aircraft carrier", "Still life", 4, 3, "2o$o2bo$2b2o!"],
  ["Long boat", "Still life", 4, 4, "bo$obo$bobo$2b2o!"],
  ["Mango", "Still life", 5, 4, "b2o$o2bo$bo2bo$2b2o!"],
  ["Blinker", "Oscillator · 2 steps", 3, 1, "3o!", "John Conway", 1970],
  ["Toad", "Oscillator · 2 steps", 4, 2, "b3o$3o!", "Simon Norton", 1970],
  [
    "Beacon",
    "Oscillator · 2 steps",
    4,
    4,
    "2o$o$3bo$2b2o!",
    "John Conway",
    1970,
  ],
  [
    "Clock",
    "Oscillator · 2 steps",
    4,
    4,
    "2bo$obo$bobo$bo!",
    "Simon Norton",
    1970,
  ],
  [
    "Pentadecathlon",
    "Oscillator · 15 steps",
    10,
    3,
    "2bo4bo$2ob4ob2o$2bo4bo!",
    "John Conway",
    1970,
  ],
  [
    "Figure-8",
    "Oscillator · 8 steps",
    6,
    6,
    "3o$3o$3o$3b3o$3b3o$3b3o!",
    "Simon Norton",
    1970,
  ],
  [
    "Kok’s galaxy",
    "Oscillator · 8 steps",
    9,
    9,
    "6ob2o$6ob2o$7b2o$2o5b2o$2o5b2o$2o5b2o$2o$2ob6o$2ob6o!",
    "Jan Kok",
    1971,
  ],
  [
    "Queen bee shuttle",
    "Oscillator · 30 steps",
    22,
    9,
    "9bo$7bobo$6bobo$2o3bo2bo$2o4bobo$7bobo8b2o$9bo8bobo$20bo$20b2o!",
    "Bill Gosper",
    1970,
  ],
  ["MWSS", "Spaceship", 6, 5, "3bo$bo3bo$o$o4bo$5o!", "John Conway", 1970],
  ["HWSS", "Spaceship", 7, 5, "3b2o$bo4bo$o$o5bo$6o!", "John Conway", 1970],
  [
    "Canada goose",
    "Spaceship",
    13,
    12,
    "3o$o9b2o$bo6b3obo$3b2o2b2o$4bo$8bo$4b2o3bo$3bobob2o$3bobo2bob2o$2bo4b2o$2b2o$2b2o!",
    "Jason Summers",
    1999,
  ],
  [
    "Copperhead",
    "Spaceship",
    6,
    12,
    "b4o$$bo2bo$ob2obo$o4bo$$o4bo$2o2b2o$6o$bo2bo$2b2o$2b2o!",
    "zdr",
    2016,
  ],
  ["Diehard", "Vanishes in 130 steps.", 8, 3, "6bo$2o$bo3b3o!"],
  [
    "R-pentomino",
    "Five cells spark a long chain reaction.",
    3,
    3,
    "b2o$2o$bo!",
  ],
  [
    "Rabbits",
    "A long-lived nine-cell seed.",
    7,
    3,
    "o3b3o$3o2bo$bo!",
    "Andrew Trevorrow",
    1986,
  ],
].map(([name, description, w, h, body, discoverer, year]) => {
  const rle = `x = ${w}, y = ${h}, rule = B3/S23\n${body}`;
  return {
    name,
    description,
    rle,
    points: parseRLE(rle).points,
    ...(discoverer ? { discoverer } : {}),
    ...(year ? { year } : {}),
  };
});
