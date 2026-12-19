import type { Point } from "./index";

function distanceBetween(a: Point, b: Point): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

function pointToSegmentDistance(point: Point, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lengthSq = dx * dx + dy * dy;
  if (lengthSq === 0) return distanceBetween(point, a);
  const t = Math.max(0, Math.min(1, ((point.x - a.x) * dx + (point.y - a.y) * dy) / lengthSq));
  return distanceBetween(point, { x: a.x + t * dx, y: a.y + t * dy });
}

export type RecognizedShape =
  | { kind: "line"; start: Point; end: Point }
  | { kind: "circle" | "ellipse"; cx: number; cy: number; rx: number; ry: number }
  | { kind: "rect"; x: number; y: number; width: number; height: number }
  | { kind: "triangle" | "diamond" | "polygon"; points: Point[] };

function rdpSimplify(points: readonly Point[], epsilon: number): Point[] {
  if (points.length <= 2) return [...points];
  const first = points[0]!;
  const last = points[points.length - 1]!;
  let maxDist = -1;
  let index = 0;

  for (let i = 1; i < points.length - 1; i += 1) {
    const d = pointToSegmentDistance(points[i]!, first, last);
    if (d > maxDist) {
      maxDist = d;
      index = i;
    }
  }

  if (maxDist > epsilon) {
    const left = rdpSimplify(points.slice(0, index + 1), epsilon);
    const right = rdpSimplify(points.slice(index), epsilon);
    return [...left.slice(0, -1), ...right];
  }
  return [first, last];
}

function interiorAngleDeg(prev: Point, curr: Point, next: Point): number {
  const v1x = prev.x - curr.x;
  const v1y = prev.y - curr.y;
  const v2x = next.x - curr.x;
  const v2y = next.y - curr.y;
  const m1 = Math.hypot(v1x, v1y);
  const m2 = Math.hypot(v2x, v2y);
  if (m1 === 0 || m2 === 0) return 180;
  const cos = Math.max(-1, Math.min(1, (v1x * v2x + v1y * v2y) / (m1 * m2)));
  return (Math.acos(cos) * 180) / Math.PI;
}

function extractClosedCorners(points: readonly Point[], maxDim: number): Point[] {
  const simplified = rdpSimplify(points, maxDim * 0.065);
  // Drop closing duplicate near start
  const loop = simplified.length > 2 ? [...simplified] : [...points];
  if (loop.length > 2 && distanceBetween(loop[0]!, loop[loop.length - 1]!) < maxDim * 0.2) {
    loop.pop();
  }

  // Merge adjacent vertices that are very close together
  const merged: Point[] = [];
  for (const pt of loop) {
    const prev = merged[merged.length - 1];
    if (!prev || distanceBetween(prev, pt) >= maxDim * 0.14) {
      merged.push(pt);
    }
  }
  if (merged.length > 2 && distanceBetween(merged[0]!, merged[merged.length - 1]!) < maxDim * 0.14) {
    merged.pop();
  }

  // Prune nearly collinear points (interior angle > 148 degrees)
  let corners = [...merged];
  let changed = true;
  while (changed && corners.length > 3) {
    changed = false;
    const next: Point[] = [];
    for (let i = 0; i < corners.length; i += 1) {
      const prev = corners[(i - 1 + corners.length) % corners.length]!;
      const curr = corners[i]!;
      const nxt = corners[(i + 1) % corners.length]!;
      if (interiorAngleDeg(prev, curr, nxt) > 148) {
        changed = true;
      } else {
        next.push(curr);
      }
    }
    corners = next;
  }

  return corners;
}

export function recognizeShapeFromStroke(points: readonly Point[]): RecognizedShape | null {
  if (points.length < 5) return null;

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let pathLength = 0;

  for (let i = 0; i < points.length; i += 1) {
    const p = points[i]!;
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
    if (i > 0) {
      pathLength += distanceBetween(points[i - 1]!, p);
    }
  }

  const w = maxX - minX;
  const h = maxY - minY;
  const maxDim = Math.max(w, h);
  if (maxDim < 28 || pathLength < 28) return null;

  const first = points[0]!;
  const last = points[points.length - 1]!;
  const directDist = distanceBetween(first, last);

  // 1) Straight line (open stroke with minimal deviation)
  if (directDist >= maxDim * 0.75 && directDist / pathLength >= 0.88) {
    let maxDev = 0;
    for (const p of points) {
      const dev = pointToSegmentDistance(p, first, last);
      if (dev > maxDev) maxDev = dev;
    }
    if (maxDev <= maxDim * 0.1) {
      return { kind: "line", start: { x: first.x, y: first.y }, end: { x: last.x, y: last.y } };
    }
  }

  // 2) Must be a reasonably closed loop for closed shapes
  const isClosed = directDist <= Math.max(36, maxDim * 0.42) && pathLength >= maxDim * 1.6;
  if (!isClosed) return null;

  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  const rx = Math.max(8, w / 2);
  const ry = Math.max(8, h / 2);

  // Compute normalized radial fit for circle/ellipse
  const radii = points.map((p) => Math.hypot((p.x - cx) / rx, (p.y - cy) / ry));
  const meanR = radii.reduce((sum, r) => sum + r, 0) / radii.length;
  const variance = radii.reduce((sum, r) => sum + (r - meanR) * (r - meanR), 0) / radii.length;
  const cv = meanR > 0 ? Math.sqrt(variance) / meanR : 1;

  // Check if clearly smooth round circle/ellipse FIRST (avoids misclassifying wobbly circles as polygons)
  const corners = extractClosedCorners(points, maxDim);

  // 3) Triangle (3 clear corners)
  if (corners.length === 3) {
    return {
      kind: "triangle",
      points: corners.map((c) => ({ x: c.x, y: c.y })),
    };
  }

  // 4) Quadrilateral: distinguish Diamond vs axis-aligned Rectangle
  if (corners.length === 4) {
    const boxCorners: Point[] = [
      { x: minX, y: minY },
      { x: maxX, y: minY },
      { x: maxX, y: maxY },
      { x: minX, y: maxY },
    ];
    const diamondMids: Point[] = [
      { x: cx, y: minY },
      { x: maxX, y: cy },
      { x: cx, y: maxY },
      { x: minX, y: cy },
    ];

    const nearestSum = (targets: Point[]) =>
      corners.reduce(
        (sum, c) => sum + Math.min(...targets.map((t) => distanceBetween(c, t))),
        0,
      );

    const boxDist = nearestSum(boxCorners);
    const diamondDist = nearestSum(diamondMids);

    // If roundness is actually very smooth, prefer circle/ellipse over accidental 4-point RDP
    if (cv < 0.095 && Math.min(boxDist, diamondDist) > maxDim * 0.28) {
      return makeEllipseOrCircle(cx, cy, rx, ry, w, h);
    }

    if (diamondDist < boxDist * 0.82) {
      return {
        kind: "diamond",
        points: diamondMids,
      };
    }

    // Snap nearly square rectangles to clean rectangles (or exact bounds)
    return { kind: "rect", x: minX, y: minY, width: w, height: h };
  }

  // 5) Circle / Ellipse (smooth closed loop)
  if (cv <= 0.22 && meanR >= 0.6 && meanR <= 1.3) {
    return makeEllipseOrCircle(cx, cy, rx, ry, w, h);
  }

  // 6) Clean pentagon / hexagon
  if (corners.length === 5 || corners.length === 6) {
    return {
      kind: "polygon",
      points: corners.map((c) => ({ x: c.x, y: c.y })),
    };
  }

  return null;
}

function makeEllipseOrCircle(
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  w: number,
  h: number,
): RecognizedShape {
  const aspect = Math.min(w, h) / Math.max(w, h);
  if (aspect >= 0.78) {
    const r = (rx + ry) / 2;
    return { kind: "circle", cx, cy, rx: r, ry: r };
  }
  return { kind: "ellipse", cx, cy, rx, ry };
}

/**
 * Converts a RecognizedShape into crisp sampled Point[] for overlay canvas strokes.
 */
export function shapeToPoints(shape: RecognizedShape, ellipseSegments = 48): Point[] {
  if (shape.kind === "line") {
    return [shape.start, shape.end];
  }
  if (shape.kind === "rect") {
    const x2 = shape.x + shape.width;
    const y2 = shape.y + shape.height;
    return [
      { x: shape.x, y: shape.y },
      { x: x2, y: shape.y },
      { x: x2, y: y2 },
      { x: shape.x, y: y2 },
      { x: shape.x, y: shape.y },
    ];
  }
  if (shape.kind === "triangle" || shape.kind === "diamond" || shape.kind === "polygon") {
    const first = shape.points[0];
    return first ? [...shape.points, { x: first.x, y: first.y }] : [];
  }
  if (shape.kind === "circle" || shape.kind === "ellipse") {
    const pts: Point[] = [];
    for (let i = 0; i <= ellipseSegments; i += 1) {
      const theta = (i / ellipseSegments) * Math.PI * 2;
      pts.push({
        x: shape.cx + shape.rx * Math.cos(theta),
        y: shape.cy + shape.ry * Math.sin(theta),
      });
    }
    return pts;
  }
  return [];
}
