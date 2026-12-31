import { GIFEncoder } from "gifenc";
import { N } from "./world.mjs";
import { period, steps } from "./score.mjs";
import { renderEvents } from "./listen.js";

// One bit per visible cell. Even a 20 s recording at Fit uses <=6.25 MiB
// of board snapshots. The camera is a different DOM layer and never sampled.
function snapshot({ life, v }) {
  const bits = new Uint8Array(Math.ceil((v.span * v.span) / 8));
  // At Fit the entire grid is contiguous. Pack a byte per iteration.
  if (v.span === N) {
    const c = life.cells;
    for (let i = 0; i < c.length; i += 8)
      bits[i >> 3] =
        c[i] |
        (c[i + 1] << 1) |
        (c[i + 2] << 2) |
        (c[i + 3] << 3) |
        (c[i + 4] << 4) |
        (c[i + 5] << 5) |
        (c[i + 6] << 6) |
        (c[i + 7] << 7);
    return { bits, span: N };
  }
  let i = 0;
  for (let y = 0; y < v.span; y++) {
    const start = (v.y + y) * N + v.x;
    for (let x = 0; x < v.span; x++, i++)
      bits[i >> 3] |= life.cells[start + x] << (i & 7);
  }
  return { bits, span: v.span };
}

export function recording(seconds, mood, volume, finish, progress) {
  const frames = [],
    events = [];
  const length = Math.min(200, Math.max(10, Math.round(seconds * 10)));
  let elapsed = 0;
  function end() {
    if (!frames.length) return false;
    const ticks = Math.min(
      length,
      frames.length,
      Math.max(1, Math.ceil(elapsed * 10)),
    );
    finish({
      frames: frames.slice(0, ticks),
      events,
      mood,
      volume,
      duration: ticks / 10,
    });
    return true;
  }
  return {
    duration: length / 10,
    note(note, time) {
      events.push({ note, time });
    },
    sample(time, board) {
      elapsed = time;
      if (time >= length / 10) {
        while (frames.length < length)
          frames.push(frames.at(-1) ?? snapshot(board));
        end();
        return;
      }
      const index = Math.floor(time * 10);
      if (index < frames.length) return;
      while (frames.length < index)
        frames.push(frames.at(-1) ?? snapshot(board));
      frames.push(snapshot(board));
      progress((length - index) / 10);
    },
    end,
  };
}

const palette = [
  [9, 10, 18],
  [119, 249, 193],
  [120, 92, 175],
  [255, 246, 204],
];
export function loopSupport() {
  if (
    !window.AudioContext ||
    !window.OfflineAudioContext ||
    !window.Blob ||
    !URL.createObjectURL ||
    !("download" in document.createElement("a"))
  )
    return "This browser cannot save a local audio recording.";
  try {
    const probe = GIFEncoder();
    for (let i = 0; i < 2; i++)
      probe.writeFrame(new Uint8Array([i]), 1, 1, { palette, delay: 100 });
    probe.finish();
    if (probe.bytesView().at(-1) !== 59) throw Error();
  } catch {
    return "Animated GIF encoding is unavailable. Use Save 30s WAV for audio only.";
  }
  return "";
}
export async function loopGif(take) {
  const gif = GIFEncoder(),
    pixels = new Uint8Array(N * N);
  for (let frame = 0; frame < take.frames.length; frame++) {
    const { bits, span } = take.frames[frame];
    const head = Math.floor(
      (((frame / 10 / period(take.mood)) % steps) * N) / steps,
    );
    let i = 0;
    for (let y = 0; y < N; y++) {
      const start = Math.floor((y * span) / N) * span;
      for (let x = 0; x < N; x++) {
        const src = start + Math.floor((x * span) / N);
        pixels[i++] =
          ((bits[src >> 3] >> (src & 7)) & 1) +
          (Math.abs(x - head) < 2 ? 2 : 0);
      }
    }
    gif.writeFrame(pixels, N, N, {
      palette: frame === 0 ? palette : undefined,
      delay: 100,
      repeat: 0,
    });
    if (frame % 5 === 0) await new Promise((resolve) => setTimeout(resolve, 0));
  }
  gif.finish();
  return new Blob([gif.bytesView()], { type: "image/gif" });
}

export function setupLoop({ show, begin, stop, notify }) {
  const $ = (s) => document.querySelector(s);
  const button = $("#loop"),
    panel = $("#loop-dialog"),
    dialog = $("#dialog");
  let take, watchdog;
  const urls = [];
  function prompt(title, detail) {
    show(title, detail);
    $("#keys").hidden = true;
    panel.hidden = false;
  }
  function lock(on) {
    for (const el of document.querySelectorAll(
      "nav button,#moods button,#songs button,#volume,#wav,#sound,#share",
    ))
      el.disabled = on;
  }
  function reset() {
    clearTimeout(watchdog);
    take = null;
    lock(false);
    button.textContent = "Record a loop";
  }
  dialog.addEventListener("close", () => {
    panel.hidden = true;
    for (const url of urls.splice(0))
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    $("#files").replaceChildren();
  });
  async function finish(data) {
    reset();
    stop();
    button.disabled = true;
    button.textContent = "Rendering…";
    const results = await Promise.allSettled([
      renderEvents(data),
      loopGif(data),
    ]);
    if (dialog.open)
      await new Promise((resolve) =>
        dialog.addEventListener("close", resolve, { once: true }),
      );
    button.disabled = false;
    button.textContent = "Record a loop";
    const missing = [];
    const files = [];
    results.forEach((result, i) => {
      const type = i ? "GIF" : "WAV";
      if (result.status !== "fulfilled") {
        missing.push(type);
        return;
      }
      const a = document.createElement("a");
      a.href = URL.createObjectURL(result.value);
      urls.push(a.href);
      a.textContent = "Save " + type;
      a.download = "life-loop." + type.toLowerCase();
      files.push(a);
    });
    prompt(
      "Your loop · " + data.duration + " s",
      missing.length
        ? "Could not create " + missing.join(" or ") + " in this browser."
        : "Save both files separately. The GIF is silent. Play the WAV alongside it.",
    );
    $("#setup").hidden = true;
    $("#files").replaceChildren(...files);
  }
  button.onclick = () => {
    if (take) {
      if (!take.end()) stop();
      return;
    }
    if (!Number($("#volume").value)) {
      notify("Raise the volume before recording.");
      return;
    }
    const issue = loopSupport();
    if (issue) {
      notify(issue);
      return;
    }
    prompt(
      "Record a loop",
      "Record the visible cells and music from the next sweep. Paint or pan as it plays. No camera frames or microphone audio.",
    );
    $("#setup").hidden = false;
  };
  $("#start-loop").onclick = () => {
    const seconds = Number($("#seconds").value);
    dialog.close();
    lock(true);
    button.textContent = "Stop · " + seconds + "s";
    watchdog = setTimeout(() => {
      stop();
      notify("The audio clock did not start. Check your sound output.");
    }, 5000);
    take = begin((mood, volume) =>
      recording(seconds, mood, volume, finish, (remaining) => {
        clearTimeout(watchdog);
        button.textContent = "Stop · " + Math.ceil(remaining) + "s";
      }),
    );
  };
  return function cancel() {
    if (take) {
      reset();
      notify(
        document.hidden
          ? "Loop cancelled. Keep the tab visible to record."
          : "Loop cancelled.",
      );
    }
  };
}
