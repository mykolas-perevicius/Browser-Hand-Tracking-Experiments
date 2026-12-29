// Work in camera pixels and normalize distances by wrist-to-middle knuckle length.
export function pose(points, aspect) {
  if (points?.length !== 21) return "";
  const d = (a, b) =>
    Math.hypot((points[a].x - points[b].x) * aspect, points[a].y - points[b].y);
  const scale = d(0, 9);
  if (scale < 0.08) return "";
  const extended = [8, 12, 16, 20].map((i) => d(i, 0) > 1.15 * d(i - 2, 0));
  const gap = d(4, 8) / scale;
  if (gap < 0.24 && d(4, 5) > 0.38 * scale && extended.slice(1).some(Boolean))
    return "pinch";
  if (
    gap > 0.75 &&
    d(8, 20) > 0.85 * scale &&
    d(4, 5) > 0.5 * scale &&
    extended.every(Boolean)
  )
    return "palm";
  return "";
}

export function gestureGate() {
  let candidate = "",
    start = 0,
    last = 0,
    count = 0,
    latched = false;
  // A slow inference can still be a consecutive sample. Reject idle gaps,
  // missing hands and stale results without counting time spent off-screen.
  return (name, now, captured = now) => {
    if (now - captured > 2000) name = "";
    if (!name || candidate !== name || captured - last > 350) {
      candidate = name;
      start = captured;
      count = 0;
      latched = false;
    }
    last = now;
    count++;
    if (name === "palm" && !latched && count >= 5 && captured - start >= 650) {
      latched = true;
      return "pause";
    }
    if (name === "pinch" && count >= 3 && captured - start >= 150)
      return "paint";
    return "";
  };
}
