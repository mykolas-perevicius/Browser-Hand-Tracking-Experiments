import { GIFEncoder } from "gifenc";
import { Life } from "./life.mjs";
import { N } from "./world.mjs";
import { download } from "./renderer.mjs";

// Fixed indexed colors keep encoding independent of canvas capture and codecs.
export async function saveGif(cells, v, locked) {
  const game = new Life(N, N);
  game.cells.set(cells);
  game.locked = new Set(locked);
  const palette = [
    [9, 10, 18],
    [41, 32, 71],
    [72, 49, 116],
    [97, 71, 170],
    [133, 112, 222],
    [119, 249, 193],
  ];
  const gif = GIFEncoder(),
    pixels = new Uint8Array(N * N);
  const source = Uint16Array.from({ length: N }, (_, i) =>
    Math.floor((i * v.span) / N),
  );
  for (let frame = 0; frame < 40; frame++) {
    if (document.hidden) return false;
    for (let y = 0; y < N; y++) {
      const start = (v.y + source[y]) * N + v.x;
      for (let x = 0; x < N; x++) {
        const i = y * N + x;
        pixels[i] = game.cells[start + source[x]]
          ? 5
          : Math.max(0, pixels[i] - 1);
      }
    }
    gif.writeFrame(pixels, N, N, { palette, delay: 100 });
    for (let i = 0; i < 4; i++) game.step();
    await new Promise(requestAnimationFrame);
  }
  gif.finish();
  download(new Blob([gif.bytesView()], { type: "image/gif" }), "life.gif");
  return true;
}
