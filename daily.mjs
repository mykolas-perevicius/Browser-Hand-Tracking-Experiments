import { N, view } from "./world.mjs";

export const today = () => new Date().toISOString().slice(0, 10);
export const target = 200,
  budget = 5;

// 38 blocks + 11 blinkers = 185. Extend any five blinkers to lines of
// four. Each line becomes six cells next turn, a net gain of three.
// Six cells between centers keep the five reactions independent.
export function puzzle(date) {
  let seed = Number(date.replaceAll("-", ""));
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const sites = Array.from({ length: 49 }, (_, i) => i);
  for (let i = 48; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [sites[i], sites[j]] = [sites[j], sites[i]];
  }
  const v = view(235, 235, 42),
    cells = new Uint8Array(N * N);
  sites.forEach((site, i) => {
    const center =
      (v.y + 3 + 6 * Math.floor(site / 7)) * N + v.x + 3 + 6 * (site % 7);
    cells[center] = 1;
    if (i < 11) {
      const d = random() < 0.5 ? 1 : N;
      cells[center - d] = cells[center + d] = 1;
    } else cells[center + 1] = cells[center + N] = cells[center + N + 1] = 1;
  });
  return { date, cells, v, added: new Set(), score: null };
}
export function resultText(day) {
  return `Conway’s Life · ${day.date} UTC\n${day.score >= target ? "Solved" : "Tried"} · ${day.score}/${target} living cells in one step\n${"🟩".repeat(day.added.size)}${"⬛".repeat(budget - day.added.size)} ${day.added.size} of ${budget} cells used`;
}
