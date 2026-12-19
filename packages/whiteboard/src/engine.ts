export type CanvasTool =
  | "select"
  | "pan"
  | "pen"
  | "marker"
  | "line"
  | "arrow"
  | "rect"
  | "ellipse"
  | "sticky"
  | "text"
  | "eraser";

export type GridStyle = "dots" | "lines" | "none";

export interface CanvasPoint {
  x: number;
  y: number;
}

export interface CanvasElement {
  id: string;
  type: "pen" | "marker" | "line" | "arrow" | "rect" | "ellipse" | "sticky" | "text";
  x: number;
  y: number;
  width: number;
  height: number;
  stroke: string;
  fill: string;
  strokeWidth: number;
  opacity: number;
  points?: CanvasPoint[];
  text?: string;
}

export interface CanvasScene {
  elements: CanvasElement[];
  gridStyle?: GridStyle;
  zoom?: number;
  offsetX?: number;
  offsetY?: number;
}

export interface Bounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

export const STROKE_PALETTE = [
  "#f1f3f5",
  "#111827",
  "#3b82f6",
  "#22c55e",
  "#f59e0b",
  "#ef4444",
] as const;

export const FILL_PALETTE = [
  "transparent",
  "rgba(59, 130, 246, 0.16)",
  "rgba(34, 197, 94, 0.16)",
  "rgba(245, 158, 11, 0.2)",
  "rgba(239, 68, 68, 0.16)",
  "rgba(148, 163, 184, 0.18)",
] as const;

export const WIDTH_OPTIONS = [1.5, 2.5, 4, 6, 10] as const;

export function createElementId(): string {
  return `el-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function getElementBounds(el: CanvasElement): Bounds {
  if ((el.type === "pen" || el.type === "marker") && el.points && el.points.length > 0) {
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const p of el.points) {
      if (p.x < minX) minX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.x > maxX) maxX = p.x;
      if (p.y > maxY) maxY = p.y;
    }
    return {
      x: minX,
      y: minY,
      width: Math.max(4, maxX - minX),
      height: Math.max(4, maxY - minY),
    };
  }

  const x = el.width >= 0 ? el.x : el.x + el.width;
  const y = el.height >= 0 ? el.y : el.y + el.height;
  return {
    x,
    y,
    width: Math.max(4, Math.abs(el.width)),
    height: Math.max(4, Math.abs(el.height)),
  };
}

export function moveElement(el: CanvasElement, dx: number, dy: number): CanvasElement {
  if (el.points) {
    return {
      ...el,
      x: el.x + dx,
      y: el.y + dy,
      points: el.points.map((p) => ({ x: p.x + dx, y: p.y + dy })),
    };
  }
  return { ...el, x: el.x + dx, y: el.y + dy };
}

export function duplicateElement(el: CanvasElement, offset = 24): CanvasElement {
  const moved = moveElement(el, offset, offset);
  return {
    ...moved,
    id: createElementId(),
  };
}

function pointToSegmentDistance(pt: CanvasPoint, a: CanvasPoint, b: CanvasPoint): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(pt.x - a.x, pt.y - a.y);
  const t = Math.max(0, Math.min(1, ((pt.x - a.x) * dx + (pt.y - a.y) * dy) / lenSq));
  return Math.hypot(pt.x - (a.x + t * dx), pt.y - (a.y + t * dy));
}

export function hitTestElement(el: CanvasElement, pt: CanvasPoint, tolerance = 8): boolean {
  if ((el.type === "pen" || el.type === "marker") && el.points && el.points.length > 0) {
    const threshold = Math.max(tolerance, el.strokeWidth);
    if (el.points.length === 1) {
      const first = el.points[0]!;
      return Math.hypot(pt.x - first.x, pt.y - first.y) <= threshold;
    }
    for (let i = 1; i < el.points.length; i += 1) {
      const a = el.points[i - 1]!;
      const b = el.points[i]!;
      if (pointToSegmentDistance(pt, a, b) <= threshold) return true;
    }
    return false;
  }

  if (el.type === "line" || el.type === "arrow") {
    return (
      pointToSegmentDistance(
        pt,
        { x: el.x, y: el.y },
        { x: el.x + el.width, y: el.y + el.height },
      ) <= Math.max(tolerance, el.strokeWidth)
    );
  }

  const b = getElementBounds(el);
  return (
    pt.x >= b.x - tolerance &&
    pt.x <= b.x + b.width + tolerance &&
    pt.y >= b.y - tolerance &&
    pt.y <= b.y + b.height + tolerance
  );
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function exportSceneToSvg(
  elements: CanvasElement[],
  backgroundColor: string,
): string {
  if (elements.length === 0) {
    return `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600" viewBox="0 0 800 600"><rect width="800" height="600" fill="${escapeXml(backgroundColor)}" /></svg>`;
  }

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const el of elements) {
    const b = getElementBounds(el);
    minX = Math.min(minX, b.x);
    minY = Math.min(minY, b.y);
    maxX = Math.max(maxX, b.x + b.width);
    maxY = Math.max(maxY, b.y + b.height);
  }
  const pad = 40;
  const vx = Math.floor(minX - pad);
  const vy = Math.floor(minY - pad);
  const vw = Math.max(200, Math.ceil(maxX - minX + pad * 2));
  const vh = Math.max(200, Math.ceil(maxY - minY + pad * 2));

  const body = elements
    .map((el) => {
      if ((el.type === "pen" || el.type === "marker") && el.points && el.points.length > 0) {
        const d = el.points
          .map((p, idx) => `${idx === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
          .join(" ");
        return `<path d="${d}" fill="none" stroke="${escapeXml(el.stroke)}" stroke-width="${el.strokeWidth}" stroke-linecap="round" stroke-linejoin="round" opacity="${el.opacity}" />`;
      }
      if (el.type === "line" || el.type === "arrow") {
        const x2 = el.x + el.width;
        const y2 = el.y + el.height;
        let out = `<line x1="${el.x}" y1="${el.y}" x2="${x2}" y2="${y2}" stroke="${escapeXml(el.stroke)}" stroke-width="${el.strokeWidth}" stroke-linecap="round" opacity="${el.opacity}" />`;
        if (el.type === "arrow") {
          const angle = Math.atan2(y2 - el.y, x2 - el.x);
          const len = Math.max(10, el.strokeWidth * 4);
          const p1x = x2 - len * Math.cos(angle - Math.PI / 6);
          const p1y = y2 - len * Math.sin(angle - Math.PI / 6);
          const p2x = x2 - len * Math.cos(angle + Math.PI / 6);
          const p2y = y2 - len * Math.sin(angle + Math.PI / 6);
          out += `<path d="M ${p1x.toFixed(1)} ${p1y.toFixed(1)} L ${x2} ${y2} L ${p2x.toFixed(1)} ${p2y.toFixed(1)}" fill="none" stroke="${escapeXml(el.stroke)}" stroke-width="${el.strokeWidth}" stroke-linecap="round" stroke-linejoin="round" opacity="${el.opacity}" />`;
        }
        return out;
      }
      if (el.type === "rect" || el.type === "sticky") {
        const b = getElementBounds(el);
        const rx = el.type === "sticky" ? 6 : 8;
        const fill = el.type === "sticky" ? el.fill || "rgba(245, 158, 11, 0.22)" : el.fill;
        let out = `<rect x="${b.x}" y="${b.y}" width="${b.width}" height="${b.height}" rx="${rx}" fill="${escapeXml(fill)}" stroke="${escapeXml(el.stroke)}" stroke-width="${el.strokeWidth}" opacity="${el.opacity}" />`;
        if (el.type === "sticky" && el.text) {
          out += `<text x="${b.x + 12}" y="${b.y + 24}" font-size="14" font-family="sans-serif" fill="${escapeXml(el.stroke)}">${escapeXml(el.text)}</text>`;
        }
        return out;
      }
      if (el.type === "ellipse") {
        const b = getElementBounds(el);
        return `<ellipse cx="${b.x + b.width / 2}" cy="${b.y + b.height / 2}" rx="${b.width / 2}" ry="${b.height / 2}" fill="${escapeXml(el.fill)}" stroke="${escapeXml(el.stroke)}" stroke-width="${el.strokeWidth}" opacity="${el.opacity}" />`;
      }
      if (el.type === "text" && el.text) {
        return `<text x="${el.x}" y="${el.y + 18}" font-size="18" font-family="sans-serif" fill="${escapeXml(el.stroke)}" opacity="${el.opacity}">${escapeXml(el.text)}</text>`;
      }
      return "";
    })
    .join("\n  ");

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${vw}" height="${vh}" viewBox="${vx} ${vy} ${vw} ${vh}">`,
    `  <rect x="${vx}" y="${vy}" width="${vw}" height="${vh}" fill="${escapeXml(backgroundColor)}" />`,
    `  ${body}`,
    `</svg>`,
  ].join("\n");
}
