// Keep both endpoints, spacing date labels evenly even for 30/90-day ranges.
export function showCompactDate(index: number, count: number, width: number) {
  const intervals = Math.max(1, Math.min(count - 1, Math.floor((width - 60) / 90)));
  const step = (count - 1) / intervals;
  return count <= 1 || Math.round(Math.round(index / step) * step) === index;
}
