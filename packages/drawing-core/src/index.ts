export interface Point {
  x: number;
  y: number;
  pressure?: number;
}

export type AnnotationTool = "pen" | "highlighter" | "arrow" | "rect" | "ellipse" | "eraser";

export interface AnnotationStroke {
  id: string;
  tool: Exclude<AnnotationTool, "eraser">;
  color: string;
  width: number;
  opacity: number;
  points: Point[];
}

export const ANNOTATION_COLORS = [
  "#ef4444", // red
  "#3b82f6", // blue
  "#22c55e", // green
  "#eab308", // yellow
  "#f8fafc", // chalk white
  "#111214", // ink black
] as const;

export const ANNOTATION_STROKE_WIDTHS = [2, 4, 6, 10] as const;

export function distanceBetween(a: Point, b: Point): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

export function pointToSegmentDistance(point: Point, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lengthSq = dx * dx + dy * dy;
  if (lengthSq === 0) return distanceBetween(point, a);
  const t = Math.max(0, Math.min(1, ((point.x - a.x) * dx + (point.y - a.y) * dy) / lengthSq));
  return distanceBetween(point, { x: a.x + t * dx, y: a.y + t * dy });
}

export function hitTestStroke(stroke: AnnotationStroke, point: Point, tolerance = 10): boolean {
  const threshold = Math.max(tolerance, stroke.width);
  if (stroke.points.length === 0) return false;
  if (stroke.points.length === 1) {
    const first = stroke.points[0];
    return first ? distanceBetween(first, point) <= threshold : false;
  }

  for (let i = 1; i < stroke.points.length; i += 1) {
    const prev = stroke.points[i - 1];
    const curr = stroke.points[i];
    if (prev && curr && pointToSegmentDistance(point, prev, curr) <= threshold) {
      return true;
    }
  }
  return false;
}

export function createStrokeId(): string {
  return `stroke-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}
