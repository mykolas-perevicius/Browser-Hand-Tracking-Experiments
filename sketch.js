import { Life } from "./life.mjs";
import { setupCamera } from "./camera.js";

const $ = (selector) => document.querySelector(selector);
const canvas = $("canvas");
const ctx = canvas.getContext("2d");
const size = 60;
const life = new Life(size, size);
const trails = new Uint8Array(size * size);
const colors = ["", "#292047", "#483174", "#6147aa", "#8570de", "#77f9c1"];
let running = true;
let last = performance.now();

function render() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  let population = 0;
  life.cells.forEach((alive, index) => {
    population += alive;
    if (alive) trails[index] = 5;
    if (!trails[index]) return;
    ctx.fillStyle = colors[trails[index]];
    ctx.fillRect(
      (index % size) * 12 + 1,
      Math.floor(index / size) * 12 + 1,
      10,
      10,
    );
  });
  $("#population").textContent = population;
  $("#generation").textContent = life.generation;
}

function advance() {
  for (let i = 0; i < trails.length; i++) if (trails[i]) trails[i]--;
  life.step();
  render();
}

function animate(now) {
  const interval = 1000 / $("#speed").value;
  if (running && now - last >= interval) {
    last = now - ((now - last) % interval);
    advance();
  }
  requestAnimationFrame(animate);
}

function setRunning(value) {
  running = value;
  last = performance.now();
  $("#state").classList.toggle("paused", !running);
  $("#state").textContent = running ? "Running" : "Paused";
  $("#toggle span").textContent = running ? "Pause" : "Play";
  $("#symbol").setAttribute("d", running ? "M8 5v14M16 5v14" : "M6 5v14l12-7z");
}

$("#toggle").onclick = () => setRunning(!running);
$("#step").onclick = () => {
  setRunning(false);
  advance();
};
$("#speed").oninput = (e) => ($("output").value = e.target.value + " gen/s");

function clear() {
  life.clear();
  trails.fill(0);
  render();
}
$("#clear").onclick = clear;

function put(x, y) {
  if (x >= 0 && y >= 0 && x < size && y < size) life.cells[y * size + x] = 1;
}

const patterns = {
  Scatter: ["1000101", "0011000", "1100010", "0001011", "0100100"],
  Gliders: ["010", "001", "111"],
  Pulsar: [
    "0011100011100",
    "0000000000000",
    "1000010100001",
    "1000010100001",
    "1000010100001",
    "0011100011100",
  ],
  Acorn: ["0100000", "0001000", "1100111"],
};
patterns.Pulsar.push("0000000000000", ...patterns.Pulsar.slice().reverse());

function eachCell(rows, fn) {
  rows.forEach((row, y) =>
    [...row].forEach((cell, x) => {
      if (cell === "1") fn(x, y);
    }),
  );
}

function seed(name) {
  clear();
  if (name === "Scatter") {
    // Leave open space between small colonies.
    for (let y = 4; y < size; y += 10)
      for (let x = 4; x < size; x += 10) {
        if (Math.random() < 0.25) continue;
        for (let i = 0; i < 25; i++)
          put(
            x + Math.floor(Math.random() * 7) - 3,
            y + Math.floor(Math.random() * 7) - 3,
          );
      }
  } else if (name === "Acorn") {
    eachCell(patterns.Acorn, (x, y) => put(27 + x, 29 + y));
  } else {
    const rows = patterns[name];
    const spacing = name === "Pulsar" ? 20 : 12;
    const offset = Math.floor((spacing - rows.length) / 2);
    for (let i = offset; i < size; i += spacing)
      for (let j = offset; j < size; j += spacing)
        eachCell(rows, (x, y) => put(i + x, j + y));
  }
  render();
}

for (const [name, rows] of Object.entries(patterns)) {
  const button = document.createElement("button");
  let pixels = "";
  eachCell(
    rows,
    (x, y) => (pixels += `<rect x="${x}" y="${y}" width=".84" height=".84"/>`),
  );
  button.innerHTML = `<svg aria-hidden="true" viewBox="0 0 ${rows[0].length} ${rows.length}">${pixels}</svg>${name}`;
  button.onclick = () => seed(name);
  $("#patterns").append(button);
}

// Interpolate between events to keep fast strokes connected.
function brush() {
  let previous;
  return (point) => {
    if (!point) {
      previous = null;
      return;
    }
    const x = Math.floor(point.x * size),
      y = Math.floor(point.y * size);
    const dx = x - (previous?.x ?? x),
      dy = y - (previous?.y ?? y);
    const steps = Math.max(1, Math.abs(dx), Math.abs(dy));
    for (let i = 0; i < steps; i++) {
      const a = x - Math.round((dx * i) / steps),
        b = y - Math.round((dy * i) / steps);
      put(a, b);
      for (let j = 0; j < 9; j++)
        if (Math.random() < 0.55)
          put(a + (j % 3) - 1, b + Math.floor(j / 3) - 1);
    }
    previous = { x, y };
    render();
  };
}

const paint = brush();
canvas.onpointerdown = (event) => {
  if (!event.isPrimary) return;
  canvas.setPointerCapture(event.pointerId);
  paint(null);
  canvas.onpointermove(event);
};
canvas.onpointermove = (event) => {
  if (!canvas.hasPointerCapture(event.pointerId)) return;
  const box = canvas.getBoundingClientRect();
  paint({
    x: (event.clientX - box.left) / box.width,
    y: (event.clientY - box.top) / box.height,
  });
};
setupCamera(brush());
seed("Scatter");
requestAnimationFrame(animate);
