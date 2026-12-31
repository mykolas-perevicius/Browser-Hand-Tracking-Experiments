import { N } from "./world.mjs";
import { Life } from "./life.mjs";

// Write one pixel per cell. The browser scales this texture without smoothing.
export function renderer(canvas) {
  const ctx = canvas.getContext("2d");
  const image = ctx.createImageData(N, N);
  const pixels = new Uint32Array(image.data.buffer);
  const palette = new Uint32Array(
    new Uint8Array([
      0, 0, 0, 0, 41, 32, 71, 255, 72, 49, 116, 255, 97, 71, 170, 255, 133, 112,
      222, 255, 119, 249, 193, 255,
    ]).buffer,
  );
  const trails = new Uint8Array(N * N);
  let lastSpan;
  return (cells, v, advance = false, reset = false) => {
    if (reset) trails.fill(0);
    let population = 0;
    const decay = Number(advance);
    for (let i = 0; i < cells.length; i++) {
      const alive = cells[i];
      population += alive;
      trails[i] = Math.max(alive * 5, trails[i] - decay);
      pixels[i] = palette[trails[i]];
    }
    if (lastSpan !== v.span) {
      canvas.width = canvas.height = v.span;
      canvas.parentElement?.style.setProperty("--span", v.span);
      lastSpan = v.span;
    }
    ctx.putImageData(image, -v.x, -v.y);
    return population;
  };
}

export function download(blob, name) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60000);
}

export async function timelapse(cells, v, locked) {
  // Record a private copy of the simulation. Never composite the webcam.
  const life = new Life(N, N);
  life.cells.set(cells);
  life.locked = new Set(locked);
  const texture = document.createElement("canvas"),
    draw = renderer(texture);
  const film = document.createElement("canvas");
  film.width = film.height = 768;
  const ctx = film.getContext("2d");
  ctx.imageSmoothingEnabled = false;
  const stream = film.captureStream(20);
  let timer, abort;
  try {
    const type = ["video/mp4", "video/webm;codecs=vp8", "video/webm"].find(
      (t) => MediaRecorder.isTypeSupported(t),
    );
    if (!type) throw Error("Recording unavailable");
    const recorder = new MediaRecorder(stream, { mimeType: type });
    const chunks = [];
    recorder.ondataavailable = (e) => chunks.push(e.data);
    await new Promise((resolve, reject) => {
      let frame = 0;
      recorder.onstop = resolve;
      recorder.onerror = reject;
      recorder.start();
      abort = () => {
        if (document.hidden) {
          clearInterval(timer);
          if (recorder.state !== "inactive") recorder.stop();
          reject(new DOMException("Hidden", "AbortError"));
        }
      };
      document.addEventListener("visibilitychange", abort);
      timer = setInterval(() => {
        if (recorder.state === "inactive") {
          clearInterval(timer);
          return;
        }
        draw(life.cells, v, true);
        ctx.fillStyle = "#090a12";
        ctx.fillRect(0, 0, 768, 768);
        ctx.drawImage(texture, 0, 0, 768, 768);
        life.step();
        life.step();
        if (++frame === 80) {
          clearInterval(timer);
          recorder.stop();
        }
      }, 50);
    });
    if (!chunks.some((chunk) => chunk.size)) throw Error("No video");
    download(
      new Blob(chunks, { type }),
      type.startsWith("video/mp4") ? "life.mp4" : "life.webm",
    );
  } finally {
    clearInterval(timer);
    if (abort) document.removeEventListener("visibilitychange", abort);
    stream.getTracks().forEach((track) => track.stop());
  }
}
