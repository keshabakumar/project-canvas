export interface Point {
  x: number;
  y: number;
  pressure?: number;
}

export type AnnotationTool =
  | "select"
  | "marquee"
  | "circle-select"
  | "pan"
  | "pen"
  | "highlighter"
  | "eyedropper"
  | "line"
  | "arrow"
  | "cable"
  | "rect"
  | "round-rect"
  | "ellipse"
  | "diamond"
  | "text"
  | "sticky"
  | "eraser";

export interface AnnotationStroke {
  id: string;
  tool: Exclude<AnnotationTool, "eraser">;
  color: string;
  fill?: string;
  width: number;
  opacity: number;
  points: Point[];
  sharp?: boolean;
  text?: string;
  /** Optional quadratic Bézier control point for auto-corrected curved arrows. */
  control?: Point;
  /** Optional custom arrowhead wing length in px (set by auto-shape arrows). */
  headSize?: number;
  /** Optional corner radius for rect tool. */
  borderRadius?: number;
  /** Optional pen writing style ("ballpoint" | "calligraphy" | "fountain" | "pencil" | "marker" | "dashed"). */
  brushStyle?: string;
  /** Optional cable type when tool === "cable". */
  cableType?: string;
  /** Optional image data URL when placing an object/PNG on the overlay. */
  imageDataUrl?: string;
  /** Optional device/image label. */
  label?: string;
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
  if (stroke.tool === "text" || stroke.tool === "sticky") {
    const first = stroke.points[0]!;
    const w = stroke.tool === "sticky" ? 180 : Math.max(60, (stroke.text?.length ?? 4) * 10);
    const h = stroke.tool === "sticky" ? 110 : 32;
    return (
      point.x >= first.x - threshold &&
      point.x <= first.x + w + threshold &&
      point.y >= first.y - threshold &&
      point.y <= first.y + h + threshold
    );
  }
  if (stroke.imageDataUrl && stroke.points.length >= 2) {
    const a = stroke.points[0]!;
    const b = stroke.points[1]!;
    const minX = Math.min(a.x, b.x);
    const minY = Math.min(a.y, b.y);
    const maxX = Math.max(a.x, b.x);
    const maxY = Math.max(a.y, b.y);
    return (
      point.x >= minX - threshold &&
      point.x <= maxX + threshold &&
      point.y >= minY - threshold &&
      point.y <= maxY + threshold
    );
  }
  if (stroke.points.length === 1) {
    const first = stroke.points[0];
    return first ? distanceBetween(first, point) <= threshold : false;
  }

  if (stroke.tool === "arrow" && stroke.control && stroke.points.length >= 2) {
    const start = stroke.points[0]!;
    const end = stroke.points[stroke.points.length - 1]!;
    const ctrl = stroke.control;
    const samples = 14;
    let prev = start;
    for (let i = 1; i <= samples; i += 1) {
      const t = i / samples;
      const u = 1 - t;
      const curr: Point = {
        x: u * u * start.x + 2 * u * t * ctrl.x + t * t * end.x,
        y: u * u * start.y + 2 * u * t * ctrl.y + t * t * end.y,
      };
      if (pointToSegmentDistance(point, prev, curr) <= threshold) return true;
      prev = curr;
    }
    return false;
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

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Scales a CSS-pixel region rectangle by display scaleFactor and clamps it to
 * the captured image dimensions so Electron nativeImage.crop() never throws.
 */
export function clampScaledRect(
  rect: Rect,
  scaleFactor: number,
  maxWidth: number,
  maxHeight: number,
): Rect {
  const safeScale = scaleFactor > 0 ? scaleFactor : 1;
  const x = Math.max(0, Math.min(Math.floor(rect.x * safeScale), Math.max(0, maxWidth - 1)));
  const y = Math.max(0, Math.min(Math.floor(rect.y * safeScale), Math.max(0, maxHeight - 1)));
  const width = Math.max(1, Math.min(Math.round(rect.width * safeScale), maxWidth - x));
  const height = Math.max(1, Math.min(Math.round(rect.height * safeScale), maxHeight - y));
  return { x, y, width, height };
}

export {
  recognizeShapeFromStroke,
  shapeToPoints,
  type RecognizedShape,
} from "./shape-recognition";

export { getToolCursor } from "./cursors";
