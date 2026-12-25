import type { ChartArea } from "@/types/scene";

export function polygonSignedArea(
  points: Array<{ x: number; y: number }>
): number {
  if (points.length < 3) {
    return 0;
  }
  return (
    points.reduce((sum, point, index) => {
      const next = points[(index + 1) % points.length];
      return next ? sum + point.x * next.y - next.x * point.y : sum;
    }, 0) / 2
  );
}

export function chartAreaIsVisible(area: ChartArea): boolean {
  if (area.points.length < 2) {
    return false;
  }
  const xs = area.points.map((point) => point.x);
  const ys = area.points.map((point) => point.y);
  const width = Math.max(...xs) - Math.min(...xs);
  const height = Math.max(...ys) - Math.min(...ys);
  if (area.presentation === "interval") {
    return width > 0.000001;
  }
  return width > 0.000001 && height > 0.000001 && Math.abs(polygonSignedArea(area.points)) > 0.000001;
}
