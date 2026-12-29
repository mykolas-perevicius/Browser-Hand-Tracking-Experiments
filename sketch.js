import { player, wave } from "./listen.js";
import { moods, phrases, sequence } from "./score.mjs";
import { budget, puzzle, resultText, target, today } from "./daily.mjs";
import { saveGif } from "./gif.js";
import { Life } from "./life.mjs";
import {
  N,
  view,
  zoom,
  cell,
  stamp,
  transform,
  History,
  pack,
  unpack,
} from "./world.mjs";
import { parseRLE, exportRLE, library } from "./patterns.mjs";
import { renderer, timelapse, download } from "./renderer.mjs";
import { controls } from "./controls.js";
import { setupCamera } from "./camera.js";

const $ = (s) => document.querySelector(s);
const canvas = $("canvas"),
  render = renderer(canvas);
let life = new Life(N, N);
const edits = new History();
let v = view(),
  mode = "paint",
  pattern,
  previous,
  running = true,
  last = 0,
  dirty = true;
const speed = $("#speed");
const populationLabel = $("#population"),
  generationLabel = $("#generation");
function refresh(advance = false, reset = false) {
  populationLabel.textContent = render(life.cells, v, advance, reset);
  generationLabel.textContent = life.generation;
  dirty = false;
}
function move(next) {
  v = next;
  picks();
  $("#fit").textContent = Number((N / v.span).toFixed(1)) + "×";
  $(".board").classList.toggle("far", v.span > 100);
  dirty = true;
}
function advance() {
  life.step();
  refresh(true);
}
function animate(now) {
  if (audible) music.paint();
  const interval = 1000 / speed.value;
  if (running && now - last >= interval - 0.25) {
    last = Math.max(last + interval, now - interval * 0.9);
    advance();
  } else if (dirty) refresh();
  frame = requestAnimationFrame(animate);
}
function play(value) {
  running = value;
  last = performance.now();
  $("#state").classList.toggle("paused", !running);
  $("#state").textContent = running ? "Running" : "Paused";
  $("#toggle span").textContent = running ? "Pause" : "Play";
  $("#symbol").setAttribute("d", running ? "M8 5v14M16 5v14" : "M6 5v14l12-7z");
}
function remember() {
  edits.save(life, v);
  $("#undo").disabled = false;
}
$("#toggle").onclick = () => play(!running);
$("#step").onclick = () => {
  remember();
  play(false);
  advance();
};
speed.oninput = () => ($("output").value = speed.value + " gen/s");
$("#clear").onclick = () => {
  remember();
  life.clear();
  refresh(false, true);
};
$("#undo").onclick = () => {
  if (day) return undoDay();
  move(edits.restore(life));
  play(false);
  previous = null;
  refresh(false, true);
  $("#undo").disabled = !edits.entries.length;
};
document.onkeydown = (e) => {
  if (
    !$("#dialog").open &&
    (e.ctrlKey || e.metaKey) &&
    e.key.toLowerCase() === "z"
  ) {
    e.preventDefault();
    $("#undo").click();
  }
};
$("#plus").onclick = () => move(zoom(v, 2));
$("#minus").onclick = () => move(zoom(v, 0.5));
$("#fit").onclick = () => move(view(0, 0, N));

function icon(points) {
  const width = Math.max(...points.map((p) => p[0])) + 1,
    height = Math.max(...points.map((p) => p[1])) + 1;
  return `<svg aria-hidden="true" viewBox="0 0 ${width} ${height}">${points.map(([x, y]) => `<rect x="${x}" y="${y}" width=".86" height=".86"/>`).join("")}</svg>`;
}
function select(next, item) {
  if (pattern) {
    const original = library.find((p) => p.name === pattern.name);
    $("#patterns [aria-pressed=true]").innerHTML =
      icon(original.points) + original.name;
  }
  mode = next;
  pattern = item;
  $("#transform").hidden = !item;
  $("#hint").textContent = item
    ? item.description + " Tap to place."
    : mode === "pan"
      ? "Drag the world · Choose Paint to draw"
      : "Drag across the stars to paint.";
  canvas.style.cursor = mode === "pan" ? "grab" : "crosshair";
  for (const button of document.querySelectorAll(
    ".tools [aria-pressed],#patterns button",
  )) {
    button.setAttribute(
      "aria-pressed",
      item ? button.dataset.name === item.name : button.id === mode,
    );
  }
  if (item) {
    play(false);
    if (item.name === "Gosper gun" && v.span < 40) move(zoom(v, v.span / 48));
  }
}
$("#paint").onclick = $("#cancel").onclick = () => select("paint");
$("#pan").onclick = () => select("pan");
for (const item of library) {
  const button = document.createElement("button");
  button.innerHTML = icon(item.points) + item.name;
  button.dataset.name = item.name;
  button.title = item.description;
  button.onclick = () => select("stamp", { ...item });
  $("#patterns").append(button);
}
function turn(flip) {
  if (!pattern) return;
  pattern.points = transform(pattern.points, flip);
  $("#patterns [aria-pressed=true]").innerHTML =
    icon(pattern.points) + pattern.name;
}
$("#rotate").onclick = () => turn(false);
$("#flip").onclick = () => turn(true);
function put(x, y) {
  life.cells[y * N + x] = 1;
}
function stroke([x, y], from) {
  if (!from) remember();
  const dx = x - (from?.[0] ?? x),
    dy = y - (from?.[1] ?? y);
  const steps = Math.max(1, Math.abs(dx), Math.abs(dy));
  for (let i = 0; i < steps; i++) {
    const a = x - Math.round((dx * i) / steps),
      b = y - Math.round((dy * i) / steps);
    put(a, b);
    if (running)
      for (let j = 0; j < 9; j++)
        if (Math.random() < 0.55)
          put((a + (j % 3) - 1 + N) % N, (b + Math.floor(j / 3) - 1 + N) % N);
  }
  dirty = true;
  return [x, y];
}
function draw(point) {
  if (day) return editDay(point);
  if (mode === "stamp") {
    remember();
    for (const [x, y] of stamp(pattern.points, ...point)) put(x, y);
    dirty = true;
  } else previous = stroke(point, previous);
}
controls(canvas, {
  get v() {
    return v;
  },
  get mode() {
    return mode;
  },
  move,
  draw,
  end: () => (previous = null),
  cursor: $("#cursor"),
});
let hand;
const stopCamera = setupCamera(
  (p) => (hand = p && !day && !dialog.open ? stroke(cell(v, p), hand) : null),
  () => play(false),
);

const dialog = $("#dialog"),
  text = $("textarea");
// In iOS Safari the keyboard changes the visual viewport independently of layout.
function fitDialog() {
  if (!dialog.open) return;
  const vv = window.visualViewport;
  const height = vv?.height ?? innerHeight;
  dialog.style.setProperty("--visible", height + "px");
  dialog.style.setProperty("--offset", (vv?.offsetTop ?? 0) + "px");
  dialog.classList.toggle("compact", height < 520);
}
window.visualViewport?.addEventListener("resize", fitDialog);
window.visualViewport?.addEventListener("scroll", fitDialog);
function show(title, detail, value, editable = false) {
  $("#native").hidden = true;
  $("h3").textContent = title;
  $("#detail").textContent = detail;
  $("#keys").hidden = value !== undefined;
  $("#editor").hidden = value === undefined;
  $("#save").hidden = $("#load").hidden = !editable;
  text.value = value ?? "";
  text.readOnly = !editable;
  $("#error").textContent = "";
  $("#copy").textContent = "Copy";
  dialog.showModal();
  fitDialog();
}
$("#help").onclick = () => show("How to play", "");
$("#rle").onclick = () =>
  show(
    "Import or export RLE",
    "Copy or save this snapshot. Paste Life RLE or a share code to import.",
    exportRLE(life.cells),
    true,
  );
$("#copy").onclick = async () => {
  text.select();
  try {
    await navigator.clipboard.writeText(text.value);
    $("#copy").textContent = "Copied";
  } catch {
    $("#error").textContent =
      "Use your device’s Copy command on the selected text.";
  }
};
$("#save").onclick = () =>
  download(new Blob([text.value], { type: "text/plain" }), "life.rle");
$("#load").onclick = async () => {
  try {
    if (text.value.trim().startsWith("#life1=")) {
      const snapshot = await unpack(text.value.trim());
      remember();
      play(false);
      life.clear();
      life.cells.set(snapshot.cells);
      move(snapshot.v);
      choose(snapshot.mood);
      select("paint");
      refresh(false, true);
      dialog.close();
      return;
    }
    const { w, h, points } = parseRLE(text.value);
    remember();
    play(false);
    life.clear();
    const dx = Math.floor((N - w) / 2),
      dy = Math.floor((N - h) / 2);
    for (const [x, y] of points) put(x + dx, y + dy);
    let minX = N,
      minY = N,
      maxX = 0,
      maxY = 0;
    for (const [x, y] of points) {
      minX = Math.min(minX, x);
      minY = Math.min(minY, y);
      maxX = Math.max(maxX, x);
      maxY = Math.max(maxY, y);
    }
    const span = Math.max(32, maxX - minX + 10, maxY - minY + 10);
    move(
      points.length
        ? view(
            dx + (minX + maxX - span) / 2,
            dy + (minY + maxY - span) / 2,
            span,
          )
        : view(),
    );
    select("paint");
    refresh(false, true);
    dialog.close();
  } catch (e) {
    $("#error").textContent = e.message;
  }
};
let shareData;
$("#share").onclick = async () => {
  try {
    const hash = await pack(life.cells, v, mood);
    if (dialog.open) return;
    const local = location.protocol === "file:";
    const link = local ? hash : location.origin + location.pathname + hash;
    const detail = local
      ? "Copy this code and paste it into RLE in another copy of the page."
      : link.length > 2000
        ? "Some apps truncate long links. Save RLE for a portable copy."
        : "This link opens your world paused at the same view.";
    show("Share this world", detail, link);
    shareData = local ? { text: link } : { url: link };
    $("#native").hidden =
      !navigator.share ||
      (navigator.canShare && !navigator.canShare(shareData));
  } catch {
    if (!dialog.open)
      show("Sharing unavailable", "Use RLE to copy the board.", "");
  }
};
// iOS needs a fresh user activation after asynchronous compression.
$("#native").onclick = async () => {
  try {
    await navigator.share(shareData);
  } catch (error) {
    if (error.name !== "AbortError")
      $("#error").textContent =
        "Couldn’t open the share sheet. Copy the link instead.";
  }
};
let noticeTimer;
function notify(message) {
  $("#notice").textContent = message;
  $("#notice").hidden = false;
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => ($("#notice").hidden = true), 4000);
}
const film = $("#film");
film.onclick = async () => {
  const label = film.innerHTML;
  film.disabled = true;
  film.textContent = "Recording…";
  const cells = life.cells.slice(),
    viewAtStart = v;
  try {
    let saved = true;
    try {
      if (!window.MediaRecorder) throw Error("No encoder");
      await timelapse(cells, viewAtStart);
    } catch (error) {
      if (error.name === "AbortError") saved = false;
      else saved = await saveGif(cells, viewAtStart);
    }
    notify(saved ? "Timelapse ready" : "Recording stopped while away.");
  } catch {
    notify("Could not save this timelapse.");
  } finally {
    film.disabled = false;
    film.innerHTML = label;
  }
};
// Reflect one seeded wedge eight ways. The symmetry evolves under ordinary Life rules.
function bloom() {
  let seed = 22;
  for (let x = 0; x < 30; x++)
    for (let y = 0; y <= x; y++) {
      const radius = Math.hypot(x, y);
      if (radius < 6 || radius > 29) continue;
      seed = (seed * 16807) % 2147483647;
      if (seed > 0.32 * 2147483647) continue;
      for (const i of [x, -x - 1])
        for (const j of [y, -y - 1]) {
          put(N / 2 + i, N / 2 + j);
          put(N / 2 + j, N / 2 + i);
        }
    }
  for (let i = 0; i < 5; i++) life.step();
  life.generation = 0;
}
async function openLink() {
  if (location.hash) {
    try {
      const data = await unpack(location.hash);
      life.cells.set(data.cells);
      move(data.v);
      choose(data.mood);
      play(false);
    } catch {
      notify("Invalid link. Starting a new world.");
      life.clear();
      bloom();
    }
  } else bloom();
  select("paint");
  move(v);
  refresh(false, true);
  last = performance.now();
}
// Listening changes the instrument and view, never the Life rules.
const music = player($("#sweep"), () => ({ life, v }));
let mood = 0,
  audible = false,
  day = null,
  saved;
const volume = () => Number($("#volume").value) / 100;
function sound(on) {
  audible = on;
  $("#sound").textContent = on ? "Mute" : "Play sound";
  if (!on) {
    music.stop();
    return;
  }
  music.start(moods[mood], volume()).catch(() => {
    sound(false);
    notify("Audio unavailable. Try Save WAV.");
  });
}
function choose(index) {
  mood = moods[index] ? index : 0;
  const m = moods[mood];
  $("#instrument").textContent =
    m.scale + " · " + m.bpm + " BPM · " + m.instrument;
  [...$("#moods").children].forEach((b, i) =>
    b.setAttribute("aria-pressed", i === mood),
  );
  if (audible) sound(true);
}
moods.forEach((m, index) => {
  const b = document.createElement("button");
  b.textContent = m.name;
  b.onclick = () => choose(index);
  $("#moods").append(b);
});
choose(0);
phrases.forEach((phrase, index) => {
  const b = document.createElement("button");
  b.textContent = phrase.name;
  b.onclick = () => {
    remember();
    const score = sequence(index);
    life.clear();
    life.cells.set(score.cells);
    move(score.v);
    refresh(false, true);
    if (audible) sound(true);
  };
  $("#songs").append(b);
});
$("#volume").oninput = () => music.volume(volume());
$("#sound").onclick = () => sound(!audible);
$("#wav").onclick = async () => {
  const b = $("#wav"),
    m = moods[mood];
  b.disabled = true;
  b.textContent = "Rendering…";
  try {
    const blob = await wave(
      life,
      v,
      m,
      volume(),
      running ? Number(speed.value) : 0,
    );
    download(blob, "life-" + m.name.toLowerCase() + ".wav");
  } catch {
    notify("Could not render this WAV.");
  } finally {
    b.disabled = false;
    b.textContent = "Save 30s WAV";
  }
};
document.addEventListener("visibilitychange", () => {
  if (document.hidden) sound(false);
});
window.addEventListener("pagehide", () => sound(false));

function picks() {
  const holder = $("#picks");
  holder.replaceChildren();
  if (!day) return;
  const done = day.score !== null;
  if (!done)
    for (const i of day.added) {
      const el = document.createElement("div");
      el.className = "pick";
      el.style.left = (((i % N) + 0.5 - v.x) * 100) / v.span + "%";
      el.style.top = ((Math.floor(i / N) + 0.5 - v.y) * 100) / v.span + "%";
      holder.append(el);
    }
  $("#progress").textContent = done
    ? (day.score >= target ? "Solved! " : "Try again · ") +
      day.score +
      " live cells"
    : day.added.size + " of " + budget + " added";
  $("#undo").disabled = !day.added.size && !done;
  $("#check").disabled = done;
  $("#result").hidden = !done;
}
function resetDay(date) {
  day = puzzle(date);
  life.clear();
  life.cells.set(day.cells);
  $("#date").textContent = day.date + " · UTC";
  move(day.v);
  refresh(false, true);
}
function editDay([x, y]) {
  const i = y * N + x;
  if (day.score !== null || day.cells[i]) return;
  if (day.added.has(i)) {
    day.added.delete(i);
    life.cells[i] = 0;
  } else if (day.added.size < budget) {
    day.added.add(i);
    life.cells[i] = 1;
  }
  picks();
  dirty = true;
}
function undoDay() {
  if (day.score !== null) {
    life.clear();
    life.cells.set(day.cells);
    for (const i of day.added) life.cells[i] = 1;
    day.score = null;
  } else {
    const last = Array.from(day.added).at(-1);
    if (last !== undefined) {
      day.added.delete(last);
      life.cells[last] = 0;
    }
  }
  picks();
  refresh(false, true);
}
$("#check").onclick = () => {
  if (!day || day.score !== null) return;
  advance();
  day.score = Number(populationLabel.textContent);
  picks();
};
$("#retry").onclick = () => resetDay(day.date);
$("#result").onclick = () => {
  const message = resultText(day);
  show(
    "Daily result",
    "Copy your score without revealing the solution.",
    message,
  );
  shareData = { text: message };
  $("#native").hidden = !navigator.share;
};
function panel(id) {
  sound(false);
  if (day) {
    day = null;
    life = saved.life;
    move(saved.v);
    play(saved.running);
    $("#undo").disabled = !edits.entries.length;
    refresh(false, true);
    saved = null;
  }
  select("paint");
  previous = null;
  for (const button of document.querySelectorAll("nav button"))
    button.setAttribute("aria-pressed", button.id === id);
  $("#patternPanel").hidden = id !== "library";
  $("#studio").hidden = id !== "listen";
  $("#challenge").hidden = id !== "daily";
  for (const key of ["#toggle", "#step", "#clear", "#rle"])
    $(key).disabled = id === "daily";
  if (id === "daily") stopCamera?.();
  if (id === "daily") {
    saved = { life, v, running };
    life = new Life(N, N);
    play(false);
    resetDay(today());
  } else if (id === "listen") sound(true);
}
for (const button of document.querySelectorAll("nav button"))
  button.onclick = () => {
    if (button.getAttribute("aria-pressed") !== "true") panel(button.id);
  };

let frame;
function syncVisibility() {
  cancelAnimationFrame(frame);
  last = performance.now();
  if (!document.hidden) frame = requestAnimationFrame(animate);
}
openLink().then(() => {
  window.addEventListener("hashchange", () => {
    if (!location.hash) return;
    panel("library");
    remember();
    play(false);
    life.clear();
    openLink();
  });
  document.addEventListener("visibilitychange", syncVisibility);
  syncVisibility();
});
