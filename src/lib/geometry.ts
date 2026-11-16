import type { Point } from "@/types";

export function polygonPoints(points: Point[]) {
  return points.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
}

export function polygonArea(points: Point[]) {
  let total = 0;
  for (let i = 0; i < points.length; i++) {
    const [x1, y1] = points[i];
    const [x2, y2] = points[(i + 1) % points.length];
    total += x1 * y2 - x2 * y1;
  }
  return Math.abs(total) / 2;
}

export function centroid(points: Point[]): Point {
  const n = points.length;
  return [
    points.reduce((s, p) => s + p[0], 0) / n,
    points.reduce((s, p) => s + p[1], 0) / n,
  ];
}

/** Scale a polygon toward a pivot (factor < 1 shrinks). */
export function scalePolygon(points: Point[], factor: number, pivot?: Point): Point[] {
  const [cx, cy] = pivot ?? centroid(points);
  return points.map(([x, y]) => [cx + (x - cx) * factor, cy + (y - cy) * factor]);
}

/**
 * Wedge of a convex outline: the centroid plus `edges` consecutive edges
 * starting at vertex `start`. Always lies inside a convex outline.
 */
export function wedge(outline: Point[], start: number, edges: number): Point[] {
  const c = centroid(outline);
  const vertices: Point[] = [];
  for (let i = 0; i <= edges; i++) {
    vertices.push(outline[(start + i) % outline.length]);
  }
  const wedgePoints: Point[] = [c, ...vertices];
  // Pull slightly in from the boundary and from neighbouring wedges.
  const inner = scalePolygon(wedgePoints, 0.9, c);
  return scalePolygon(inner, 0.96);
}
