export const N = 512;
export const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
export function view(x = 224, y = 224, span = 64) {
  span = clamp(Math.round(span), 16, N);
  return {
    x: clamp(Math.round(x), 0, N - span),
    y: clamp(Math.round(y), 0, N - span),
    span,
  };
}
export function zoom(
  v,
  factor,
  point = { x: 0.5, y: 0.5 },
  destination = point,
) {
  const span = clamp(Math.round(v.span / factor), 16, N);
  return view(
    v.x + point.x * v.span - destination.x * span,
    v.y + point.y * v.span - destination.y * span,
    span,
  );
}
export function cell(v, p) {
  return [
    v.x + clamp(Math.floor(p.x * v.span), 0, v.span - 1),
    v.y + clamp(Math.floor(p.y * v.span), 0, v.span - 1),
  ];
}

export function transform(points, flip = false) {
  const maxY = Math.max(...points.map((p) => p[1]));
  const maxX = Math.max(...points.map((p) => p[0]));
  return points.map(([x, y]) => (flip ? [maxX - x, y] : [maxY - y, x]));
}

export function stamp(points, x, y) {
  const left = x - Math.floor(Math.max(...points.map((p) => p[0])) / 2);
  const top = y - Math.floor(Math.max(...points.map((p) => p[1])) / 2);
  return points.map(([a, b]) => [(a + left + N) % N, (b + top + N) % N]);
}

export class History {
  entries = [];
  save(life, v) {
    if (this.entries.length >= 32) this.entries.shift();
    this.entries.push({
      cells: life.cells.slice(),
      locked: new Set(life.locked),
      generation: life.generation,
      v,
    });
  }
  restore(life) {
    const entry = this.entries.pop();
    if (!entry) return;
    life.cells.set(entry.cells);
    life.generation = entry.generation;
    life.locked = entry.locked;
    life.next.set(entry.cells);
    return entry.v;
  }
}

const packetSize = 6 + (N * N) / 8;
const composeSize = packetSize + 2 + N / 8;
export async function pack(cells, v, mood, composition) {
  // Old snapshots end immediately after the bitset.
  const bytes = new Uint8Array(
    composition ? composeSize : packetSize + (mood === undefined ? 0 : 1),
  );
  if (mood !== undefined) bytes[packetSize] = mood;
  if (composition) {
    bytes[packetSize + 1] = composition.speed;
    for (const row of composition.locked)
      bytes[packetSize + 2 + (row >> 3)] |= 1 << (row & 7);
  }
  const header = new DataView(bytes.buffer);
  [v.x, v.y, v.span].forEach((n, i) => header.setUint16(i * 2, n));
  for (let i = 0; i < cells.length; i++)
    bytes[6 + (i >> 3)] |= cells[i] << (i & 7);
  const stream = new Blob([bytes])
    .stream()
    .pipeThrough(new CompressionStream("deflate"));
  const data = new Uint8Array(await new Response(stream).arrayBuffer());
  return (
    "#life1=" +
    btoa(String.fromCharCode(...data))
      .replaceAll("+", "-")
      .replaceAll("/", "_")
      .replace(/=+$/, "")
  );
}

export async function unpack(hash) {
  if (hash.length > 45000 || !/^#life1=[\w-]+$/.test(hash))
    throw Error("Invalid link");
  const encoded = atob(hash.slice(7).replaceAll("-", "+").replaceAll("_", "/"));
  const compressed = Uint8Array.from(encoded, (c) => c.charCodeAt(0));
  const stream = new Blob([compressed])
    .stream()
    .pipeThrough(new DecompressionStream("deflate"));
  const bytes = new Uint8Array(composeSize);
  let offset = 0;
  const reader = stream.getReader();
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes.set(value, offset);
      offset += value.length;
    }
  } finally {
    await reader.cancel().catch(() => {});
  }
  if (![packetSize, packetSize + 1, composeSize].includes(offset))
    throw Error("Incomplete link");
  const header = new DataView(bytes.buffer);
  const v = view(...[0, 2, 4].map((i) => header.getUint16(i)));
  const cells = new Uint8Array(N * N);
  for (let i = 0; i < cells.length; i++)
    cells[i] = (bytes[6 + (i >> 3)] >> (i & 7)) & 1;
  if (offset === composeSize) {
    const speed = bytes[packetSize + 1],
      locked = new Set();
    if (speed < 1 || speed > 60) throw Error("Invalid speed");
    for (let y = 0; y < N; y++)
      if (bytes[packetSize + 2 + (y >> 3)] & (1 << (y & 7))) locked.add(y);
    return { cells, v, mood: bytes[packetSize], speed, locked };
  }
  return offset === packetSize
    ? { cells, v }
    : { cells, v, mood: bytes[packetSize] };
}
