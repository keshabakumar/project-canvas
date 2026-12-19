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
  | { kind: "arrow"; start: Point; end: Point; control?: Point; headSize: number }
  | { kind: "circle" | "ellipse"; cx: number; cy: number; rx: number; ry: number }
  | { kind: "rect"; x: number; y: number; width: number; height: number }
  | { kind: "triangle" | "diamond" | "polygon"; points: Point[] };

function signedPointToLineDistance(point: Point, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy);
  if (len === 0) return 0;
  return ((point.x - a.x) * dy - (point.y - a.y) * dx) / len;
}

function unitVector(from: Point, to: Point): { x: number; y: number; len: number } {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const len = Math.hypot(dx, dy);
  if (len < 1e-6) return { x: 0, y: 0, len: 0 };
  return { x: dx / len, y: dy / len, len };
}

function evalQuadratic(p0: Point, ctrl: Point, p2: Point, t: number): Point {
  const u = 1 - t;
  return {
    x: u * u * p0.x + 2 * u * t * ctrl.x + t * t * p2.x,
    y: u * u * p0.y + 2 * u * t * ctrl.y + t * t * p2.y,
  };
}

/**
 * Fits a single quadratic Bézier control point to shaft points given fixed endpoints.
 */
function fitQuadraticControl(shaft: readonly Point[], start: Point, end: Point): Point {
  const cum: number[] = [0];
  let total = 0;
  for (let i = 1; i < shaft.length; i += 1) {
    total += distanceBetween(shaft[i - 1]!, shaft[i]!);
    cum.push(total);
  }
  if (total < 1e-6 || shaft.length < 3) {
    return { x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 };
  }

  let numX = 0;
  let numY = 0;
  let den = 0;
  for (let i = 1; i < shaft.length - 1; i += 1) {
    const t = cum[i]! / total;
    const u = 1 - t;
    const w = 2 * u * t;
    if (w < 1e-4) continue;
    const p = shaft[i]!;
    const rx = p.x - u * u * start.x - t * t * end.x;
    const ry = p.y - u * u * start.y - t * t * end.y;
    numX += w * rx;
    numY += w * ry;
    den += w * w;
  }

  if (den < 1e-6) {
    return { x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 };
  }
  return { x: numX / den, y: numY / den };
}

/**
 * Detects a single-stroke straight or curved arrow.
 * Supports both:
 *  - Hook style: shaft -> tip -> single wing back
 *  - Backtrack / V-Z style: shaft -> wing1 back -> tip -> wing2 back
 *    (or shaft -> tip -> wing1 -> tip -> wing2)
 */
function recognizeArrow(points: readonly Point[], maxDim: number, pathLength: number): RecognizedShape | null {
  if (points.length < 6 || maxDim < 36 || pathLength < 40) return null;

  const start = points[0]!;
  const end = points[points.length - 1]!;
  const directDist = distanceBetween(start, end);

  // Reject closed loops (circles, triangles, rectangles, diamonds)
  if (directDist <= Math.max(36, maxDim * 0.42) && pathLength >= maxDim * 1.6) {
    return null;
  }
  if (directDist < maxDim * 0.4) return null;

  // Build cumulative arc length table
  const cumLen: number[] = [0];
  for (let i = 1; i < points.length; i += 1) {
    cumLen.push(cumLen[i - 1]! + distanceBetween(points[i - 1]!, points[i]!));
  }
  const totalLen = cumLen[cumLen.length - 1]!;
  if (totalLen < 40) return null;

  // Helper to get point at a target arc length offset from index i
  const pointAtOffset = (idx: number, delta: number): Point => {
    const target = Math.max(0, Math.min(totalLen, cumLen[idx]! + delta));
    if (delta < 0) {
      let j = idx;
      while (j > 0 && cumLen[j]! > target) j -= 1;
      return points[j]!;
    }
    let j = idx;
    while (j < points.length - 1 && cumLen[j]! < target) j += 1;
    return points[j]!;
  };

  // Find the farthest point from start in the second half — this is the arrow tip apex
  let tipIdx = Math.floor(points.length / 2);
  let maxDistFromStart = -1;
  for (let i = 0; i < points.length; i += 1) {
    if (cumLen[i]! < totalLen * 0.4) continue;
    const d = distanceBetween(start, points[i]!);
    if (d >= maxDistFromStart - 1.5) {
      maxDistFromStart = d;
      tipIdx = i;
    }
  }
  const tip = points[tipIdx]!;
  const chordLen = distanceBetween(start, tip);
  if (chordLen < 30) return null;

  // Find the earliest sharp backward reversal entering the arrowhead region.
  // This cleanly separates the shaft from either a 1-wing hook or a 2-wing backtrack.
  const tangentWin = Math.max(8, Math.min(26, totalLen * 0.08));
  let shaftEndIdx = -1;

  for (let i = 2; i < points.length - 2; i += 1) {
    const s = cumLen[i]!;
    // Arrowhead must start in the final ~55% of the stroke
    if (s < totalLen * 0.45) continue;
    if (s > totalLen - 6) break;

    const prevPt = pointAtOffset(i, -tangentWin);
    const nextPt = pointAtOffset(i, tangentWin);
    const vIn = unitVector(prevPt, points[i]!);
    const vOut = unitVector(points[i]!, nextPt);
    if (vIn.len < 4 || vOut.len < 4) continue;

    const dot = vIn.x * vOut.x + vIn.y * vOut.y;
    // Sharp reversal (> ~96 degrees bend backwards)
    if (dot < -0.12) {
      // Verify the entire remaining tail stays compact around the tip (arrowhead wings)
      const tailPoints = points.slice(i);
      let tailLen = 0;
      let maxTailFromTip = 0;
      for (let k = 0; k < tailPoints.length; k += 1) {
        if (k > 0) tailLen += distanceBetween(tailPoints[k - 1]!, tailPoints[k]!);
        const dTip = distanceBetween(tip, tailPoints[k]!);
        if (dTip > maxTailFromTip) maxTailFromTip = dTip;
      }

      const shaftLen = cumLen[i]!;
      const validHeadSize =
        tailLen >= Math.max(10, shaftLen * 0.06) &&
        maxTailFromTip >= Math.max(8, Math.min(18, shaftLen * 0.05)) &&
        maxTailFromTip <= Math.max(48, shaftLen * 0.48) &&
        tailLen <= Math.max(96, shaftLen * 0.95);

      if (validHeadSize) {
        shaftEndIdx = i;
        break;
      }
    }
  }

  // Fallback for very crisp 1-wing hooks where the reversal sits directly at tipIdx
  if (shaftEndIdx === -1 && tipIdx < points.length - 1) {
    const shaftLen = cumLen[tipIdx]!;
    const tailLen = totalLen - shaftLen;
    const prevPt = pointAtOffset(tipIdx, -tangentWin);
    const vIn = unitVector(prevPt, tip);
    const vTail = unitVector(tip, end);
    const dot = vIn.x * vTail.x + vIn.y * vTail.y;
    if (
      dot < -0.25 &&
      tailLen >= Math.max(10, shaftLen * 0.06) &&
      tailLen <= Math.max(54, shaftLen * 0.48) &&
      vTail.len >= 8
    ) {
      shaftEndIdx = tipIdx;
    }
  }

  if (shaftEndIdx === -1) return null;

  // Reject if the reversal happened way too far from the tip (not an arrowhead)
  if (distanceBetween(points[shaftEndIdx]!, tip) > Math.max(44, chordLen * 0.36)) {
    return null;
  }

  // Reconstruct clean shaft points from start to the point where arrowhead begins
  const shaftPoints = points.slice(0, shaftEndIdx + 1);
  if (shaftPoints.length < 3) return null;

  // Determine proportional arrowhead wing size from the drawn tail
  let maxWingDist = 0;
  for (let i = shaftEndIdx; i < points.length; i += 1) {
    const d = distanceBetween(tip, points[i]!);
    if (d > maxWingDist) maxWingDist = d;
  }
  const headSize = Math.max(12, Math.min(34, Math.min(maxWingDist, chordLen * 0.28)));

  // Check shaft curvature: straight arrow vs smooth curved (quadratic Bézier) arrow
  let maxAbsDev = 0;
  let posCount = 0;
  let negCount = 0;
  for (const p of shaftPoints) {
    const sd = signedPointToLineDistance(p, start, tip);
    const ad = Math.abs(sd);
    if (ad > maxAbsDev) maxAbsDev = ad;
    if (ad > Math.max(5, chordLen * 0.03)) {
      if (sd > 0) posCount += 1;
      else negCount += 1;
    }
  }

  const isSingleSidedArc =
    Math.min(posCount, negCount) === 0 ||
    Math.min(posCount, negCount) / Math.max(1, posCount + negCount) <= 0.15;

  // Clearly curved smooth arch -> curved arrow
  if (maxAbsDev >= Math.max(10, chordLen * 0.06) && isSingleSidedArc) {
    const ctrl = fitQuadraticControl(shaftPoints, start, tip);
    const shaftLen = cumLen[shaftEndIdx]!;
    let sumSq = 0;
    let sAcc = 0;
    for (let i = 0; i < shaftPoints.length; i += 1) {
      if (i > 0) sAcc += distanceBetween(shaftPoints[i - 1]!, shaftPoints[i]!);
      const t = shaftLen > 0 ? sAcc / shaftLen : 0;
      const fitted = evalQuadratic(start, ctrl, tip, t);
      const err = distanceBetween(shaftPoints[i]!, fitted);
      sumSq += err * err;
    }
    const rmsError = Math.sqrt(sumSq / shaftPoints.length);
    if (rmsError <= Math.max(12, maxAbsDev * 0.48)) {
      return { kind: "arrow", start: { x: start.x, y: start.y }, end: { x: tip.x, y: tip.y }, control: ctrl, headSize };
    }
  }

  // Straight (or nearly straight) arrow
  if (maxAbsDev <= Math.max(14, chordLen * 0.13)) {
    return { kind: "arrow", start: { x: start.x, y: start.y }, end: { x: tip.x, y: tip.y }, headSize };
  }

  return null;
}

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

  // 1.5) Straight or curved single-stroke arrow (hook or V/Z backtrack arrowhead)
  const arrow = recognizeArrow(points, maxDim, pathLength);
  if (arrow) return arrow;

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
  if (shape.kind === "line" || shape.kind === "arrow") {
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
