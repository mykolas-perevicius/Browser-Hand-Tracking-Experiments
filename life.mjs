// Conway's B3/S23 rules on a torus. Reuse both grids across generations.
export class Life {
  locked = new Set();

  constructor(width, height) {
    this.width = width;
    this.height = height;
    this.cells = new Uint8Array(width * height);
    this.next = new Uint8Array(width * height);
    this.generation = 0;
  }

  clear() {
    this.locked.clear();
    this.cells.fill(0);
    this.generation = 0;
  }

  step() {
    const { width: w, height: h, cells: a, next } = this;
    for (let y = 0; y < h; y++) {
      const above = ((y + h - 1) % h) * w;
      const row = y * w;
      const below = ((y + 1) % h) * w;
      // Locked cells still contribute to the neighbors of adjacent rows.
      if (this.locked.has(y)) {
        next.set(a.subarray(row, row + w), row);
        continue;
      }
      // Slide a three-column window. The middle column includes the cell.
      let left = a[above + w - 1] + a[row + w - 1] + a[below + w - 1];
      let middle = a[above] + a[row] + a[below];
      for (let x = 0; x < w; x++) {
        const r = x + 1 === w ? 0 : x + 1;
        const right = a[above + r] + a[row + r] + a[below + r];
        const total = left + middle + right;
        next[row + x] = (total === 3) | ((total === 4) & a[row + x]);
        left = middle;
        middle = right;
      }
    }
    [this.cells, this.next] = [next, a];
    this.generation++;
  }
}
