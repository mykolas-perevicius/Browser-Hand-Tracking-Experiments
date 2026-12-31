import { zoom, cell, view, clamp } from "./world.mjs";

export function controls(canvas, app) {
  // Keep native scrolling and zoom available outside the board.
  for (const name of ["gesturestart", "gesturechange", "touchmove"])
    canvas.addEventListener(name, (e) => e.preventDefault(), {
      passive: false,
    });
  const pointers = new Map();
  let start,
    base,
    dragging = false,
    multi = false,
    panning = false;
  // Hold the first short movement until a possible second finger arrives.
  // A quick one-finger stroke is flushed on release, even on a slow device.
  let pending = [],
    began = 0;
  function flush() {
    if (!pending.length) return;
    if (!dragging) app.draw(cell(base, start), true);
    dragging = true;
    for (const p of pending) app.draw(cell(base, p), true);
    pending = [];
  }
  function local(event) {
    const box = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - box.left) / box.width,
      y: (event.clientY - box.top) / box.height,
    };
  }
  function pair() {
    const [a, b] = pointers.values();
    return {
      x: (a.x + b.x) / 2,
      y: (a.y + b.y) / 2,
      d: Math.max(0.01, Math.hypot(a.x - b.x, a.y - b.y)),
    };
  }
  canvas.onwheel = (e) => {
    e.preventDefault();
    const delta = e.deltaY * (e.deltaMode ? 16 : 1);
    app.move(zoom(app.v, Math.exp(clamp(-delta * 0.003, -1, 1)), local(e)));
  };
  canvas.onpointerdown = (e) => {
    if (e.button > 1 || pointers.size >= 2) return;
    if (e.isTrusted) canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, local(e));
    base = app.v;
    multi = pointers.size === 2;
    start = multi ? pair() : local(e);
    pending = [];
    began = e.timeStamp;
    dragging = false;
    panning = app.mode === "pan" || e.shiftKey || e.button === 1;
    if (multi) app.preview(null);
    else if (!panning) app.preview(cell(base, start));
    app.cursor.hidden = true;
    app.end();
  };
  canvas.onpointermove = (e) => {
    if (!pointers.has(e.pointerId)) {
      if (!pointers.size && e.pointerType === "mouse")
        app.preview(cell(app.v, local(e)));
      return;
    }
    const p = local(e);
    pointers.set(e.pointerId, p);
    if (multi) {
      if (pointers.size === 2) {
        const now = pair();
        app.move(zoom(base, now.d / start.d, start, now));
      }
    } else if (panning) app.move(zoom(base, 1, start, p));
    else if (app.mode === "stamp") app.preview(cell(base, p));
    else if (app.mode === "paint") {
      if (
        !dragging &&
        Math.hypot(start.x - p.x, start.y - p.y) * canvas.clientWidth < 5
      )
        return;
      pending.push(p);
      if (e.pointerType !== "touch" || e.timeStamp - began >= 95) flush();
    }
  };
  function finish(e) {
    if (!pointers.delete(e.pointerId)) return;
    if (e.type === "pointerup" && !multi && !panning) {
      flush();
      const p = local(e);
      if (!dragging && p.x >= 0 && p.x <= 1 && p.y >= 0 && p.y <= 1)
        app.draw(cell(base, p));
    }
    pending = [];
    app.end();
  }
  canvas.onpointercancel =
    canvas.onlostpointercapture =
    canvas.onpointerup =
      finish;

  let x = 0.5,
    y = 0.5;
  function cursor() {
    const { span } = app.v;
    const style = app.cursor.style;
    style.width = style.height = 100 / span + "%";
    style.left = (Math.floor(x * span) * 100) / span + "%";
    style.top = (Math.floor(y * span) * 100) / span + "%";
    app.preview(cell(app.v, { x, y }));
    app.cursor.hidden = false;
  }
  canvas.onfocus = cursor;
  canvas.onblur = () => (app.cursor.hidden = true);
  canvas.onkeydown = (e) => {
    const v = app.v;
    const dx = Number(e.key === "ArrowRight") - Number(e.key === "ArrowLeft");
    const dy = Number(e.key === "ArrowDown") - Number(e.key === "ArrowUp");
    if (dx || dy) {
      if (e.shiftKey) app.move(view(v.x + dx * 8, v.y + dy * 8, v.span));
      else {
        x = (clamp(Math.floor(x * v.span) + dx, 0, v.span - 1) + 0.5) / v.span;
        y = (clamp(Math.floor(y * v.span) + dy, 0, v.span - 1) + 0.5) / v.span;
      }
    } else if (e.key === "Enter") {
      app.draw(cell(v, { x, y }));
      app.end();
    } else if (["+", "=", "-"].includes(e.key))
      app.move(zoom(v, e.key === "-" ? 0.5 : 2, { x, y }));
    else if (e.key === " ") document.querySelector("#toggle").click();
    else if (e.key === "Escape") document.querySelector("#paint").click();
    else if (["r", "f"].includes(e.key.toLowerCase()))
      document
        .querySelector(e.key.toLowerCase() === "r" ? "#rotate" : "#flip")
        .click();
    else return;
    e.preventDefault();
    cursor();
  };
}
