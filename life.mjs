// Conway's B3/S23 rules on a torus. Reuse both grids across generations.
export class Life {
  constructor(width, height) {
    this.width = width;
    this.height = height;
    this.cells = new Uint8Array(width * height);
    this.next = new Uint8Array(width * height);
    this.generation = 0;
  }

  clear() {
    this.cells.fill(0);
    this.generation = 0;
  }

  step() {
    const { width: w, height: h, cells: a, next } = this;
    for (let y = 0; y < h; y++) {
      const above = ((y + h - 1) % h) * w;
      const row = y * w;
      const below = ((y + 1) % h) * w;
      for (let x = 0; x < w; x++) {
        const l = (x + w - 1) % w;
        const r = (x + 1) % w;
        const count =
          a[above + l] +
          a[above + x] +
          a[above + r] +
          a[row + l] +
          a[row + r] +
          a[below + l] +
          a[below + x] +
          a[below + r];
        next[row + x] = count === 3 || (count === 2 && a[row + x]);
      }
    }
    [this.cells, this.next] = [next, a];
    this.generation++;
  }
}
