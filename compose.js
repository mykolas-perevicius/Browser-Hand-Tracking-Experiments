import { N } from "./world.mjs";
import { strip, steps } from "./score.mjs";

export function composer({ board, remember, paint }) {
  const $ = (s) => document.querySelector(s);
  let row = null;
  function active() {
    return !$("#composer").hidden;
  }
  function cells(step) {
    const { v, life } = board();
    const [a, b] = strip(v, step);
    return life.cells.subarray(row * N + a, row * N + b);
  }
  function refresh() {
    const { v, life } = board();
    const layer = $("#bands");
    layer.replaceChildren();
    if (active() && (row === null || row < v.y || row >= v.y + v.span))
      row = v.y + Math.floor(v.span * 0.82);
    for (let y = v.y; y < v.y + v.span; y++) {
      if (!life.locked.has(y) && !(active() && row === y)) continue;
      const band = document.createElement("div");
      band.className = active() && row === y ? "selected" : "locked";
      band.style.top = ((y - v.y) * 100) / v.span + "%";
      layer.append(band);
    }
    if (!active()) return;
    $("#lock").textContent = life.locked.has(row) ? "Unlock row" : "Lock row";
    $("#row-label").textContent =
      "Row " + (row + 1) + " · " + life.locked.size + " locked";
    $("#release").disabled = !life.locked.size;
    beats();
  }
  function beats() {
    if (!active() || row === null) return;
    [...$("#pads").children].forEach((b, i) => {
      const on = String(cells(i).includes(1));
      if (b.getAttribute("aria-pressed") !== on)
        b.setAttribute("aria-pressed", on);
    });
  }
  for (let i = 0; i < steps; i++) {
    const button = document.createElement("button");
    button.textContent = i + 1;
    button.setAttribute("aria-label", "Beat " + (i + 1));
    button.onclick = () => {
      remember();
      const line = cells(i);
      board().life.locked.add(row);
      if (line.includes(1)) line.fill(0);
      else line[Math.floor(line.length / 2)] = 1;
      refresh();
      paint();
    };
    $("#pads").append(button);
  }
  $("#lock").onclick = () => {
    const { locked } = board().life;
    remember();
    if (locked.has(row)) locked.delete(row);
    else locked.add(row);
    refresh();
  };
  $("#release").onclick = () => {
    remember();
    board().life.locked.clear();
    refresh();
  };
  return {
    active,
    refresh,
    beats,
    select(y) {
      row = y;
      refresh();
    },
  };
}
