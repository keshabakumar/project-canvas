import {
  DEFAULT_TEXT_FONT_SIZE,
  TEXT_PADDING_X,
  TEXT_PADDING_Y,
  getTextFontFamily,
  textLineHeight,
  type TextFontStyle,
} from "./text-layout";

export type BrushStyle =
  | "ballpoint"
  | "calligraphy"
  | "fountain"
  | "pencil"
  | "marker"
  | "dashed";

export interface BrushStyleDef {
  id: BrushStyle;
  label: string;
  description: string;
}

export const BRUSH_STYLES: BrushStyleDef[] = [
  { id: "ballpoint", label: "Classic", description: "Smooth uniform round pen" },
  { id: "calligraphy", label: "Calligraphy", description: "Angled flat chisel nib" },
  { id: "fountain", label: "Fountain", description: "Tapered variable ink width" },
  { id: "pencil", label: "Pencil", description: "Soft graphite sketch stroke" },
  { id: "marker", label: "Brush", description: "Wide soft translucent marker" },
  { id: "dashed", label: "Dashed", description: "Dashed annotation ink" },
];

/**
 * Computes two opposite-phase intersecting sinusoidal waves along the axis from
 * (x1, y1) to (x2, y2) for crisp wireless RF signal links.
 */
export function sampleDualSineWaves(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  amplitude = 8,
  cycles = 3,
  samples = 48,
): { waveA: CanvasPoint[]; waveB: CanvasPoint[] } {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  if (len < 1e-3) {
    return { waveA: [{ x: x1, y: y1 }], waveB: [{ x: x1, y: y1 }] };
  }
  const nx = -dy / len;
  const ny = dx / len;
  const safeCycles = Math.max(1.5, Math.min(8, cycles));
  const safeAmp = Math.max(3, Math.min(amplitude, len * 0.14));
  const waveA: CanvasPoint[] = [];
  const waveB: CanvasPoint[] = [];

  for (let i = 0; i <= samples; i += 1) {
    const t = i / samples;
    const bx = x1 + dx * t;
    const by = y1 + dy * t;
    // Slight taper at the very ends so both waves meet cleanly at device edges
    const env = Math.sin(t * Math.PI);
    const offset = Math.sin(t * safeCycles * Math.PI * 2) * safeAmp * (0.2 + 0.8 * Math.min(1, env * 2.5));
    waveA.push({ x: bx + nx * offset, y: by + ny * offset });
    waveB.push({ x: bx - nx * offset, y: by - ny * offset });
  }
  return { waveA, waveB };
}

export type CanvasTool =
  | "select"
  | "marquee"
  | "circle-select"
  | "pan"
  | "zoom"
  | "eyedropper"
  | "pen"
  | "marker"
  | "eraser"
  | "line"
  | "arrow"
  | "cable"
  | "rect"
  | "round-rect"
  | "ellipse"
  | "diamond"
  | "sticky"
  | "text"
  | "image";

export type GridStyle = "dots" | "lines" | "none" | "ruled" | "ruler";

export type ResizeHandle = "nw" | "n" | "ne" | "e" | "se" | "s" | "sw" | "w";

export interface CanvasPoint {
  x: number;
  y: number;
}

export type CableType =
  | "straight"
  | "crossover"
  | "fiber"
  | "serial"
  | "console"
  | "coaxial"
  | "wireless"
  | "vpn-tunnel";

export interface CableDef {
  id: CableType;
  label: string;
  shortLabel: string;
  colorLight: string;
  colorDark: string;
  width: number;
  dash: number[];
  style: "solid" | "dashed" | "serial" | "wireless";
  defaultSrcPort: string;
  defaultDstPort: string;
}

export const CABLE_DEFS: CableDef[] = [
  {
    id: "straight",
    label: "Copper Straight-Through",
    shortLabel: "Straight",
    colorLight: "#334155",
    colorDark: "#e2e8f0",
    width: 2.2,
    dash: [],
    style: "solid",
    defaultSrcPort: "Gi0/0",
    defaultDstPort: "Fa0/1",
  },
  {
    id: "crossover",
    label: "Copper Cross-Over",
    shortLabel: "Cross-Over",
    colorLight: "#475569",
    colorDark: "#cbd5e1",
    width: 2.2,
    dash: [7, 5],
    style: "dashed",
    defaultSrcPort: "Gi0/0",
    defaultDstPort: "Gi0/0",
  },
  {
    id: "fiber",
    label: "Fiber Optic",
    shortLabel: "Fiber",
    colorLight: "#ea580c",
    colorDark: "#fb923c",
    width: 2.8,
    dash: [],
    style: "solid",
    defaultSrcPort: "Te0/1",
    defaultDstPort: "Te0/1",
  },
  {
    id: "serial",
    label: "Serial DCE / DTE",
    shortLabel: "Serial",
    colorLight: "#dc2626",
    colorDark: "#f87171",
    width: 2.4,
    dash: [],
    style: "serial",
    defaultSrcPort: "Se0/0/0",
    defaultDstPort: "Se0/0/0",
  },
  {
    id: "console",
    label: "Console (Rollover)",
    shortLabel: "Console",
    colorLight: "#0284c7",
    colorDark: "#38bdf8",
    width: 2.1,
    dash: [],
    style: "solid",
    defaultSrcPort: "Con0",
    defaultDstPort: "RS-232",
  },
  {
    id: "coaxial",
    label: "Coaxial",
    shortLabel: "Coaxial",
    colorLight: "#4f46e5",
    colorDark: "#818cf8",
    width: 3,
    dash: [],
    style: "solid",
    defaultSrcPort: "Coax0/0",
    defaultDstPort: "Coax0/0",
  },
  {
    id: "wireless",
    label: "Wireless (Wi-Fi)",
    shortLabel: "Wireless",
    colorLight: "#0d9488",
    colorDark: "#2dd4bf",
    width: 2.2,
    dash: [4, 5],
    style: "wireless",
    defaultSrcPort: "WLAN0",
    defaultDstPort: "Wi-Fi",
  },
  {
    id: "vpn-tunnel",
    label: "VPN / Encrypted Tunnel",
    shortLabel: "VPN Tunnel",
    colorLight: "#7c3aed",
    colorDark: "#c084fc",
    width: 2.4,
    dash: [10, 5],
    style: "dashed",
    defaultSrcPort: "Tun0",
    defaultDstPort: "Tun0",
  },
];

export function getCableDef(cableType: CableType | undefined): CableDef {
  return CABLE_DEFS.find((d) => d.id === cableType) ?? CABLE_DEFS[0]!;
}

export interface CanvasElement {
  id: string;
  name?: string;
  type:
    | "pen"
    | "marker"
    | "line"
    | "arrow"
    | "cable"
    | "rect"
    | "round-rect"
    | "ellipse"
    | "diamond"
    | "sticky"
    | "text"
    | "image";
  x: number;
  y: number;
  width: number;
  height: number;
  stroke: string;
  fill: string;
  strokeWidth: number;
  opacity: number;
  visible?: boolean;
  locked?: boolean;
  rotation?: number; // degrees around element center
  flipX?: boolean; // mirror horizontally around element center
  flipY?: boolean; // mirror vertically around element center
  borderRadius?: number; // corner radius for rect elements
  /** Optional quadratic Bézier control point offset relative to (x, y) for curved arrows. */
  controlOffset?: CanvasPoint;
  /** Optional custom arrowhead wing size in px (auto-corrected arrows). */
  headSize?: number;
  points?: CanvasPoint[];
  sharp?: boolean;
  text?: string;
  /** Text tool font size in world pixels; defaults to 18 for older scenes. */
  fontSize?: number;
  /** Text font style preset. */
  fontFamily?: TextFontStyle;
  /** Bold weight toggle for text elements. */
  fontBold?: boolean;
  /** Italic toggle for text elements. */
  fontItalic?: boolean;
  /** Writing brush style for pen/freehand elements. */
  brushStyle?: BrushStyle;
  imageDataUrl?: string;
  /** When true, displays `name` directly beneath the device image on the canvas. */
  showLabel?: boolean;
  /** Cable / wireless link metadata (when type === "cable"). */
  cableType?: CableType;
  srcInterface?: string;
  dstInterface?: string;
  srcDeviceId?: string;
  dstDeviceId?: string;
}

export interface CanvasScene {
  elements: CanvasElement[];
  gridStyle?: GridStyle;
  boardColor?: string;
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

export const BOARD_COLOR_PRESETS = [
  { value: "transparent", label: "Transparent" },
  { value: "#101114", label: "Graphite" },
  { value: "#1e293b", label: "Slate" },
  { value: "#1b3a2d", label: "Chalkboard" },
  { value: "#0f2942", label: "Blueprint" },
  { value: "#f7f8fa", label: "White" },
  { value: "#fbf6e9", label: "Cream" },
  { value: "#e2e8f0", label: "Cool Gray" },
] as const;

export const STROKE_PALETTE = [
  "transparent",
  "#f1f3f5",
  "#111827",
  "#3b82f6",
  "#22c55e",
  "#f59e0b",
  "#ef4444",
] as const;

export function isDarkHexColor(color: string): boolean {
  const match = /^#([0-9a-f]{6})$/i.exec(color.trim());
  if (!match) return true;
  const hex = match[1]!;
  const r = parseInt(hex.slice(0, 2), 16);
  const g = parseInt(hex.slice(2, 4), 16);
  const b = parseInt(hex.slice(4, 6), 16);
  return 0.299 * r + 0.587 * g + 0.114 * b < 140;
}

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

export function defaultLayerLabel(
  type: CanvasElement["type"],
  index: number,
): string {
  const labels: Record<CanvasElement["type"], string> = {
    pen: "Brush stroke",
    marker: "Marker",
    line: "Line",
    arrow: "Arrow",
    cable: "Cable",
    rect: "Rectangle",
    "round-rect": "Rounded rect",
    ellipse: "Ellipse",
    diamond: "Diamond",
    sticky: "Sticky note",
    text: "Text layer",
    image: "Image layer",
  };
  return `${labels[type]} ${index}`;
}

/**
 * Generates the next serial-numbered label for a placed device, e.g. "Router 1", "Router 2".
 */
export function nextDeviceLabel(
  elements: CanvasElement[],
  baseName: string,
): string {
  const clean = baseName.trim() || "Device";
  const escaped = clean.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const re = new RegExp(`^${escaped}\\s+(\\d+)$`, "i");
  let maxNum = 0;
  let exactMatch = false;
  for (const el of elements) {
    if (!el.name) continue;
    const trimmed = el.name.trim();
    if (trimmed.toLowerCase() === clean.toLowerCase()) {
      exactMatch = true;
      continue;
    }
    const m = re.exec(trimmed);
    if (m) {
      const n = Number(m[1]);
      if (Number.isFinite(n) && n > maxNum) maxNum = n;
    }
  }
  if (maxNum === 0 && !exactMatch) return `${clean} 1`;
  return `${clean} ${Math.max(1, maxNum) + 1}`;
}

function portPrefixFor(
  deviceName: string | undefined,
  cableType: CableType,
  isDst: boolean,
): { prefix: string; startIndex: number } {
  if (cableType === "wireless")
    return isDst
      ? { prefix: "Wi-Fi ", startIndex: 1 }
      : { prefix: "WLAN", startIndex: 0 };
  if (cableType === "console")
    return isDst
      ? { prefix: "RS-232/", startIndex: 0 }
      : { prefix: "Con", startIndex: 0 };
  if (cableType === "serial") return { prefix: "Se0/0/", startIndex: 0 };
  if (cableType === "fiber") return { prefix: "Te0/", startIndex: 1 };
  if (cableType === "coaxial") return { prefix: "Coax0/", startIndex: 0 };
  if (cableType === "vpn-tunnel") return { prefix: "Tun", startIndex: 0 };
  const lower = (deviceName ?? "").toLowerCase();
  if (/switch|wlc|load\s*bal/.test(lower))
    return { prefix: "Fa0/", startIndex: 1 };
  if (/pc|laptop|server|phone|printer|mobile|database/.test(lower))
    return { prefix: "Eth", startIndex: 0 };
  return { prefix: "Gi0/", startIndex: 0 };
}

/**
 * Picks the next unused interface name for a device endpoint on a cable.
 */
export function nextInterfaceLabel(
  elements: CanvasElement[],
  deviceId: string | undefined,
  deviceName: string | undefined,
  cableType: CableType,
  isDst = false,
): string {
  const { prefix, startIndex } = portPrefixFor(deviceName, cableType, isDst);
  const used = new Set<string>();
  if (deviceId) {
    for (const el of elements) {
      if (el.type !== "cable") continue;
      if (el.srcDeviceId === deviceId && el.srcInterface)
        used.add(el.srcInterface.toLowerCase());
      if (el.dstDeviceId === deviceId && el.dstInterface)
        used.add(el.dstInterface.toLowerCase());
    }
  }
  for (let i = startIndex; i < startIndex + 64; i += 1) {
    const candidate = `${prefix}${i}`;
    if (!used.has(candidate.toLowerCase())) return candidate;
  }
  return `${prefix}${startIndex}`;
}

/**
 * Keeps cable endpoints glued to the edges of any connected devices after moves,
 * resizes, rotations, or when older center-attached cables are loaded.
 */
export function syncConnectedCables(
  elements: CanvasElement[],
): CanvasElement[] {
  const byId = new Map<string, CanvasElement>();
  for (const el of elements) byId.set(el.id, el);
  let changed = false;
  const next = elements.map((el) => {
    if (el.type !== "cable" || (!el.srcDeviceId && !el.dstDeviceId)) return el;
    const src = el.srcDeviceId ? byId.get(el.srcDeviceId) : undefined;
    const dst = el.dstDeviceId ? byId.get(el.dstDeviceId) : undefined;
    if (!src && !dst) return el;

    const rawStart: CanvasPoint = { x: el.x, y: el.y };
    const rawEnd: CanvasPoint = { x: el.x + el.width, y: el.y + el.height };
    let x1 = rawStart.x;
    let y1 = rawStart.y;
    let x2 = rawEnd.x;
    let y2 = rawEnd.y;

    if (src && dst) {
      const start = getElementEdgePoint(src, getElementCenter(dst));
      const end = getElementEdgePoint(dst, getElementCenter(src));
      x1 = start.x;
      y1 = start.y;
      x2 = end.x;
      y2 = end.y;
    } else if (src) {
      const end = getElementEdgePoint(src, rawEnd);
      x1 = end.x;
      y1 = end.y;
    } else if (dst) {
      const end = getElementEdgePoint(dst, rawStart);
      x2 = end.x;
      y2 = end.y;
    }

    if (
      Math.abs(x1 - el.x) < 0.01 &&
      Math.abs(y1 - el.y) < 0.01 &&
      Math.abs(x2 - x1 - el.width) < 0.01 &&
      Math.abs(y2 - y1 - el.height) < 0.01
    ) {
      return el;
    }
    changed = true;
    return { ...el, x: x1, y: y1, width: x2 - x1, height: y2 - y1 };
  });
  return changed ? next : elements;
}

export function getElementBounds(el: CanvasElement): Bounds {
  if (
    (el.type === "pen" || el.type === "marker") &&
    el.points &&
    el.points.length > 0
  ) {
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

  if (el.type === "line" || el.type === "arrow" || el.type === "cable") {
    const x1 = el.x;
    const y1 = el.y;
    const x2 = el.x + el.width;
    const y2 = el.y + el.height;
    let minX = Math.min(x1, x2);
    let maxX = Math.max(x1, x2);
    let minY = Math.min(y1, y2);
    let maxY = Math.max(y1, y2);
    if (el.type === "arrow" && el.controlOffset) {
      const cx = el.x + el.controlOffset.x;
      const cy = el.y + el.controlOffset.y;
      for (let i = 1; i < 8; i += 1) {
        const t = i / 8;
        const u = 1 - t;
        const bx = u * u * x1 + 2 * u * t * cx + t * t * x2;
        const by = u * u * y1 + 2 * u * t * cy + t * t * y2;
        if (bx < minX) minX = bx;
        if (bx > maxX) maxX = bx;
        if (by < minY) minY = by;
        if (by > maxY) maxY = by;
      }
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

export function getHandlePositions(
  bounds: Bounds,
  pad = 0,
): Record<ResizeHandle, CanvasPoint> {
  const x1 = bounds.x - pad;
  const y1 = bounds.y - pad;
  const x2 = bounds.x + bounds.width + pad;
  const y2 = bounds.y + bounds.height + pad;
  const mx = (x1 + x2) / 2;
  const my = (y1 + y2) / 2;
  return {
    nw: { x: x1, y: y1 },
    n: { x: mx, y: y1 },
    ne: { x: x2, y: y1 },
    e: { x: x2, y: my },
    se: { x: x2, y: y2 },
    s: { x: mx, y: y2 },
    sw: { x: x1, y: y2 },
    w: { x: x1, y: my },
  };
}

export function getElementCenter(el: CanvasElement): CanvasPoint {
  const b = getElementBounds(el);
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
}

/**
 * Intersects the ray from an element's center toward `toward` with its (optionally rotated)
 * rectangular image/shape boundary. Cable endpoints use this to land on the device edge
 * instead of running underneath the artwork to its center.
 */
export function getElementEdgePoint(
  el: CanvasElement,
  toward: CanvasPoint,
): CanvasPoint {
  const b = getElementBounds(el);
  const center: CanvasPoint = { x: b.x + b.width / 2, y: b.y + b.height / 2 };
  const dxWorld = toward.x - center.x;
  const dyWorld = toward.y - center.y;
  if (Math.abs(dxWorld) < 1e-6 && Math.abs(dyWorld) < 1e-6) return center;

  let dx = dxWorld;
  let dy = dyWorld;
  if (el.rotation) {
    const rad = (-el.rotation * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    dx = dxWorld * cos - dyWorld * sin;
    dy = dxWorld * sin + dyWorld * cos;
  }

  const hw = Math.max(0.5, b.width / 2);
  const hh = Math.max(0.5, b.height / 2);
  const tx = Math.abs(dx) > 1e-6 ? hw / Math.abs(dx) : Infinity;
  const ty = Math.abs(dy) > 1e-6 ? hh / Math.abs(dy) : Infinity;
  const t = Math.min(tx, ty);
  if (!Number.isFinite(t)) return center;

  const local: CanvasPoint = { x: center.x + dx * t, y: center.y + dy * t };
  return el.rotation ? rotatePointAround(local, center, el.rotation) : local;
}

/** Vertical center offset of a device label pill below its image bounds. */
export const DEVICE_LABEL_OFFSET_Y = 13;

export function rotatePointAround(
  pt: CanvasPoint,
  center: CanvasPoint,
  angleDeg: number,
): CanvasPoint {
  const rad = (angleDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const dx = pt.x - center.x;
  const dy = pt.y - center.y;
  return {
    x: center.x + dx * cos - dy * sin,
    y: center.y + dx * sin + dy * cos,
  };
}

export function getRotationHandlePosition(
  bounds: Bounds,
  pad = 0,
  stemOffset = 24,
): CanvasPoint {
  return {
    x: bounds.x + bounds.width / 2,
    y: bounds.y - pad - stemOffset,
  };
}

export function hitTestRotationHandle(
  el: CanvasElement,
  pt: CanvasPoint,
  zoom: number,
): boolean {
  const b = getElementBounds(el);
  const center = { x: b.x + b.width / 2, y: b.y + b.height / 2 };
  const localPt = el.rotation
    ? rotatePointAround(pt, center, -el.rotation)
    : pt;
  const handle = getRotationHandlePosition(b, 6 / zoom, 24 / zoom);
  return Math.hypot(localPt.x - handle.x, localPt.y - handle.y) <= 10 / zoom;
}

export function hitTestResizeHandle(
  el: CanvasElement,
  pt: CanvasPoint,
  zoom: number,
): ResizeHandle | null {
  if (
    el.type === "pen" ||
    el.type === "marker" ||
    el.type === "line" ||
    el.type === "arrow" ||
    el.type === "cable"
  ) {
    return null;
  }
  const b = getElementBounds(el);
  const center = { x: b.x + b.width / 2, y: b.y + b.height / 2 };
  const localPt = el.rotation
    ? rotatePointAround(pt, center, -el.rotation)
    : pt;
  const handles = getHandlePositions(b, 6 / zoom);
  const radius = 8 / zoom;
  for (const [key, pos] of Object.entries(handles) as Array<
    [ResizeHandle, CanvasPoint]
  >) {
    if (
      Math.abs(localPt.x - pos.x) <= radius &&
      Math.abs(localPt.y - pos.y) <= radius
    ) {
      return key;
    }
  }
  return null;
}

export function resizeElementFromHandle(
  base: CanvasElement,
  handle: ResizeHandle,
  dx: number,
  dy: number,
): CanvasElement {
  const b = getElementBounds(base);
  let left = b.x;
  let right = b.x + b.width;
  let top = b.y;
  let bottom = b.y + b.height;

  if (handle.includes("w")) left += dx;
  if (handle.includes("e")) right += dx;
  if (handle.includes("n")) top += dy;
  if (handle.includes("s")) bottom += dy;

  const minSize = 16;
  if (right - left < minSize) {
    if (handle.includes("w")) left = right - minSize;
    else right = left + minSize;
  }
  if (bottom - top < minSize) {
    if (handle.includes("n")) top = bottom - minSize;
    else bottom = top + minSize;
  }

  return {
    ...base,
    x: left,
    y: top,
    width: right - left,
    height: bottom - top,
  };
}

export function moveElement(
  el: CanvasElement,
  dx: number,
  dy: number,
): CanvasElement {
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

export function duplicateElement(
  el: CanvasElement,
  offset = 24,
): CanvasElement {
  const moved = moveElement(el, offset, offset);
  return {
    ...moved,
    id: createElementId(),
    name: el.name ? `${el.name} copy` : undefined,
  };
}

function pointToSegmentDistance(
  pt: CanvasPoint,
  a: CanvasPoint,
  b: CanvasPoint,
): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(pt.x - a.x, pt.y - a.y);
  const t = Math.max(
    0,
    Math.min(1, ((pt.x - a.x) * dx + (pt.y - a.y) * dy) / lenSq),
  );
  return Math.hypot(pt.x - (a.x + t * dx), pt.y - (a.y + t * dy));
}

export function hitTestElement(
  el: CanvasElement,
  pt: CanvasPoint,
  tolerance = 8,
): boolean {
  if (el.visible === false) return false;

  const bCenter = getElementCenter(el);
  let localPt = el.rotation ? rotatePointAround(pt, bCenter, -el.rotation) : pt;
  if (el.flipX || el.flipY) {
    localPt = {
      x: el.flipX ? bCenter.x - (localPt.x - bCenter.x) : localPt.x,
      y: el.flipY ? bCenter.y - (localPt.y - bCenter.y) : localPt.y,
    };
  }

  if (
    (el.type === "pen" || el.type === "marker") &&
    el.points &&
    el.points.length > 0
  ) {
    const threshold = Math.max(tolerance, el.strokeWidth);
    if (el.points.length === 1) {
      const first = el.points[0]!;
      return Math.hypot(localPt.x - first.x, localPt.y - first.y) <= threshold;
    }
    for (let i = 1; i < el.points.length; i += 1) {
      const a = el.points[i - 1]!;
      const b = el.points[i]!;
      if (pointToSegmentDistance(localPt, a, b) <= threshold) return true;
    }
    return false;
  }

  if (el.type === "line" || el.type === "arrow" || el.type === "cable") {
    const tol = Math.max(tolerance, el.strokeWidth);
    if (el.type === "arrow" && el.controlOffset) {
      const x1 = el.x;
      const y1 = el.y;
      const cx = el.x + el.controlOffset.x;
      const cy = el.y + el.controlOffset.y;
      const x2 = el.x + el.width;
      const y2 = el.y + el.height;
      let prev: CanvasPoint = { x: x1, y: y1 };
      for (let i = 1; i <= 14; i += 1) {
        const t = i / 14;
        const u = 1 - t;
        const curr: CanvasPoint = {
          x: u * u * x1 + 2 * u * t * cx + t * t * x2,
          y: u * u * y1 + 2 * u * t * cy + t * t * y2,
        };
        if (pointToSegmentDistance(localPt, prev, curr) <= tol) return true;
        prev = curr;
      }
      return false;
    }
    return (
      pointToSegmentDistance(
        localPt,
        { x: el.x, y: el.y },
        { x: el.x + el.width, y: el.y + el.height },
      ) <= tol
    );
  }

  const b = getElementBounds(el);
  return (
    localPt.x >= b.x - tolerance &&
    localPt.x <= b.x + b.width + tolerance &&
    localPt.y >= b.y - tolerance &&
    localPt.y <= b.y + b.height + tolerance
  );
}

export function elementsInMarquee(
  elements: CanvasElement[],
  rect: Bounds,
): string[] {
  const rx1 = Math.min(rect.x, rect.x + rect.width);
  const ry1 = Math.min(rect.y, rect.y + rect.height);
  const rx2 = Math.max(rect.x, rect.x + rect.width);
  const ry2 = Math.max(rect.y, rect.y + rect.height);

  return elements
    .filter((el) => el.visible !== false && !el.locked)
    .filter((el) => {
      const b = getElementBounds(el);
      return !(
        b.x + b.width < rx1 ||
        b.x > rx2 ||
        b.y + b.height < ry1 ||
        b.y > ry2
      );
    })
    .map((el) => el.id);
}

/**
 * Selects visible, unlocked elements intersecting an ellipse/circle selection region.
 */
export function elementsInEllipse(
  elements: CanvasElement[],
  rect: Bounds,
): string[] {
  const rx = Math.abs(rect.width) / 2;
  const ry = Math.abs(rect.height) / 2;
  if (rx < 1 || ry < 1) return [];

  const cx = Math.min(rect.x, rect.x + rect.width) + rx;
  const cy = Math.min(rect.y, rect.y + rect.height) + ry;

  return elements
    .filter((el) => el.visible !== false && !el.locked)
    .filter((el) => {
      if (
        (el.type === "pen" || el.type === "marker") &&
        el.points &&
        el.points.length > 0
      ) {
        return el.points.some((p) => {
          const nx = (p.x - cx) / rx;
          const ny = (p.y - cy) / ry;
          return nx * nx + ny * ny <= 1;
        });
      }
      const b = getElementBounds(el);
      // Closest point on element bounding box to the ellipse center
      const closestX = Math.max(b.x, Math.min(cx, b.x + b.width));
      const closestY = Math.max(b.y, Math.min(cy, b.y + b.height));
      const nx = (closestX - cx) / rx;
      const ny = (closestY - cy) / ry;
      return nx * nx + ny * ny <= 1;
    })
    .map((el) => el.id);
}

export function getSelectionBounds(
  elements: CanvasElement[],
  ids: string[],
): Bounds | null {
  const set = new Set(ids);
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let count = 0;
  for (const el of elements) {
    if (!set.has(el.id) || el.visible === false) continue;
    const b = getElementBounds(el);
    minX = Math.min(minX, b.x);
    minY = Math.min(minY, b.y);
    maxX = Math.max(maxX, b.x + b.width);
    maxY = Math.max(maxY, b.y + b.height);
    count += 1;
  }
  if (count === 0) return null;
  return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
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
  const visible = elements.filter((el) => el.visible !== false);
  const bgRect =
    backgroundColor && backgroundColor !== "transparent"
      ? `  <rect width="100%" height="100%" fill="${escapeXml(backgroundColor)}" />\n`
      : "";
  if (visible.length === 0) {
    return `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600" viewBox="0 0 800 600">${bgRect ? `\n${bgRect}` : ""}</svg>`;
  }

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const el of visible) {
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

  const body = visible
    .map((el) => {
      let inner = "";
      if (
        (el.type === "pen" || el.type === "marker") &&
        el.points &&
        el.points.length > 0
      ) {
        const d = el.points
          .map(
            (p, idx) =>
              `${idx === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`,
          )
          .join(" ");
        const style = el.brushStyle ?? (el.type === "marker" ? "marker" : "ballpoint");
        const effOpacity =
          style === "pencil"
            ? el.opacity * 0.72
            : style === "marker"
              ? Math.min(0.5, el.opacity)
              : el.opacity;
        const dashAttr =
          style === "dashed"
            ? ` stroke-dasharray="${(el.strokeWidth * 2.5).toFixed(1)} ${(el.strokeWidth * 1.9).toFixed(1)}"`
            : "";
        const sw =
          style === "marker"
            ? el.strokeWidth * 1.6
            : style === "calligraphy"
              ? el.strokeWidth * 1.35
              : el.strokeWidth;
        inner = `<path d="${d}" fill="none" stroke="${escapeXml(el.stroke)}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round"${dashAttr} opacity="${effOpacity}" />`;
      } else if (el.type === "cable") {
        const def = getCableDef(el.cableType);
        const x2 = el.x + el.width;
        const y2 = el.y + el.height;
        const isDarkBg =
          !backgroundColor ||
          (backgroundColor !== "transparent" &&
            isDarkHexColor(backgroundColor));
        const cableColor =
          el.stroke && el.stroke !== "transparent"
            ? el.stroke
            : isDarkBg
              ? def.colorDark
              : def.colorLight;
        const dashAttr =
          def.dash.length > 0
            ? ` stroke-dasharray="${def.dash.join(" ")}"`
            : "";
        if (def.style === "serial") {
          const mx = (el.x + x2) / 2;
          const my = (el.y + y2) / 2;
          const angle = Math.atan2(y2 - el.y, x2 - el.x);
          const ux = Math.cos(angle);
          const uy = Math.sin(angle);
          const px = -uy;
          const py = ux;
          const d = `M ${el.x.toFixed(1)} ${el.y.toFixed(1)} L ${(mx - ux * 10).toFixed(1)} ${(my - uy * 10).toFixed(1)} L ${(mx + px * 7).toFixed(1)} ${(my + py * 7).toFixed(1)} L ${(mx - px * 7).toFixed(1)} ${(my - py * 7).toFixed(1)} L ${(mx + ux * 10).toFixed(1)} ${(my + uy * 10).toFixed(1)} L ${x2.toFixed(1)} ${y2.toFixed(1)}`;
          inner = `<path d="${d}" fill="none" stroke="${escapeXml(cableColor)}" stroke-width="${el.strokeWidth || def.width}" stroke-linecap="round" stroke-linejoin="round" opacity="${el.opacity}" />`;
        } else if (def.style === "wireless") {
          const dist = Math.hypot(x2 - el.x, y2 - el.y);
          const { waveA, waveB } = sampleDualSineWaves(
            el.x,
            el.y,
            x2,
            y2,
            Math.min(10, Math.max(6, dist * 0.055)),
            Math.max(2, Math.min(6, Math.round(dist / 65))),
            48,
          );
          const toPath = (pts: CanvasPoint[]) =>
            pts
              .map((p, idx) => `${idx === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
              .join(" ");
          const sw = el.strokeWidth || def.width;
          inner =
            `<path d="${toPath(waveA)}" fill="none" stroke="${escapeXml(cableColor)}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" opacity="${el.opacity}" />` +
            `<path d="${toPath(waveB)}" fill="none" stroke="${escapeXml(cableColor)}" stroke-width="${(sw * 0.85).toFixed(1)}" stroke-linecap="round" stroke-linejoin="round" stroke-opacity="0.72" opacity="${el.opacity}" />`;
        } else {
          inner = `<line x1="${el.x.toFixed(1)}" y1="${el.y.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${escapeXml(cableColor)}" stroke-width="${el.strokeWidth || def.width}" stroke-linecap="round"${dashAttr} opacity="${el.opacity}" />`;
        }
        const len = Math.hypot(x2 - el.x, y2 - el.y);
        if (len > 40) {
          const ux = (x2 - el.x) / len;
          const uy = (y2 - el.y) / len;
          const off = Math.min(34, len * 0.24);
          const textFill = isDarkBg ? "#e2e8f0" : "#0f172a";
          if (el.srcInterface) {
            const lx = el.x + ux * off;
            const ly = el.y + uy * off - 8;
            inner += `<text x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" font-size="10" font-family="monospace" font-weight="600" text-anchor="middle" fill="${textFill}">${escapeXml(el.srcInterface)}</text>`;
          }
          if (el.dstInterface) {
            const lx = x2 - ux * off;
            const ly = y2 - uy * off - 8;
            inner += `<text x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" font-size="10" font-family="monospace" font-weight="600" text-anchor="middle" fill="${textFill}">${escapeXml(el.dstInterface)}</text>`;
          }
        }
      } else if (el.type === "line" || el.type === "arrow") {
        const x2 = el.x + el.width;
        const y2 = el.y + el.height;
        if (el.type === "arrow" && el.controlOffset) {
          const cx = el.x + el.controlOffset.x;
          const cy = el.y + el.controlOffset.y;
          inner = `<path d="M ${el.x.toFixed(1)} ${el.y.toFixed(1)} Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}" fill="none" stroke="${escapeXml(el.stroke)}" stroke-width="${el.strokeWidth}" stroke-linecap="round" opacity="${el.opacity}" />`;
          const angle = Math.atan2(y2 - cy, x2 - cx);
          const len = el.headSize ?? Math.max(10, el.strokeWidth * 4);
          const p1x = x2 - len * Math.cos(angle - Math.PI / 6);
          const p1y = y2 - len * Math.sin(angle - Math.PI / 6);
          const p2x = x2 - len * Math.cos(angle + Math.PI / 6);
          const p2y = y2 - len * Math.sin(angle + Math.PI / 6);
          inner += `<path d="M ${p1x.toFixed(1)} ${p1y.toFixed(1)} L ${x2} ${y2} L ${p2x.toFixed(1)} ${p2y.toFixed(1)}" fill="none" stroke="${escapeXml(el.stroke)}" stroke-width="${el.strokeWidth}" stroke-linecap="round" stroke-linejoin="round" opacity="${el.opacity}" />`;
        } else {
          inner = `<line x1="${el.x}" y1="${el.y}" x2="${x2}" y2="${y2}" stroke="${escapeXml(el.stroke)}" stroke-width="${el.strokeWidth}" stroke-linecap="round" opacity="${el.opacity}" />`;
          if (el.type === "arrow") {
            const angle = Math.atan2(y2 - el.y, x2 - el.x);
            const len = el.headSize ?? Math.max(10, el.strokeWidth * 4);
            const p1x = x2 - len * Math.cos(angle - Math.PI / 6);
            const p1y = y2 - len * Math.sin(angle - Math.PI / 6);
            const p2x = x2 - len * Math.cos(angle + Math.PI / 6);
            const p2y = y2 - len * Math.sin(angle + Math.PI / 6);
            inner += `<path d="M ${p1x.toFixed(1)} ${p1y.toFixed(1)} L ${x2} ${y2} L ${p2x.toFixed(1)} ${p2y.toFixed(1)}" fill="none" stroke="${escapeXml(el.stroke)}" stroke-width="${el.strokeWidth}" stroke-linecap="round" stroke-linejoin="round" opacity="${el.opacity}" />`;
          }
        }
      } else if (
        el.type === "rect" ||
        el.type === "round-rect" ||
        el.type === "sticky"
      ) {
        const b = getElementBounds(el);
        const rx =
          el.type === "round-rect"
            ? 18
            : el.type === "sticky"
              ? 6
              : Math.max(
                  0,
                  Math.min(
                    el.borderRadius ?? 2,
                    Math.min(b.width, b.height) / 2,
                  ),
                );
        const fill =
          el.type === "sticky"
            ? el.fill || "rgba(245, 158, 11, 0.22)"
            : el.fill;
        inner = `<rect x="${b.x}" y="${b.y}" width="${b.width}" height="${b.height}" rx="${rx}" fill="${escapeXml(fill)}" stroke="${escapeXml(el.stroke)}" stroke-width="${el.strokeWidth}" opacity="${el.opacity}" />`;
        if (el.type === "sticky" && el.text) {
          inner += `<text x="${b.x + 12}" y="${b.y + 24}" font-size="14" font-family="sans-serif" fill="${escapeXml(el.stroke)}">${escapeXml(el.text)}</text>`;
        }
      } else if (el.type === "diamond") {
        const b = getElementBounds(el);
        const mx = b.x + b.width / 2;
        const my = b.y + b.height / 2;
        inner = `<polygon points="${mx},${b.y} ${b.x + b.width},${my} ${mx},${b.y + b.height} ${b.x},${my}" fill="${escapeXml(el.fill)}" stroke="${escapeXml(el.stroke)}" stroke-width="${el.strokeWidth}" opacity="${el.opacity}" />`;
      } else if (el.type === "ellipse") {
        const b = getElementBounds(el);
        inner = `<ellipse cx="${b.x + b.width / 2}" cy="${b.y + b.height / 2}" rx="${b.width / 2}" ry="${b.height / 2}" fill="${escapeXml(el.fill)}" stroke="${escapeXml(el.stroke)}" stroke-width="${el.strokeWidth}" opacity="${el.opacity}" />`;
      } else if (el.type === "text" && el.text) {
        const fontSize = el.fontSize ?? DEFAULT_TEXT_FONT_SIZE;
        const lineHeight = textLineHeight(fontSize);
        const fontCss = getTextFontFamily(el.fontFamily);
        const weight = el.fontBold ? "700" : "500";
        const fStyle = el.fontItalic ? ` font-style="italic"` : "";
        const tspans = el.text
          .split("\n")
          .map(
            (line, idx) =>
              `<tspan x="${(el.x + TEXT_PADDING_X).toFixed(1)}" y="${(el.y + TEXT_PADDING_Y + idx * lineHeight).toFixed(1)}">${escapeXml(line)}</tspan>`,
          )
          .join("");
        inner = `<text font-size="${fontSize}" font-family="${escapeXml(fontCss)}" font-weight="${weight}"${fStyle} fill="${escapeXml(el.stroke)}" opacity="${el.opacity}" dominant-baseline="hanging">${tspans}</text>`;
      } else if (el.type === "image" && el.imageDataUrl) {
        const b = getElementBounds(el);
        inner = `<image href="${escapeXml(el.imageDataUrl)}" x="${b.x}" y="${b.y}" width="${b.width}" height="${b.height}" opacity="${el.opacity}" />`;
        if (el.showLabel && el.name) {
          const isDarkBg =
            !backgroundColor ||
            (backgroundColor !== "transparent" &&
              isDarkHexColor(backgroundColor));
          const labelFill = isDarkBg ? "#e2e8f0" : "#0f172a";
          inner += `<text x="${(b.x + b.width / 2).toFixed(1)}" y="${(b.y + b.height + DEVICE_LABEL_OFFSET_Y + 4).toFixed(1)}" font-size="11" font-family="sans-serif" font-weight="600" text-anchor="middle" fill="${labelFill}">${escapeXml(el.name)}</text>`;
        }
      }
      if (!inner) return "";
      if (el.rotation || el.flipX || el.flipY) {
        const c = getElementCenter(el);
        const transforms: string[] = [];
        if (el.rotation) {
          transforms.push(
            `rotate(${el.rotation.toFixed(1)} ${c.x.toFixed(1)} ${c.y.toFixed(1)})`,
          );
        }
        if (el.flipX || el.flipY) {
          transforms.push(
            `translate(${c.x.toFixed(1)} ${c.y.toFixed(1)}) scale(${el.flipX ? -1 : 1} ${el.flipY ? -1 : 1}) translate(${(-c.x).toFixed(1)} ${(-c.y).toFixed(1)})`,
          );
        }
        return `<g transform="${transforms.join(" ")}">${inner}</g>`;
      }
      return inner;
    })
    .filter(Boolean)
    .join("\n  ");

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${vw}" height="${vh}" viewBox="${vx} ${vy} ${vw} ${vh}">`,
    ...(backgroundColor && backgroundColor !== "transparent"
      ? [
          `  <rect x="${vx}" y="${vy}" width="${vw}" height="${vh}" fill="${escapeXml(backgroundColor)}" />`,
        ]
      : []),
    `  ${body}`,
    `</svg>`,
  ].join("\n");
}
