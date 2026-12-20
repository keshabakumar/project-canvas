import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowDownToLine,
  ArrowLeftRight,
  ArrowUp,
  ArrowUpToLine,
  BoxSelect,
  Brush,
  Cable,
  ChevronDown,
  Circle,
  CircleDashed,
  ClipboardPaste,
  Copy,
  Eraser,
  Eye,
  EyeOff,
  FlipHorizontal2,
  FlipVertical2,
  Hand,
  Highlighter,
  ImagePlus,
  Layers,
  Lock,
  Minus,
  MousePointer2,
  MoveUpRight,
  Pipette,
  Plus,
  RotateCcw,
  RotateCw,
  Scissors,
  Shapes,
  SlidersHorizontal,
  Square,
  StickyNote,
  Trash2,
  Type,
  Unlock,
  Upload,
  Wand2,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import {
  getToolCursor,
  recognizeShapeFromStroke,
} from "@project-canvas/drawing-core";
import {
  BOARD_COLOR_PRESETS,
  BRUSH_STYLES,
  CABLE_DEFS,
  DEVICE_LABEL_OFFSET_Y,
  FILL_PALETTE,
  STROKE_PALETTE,
  WIDTH_OPTIONS,
  createElementId,
  defaultLayerLabel,
  duplicateElement,
  elementsInEllipse,
  elementsInMarquee,
  exportSceneToSvg,
  getCableDef,
  getElementBounds,
  getElementCenter,
  getElementEdgePoint,
  getHandlePositions,
  getRotationHandlePosition,
  getSelectionBounds,
  hitTestElement,
  hitTestResizeHandle,
  hitTestRotationHandle,
  isDarkHexColor,
  moveElement,
  nextDeviceLabel,
  nextInterfaceLabel,
  resizeElementFromHandle,
  rotatePointAround,
  sampleDualSineWaves,
  syncConnectedCables,
  type Bounds,
  type BrushStyle,
  type CableType,
  type CanvasElement,
  type CanvasPoint,
  type CanvasScene,
  type CanvasTool,
  type GridStyle,
  type ResizeHandle,
} from "./engine";
import {
  BUILT_IN_OBJECTS,
  CABLE_LIBRARY_ITEMS,
  computePlacedImageSize,
  createObjectItem,
  loadStoredObjects,
  saveStoredObjects,
  type ObjectCategory,
  type ObjectLibraryItem,
} from "./object-library";
import { WhiteboardMinimap } from "./minimap";
import {
  cropSvgDataUrlToBounds,
  findOpaqueBounds,
  type CroppedSvgDataUrl,
} from "./image-trim";
import {
  DEVICE_LABEL_FONT_SIZE,
  getCableInterfaceAnchors,
  getCableInterfaceWorldAnchors,
  getDeviceLabelAnchor,
  getDeviceLabelWorldAnchor,
  hitTestCableInterfaceBadge,
  hitTestDeviceLabel,
} from "./network-labels";
import {
  DEFAULT_TEXT_FONT_SIZE,
  TEXT_EMPTY_PLACEHOLDER,
  TEXT_FONT_OPTIONS,
  TEXT_FONT_WEIGHT,
  TEXT_LINE_HEIGHT_RATIO,
  TEXT_PADDING_X,
  TEXT_PADDING_Y,
  computeStickyAutoSize,
  computeTextAutoSize,
  fitTextFontSize,
  getTextFontFamily,
  textFontSpec,
  textLineHeight,
  type TextFontStyle,
} from "./text-layout";

let textMeasureContext: CanvasRenderingContext2D | null | undefined;

function measureCanvasTextWidth(
  text: string,
  fontSize: number,
  fontFamily: TextFontStyle = "sans",
  fontBold = false,
  fontItalic = false,
): number {
  if (!text) return 0;
  if (textMeasureContext === undefined) {
    textMeasureContext =
      typeof document !== "undefined"
        ? document.createElement("canvas").getContext("2d")
        : null;
  }
  if (!textMeasureContext) return text.length * fontSize * 0.55;
  textMeasureContext.font = textFontSpec(
    fontSize,
    fontBold ? 700 : TEXT_FONT_WEIGHT,
    fontFamily,
    fontItalic,
  );
  return textMeasureContext.measureText(text).width;
}

/** Keeps the text box snug around the current value at the element's font size & style. */
function applyTextAutoSize(el: CanvasElement, value: string): CanvasElement {
  const fontSize = el.fontSize ?? DEFAULT_TEXT_FONT_SIZE;
  const fFamily = el.fontFamily ?? "sans";
  const fBold = Boolean(el.fontBold);
  const fItalic = Boolean(el.fontItalic);
  const metricsText = value.length === 0 ? TEXT_EMPTY_PLACEHOLDER : value;
  const size = computeTextAutoSize(metricsText, fontSize, (t, s) =>
    measureCanvasTextWidth(t, s, fFamily, fBold, fItalic),
  );
  return {
    ...el,
    text: value,
    fontSize,
    width: size.width,
    height: size.height,
  };
}

/** Auto-sizes a Sticky Note smoothly as text is typed or removed. */
function applyStickyAutoSize(el: CanvasElement, value: string): CanvasElement {
  const size = computeStickyAutoSize(value || " ", (t, s) =>
    measureCanvasTextWidth(t, s, "sans", false, false),
  );
  return {
    ...el,
    text: value,
    width: size.width,
    height: size.height,
  };
}

/** Resizes a text box and shrinks its font just enough for all lines to fit. */
function applyFittedTextFont(
  el: CanvasElement,
  width: number,
  height: number,
): CanvasElement {
  if (el.type !== "text" || !el.text) return { ...el, width, height };
  const fFamily = el.fontFamily ?? "sans";
  const fBold = Boolean(el.fontBold);
  const fItalic = Boolean(el.fontItalic);
  const fontSize = fitTextFontSize(el.text, width, height, (t, s) =>
    measureCanvasTextWidth(t, s, fFamily, fBold, fItalic),
  );
  return { ...el, width, height, fontSize };
}

const trimmedBuiltInSvgCache = new Map<string, CroppedSvgDataUrl | null>();

/**
 * Built-in starter SVGs are authored in a square 64x64 canvas, leaving large empty
 * margins around most icons. Tighten the SVG viewBox to the visible pixels so
 * selection bounds, hit targets, labels, and handles hug the artwork.
 */
function trimBuiltInSvg(
  img: HTMLImageElement,
  dataUrl: string,
): CroppedSvgDataUrl | null {
  const cached = trimmedBuiltInSvgCache.get(dataUrl);
  if (cached !== undefined) return cached;
  try {
    const width = img.naturalWidth;
    const height = img.naturalHeight;
    if (width <= 0 || height <= 0) return null;
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0, width, height);
    const bounds = findOpaqueBounds(
      ctx.getImageData(0, 0, width, height).data,
      width,
      height,
      8,
    );
    if (!bounds) return null;
    const cropped = cropSvgDataUrlToBounds(dataUrl, bounds, width, height, 1);
    trimmedBuiltInSvgCache.set(dataUrl, cropped);
    return cropped;
  } catch {
    trimmedBuiltInSvgCache.set(dataUrl, null);
    return null;
  }
}

export {
  BRUSH_STYLES,
  BUILT_IN_OBJECTS,
  CABLE_DEFS,
  getCableDef,
  getElementBounds,
  getElementCenter,
  sampleDualSineWaves,
};
export type {
  BrushStyle,
  CableType,
  CanvasElement,
  CanvasScene,
  CanvasTool,
  GridStyle,
  ObjectLibraryItem,
  TextFontStyle,
};

export type SyncedAnnotationTool =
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

export interface SyncedToolState {
  tool: SyncedAnnotationTool;
  color: string;
  fill?: string;
  strokeWidth: number;
  autoShape?: boolean;
  borderRadius?: number;
  cableType?: string;
  brushStyle?: string;
}

const WHITEBOARD_TO_ANNOTATION: Partial<
  Record<CanvasTool, SyncedAnnotationTool>
> = {
  select: "select",
  marquee: "marquee",
  "circle-select": "circle-select",
  pan: "pan",
  pen: "pen",
  marker: "highlighter",
  eyedropper: "eyedropper",
  line: "line",
  arrow: "arrow",
  cable: "cable",
  rect: "rect",
  "round-rect": "round-rect",
  ellipse: "ellipse",
  diamond: "diamond",
  text: "text",
  sticky: "sticky",
  eraser: "eraser",
};

const ANNOTATION_TO_WHITEBOARD: Record<SyncedAnnotationTool, CanvasTool> = {
  select: "select",
  marquee: "marquee",
  "circle-select": "circle-select",
  pan: "pan",
  pen: "pen",
  highlighter: "marker",
  eyedropper: "eyedropper",
  line: "line",
  arrow: "arrow",
  cable: "cable",
  rect: "rect",
  "round-rect": "round-rect",
  ellipse: "ellipse",
  diamond: "diamond",
  text: "text",
  sticky: "sticky",
  eraser: "eraser",
};

export interface WhiteboardSceneData {
  elements?: readonly Record<string, unknown>[];
  appState?: Record<string, unknown>;
  files?: Record<string, unknown>;
  gridStyle?: GridStyle;
  boardColor?: string;
  zoom?: number;
  offsetX?: number;
  offsetY?: number;
}

export interface WhiteboardCanvasProps {
  pageKey: string;
  pageLabel?: string;
  theme: "dark" | "light";
  initialData?: WhiteboardSceneData;
  onSceneChange?: (scene: WhiteboardSceneData) => void;
  syncedToolState?: SyncedToolState | null;
  onSyncedToolStateChange?: (next: SyncedToolState) => void;
}

interface ToolDef {
  id: CanvasTool;
  label: string;
  shortLabel: string;
  shortcut: string;
  icon: React.ComponentType<{ size?: number; strokeWidth?: number }>;
}

const TOOL_GROUPS: ToolDef[][] = [
  [
    {
      id: "select",
      label: "Move / Transform",
      shortLabel: "Move",
      shortcut: "V",
      icon: MousePointer2,
    },
    {
      id: "marquee",
      label: "Rectangle Select",
      shortLabel: "Box",
      shortcut: "M",
      icon: BoxSelect,
    },
    {
      id: "circle-select",
      label: "Circle Select (for Erase / Delete / Move)",
      shortLabel: "Circle",
      shortcut: "C",
      icon: CircleDashed,
    },
    {
      id: "pan",
      label: "Hand Pan",
      shortLabel: "Pan",
      shortcut: "H",
      icon: Hand,
    },
  ],
  [
    {
      id: "pen",
      label: "Brush / Pen",
      shortLabel: "Brush",
      shortcut: "B",
      icon: Brush,
    },
    {
      id: "marker",
      label: "Marker / Highlighter",
      shortLabel: "Marker",
      shortcut: "K",
      icon: Highlighter,
    },
    {
      id: "eraser",
      label: "Eraser",
      shortLabel: "Eraser",
      shortcut: "E",
      icon: Eraser,
    },
    {
      id: "eyedropper",
      label: "Eyedropper",
      shortLabel: "Pick",
      shortcut: "I",
      icon: Pipette,
    },
  ],
  [
    {
      id: "line",
      label: "Line",
      shortLabel: "Line",
      shortcut: "L",
      icon: Minus,
    },
    {
      id: "arrow",
      label: "Arrow",
      shortLabel: "Arrow",
      shortcut: "A",
      icon: MoveUpRight,
    },
    {
      id: "cable",
      label: "Network Cable / Wireless Link",
      shortLabel: "Cable",
      shortcut: "W",
      icon: Cable,
    },
    {
      id: "rect",
      label: "Rectangle (adjustable corner radius)",
      shortLabel: "Rect",
      shortcut: "R",
      icon: Square,
    },
    {
      id: "ellipse",
      label: "Circle / Ellipse",
      shortLabel: "Circle",
      shortcut: "O",
      icon: Circle,
    },
  ],
  [
    {
      id: "text",
      label: "Type Tool",
      shortLabel: "Text",
      shortcut: "T",
      icon: Type,
    },
    {
      id: "sticky",
      label: "Sticky Note",
      shortLabel: "Note",
      shortcut: "S",
      icon: StickyNote,
    },
  ],
];

const HANDLE_CURSORS: Record<ResizeHandle, string> = {
  nw: "nwse-resize",
  n: "ns-resize",
  ne: "nesw-resize",
  e: "ew-resize",
  se: "nwse-resize",
  s: "ns-resize",
  sw: "nesw-resize",
  w: "ew-resize",
};

const VALID_TYPES = new Set([
  "pen",
  "marker",
  "line",
  "arrow",
  "cable",
  "rect",
  "round-rect",
  "ellipse",
  "diamond",
  "sticky",
  "text",
  "image",
]);

function parseInitialElements(
  initialData?: WhiteboardSceneData,
): CanvasElement[] {
  const raw = initialData?.elements;
  if (!Array.isArray(raw)) return [];
  const parsed = raw.filter((item): item is CanvasElement => {
    if (!item || typeof item !== "object") return false;
    return VALID_TYPES.has(String((item as { type?: unknown }).type));
  });
  // Upgrade scenes saved while cables still attached to device centers.
  return syncConnectedCables(parsed);
}

function cableLayerName(cable: CanvasElement): string {
  const def = getCableDef(cable.cableType);
  return `${def.shortLabel} (${cable.srcInterface ?? ""} ↔ ${cable.dstInterface ?? ""})`;
}

function drawInterfaceBadge(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  isDarkBg: boolean,
): void {
  ctx.save();
  ctx.font = "600 10px ui-monospace, SFMono-Regular, Menlo, monospace";
  const w = Math.ceil(ctx.measureText(text).width) + 8;
  const h = 15;
  ctx.fillStyle = isDarkBg
    ? "rgba(15, 23, 42, 0.9)"
    : "rgba(255, 255, 255, 0.94)";
  ctx.strokeStyle = isDarkBg
    ? "rgba(148, 163, 184, 0.45)"
    : "rgba(51, 65, 85, 0.35)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x - w / 2, y - h / 2, w, h, 3);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = isDarkBg ? "#e2e8f0" : "#0f172a";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, x, y + 0.5);
  ctx.restore();
}

function drawCableInterfaceBadges(
  ctx: CanvasRenderingContext2D,
  el: CanvasElement,
  isDarkBg: boolean,
): void {
  if (el.visible === false || el.type !== "cable") return;
  const anchors = getCableInterfaceAnchors(el);
  if (!anchors.src || !anchors.dst) return;
  ctx.save();
  if (el.rotation || el.flipX || el.flipY) {
    const center = getElementCenter(el);
    ctx.translate(center.x, center.y);
    if (el.rotation) ctx.rotate((el.rotation * Math.PI) / 180);
    if (el.flipX || el.flipY) ctx.scale(el.flipX ? -1 : 1, el.flipY ? -1 : 1);
    ctx.translate(-center.x, -center.y);
  }
  if (el.srcInterface) {
    drawInterfaceBadge(
      ctx,
      el.srcInterface,
      anchors.src.x,
      anchors.src.y,
      isDarkBg,
    );
  }
  if (el.dstInterface) {
    drawInterfaceBadge(
      ctx,
      el.dstInterface,
      anchors.dst.x,
      anchors.dst.y,
      isDarkBg,
    );
  }
  ctx.restore();
}

function drawElement(
  ctx: CanvasRenderingContext2D,
  el: CanvasElement,
  imageCache: Map<string, HTMLImageElement>,
  isDarkBg = true,
  suppressText = false,
): void {
  if (el.visible === false) return;

  ctx.save();
  if (el.rotation || el.flipX || el.flipY) {
    const center = getElementCenter(el);
    ctx.translate(center.x, center.y);
    if (el.rotation) {
      ctx.rotate((el.rotation * Math.PI) / 180);
    }
    if (el.flipX || el.flipY) {
      ctx.scale(el.flipX ? -1 : 1, el.flipY ? -1 : 1);
    }
    ctx.translate(-center.x, -center.y);
  }
  ctx.globalAlpha = el.opacity;
  ctx.strokeStyle = el.stroke;
  ctx.fillStyle = el.fill;
  ctx.lineWidth = el.strokeWidth;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  if (
    (el.type === "pen" || el.type === "marker") &&
    el.points &&
    el.points.length > 0
  ) {
    const style: BrushStyle =
      el.brushStyle ?? (el.type === "marker" ? "marker" : "ballpoint");
    const pts = el.points;
    if (style === "dashed") {
      ctx.setLineDash([el.strokeWidth * 2.5, el.strokeWidth * 1.9]);
    } else if (style === "pencil") {
      ctx.globalAlpha = el.opacity * 0.68;
      ctx.lineWidth = Math.max(0.8, el.strokeWidth * 0.85);
    } else if (style === "marker") {
      ctx.globalAlpha = Math.min(0.45, el.opacity);
      ctx.lineWidth = Math.max(el.strokeWidth, el.strokeWidth * 1.45);
      ctx.lineCap = "square";
    }

    if ((style === "calligraphy" || style === "fountain") && pts.length > 2) {
      // Variable-width nib rendering
      const baseW = el.strokeWidth;
      for (let i = 1; i < pts.length; i += 1) {
        const a = pts[i - 1]!;
        const b = pts[i]!;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const segLen = Math.hypot(dx, dy);
        if (segLen < 0.05) continue;
        if (style === "calligraphy") {
          // 45° chisel nib: thick perpendicular to nib, thin along nib edge
          const angle = Math.atan2(dy, dx);
          const nibFactor = Math.abs(Math.sin(angle - Math.PI / 4));
          ctx.lineWidth = Math.max(1, baseW * (0.45 + 1.45 * nibFactor));
        } else {
          // Fountain pen: gentle speed-based taper (slow = fuller ink, fast = crisp thin line)
          const speed = Math.min(1, segLen / 22);
          ctx.lineWidth = Math.max(1, baseW * (1.45 - 0.85 * speed));
        }
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
    } else {
      ctx.beginPath();
      const first = pts[0]!;
      ctx.moveTo(first.x, first.y);
      if (pts.length === 1) {
        ctx.lineTo(first.x + 0.1, first.y + 0.1);
      } else if (el.sharp) {
        for (let i = 1; i < pts.length; i += 1) {
          const pt = pts[i]!;
          ctx.lineTo(pt.x, pt.y);
        }
      } else {
        for (let i = 1; i < pts.length - 1; i += 1) {
          const curr = pts[i]!;
          const next = pts[i + 1]!;
          ctx.quadraticCurveTo(
            curr.x,
            curr.y,
            (curr.x + next.x) / 2,
            (curr.y + next.y) / 2,
          );
        }
        const last = pts[pts.length - 1]!;
        ctx.lineTo(last.x, last.y);
      }
      ctx.stroke();
      // Subtle second graphite pass for pencil texture
      if (style === "pencil" && pts.length > 2) {
        ctx.globalAlpha = el.opacity * 0.25;
        ctx.translate(0.7, 0.5);
        ctx.stroke();
      }
    }
    ctx.setLineDash([]);
  } else if (el.type === "line" || el.type === "arrow") {
    const x2 = el.x + el.width;
    const y2 = el.y + el.height;
    const hasCurve = el.type === "arrow" && el.controlOffset;
    const cx = hasCurve ? el.x + el.controlOffset!.x : el.x;
    const cy = hasCurve ? el.y + el.controlOffset!.y : el.y;
    ctx.beginPath();
    ctx.moveTo(el.x, el.y);
    if (hasCurve) {
      ctx.quadraticCurveTo(cx, cy, x2, y2);
    } else {
      ctx.lineTo(x2, y2);
    }
    ctx.stroke();
    if (el.type === "arrow") {
      const angle = Math.atan2(y2 - cy, x2 - cx);
      const head = el.headSize ?? Math.max(11, el.strokeWidth * 4);
      ctx.beginPath();
      ctx.moveTo(x2, y2);
      ctx.lineTo(
        x2 - head * Math.cos(angle - Math.PI / 6),
        y2 - head * Math.sin(angle - Math.PI / 6),
      );
      ctx.moveTo(x2, y2);
      ctx.lineTo(
        x2 - head * Math.cos(angle + Math.PI / 6),
        y2 - head * Math.sin(angle + Math.PI / 6),
      );
      ctx.stroke();
    }
  } else if (
    el.type === "rect" ||
    el.type === "round-rect" ||
    el.type === "sticky"
  ) {
    const b = getElementBounds(el);
    const radius =
      el.type === "round-rect"
        ? 18
        : el.type === "sticky"
          ? 6
          : Math.max(
              0,
              Math.min(el.borderRadius ?? 2, Math.min(b.width, b.height) / 2),
            );
    ctx.beginPath();
    ctx.roundRect(b.x, b.y, b.width, b.height, radius);
    if (el.type === "sticky") {
      ctx.fillStyle =
        el.fill === "transparent" ? "rgba(245, 158, 11, 0.22)" : el.fill;
      ctx.fill();
    } else if (el.fill && el.fill !== "transparent") {
      ctx.fill();
    }
    ctx.stroke();
    if (el.type === "sticky" && el.text && !suppressText) {
      ctx.fillStyle = el.stroke;
      ctx.font = "500 13px Inter, -apple-system, sans-serif";
      ctx.textBaseline = "top";
      el.text.split("\n").forEach((line, idx) => {
        ctx.fillText(
          line,
          b.x + 12,
          b.y + 12 + idx * 18,
          Math.max(20, b.width - 24),
        );
      });
    }
  } else if (el.type === "diamond") {
    const b = getElementBounds(el);
    const mx = b.x + b.width / 2;
    const my = b.y + b.height / 2;
    ctx.beginPath();
    ctx.moveTo(mx, b.y);
    ctx.lineTo(b.x + b.width, my);
    ctx.lineTo(mx, b.y + b.height);
    ctx.lineTo(b.x, my);
    ctx.closePath();
    if (el.fill && el.fill !== "transparent") ctx.fill();
    ctx.stroke();
  } else if (el.type === "ellipse") {
    const b = getElementBounds(el);
    ctx.beginPath();
    ctx.ellipse(
      b.x + b.width / 2,
      b.y + b.height / 2,
      b.width / 2,
      b.height / 2,
      0,
      0,
      Math.PI * 2,
    );
    if (el.fill && el.fill !== "transparent") ctx.fill();
    ctx.stroke();
  } else if (el.type === "text" && el.text && !suppressText) {
    const fontSize = el.fontSize ?? DEFAULT_TEXT_FONT_SIZE;
    const lineHeight = textLineHeight(fontSize);
    ctx.fillStyle = el.stroke;
    ctx.font = textFontSpec(
      fontSize,
      el.fontBold ? 700 : TEXT_FONT_WEIGHT,
      el.fontFamily ?? "sans",
      Boolean(el.fontItalic),
    );
    ctx.textBaseline = "top";
    ctx.textAlign = "left";
    el.text.split("\n").forEach((line, idx) => {
      ctx.fillText(
        line,
        el.x + TEXT_PADDING_X,
        el.y + TEXT_PADDING_Y + idx * lineHeight,
      );
    });
  } else if (el.type === "cable") {
    const def = getCableDef(el.cableType);
    const x2 = el.x + el.width;
    const y2 = el.y + el.height;
    const cableColor = isDarkBg ? def.colorDark : def.colorLight;
    ctx.strokeStyle =
      el.stroke &&
      el.stroke !== "transparent" &&
      el.stroke !== "#f1f3f5" &&
      el.stroke !== "#111827"
        ? el.stroke
        : cableColor;
    ctx.lineWidth = el.strokeWidth || def.width;
    ctx.setLineDash(def.dash);
    ctx.beginPath();
    if (def.style === "serial") {
      ctx.setLineDash([]);
      const mx = (el.x + x2) / 2;
      const my = (el.y + y2) / 2;
      const angle = Math.atan2(y2 - el.y, x2 - el.x);
      const ux = Math.cos(angle);
      const uy = Math.sin(angle);
      const px = -uy;
      const py = ux;
      ctx.moveTo(el.x, el.y);
      ctx.lineTo(mx - ux * 11, my - uy * 11);
      ctx.lineTo(mx + px * 8, my + py * 8);
      ctx.lineTo(mx - px * 8, my - py * 8);
      ctx.lineTo(mx + ux * 11, my + uy * 11);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    } else if (def.style === "wireless") {
      // Dual intersecting sinusoidal waves between source and destination
      ctx.setLineDash([]);
      const dist = Math.hypot(x2 - el.x, y2 - el.y);
      const { waveA, waveB } = sampleDualSineWaves(
        el.x,
        el.y,
        x2,
        y2,
        Math.min(10, Math.max(6, dist * 0.055)),
        Math.max(2, Math.min(6, Math.round(dist / 65))),
        52,
      );
      const trace = (pts: CanvasPoint[]) => {
        if (pts.length === 0) return;
        ctx.beginPath();
        ctx.moveTo(pts[0]!.x, pts[0]!.y);
        for (let i = 1; i < pts.length; i += 1) {
          ctx.lineTo(pts[i]!.x, pts[i]!.y);
        }
        ctx.stroke();
      };
      trace(waveA);
      ctx.save();
      ctx.globalAlpha = el.opacity * 0.72;
      ctx.lineWidth = Math.max(1.2, (el.strokeWidth || def.width) * 0.85);
      trace(waveB);
      ctx.restore();
    } else {
      ctx.moveTo(el.x, el.y);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }
    ctx.setLineDash([]);

    // Link endpoint dots
    ctx.fillStyle = ctx.strokeStyle;
    ctx.beginPath();
    ctx.arc(el.x, el.y, 3.2, 0, Math.PI * 2);
    ctx.arc(x2, y2, 3.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (el.type === "image" && el.imageDataUrl) {
    const b = getElementBounds(el);
    const cached = imageCache.get(el.imageDataUrl);
    if (cached && cached.complete && cached.naturalWidth > 0) {
      ctx.drawImage(cached, b.x, b.y, b.width, b.height);
    } else {
      ctx.strokeStyle = "#3b82f6";
      ctx.strokeRect(b.x, b.y, b.width, b.height);
    }
    if (el.showLabel && el.name) {
      ctx.save();
      ctx.font = `600 ${DEVICE_LABEL_FONT_SIZE}px Inter, -apple-system, sans-serif`;
      const tw = Math.ceil(ctx.measureText(el.name).width) + 10;
      const anchor = getDeviceLabelAnchor(el);
      ctx.fillStyle = isDarkBg
        ? "rgba(15, 23, 42, 0.86)"
        : "rgba(255, 255, 255, 0.92)";
      ctx.beginPath();
      ctx.roundRect(anchor.x - tw / 2, anchor.y - 8, tw, 16, 4);
      ctx.fill();
      ctx.fillStyle = isDarkBg ? "#f1f5f9" : "#0f172a";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(el.name, anchor.x, anchor.y + 0.5);
      ctx.restore();
    }
  }

  ctx.restore();
}

function drawBoardBackground(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  gridStyle: GridStyle,
  zoom: number,
  offset: CanvasPoint,
  canvasBg: string,
  isBoardTransparent: boolean,
  gridColor: string,
  theme: "dark" | "light",
  forMinimap = false,
): void {
  if (isBoardTransparent) {
    if (forMinimap) {
      // Match the CSS checkerboard feel for transparent boards in the minimap
      const tile = 6;
      const a = theme === "dark" ? "#1e222a" : "#ffffff";
      const b = theme === "dark" ? "#161920" : "#e5e7eb";
      for (let y = 0; y < height; y += tile) {
        for (let x = 0; x < width; x += tile) {
          ctx.fillStyle = ((x / tile + y / tile) & 1) === 0 ? a : b;
          ctx.fillRect(x, y, tile, tile);
        }
      }
    } else {
      ctx.clearRect(0, 0, width, height);
    }
  } else {
    ctx.fillStyle = canvasBg;
    ctx.fillRect(0, 0, width, height);
  }

  const minStep = forMinimap ? 3 : 8;
  if (gridStyle === "dots" || gridStyle === "lines") {
    const step = 28 * zoom;
    if (step >= minStep) {
      const startX = ((offset.x % step) + step) % step;
      const startY = ((offset.y % step) + step) % step;
      ctx.fillStyle = gridColor;
      ctx.strokeStyle = gridColor;
      ctx.lineWidth = forMinimap ? 0.5 : 1;
      if (gridStyle === "dots") {
        const dotSize = forMinimap ? 1 : 1.5;
        for (let x = startX; x < width; x += step) {
          for (let y = startY; y < height; y += step) {
            ctx.fillRect(x - dotSize / 2, y - dotSize / 2, dotSize, dotSize);
          }
        }
      } else {
        ctx.beginPath();
        for (let x = startX; x < width; x += step) {
          ctx.moveTo(x, 0);
          ctx.lineTo(x, height);
        }
        for (let y = startY; y < height; y += step) {
          ctx.moveTo(0, y);
          ctx.lineTo(width, y);
        }
        ctx.stroke();
      }
    }
  } else if (gridStyle === "ruled") {
    const step = 34 * zoom;
    if (step >= minStep) {
      const startY = ((offset.y % step) + step) % step;
      const isDarkBg = !isBoardTransparent && isDarkHexColor(canvasBg);
      ctx.strokeStyle = isDarkBg
        ? "rgba(96, 165, 250, 0.28)"
        : "rgba(56, 152, 214, 0.45)";
      ctx.lineWidth = forMinimap ? 0.6 : Math.max(1, Math.min(1.5, zoom));
      ctx.beginPath();
      for (let y = startY; y < height; y += step) {
        const py = forMinimap ? y : Math.round(y) + 0.5;
        ctx.moveTo(0, py);
        ctx.lineTo(width, py);
      }
      ctx.stroke();
    }
  } else if (gridStyle === "ruler") {
    const worldMajor =
      zoom < 0.45 ? 250 : zoom < 0.85 ? 100 : zoom > 2.2 ? 50 : 100;
    const worldMinor = worldMajor / 5;
    const minorStep = worldMinor * zoom;
    const majorStep = worldMajor * zoom;
    const isDarkBg = !isBoardTransparent && isDarkHexColor(canvasBg);
    const minorColor = isDarkBg
      ? "rgba(255,255,255,0.045)"
      : "rgba(15,23,42,0.055)";
    const majorColor = isDarkBg
      ? "rgba(255,255,255,0.11)"
      : "rgba(15,23,42,0.13)";

    if (minorStep >= minStep) {
      const sx = ((offset.x % minorStep) + minorStep) % minorStep;
      const sy = ((offset.y % minorStep) + minorStep) % minorStep;
      ctx.strokeStyle = minorColor;
      ctx.lineWidth = forMinimap ? 0.4 : 1;
      ctx.beginPath();
      for (let x = sx; x < width; x += minorStep) {
        const px = forMinimap ? x : Math.round(x) + 0.5;
        ctx.moveTo(px, 0);
        ctx.lineTo(px, height);
      }
      for (let y = sy; y < height; y += minorStep) {
        const py = forMinimap ? y : Math.round(y) + 0.5;
        ctx.moveTo(0, py);
        ctx.lineTo(width, py);
      }
      ctx.stroke();
    }
    if (majorStep >= (forMinimap ? 8 : 24)) {
      const sx = ((offset.x % majorStep) + majorStep) % majorStep;
      const sy = ((offset.y % majorStep) + majorStep) % majorStep;
      ctx.strokeStyle = majorColor;
      ctx.lineWidth = forMinimap ? 0.7 : 1;
      ctx.beginPath();
      for (let x = sx; x < width; x += majorStep) {
        const px = forMinimap ? x : Math.round(x) + 0.5;
        ctx.moveTo(px, 0);
        ctx.lineTo(px, height);
      }
      for (let y = sy; y < height; y += majorStep) {
        const py = forMinimap ? y : Math.round(y) + 0.5;
        ctx.moveTo(0, py);
        ctx.lineTo(width, py);
      }
      ctx.stroke();
    }
  }
}

export const WhiteboardCanvas = React.memo(function WhiteboardCanvas({
  pageKey,
  pageLabel,
  theme,
  initialData,
  onSceneChange,
  syncedToolState,
  onSyncedToolStateChange,
}: WhiteboardCanvasProps): React.ReactElement {
  const defaultStroke = theme === "dark" ? "#f1f3f5" : "#111827";
  const defaultBoardBg = theme === "dark" ? "#101114" : "#f7f8fa";

  const [tool, setTool] = useState<CanvasTool>("pen");
  const [stroke, setStroke] = useState<string>(defaultStroke);
  const [fill, setFill] = useState<string>("transparent");
  const [strokeWidth, setStrokeWidth] = useState<number>(2.5);
  const [rectRadius, setRectRadius] = useState<number>(4);
  const [autoShape, setAutoShape] = useState<boolean>(true);
  const [eraserSize, setEraserSize] = useState<number>(14);
  const [opacity, setOpacity] = useState<number>(1);
  const [gridStyle, setGridStyle] = useState<GridStyle>(
    initialData?.gridStyle ?? "none",
  );
  const [bgMenuOpen, setBgMenuOpen] = useState<boolean>(false);
  const bgMenuRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (!bgMenuOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (bgMenuRef.current && !bgMenuRef.current.contains(e.target as Node)) {
        setBgMenuOpen(false);
      }
    };
    window.addEventListener("pointerdown", onPointerDown);
    return () => window.removeEventListener("pointerdown", onPointerDown);
  }, [bgMenuOpen]);
  const [boardColor, setBoardColor] = useState<string>(
    initialData?.boardColor ?? "",
  );
  const [boardPickerOpen, setBoardPickerOpen] = useState<boolean>(false);
  const [wellPicker, setWellPicker] = useState<"fg" | "bg" | null>(null);
  const [rotateReadout, setRotateReadout] = useState<number | null>(null);
  const rotateRef = useRef<{
    id: string;
    center: CanvasPoint;
    startAngle: number;
    baseRotation: number;
  } | null>(null);
  const [openPanel, setOpenPanel] = useState<"properties" | "layers" | null>(
    null,
  );

  const canvasBg = boardColor || defaultBoardBg;
  const isBoardTransparent = canvasBg === "transparent";
  const gridColor = isBoardTransparent
    ? theme === "dark"
      ? "rgba(255,255,255,0.12)"
      : "rgba(15,23,42,0.14)"
    : isDarkHexColor(canvasBg)
      ? "rgba(255,255,255,0.09)"
      : "rgba(15,23,42,0.1)";
  const [objectsOpen, setObjectsOpen] = useState<boolean>(false);
  const [cablePickerOpen, setCablePickerOpen] = useState<boolean>(false);
  const [objectCategory, setObjectCategory] = useState<
    "all" | ObjectCategory
  >("all");
  const [activeBrushStyle, setActiveBrushStyle] = useState<BrushStyle>("ballpoint");
  const [textFontFamily, setTextFontFamily] = useState<TextFontStyle>("sans");
  const [textBold, setTextBold] = useState<boolean>(false);
  const [textItalic, setTextItalic] = useState<boolean>(false);
  const objectDragRef = useRef<{
    name: string;
    dataUrl: string;
    withLabel: boolean;
  } | null>(null);
  const [activeCableType, setActiveCableType] = useState<CableType>("straight");
  const [storedObjects, setStoredObjects] = useState<ObjectLibraryItem[]>(() =>
    loadStoredObjects(),
  );
  const [objectNotice, setObjectNotice] = useState<string | null>(null);
  const [toolMenu, setToolMenu] = useState<{
    tool: CanvasTool;
    x: number;
    y: number;
  } | null>(null);
  const [canvasMenu, setCanvasMenu] = useState<{
    x: number;
    y: number;
    worldPt: CanvasPoint;
    hitId: string | null;
  } | null>(null);
  const clipboardRef = useRef<CanvasElement[]>([]);
  const marqueeModeRef = useRef<"rect" | "ellipse">("rect");
  const suppressNextSyncRef = useRef(false);
  const lastReceivedOverlayStateRef = useRef<SyncedToolState | null>(null);
  const lastPushedSyncKeyRef = useRef<string | null>(null);
  const editingOpenedAtRef = useRef<number>(0);
  const textInputRef = useRef<HTMLTextAreaElement | null>(null);
  const textEditSessionRef = useRef<{
    beforeElements: CanvasElement[];
    elementId: string;
    isNew: boolean;
  } | null>(null);
  const onSyncedChangeRef = useRef(onSyncedToolStateChange);
  onSyncedChangeRef.current = onSyncedToolStateChange;
  const lastSharedToolRef = useRef<SyncedAnnotationTool>("pen");

  const [elements, setElements] = useState<CanvasElement[]>(() =>
    parseInitialElements(initialData),
  );
  const [undoStack, setUndoStack] = useState<CanvasElement[][]>([]);
  const [redoStack, setRedoStack] = useState<CanvasElement[][]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [hoverCursor, setHoverCursor] = useState<string | null>(null);
  const [editingText, setEditingText] = useState<{
    id: string;
    value: string;
  } | null>(null);
  const [inlineLabelEdit, setInlineLabelEdit] = useState<
    | { kind: "device"; id: string; value: string }
    | {
        kind: "interface";
        id: string;
        field: "srcInterface" | "dstInterface";
        value: string;
      }
    | null
  >(null);
  const [renamingLayerId, setRenamingLayerId] = useState<string | null>(null);
  const [layerDraftName, setLayerDraftName] = useState("");

  const [zoom, setZoom] = useState<number>(initialData?.zoom ?? 1);
  const [offset, setOffset] = useState<CanvasPoint>({
    x: initialData?.offsetX ?? 0,
    y: initialData?.offsetY ?? 0,
  });
  const [viewportSize, setViewportSize] = useState<{
    width: number;
    height: number;
  }>({
    width: 0,
    height: 0,
  });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fgInputRef = useRef<HTMLInputElement | null>(null);
  const boardInputRef = useRef<HTMLInputElement | null>(null);
  const bgInputRef = useRef<HTMLInputElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const inlineLabelInputRef = useRef<HTMLInputElement | null>(null);
  const inlineLabelEditSnapshotRef = useRef<CanvasElement[] | null>(null);
  const [imageLoadVersion, setImageLoadVersion] = useState(0);
  const imageCacheRef = useRef<Map<string, HTMLImageElement>>(new Map());
  const activeElementRef = useRef<CanvasElement | null>(null);
  const cableDraftRef = useRef<{ srcDevice: CanvasElement | null } | null>(
    null,
  );
  const marqueeRef = useRef<Bounds | null>(null);
  const panStartRef = useRef<{
    x: number;
    y: number;
    origX: number;
    origY: number;
  } | null>(null);
  const dragGroupRef = useRef<{
    x: number;
    y: number;
    snapshot: CanvasElement[];
  } | null>(null);
  const resizeRef = useRef<{
    id: string;
    handle: ResizeHandle;
    startX: number;
    startY: number;
    base: CanvasElement;
  } | null>(null);
  const isDrawingRef = useRef(false);
  const holdTimerRef = useRef<number | null>(null);
  const holdAnchorRef = useRef<CanvasPoint | null>(null);
  const snappedShapeRef = useRef(false);
  const debounceRef = useRef<number | null>(null);
  const onSceneChangeRef = useRef(onSceneChange);
  onSceneChangeRef.current = onSceneChange;

  const primarySelectedId = selectedIds.length === 1 ? selectedIds[0]! : null;
  const selectedElement = primarySelectedId
    ? (elements.find((el) => el.id === primarySelectedId) ?? null)
    : null;
  const editingElement = editingText
    ? (elements.find((el) => el.id === editingText.id) ?? null)
    : null;

  useEffect(() => {
    setElements(parseInitialElements(initialData));
    setGridStyle(initialData?.gridStyle ?? "none");
    setBoardColor(initialData?.boardColor ?? "");
    setZoom(initialData?.zoom ?? 1);
    setOffset({ x: initialData?.offsetX ?? 0, y: initialData?.offsetY ?? 0 });
    setUndoStack([]);
    setRedoStack([]);
    setSelectedIds([]);
    setEditingText(null);
    textEditSessionRef.current = null;
    setInlineLabelEdit(null);
    inlineLabelEditSnapshotRef.current = null;
    cableDraftRef.current = null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pageKey]);

  useEffect(() => {
    setStroke((prev) => {
      if (theme === "dark" && prev === "#111827") return "#f1f3f5";
      if (theme === "light" && prev === "#f1f3f5") return "#111827";
      return prev;
    });
  }, [theme]);

  // Receive live tool/color/stroke/autoShape updates from Screen Annotation overlay.
  // Only apply fields that actually changed so non-overlay Whiteboard tools (Text, Sticky,
  // Select, Circle Select, Line, Diamond) are NEVER overwritten back to "pen".
  useEffect(() => {
    if (!syncedToolState) return;
    const prevReceived = lastReceivedOverlayStateRef.current;
    lastReceivedOverlayStateRef.current = syncedToolState;
    lastPushedSyncKeyRef.current = JSON.stringify({
      tool: syncedToolState.tool,
      color: syncedToolState.color,
      strokeWidth: syncedToolState.strokeWidth,
      autoShape: syncedToolState.autoShape ?? true,
      borderRadius: syncedToolState.borderRadius ?? rectRadius,
    });

    if (!prevReceived) {
      // Initial hydration: sync color/width/autoShape without hijacking user's active tool
      suppressNextSyncRef.current = true;
      lastSharedToolRef.current = syncedToolState.tool;
      setStroke((prev) =>
        prev === syncedToolState.color ? prev : syncedToolState.color,
      );
      setStrokeWidth((prev) =>
        prev === syncedToolState.strokeWidth
          ? prev
          : syncedToolState.strokeWidth,
      );
      if (typeof syncedToolState.autoShape === "boolean") {
        setAutoShape((prev) =>
          prev === syncedToolState.autoShape
            ? prev
            : syncedToolState.autoShape!,
        );
      }
      return;
    }

    const toolChanged = prevReceived.tool !== syncedToolState.tool;
    const colorChanged = prevReceived.color !== syncedToolState.color;
    const widthChanged =
      prevReceived.strokeWidth !== syncedToolState.strokeWidth;
    const autoChanged =
      typeof syncedToolState.autoShape === "boolean" &&
      prevReceived.autoShape !== syncedToolState.autoShape;
    const radiusChanged =
      typeof syncedToolState.borderRadius === "number" &&
      prevReceived.borderRadius !== syncedToolState.borderRadius;

    if (
      !toolChanged &&
      !colorChanged &&
      !widthChanged &&
      !autoChanged &&
      !radiusChanged
    )
      return;

    suppressNextSyncRef.current = true;
    if (toolChanged) {
      lastSharedToolRef.current = syncedToolState.tool;
      const mappedTool = ANNOTATION_TO_WHITEBOARD[syncedToolState.tool];
      setTool((prev) => (prev === mappedTool ? prev : mappedTool));
    }
    if (colorChanged) {
      setStroke((prev) =>
        prev === syncedToolState.color ? prev : syncedToolState.color,
      );
    }
    if (widthChanged) {
      setStrokeWidth((prev) =>
        prev === syncedToolState.strokeWidth
          ? prev
          : syncedToolState.strokeWidth,
      );
    }
    if (autoChanged && typeof syncedToolState.autoShape === "boolean") {
      setAutoShape((prev) =>
        prev === syncedToolState.autoShape ? prev : syncedToolState.autoShape!,
      );
    }
    if (radiusChanged && typeof syncedToolState.borderRadius === "number") {
      setRectRadius((prev) =>
        prev === syncedToolState.borderRadius
          ? prev
          : syncedToolState.borderRadius!,
      );
    }
  }, [syncedToolState]);

  // Push Whiteboard tool/color/stroke/autoShape/borderRadius updates back to Screen Annotation overlay
  useEffect(() => {
    if (!onSyncedChangeRef.current) return;
    if (suppressNextSyncRef.current) {
      suppressNextSyncRef.current = false;
      return;
    }
    const mapped = WHITEBOARD_TO_ANNOTATION[tool];
    if (mapped) {
      lastSharedToolRef.current = mapped;
    }
    const payload: SyncedToolState = {
      tool: lastSharedToolRef.current,
      color: stroke,
      strokeWidth,
      autoShape,
      borderRadius: rectRadius,
    };
    const key = JSON.stringify(payload);
    if (lastPushedSyncKeyRef.current === key) return;
    lastPushedSyncKeyRef.current = key;
    onSyncedChangeRef.current(payload);
  }, [tool, stroke, strokeWidth, autoShape, rectRadius]);

  // Focus inline text/sticky editor reliably after mount
  useEffect(() => {
    if (!editingText) return;
    const raf = window.requestAnimationFrame(() => {
      const el = textInputRef.current;
      if (el) {
        el.focus();
        const len = el.value.length;
        el.setSelectionRange(len, len);
      }
    });
    return () => window.cancelAnimationFrame(raf);
  }, [editingText?.id]);

  // Focus/select inline device-name or interface-badge editor after mount
  const inlineEditKey = inlineLabelEdit
    ? `${inlineLabelEdit.kind}:${inlineLabelEdit.id}:${inlineLabelEdit.kind === "interface" ? inlineLabelEdit.field : ""}`
    : "";
  useEffect(() => {
    if (!inlineEditKey) return;
    const raf = window.requestAnimationFrame(() => {
      const el = inlineLabelInputRef.current;
      if (el) {
        el.focus();
        el.select();
      }
    });
    return () => window.cancelAnimationFrame(raf);
  }, [inlineEditKey]);

  const clearHoldTimer = useCallback(() => {
    if (holdTimerRef.current !== null) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
  }, []);

  useEffect(() => () => clearHoldTimer(), [clearHoldTimer]);

  const schedulePersist = useCallback(
    (
      nextElements: CanvasElement[],
      nextGrid: GridStyle,
      nextZoom: number,
      nextOffset: CanvasPoint,
      nextBoardColor?: string,
    ) => {
      if (debounceRef.current !== null)
        window.clearTimeout(debounceRef.current);
      const colorToSave =
        nextBoardColor !== undefined ? nextBoardColor : boardColor;
      debounceRef.current = window.setTimeout(() => {
        debounceRef.current = null;
        onSceneChangeRef.current?.({
          elements: nextElements as unknown as readonly Record<
            string,
            unknown
          >[],
          gridStyle: nextGrid,
          boardColor: colorToSave || undefined,
          zoom: nextZoom,
          offsetX: nextOffset.x,
          offsetY: nextOffset.y,
        });
      }, 220);
    },
    [boardColor],
  );

  const commitElements = useCallback(
    (updater: (prev: CanvasElement[]) => CanvasElement[]) => {
      setElements((prev) => {
        const next = updater(prev);
        if (next === prev) return prev;
        setUndoStack((stack) => [...stack.slice(-49), prev]);
        setRedoStack([]);
        schedulePersist(next, gridStyle, zoom, offset);
        return next;
      });
    },
    [gridStyle, offset, schedulePersist, zoom],
  );

  // Preload image data URLs into cache so drawImage works smoothly
  useEffect(() => {
    for (const el of elements) {
      if (
        el.type === "image" &&
        el.imageDataUrl &&
        !imageCacheRef.current.has(el.imageDataUrl)
      ) {
        const img = new Image();
        img.onload = () => {
          redraw();
          setImageLoadVersion((v) => v + 1);
        };
        img.src = el.imageDataUrl;
        imageCacheRef.current.set(el.imageDataUrl, img);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [elements]);

  const redraw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const width = canvas.width / dpr;
    const height = canvas.height / dpr;

    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawBoardBackground(
      ctx,
      width,
      height,
      gridStyle,
      zoom,
      offset,
      canvasBg,
      isBoardTransparent,
      gridColor,
      theme,
      false,
    );

    ctx.translate(offset.x, offset.y);
    ctx.scale(zoom, zoom);

    const darkCanvas = isBoardTransparent
      ? theme === "dark"
      : isDarkHexColor(canvasBg);
    for (const el of elements) {
      if (el.type === "cable") {
        drawElement(
          ctx,
          el,
          imageCacheRef.current,
          darkCanvas,
          editingText?.id === el.id,
        );
      }
    }
    for (const el of elements) {
      if (el.type !== "cable") {
        drawElement(
          ctx,
          el,
          imageCacheRef.current,
          darkCanvas,
          editingText?.id === el.id,
        );
      }
    }
    for (const el of elements) {
      if (el.type === "cable") drawCableInterfaceBadges(ctx, el, darkCanvas);
    }
    if (activeElementRef.current) {
      drawElement(
        ctx,
        activeElementRef.current,
        imageCacheRef.current,
        darkCanvas,
      );
      if (activeElementRef.current.type === "cable") {
        drawCableInterfaceBadges(ctx, activeElementRef.current, darkCanvas);
      }
    }

    // Selection outlines + 8 resize handles + rotation handle
    if (selectedIds.length > 0) {
      const pad = 6 / zoom;
      const hs = 6 / zoom;
      for (const id of selectedIds) {
        const sel = elements.find((el) => el.id === id);
        if (!sel || sel.visible === false) continue;
        const b = getElementBounds(sel);
        const center = { x: b.x + b.width / 2, y: b.y + b.height / 2 };
        ctx.save();
        if (sel.rotation) {
          ctx.translate(center.x, center.y);
          ctx.rotate((sel.rotation * Math.PI) / 180);
          ctx.translate(-center.x, -center.y);
        }
        ctx.strokeStyle = sel.locked ? "#f59e0b" : "#3b82f6";
        ctx.lineWidth = 1.5 / zoom;
        ctx.setLineDash([5 / zoom, 4 / zoom]);
        ctx.strokeRect(
          b.x - pad,
          b.y - pad,
          b.width + pad * 2,
          b.height + pad * 2,
        );
        ctx.setLineDash([]);

        if (selectedIds.length === 1 && !sel.locked) {
          const rotPos = getRotationHandlePosition(b, pad, 24 / zoom);
          ctx.beginPath();
          ctx.moveTo(b.x + b.width / 2, b.y - pad);
          ctx.lineTo(rotPos.x, rotPos.y);
          ctx.strokeStyle = "#3b82f6";
          ctx.lineWidth = 1.25 / zoom;
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(rotPos.x, rotPos.y, 5 / zoom, 0, Math.PI * 2);
          ctx.fillStyle = "#ffffff";
          ctx.fill();
          ctx.stroke();

          if (
            sel.type !== "pen" &&
            sel.type !== "marker" &&
            sel.type !== "line" &&
            sel.type !== "arrow"
          ) {
            const handles = getHandlePositions(b, pad);
            ctx.fillStyle = "#ffffff";
            ctx.strokeStyle = "#3b82f6";
            ctx.lineWidth = 1.5 / zoom;
            for (const pos of Object.values(handles)) {
              ctx.fillRect(pos.x - hs / 2, pos.y - hs / 2, hs, hs);
              ctx.strokeRect(pos.x - hs / 2, pos.y - hs / 2, hs, hs);
            }
          }
        }
        ctx.restore();
      }
    }

    // Active rectangle / circle marquee selection
    if (marqueeRef.current) {
      const m = marqueeRef.current;
      ctx.save();
      ctx.fillStyle = "rgba(59, 130, 246, 0.14)";
      ctx.strokeStyle = "#3b82f6";
      ctx.lineWidth = 1.25 / zoom;
      ctx.setLineDash([5 / zoom, 3 / zoom]);
      if (marqueeModeRef.current === "ellipse") {
        const rx = Math.abs(m.width) / 2;
        const ry = Math.abs(m.height) / 2;
        const cx = Math.min(m.x, m.x + m.width) + rx;
        const cy = Math.min(m.y, m.y + m.height) + ry;
        ctx.beginPath();
        ctx.ellipse(
          cx,
          cy,
          Math.max(0.5, rx),
          Math.max(0.5, ry),
          0,
          0,
          Math.PI * 2,
        );
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.fillRect(m.x, m.y, m.width, m.height);
        ctx.strokeRect(m.x, m.y, m.width, m.height);
      }
      ctx.restore();
    }

    if (gridStyle === "ruler") {
      // Draw screen-space top & left engineering rulers synced to world offset & zoom
      const rulerTop = 20;
      const rulerLeft = 24;
      const isDarkBg = !isBoardTransparent && isDarkHexColor(canvasBg);
      const rulerBg = isDarkBg
        ? "rgba(22, 24, 29, 0.92)"
        : "rgba(241, 245, 249, 0.94)";
      const rulerBorder = isDarkBg
        ? "rgba(255, 255, 255, 0.14)"
        : "rgba(15, 23, 42, 0.16)";
      const rulerTick = isDarkBg
        ? "rgba(226, 232, 240, 0.55)"
        : "rgba(30, 41, 59, 0.55)";
      const rulerText = isDarkBg
        ? "rgba(203, 213, 225, 0.85)"
        : "rgba(51, 65, 85, 0.9)";

      const worldMajor =
        zoom < 0.45 ? 250 : zoom < 0.85 ? 100 : zoom > 2.2 ? 50 : 100;
      const worldMinor = worldMajor / 5;

      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Strips
      ctx.fillStyle = rulerBg;
      ctx.fillRect(0, 0, width, rulerTop);
      ctx.fillRect(0, rulerTop, rulerLeft, height - rulerTop);

      // Borders
      ctx.strokeStyle = rulerBorder;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, rulerTop + 0.5);
      ctx.lineTo(width, rulerTop + 0.5);
      ctx.moveTo(rulerLeft + 0.5, 0);
      ctx.lineTo(rulerLeft + 0.5, height);
      ctx.stroke();

      // Horizontal ticks & labels
      ctx.fillStyle = rulerText;
      ctx.strokeStyle = rulerTick;
      ctx.font = "500 9px ui-monospace, SFMono-Regular, Menlo, monospace";
      ctx.textBaseline = "top";
      ctx.textAlign = "left";
      const startWX = Math.floor(-offset.x / zoom / worldMinor) * worldMinor;
      const endWX =
        Math.ceil((width - offset.x) / zoom / worldMinor) * worldMinor;
      ctx.beginPath();
      for (let wx = startWX; wx <= endWX; wx += worldMinor) {
        const sx = wx * zoom + offset.x;
        if (sx < rulerLeft || sx > width) continue;
        const isMajor =
          Math.abs(Math.round(wx / worldMajor) * worldMajor - wx) < 0.01;
        const tickH = isMajor ? 10 : 4;
        ctx.moveTo(Math.round(sx) + 0.5, rulerTop - tickH);
        ctx.lineTo(Math.round(sx) + 0.5, rulerTop);
        if (isMajor) {
          ctx.fillText(String(Math.round(wx)), sx + 3, 2);
        }
      }
      ctx.stroke();

      // Vertical ticks & labels
      const startWY = Math.floor(-offset.y / zoom / worldMinor) * worldMinor;
      const endWY =
        Math.ceil((height - offset.y) / zoom / worldMinor) * worldMinor;
      ctx.beginPath();
      for (let wy = startWY; wy <= endWY; wy += worldMinor) {
        const sy = wy * zoom + offset.y;
        if (sy < rulerTop || sy > height) continue;
        const isMajor =
          Math.abs(Math.round(wy / worldMajor) * worldMajor - wy) < 0.01;
        const tickW = isMajor ? 10 : 4;
        ctx.moveTo(rulerLeft - tickW, Math.round(sy) + 0.5);
        ctx.lineTo(rulerLeft, Math.round(sy) + 0.5);
        if (isMajor) {
          ctx.save();
          ctx.translate(2, sy + 3);
          ctx.rotate(-Math.PI / 2);
          ctx.textAlign = "right";
          ctx.fillText(String(Math.round(wy)), 0, 0);
          ctx.restore();
        }
      }
      ctx.stroke();

      // Corner box
      ctx.fillStyle = rulerBg;
      ctx.fillRect(0, 0, rulerLeft, rulerTop);
      ctx.fillStyle = rulerText;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = "600 8px ui-monospace, SFMono-Regular, Menlo, monospace";
      ctx.fillText("px", rulerLeft / 2, rulerTop / 2 + 0.5);

      ctx.restore();
    }

    ctx.restore();
  }, [
    canvasBg,
    editingText?.id,
    elements,
    gridColor,
    gridStyle,
    isBoardTransparent,
    offset.x,
    offset.y,
    selectedIds,
    zoom,
  ]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.max(1, Math.round(rect.width * dpr));
      canvas.height = Math.max(1, Math.round(rect.height * dpr));
      const nextWidth = Math.round(rect.width);
      const nextHeight = Math.round(rect.height);
      setViewportSize((prev) =>
        prev.width === nextWidth && prev.height === nextHeight
          ? prev
          : { width: nextWidth, height: nextHeight },
      );
      redraw();
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    return () => observer.disconnect();
  }, [redraw]);

  useEffect(() => {
    redraw();
  }, [redraw]);

  const toWorld = (clientX: number, clientY: number): CanvasPoint => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0 };
    return {
      x: (clientX - rect.left - offset.x) / zoom,
      y: (clientY - rect.top - offset.y) / zoom,
    };
  };

  const handleUndo = useCallback(() => {
    setUndoStack((stack) => {
      if (stack.length === 0) return stack;
      const previous = stack[stack.length - 1]!;
      setRedoStack((r) => [...r, elements]);
      setElements(previous);
      schedulePersist(previous, gridStyle, zoom, offset);
      return stack.slice(0, -1);
    });
  }, [elements, gridStyle, offset, schedulePersist, zoom]);

  const handleRedo = useCallback(() => {
    setRedoStack((stack) => {
      if (stack.length === 0) return stack;
      const restored = stack[stack.length - 1]!;
      setUndoStack((u) => [...u, elements]);
      setElements(restored);
      schedulePersist(restored, gridStyle, zoom, offset);
      return stack.slice(0, -1);
    });
  }, [elements, gridStyle, offset, schedulePersist, zoom]);

  const swapColors = useCallback(() => {
    const prevStroke = stroke;
    const prevFill = fill;
    const nextStroke = prevFill === "transparent" ? defaultStroke : prevFill;
    const nextFill = prevStroke;
    setStroke(nextStroke);
    setFill(nextFill);
    if (selectedIds.length > 0) {
      const set = new Set(selectedIds);
      commitElements((prev) =>
        prev.map((el) =>
          set.has(el.id) && !el.locked
            ? { ...el, stroke: nextStroke, fill: nextFill }
            : el,
        ),
      );
    }
  }, [commitElements, defaultStroke, fill, selectedIds, stroke]);

  const resetColors = useCallback(() => {
    setStroke(defaultStroke);
    setFill("transparent");
  }, [defaultStroke]);

  const openImagePicker = () => {
    fileInputRef.current?.click();
  };

  const placeImageOnCanvas = useCallback(
    (
      name: string,
      dataUrl: string,
      withLabel = false,
      dropWorld?: CanvasPoint,
    ) => {
      const commitImage = (
        loadedImg: HTMLImageElement,
        finalDataUrl: string,
      ) => {
        imageCacheRef.current.set(finalDataUrl, loadedImg);
        const naturalW = loadedImg.naturalWidth || 120;
        const naturalH = loadedImg.naturalHeight || 120;
        const { width: w, height: h } = computePlacedImageSize(
          naturalW,
          naturalH,
          withLabel,
        );

        const rect = canvasRef.current?.getBoundingClientRect();
        const viewWidth = rect?.width ?? viewportSize.width;
        const viewHeight = rect?.height ?? viewportSize.height;
        // Keep click-inserted objects centered in the canvas area not covered by the open library popover.
        const popoverInset = objectsOpen ? Math.min(306, viewWidth * 0.45) : 0;
        const centerScreenX = popoverInset + (viewWidth - popoverInset) / 2;
        const centerScreenY = viewHeight / 2;
        const viewCenter: CanvasPoint = {
          x: (centerScreenX - offset.x) / zoom,
          y: (centerScreenY - offset.y) / zoom,
        };

        const id = createElementId();
        commitElements((prev) => {
          const finalName = withLabel ? nextDeviceLabel(prev, name) : name;
          const sameCount = prev.filter((e) => e.type === "image").length;
          const staggerCol = (sameCount % 5) - 2;
          const staggerRow = (Math.floor(sameCount / 5) % 5) - 2;
          const center = dropWorld ?? viewCenter;
          const x = center.x - w / 2 + (dropWorld ? 0 : staggerCol * 16);
          const y = center.y - h / 2 + (dropWorld ? 0 : staggerRow * 16);
          const el: CanvasElement = {
            id,
            name: finalName,
            type: "image",
            x: Math.round(x),
            y: Math.round(y),
            width: w,
            height: h,
            stroke: "#3b82f6",
            fill: "transparent",
            strokeWidth: 1,
            opacity: 1,
            imageDataUrl: finalDataUrl,
            showLabel: withLabel,
          };
          return [...prev, el];
        });
        setSelectedIds([id]);
        setTool("select");
      };

      const img = new Image();
      img.onload = () => {
        if (withLabel && dataUrl.startsWith("data:image/svg+xml")) {
          const trimmed = trimBuiltInSvg(img, dataUrl);
          if (trimmed && trimmed.dataUrl !== dataUrl) {
            const trimmedImg = new Image();
            trimmedImg.onload = () => commitImage(trimmedImg, trimmed.dataUrl);
            trimmedImg.onerror = () => commitImage(img, dataUrl);
            trimmedImg.src = trimmed.dataUrl;
            return;
          }
        }
        commitImage(img, dataUrl);
      };
      img.src = dataUrl;
    },
    [
      commitElements,
      offset.x,
      offset.y,
      objectsOpen,
      viewportSize.height,
      viewportSize.width,
      zoom,
    ],
  );

  const startObjectDrag = (
    e: React.DragEvent<HTMLButtonElement>,
    name: string,
    dataUrl: string,
    withLabel: boolean,
  ) => {
    objectDragRef.current = { name, dataUrl, withLabel };
    e.dataTransfer.effectAllowed = "copy";
    e.dataTransfer.setData("application/x-project-canvas-object", "1");
    const preview = e.currentTarget.querySelector("img");
    if (preview) {
      const offsetX = preview.width > 0 ? preview.width / 2 : 14;
      const offsetY = preview.height > 0 ? preview.height / 2 : 14;
      e.dataTransfer.setDragImage(preview, offsetX, offsetY);
    }
  };

  const endObjectDrag = () => {
    objectDragRef.current = null;
  };

  const handleCanvasDragOver = (e: React.DragEvent<HTMLCanvasElement>) => {
    if (!objectDragRef.current) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = "copy";
  };

  const handleCanvasDrop = (e: React.DragEvent<HTMLCanvasElement>) => {
    const payload = objectDragRef.current;
    if (!payload) return;
    e.preventDefault();
    objectDragRef.current = null;
    const worldPoint = toWorld(e.clientX, e.clientY);
    placeImageOnCanvas(
      payload.name,
      payload.dataUrl,
      payload.withLabel,
      worldPoint,
    );
  };

  const handleImageFilePicked = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const reader = new FileReader();
    reader.onerror = () => {
      setObjectNotice("Could not read this image file");
      window.setTimeout(() => setObjectNotice(null), 2600);
    };
    reader.onload = () => {
      const dataUrl = typeof reader.result === "string" ? reader.result : null;
      if (!dataUrl) return;
      // Validate browser can decode the image format (PNG, JPG, WebP, GIF, SVG, BMP, AVIF, ICO, etc.)
      const probe = new Image();
      probe.onload = () => {
        const item = createObjectItem(file.name, dataUrl);
        const next = [item, ...storedObjects];
        const saved = saveStoredObjects(next);
        setStoredObjects(next);
        setObjectNotice(
          saved
            ? `Saved "${item.name}" to Objects`
            : "Added to canvas (too large for persistent storage)",
        );
        window.setTimeout(() => setObjectNotice(null), 2600);
        placeImageOnCanvas(item.name, dataUrl);
      };
      probe.onerror = () => {
        setObjectNotice(
          `Format not supported by renderer: ${file.name.split(".").pop() || "image"}`,
        );
        window.setTimeout(() => setObjectNotice(null), 3200);
      };
      probe.src = dataUrl;
    };
    reader.readAsDataURL(file);
  };

  const handleDeleteStoredObject = (id: string) => {
    const next = storedObjects.filter((item) => item.id !== id);
    saveStoredObjects(next);
    setStoredObjects(next);
  };

  const copySelection = useCallback(() => {
    if (selectedIds.length === 0) return;
    const set = new Set(selectedIds);
    clipboardRef.current = elements.filter((el) => set.has(el.id));
    setObjectNotice(
      `Copied ${clipboardRef.current.length} ${clipboardRef.current.length === 1 ? "object" : "objects"}`,
    );
    window.setTimeout(() => setObjectNotice(null), 1600);
  }, [elements, selectedIds]);

  const deleteSelection = useCallback(() => {
    if (selectedIds.length === 0) return;
    const set = new Set(selectedIds);
    commitElements((prev) =>
      prev.filter((el) => !(set.has(el.id) && !el.locked)),
    );
    setSelectedIds([]);
  }, [commitElements, selectedIds]);

  const cutSelection = useCallback(() => {
    if (selectedIds.length === 0) return;
    const set = new Set(selectedIds);
    clipboardRef.current = elements.filter((el) => set.has(el.id));
    commitElements((prev) =>
      prev.filter((el) => !(set.has(el.id) && !el.locked)),
    );
    setSelectedIds([]);
    setObjectNotice(
      `Cut ${clipboardRef.current.length} ${clipboardRef.current.length === 1 ? "object" : "objects"}`,
    );
    window.setTimeout(() => setObjectNotice(null), 1600);
  }, [commitElements, elements, selectedIds]);

  const pasteClipboard = useCallback(
    (targetPt?: CanvasPoint) => {
      if (clipboardRef.current.length === 0) return;
      const source = clipboardRef.current;
      let dx = 24;
      let dy = 24;
      if (targetPt) {
        const bounds = getSelectionBounds(
          source,
          source.map((s) => s.id),
        );
        if (bounds) {
          dx = targetPt.x - (bounds.x + bounds.width / 2);
          dy = targetPt.y - (bounds.y + bounds.height / 2);
        }
      }
      const clones = source.map((el) => {
        const moved = moveElement(el, dx, dy);
        return {
          ...moved,
          id: createElementId(),
          locked: false,
          name: el.name ? `${el.name} copy` : undefined,
        };
      });
      commitElements((prev) => [...prev, ...clones]);
      setSelectedIds(clones.map((c) => c.id));
      setTool("select");
    },
    [commitElements],
  );

  const nudgeSelection = useCallback(
    (dx: number, dy: number) => {
      if (selectedIds.length === 0) return;
      const set = new Set(selectedIds);
      commitElements((prev) =>
        syncConnectedCables(
          prev.map((el) =>
            set.has(el.id) && !el.locked ? moveElement(el, dx, dy) : el,
          ),
        ),
      );
    },
    [commitElements, selectedIds],
  );

  const selectAllElements = useCallback(() => {
    const ids = elements
      .filter((el) => el.visible !== false && !el.locked)
      .map((el) => el.id);
    setSelectedIds(ids);
    if (ids.length > 0) setTool("select");
  }, [elements]);

  const bringSelectionToFront = useCallback(() => {
    if (selectedIds.length === 0) return;
    const set = new Set(selectedIds);
    commitElements((prev) => [
      ...prev.filter((el) => !set.has(el.id)),
      ...prev.filter((el) => set.has(el.id)),
    ]);
  }, [commitElements, selectedIds]);

  const sendSelectionToBack = useCallback(() => {
    if (selectedIds.length === 0) return;
    const set = new Set(selectedIds);
    commitElements((prev) => [
      ...prev.filter((el) => set.has(el.id)),
      ...prev.filter((el) => !set.has(el.id)),
    ]);
  }, [commitElements, selectedIds]);

  const selectTool = (next: CanvasTool) => {
    if (next === "image") {
      openImagePicker();
      return;
    }
    if (next === "cable") {
      setTool("cable");
      setCablePickerOpen((prev) => (tool === "cable" ? !prev : true));
      setObjectsOpen(false);
      return;
    }
    setCablePickerOpen(false);
    setTool(next);
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" || target.tagName === "TEXTAREA")
      )
        return;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
        return;
      }
      if (
        (e.ctrlKey || e.metaKey) &&
        e.key.toLowerCase() === "d" &&
        selectedIds.length > 0
      ) {
        e.preventDefault();
        const chosen = elements.filter((el) => selectedIds.includes(el.id));
        const clones = chosen.map((el) => duplicateElement(el));
        commitElements((prev) => [...prev, ...clones]);
        setSelectedIds(clones.map((c) => c.id));
        return;
      }
      if (
        (e.ctrlKey || e.metaKey) &&
        e.key.toLowerCase() === "c" &&
        selectedIds.length > 0
      ) {
        e.preventDefault();
        copySelection();
        return;
      }
      if (
        (e.ctrlKey || e.metaKey) &&
        e.key.toLowerCase() === "x" &&
        selectedIds.length > 0
      ) {
        e.preventDefault();
        cutSelection();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "v") {
        e.preventDefault();
        pasteClipboard();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "a") {
        e.preventDefault();
        selectAllElements();
        return;
      }
      if (
        (e.key === "Delete" || e.key === "Backspace") &&
        selectedIds.length > 0
      ) {
        e.preventDefault();
        deleteSelection();
        return;
      }
      if (
        selectedIds.length > 0 &&
        ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.key)
      ) {
        e.preventDefault();
        const step = e.shiftKey ? 16 : 4;
        if (e.key === "ArrowUp") nudgeSelection(0, -step);
        if (e.key === "ArrowDown") nudgeSelection(0, step);
        if (e.key === "ArrowLeft") nudgeSelection(-step, 0);
        if (e.key === "ArrowRight") nudgeSelection(step, 0);
        return;
      }

      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const key = e.key.toLowerCase();
      if (e.shiftKey && key === "o") {
        e.preventDefault();
        setCanvasMenu(null);
        setToolMenu(null);
        setCablePickerOpen(false);
        setBgMenuOpen(false);
        setObjectsOpen((open) => !open);
        return;
      }
      if (key === "x") {
        swapColors();
        return;
      }
      if (key === "d") {
        resetColors();
        return;
      }
      if (key === "g") {
        openImagePicker();
        return;
      }
      if (key === "[") {
        if (tool === "eraser") setEraserSize((s) => Math.max(4, s - 4));
        else setStrokeWidth((w) => Math.max(1, Number((w - 1).toFixed(1))));
        return;
      }
      if (key === "]") {
        if (tool === "eraser") setEraserSize((s) => Math.min(48, s + 4));
        else setStrokeWidth((w) => Math.min(32, Number((w + 1).toFixed(1))));
        return;
      }
      if (key === "escape") {
        if (canvasMenu) setCanvasMenu(null);
        if (toolMenu) setToolMenu(null);
        else if (cablePickerOpen) setCablePickerOpen(false);
        else if (objectsOpen) setObjectsOpen(false);
        else if (bgMenuOpen) setBgMenuOpen(false);
        return;
      }
      const map: Record<string, CanvasTool> = {
        v: "select",
        m: "marquee",
        c: "circle-select",
        h: "pan",
        z: "zoom",
        i: "eyedropper",
        b: "pen",
        p: "pen",
        k: "marker",
        e: "eraser",
        l: "line",
        a: "arrow",
        w: "cable",
        r: "rect",
        u: "round-rect",
        o: "ellipse",
        n: "diamond",
        s: "sticky",
        t: "text",
      };
      if (map[key]) setTool(map[key]!);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    canvasMenu,
    commitElements,
    copySelection,
    cutSelection,
    deleteSelection,
    elements,
    handleRedo,
    handleUndo,
    nudgeSelection,
    bgMenuOpen,
    cablePickerOpen,
    objectsOpen,
    pasteClipboard,
    resetColors,
    selectAllElements,
    selectedIds,
    swapColors,
    tool,
    toolMenu,
  ]);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (inlineLabelEdit) {
      commitInlineLabelEdit();
      return;
    }
    if (editingText) {
      commitInlineText();
      return;
    }
    if (tool !== "text" && tool !== "sticky") {
      e.currentTarget.setPointerCapture(e.pointerId);
    }

    if (e.button === 1 || tool === "pan") {
      panStartRef.current = {
        x: e.clientX,
        y: e.clientY,
        origX: offset.x,
        origY: offset.y,
      };
      return;
    }
    if (e.button !== 0) return;

    const pt = toWorld(e.clientX, e.clientY);

    if (tool === "zoom") {
      const factor = e.altKey ? 0.8 : 1.25;
      setZoom((z) =>
        Math.max(0.25, Math.min(4, Number((z * factor).toFixed(2)))),
      );
      return;
    }

    if (tool === "eyedropper") {
      for (let i = elements.length - 1; i >= 0; i -= 1) {
        const el = elements[i]!;
        if (hitTestElement(el, pt)) {
          setStroke(el.stroke);
          setTool("pen");
          return;
        }
      }
      return;
    }

    if (tool === "marquee" || tool === "circle-select") {
      marqueeModeRef.current = tool === "circle-select" ? "ellipse" : "rect";
      marqueeRef.current = { x: pt.x, y: pt.y, width: 0, height: 0 };
      redraw();
      return;
    }

    if (tool === "select") {
      // Check rotation handle first on single selected unlocked object
      if (selectedElement && !selectedElement.locked) {
        if (hitTestRotationHandle(selectedElement, pt, zoom)) {
          const center = getElementCenter(selectedElement);
          rotateRef.current = {
            id: selectedElement.id,
            center,
            startAngle:
              (Math.atan2(pt.y - center.y, pt.x - center.x) * 180) / Math.PI,
            baseRotation: selectedElement.rotation ?? 0,
          };
          setRotateReadout(Math.round(selectedElement.rotation ?? 0));
          return;
        }
        const handle = hitTestResizeHandle(selectedElement, pt, zoom);
        if (handle) {
          resizeRef.current = {
            id: selectedElement.id,
            handle,
            startX: pt.x,
            startY: pt.y,
            base: selectedElement,
          };
          return;
        }
      }

      for (let i = elements.length - 1; i >= 0; i -= 1) {
        const el = elements[i]!;
        if (hitTestElement(el, pt)) {
          if (e.shiftKey) {
            setSelectedIds((prev) =>
              prev.includes(el.id)
                ? prev.filter((id) => id !== el.id)
                : [...prev, el.id],
            );
            return;
          }
          const nextSelection = selectedIds.includes(el.id)
            ? selectedIds
            : [el.id];
          setSelectedIds(nextSelection);
          if (!el.locked) {
            dragGroupRef.current = { x: pt.x, y: pt.y, snapshot: elements };
          }
          return;
        }
      }
      // Dragging on empty canvas in Move mode starts a multi-select marquee box
      setSelectedIds([]);
      marqueeModeRef.current = "rect";
      marqueeRef.current = { x: pt.x, y: pt.y, width: 0, height: 0 };
      redraw();
      return;
    }

    if (tool === "eraser") {
      isDrawingRef.current = true;
      commitElements((prev) =>
        prev.filter((el) => el.locked || !hitTestElement(el, pt, eraserSize)),
      );
      return;
    }

    if (tool === "text") {
      e.preventDefault();
      const id = createElementId();
      const textEl = applyTextAutoSize(
        {
          id,
          name: defaultLayerLabel("text", elements.length + 1),
          type: "text",
          x: pt.x,
          y: pt.y,
          width: 1,
          height: 1,
          stroke,
          fill: "transparent",
          strokeWidth: 2,
          opacity,
          text: "",
          fontSize: DEFAULT_TEXT_FONT_SIZE,
          fontFamily: textFontFamily,
          fontBold: textBold,
          fontItalic: textItalic,
        },
        "",
      );
      textEditSessionRef.current = {
        beforeElements: elements,
        elementId: id,
        isNew: true,
      };
      setElements((prev) => [...prev, textEl]);
      setSelectedIds([id]);
      editingOpenedAtRef.current = Date.now();
      setEditingText({ id, value: "" });
      setTool("select");
      return;
    }

    if (tool === "sticky") {
      e.preventDefault();
      const id = createElementId();
      const noteEl: CanvasElement = {
        id,
        name: defaultLayerLabel("sticky", elements.length + 1),
        type: "sticky",
        x: pt.x,
        y: pt.y,
        width: 180,
        height: 120,
        stroke: theme === "dark" ? "#fde68a" : "#92400e",
        fill: theme === "dark" ? "rgba(245, 158, 11, 0.2)" : "#fef3c7",
        strokeWidth: 1.5,
        opacity: 1,
        text: "",
      };
      textEditSessionRef.current = {
        beforeElements: elements,
        elementId: id,
        isNew: true,
      };
      setElements((prev) => [...prev, noteEl]);
      setSelectedIds([id]);
      editingOpenedAtRef.current = Date.now();
      setEditingText({ id, value: "" });
      setTool("select");
      return;
    }

    isDrawingRef.current = true;
    snappedShapeRef.current = false;
    holdAnchorRef.current = pt;
    clearHoldTimer();
    const isMarker = tool === "marker";
    const isCable = tool === "cable";
    const drawType = tool as CanvasElement["type"];

    const findNearestDevice = (
      target: CanvasPoint,
      excludeId?: string,
    ): CanvasElement | undefined => {
      let best: CanvasElement | undefined;
      let bestDist = 52;
      for (let i = elements.length - 1; i >= 0; i -= 1) {
        const el = elements[i]!;
        if (el.type !== "image" || el.visible === false || el.id === excludeId)
          continue;
        const b = getElementBounds(el);
        const inside =
          target.x >= b.x - 12 &&
          target.x <= b.x + b.width + 12 &&
          target.y >= b.y - 12 &&
          target.y <= b.y + b.height + 12;
        if (inside) return el;
        const c = getElementCenter(el);
        const d = Math.hypot(c.x - target.x, c.y - target.y);
        if (d < bestDist + Math.max(b.width, b.height) / 2) {
          bestDist = d - Math.max(b.width, b.height) / 2;
          best = el;
        }
      }
      return best;
    };

    if (isCable) {
      const def = getCableDef(activeCableType);
      const srcDev = findNearestDevice(pt);
      const startPt = srcDev ? getElementEdgePoint(srcDev, pt) : pt;
      cableDraftRef.current = { srcDevice: srcDev ?? null };
      const srcPort = nextInterfaceLabel(
        elements,
        srcDev?.id,
        srcDev?.name,
        activeCableType,
        false,
      );
      activeElementRef.current = {
        id: createElementId(),
        name: `${def.shortLabel} (${srcPort})`,
        type: "cable",
        cableType: activeCableType,
        srcDeviceId: srcDev?.id,
        srcInterface: srcPort,
        dstInterface: nextInterfaceLabel(
          elements,
          undefined,
          undefined,
          activeCableType,
          true,
        ),
        x: startPt.x,
        y: startPt.y,
        width: 0,
        height: 0,
        stroke: isBoardTransparent
          ? theme === "dark"
            ? def.colorDark
            : def.colorLight
          : isDarkHexColor(canvasBg)
            ? def.colorDark
            : def.colorLight,
        fill: "transparent",
        strokeWidth: def.width,
        opacity: 1,
      };
      redraw();
      return;
    }

    activeElementRef.current = {
      id: createElementId(),
      name: defaultLayerLabel(drawType, elements.length + 1),
      type: drawType,
      x: pt.x,
      y: pt.y,
      width: 0,
      height: 0,
      stroke,
      fill,
      strokeWidth: isMarker ? Math.max(10, strokeWidth * 3.5) : strokeWidth,
      opacity: isMarker ? Math.min(0.38, opacity) : opacity,
      brushStyle: drawType === "pen" ? activeBrushStyle : drawType === "marker" ? "marker" : undefined,
      borderRadius: drawType === "rect" ? rectRadius : undefined,
      points: drawType === "pen" || drawType === "marker" ? [pt] : undefined,
    };
    redraw();
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (panStartRef.current) {
      setOffset({
        x: panStartRef.current.origX + (e.clientX - panStartRef.current.x),
        y: panStartRef.current.origY + (e.clientY - panStartRef.current.y),
      });
      return;
    }

    const pt = toWorld(e.clientX, e.clientY);

    if (rotateRef.current) {
      const r = rotateRef.current;
      const curAngle =
        (Math.atan2(pt.y - r.center.y, pt.x - r.center.x) * 180) / Math.PI;
      let nextDeg = r.baseRotation + (curAngle - r.startAngle);
      if (e.shiftKey) {
        nextDeg = Math.round(nextDeg / 15) * 15;
      }
      while (nextDeg > 180) nextDeg -= 360;
      while (nextDeg < -180) nextDeg += 360;
      const rounded = Math.round(nextDeg);
      setRotateReadout(rounded);
      const rotatingIsImage =
        elements.find((el) => el.id === r.id)?.type === "image";
      setElements((prev) => {
        const next = prev.map((el) =>
          el.id === r.id ? { ...el, rotation: rounded } : el,
        );
        return rotatingIsImage ? syncConnectedCables(next) : next;
      });
      return;
    }

    if (resizeRef.current) {
      const r = resizeRef.current;
      const resized = resizeElementFromHandle(
        r.base,
        r.handle,
        pt.x - r.startX,
        pt.y - r.startY,
      );
      const nextEl = applyFittedTextFont(
        resized,
        resized.width,
        resized.height,
      );
      const resizingIsImage =
        elements.find((el) => el.id === r.id)?.type === "image";
      setElements((prev) => {
        const next = prev.map((el) => (el.id === r.id ? nextEl : el));
        return resizingIsImage ? syncConnectedCables(next) : next;
      });
      return;
    }

    if (marqueeRef.current) {
      marqueeRef.current = {
        ...marqueeRef.current,
        width: pt.x - marqueeRef.current.x,
        height: pt.y - marqueeRef.current.y,
      };
      redraw();
      return;
    }

    if (dragGroupRef.current) {
      const { x, y, snapshot } = dragGroupRef.current;
      const dx = pt.x - x;
      const dy = pt.y - y;
      const selSet = new Set(selectedIds);
      setElements(
        syncConnectedCables(
          snapshot.map((el) =>
            selSet.has(el.id) && !el.locked ? moveElement(el, dx, dy) : el,
          ),
        ),
      );
      return;
    }

    // Dynamic hover cursor for resize handles in Select mode
    if (
      tool === "select" &&
      selectedElement &&
      !selectedElement.locked &&
      !isDrawingRef.current
    ) {
      if (hitTestRotationHandle(selectedElement, pt, zoom)) {
        setHoverCursor("grab");
      } else {
        const handle = hitTestResizeHandle(selectedElement, pt, zoom);
        setHoverCursor(handle ? HANDLE_CURSORS[handle] : null);
      }
    } else if (hoverCursor) {
      setHoverCursor(null);
    }

    if (!isDrawingRef.current) return;

    if (tool === "eraser") {
      setElements((prev) =>
        prev.filter((el) => el.locked || !hitTestElement(el, pt, eraserSize)),
      );
      return;
    }

    const active = activeElementRef.current;
    if (!active) return;

    if (active.type === "pen" || active.type === "marker") {
      if (snappedShapeRef.current) return;
      active.points?.push(pt);
      // Draw-and-hold auto-correction: hold pen still for 600ms to convert uneven shape into proper geometry
      if (autoShape && active.type === "pen") {
        const anchor = holdAnchorRef.current;
        const moved = anchor
          ? Math.hypot(pt.x - anchor.x, pt.y - anchor.y)
          : Infinity;
        if (moved > 6 || holdTimerRef.current === null) {
          holdAnchorRef.current = pt;
          clearHoldTimer();
          holdTimerRef.current = window.setTimeout(() => {
            holdTimerRef.current = null;
            const current = activeElementRef.current;
            if (
              !current ||
              !isDrawingRef.current ||
              snappedShapeRef.current ||
              !current.points
            ) {
              return;
            }
            const shape = recognizeShapeFromStroke(current.points);
            if (!shape) return;
            snappedShapeRef.current = true;
            const base = {
              id: current.id,
              stroke: current.stroke,
              fill: current.fill,
              strokeWidth: current.strokeWidth,
              opacity: current.opacity,
            };
            if (shape.kind === "line") {
              activeElementRef.current = {
                ...base,
                name: defaultLayerLabel("line", elements.length + 1),
                type: "line",
                x: shape.start.x,
                y: shape.start.y,
                width: shape.end.x - shape.start.x,
                height: shape.end.y - shape.start.y,
              };
            } else if (shape.kind === "arrow") {
              activeElementRef.current = {
                ...base,
                name: defaultLayerLabel("arrow", elements.length + 1),
                type: "arrow",
                x: shape.start.x,
                y: shape.start.y,
                width: shape.end.x - shape.start.x,
                height: shape.end.y - shape.start.y,
                controlOffset: shape.control
                  ? {
                      x: shape.control.x - shape.start.x,
                      y: shape.control.y - shape.start.y,
                    }
                  : undefined,
                headSize: shape.headSize,
              };
            } else if (shape.kind === "circle" || shape.kind === "ellipse") {
              activeElementRef.current = {
                ...base,
                name: defaultLayerLabel("ellipse", elements.length + 1),
                type: "ellipse",
                x: shape.cx - shape.rx,
                y: shape.cy - shape.ry,
                width: shape.rx * 2,
                height: shape.ry * 2,
              };
            } else if (shape.kind === "rect") {
              activeElementRef.current = {
                ...base,
                name: defaultLayerLabel("rect", elements.length + 1),
                type: "rect",
                x: shape.x,
                y: shape.y,
                width: shape.width,
                height: shape.height,
              };
            } else if (shape.kind === "diamond") {
              const xs = shape.points.map((p) => p.x);
              const ys = shape.points.map((p) => p.y);
              const minX = Math.min(...xs);
              const minY = Math.min(...ys);
              activeElementRef.current = {
                ...base,
                name: defaultLayerLabel("diamond", elements.length + 1),
                type: "diamond",
                x: minX,
                y: minY,
                width: Math.max(...xs) - minX,
                height: Math.max(...ys) - minY,
              };
            } else if (shape.kind === "triangle" || shape.kind === "polygon") {
              const first = shape.points[0]!;
              activeElementRef.current = {
                ...base,
                name:
                  shape.kind === "triangle"
                    ? `Triangle ${elements.length + 1}`
                    : `Polygon ${elements.length + 1}`,
                type: "pen",
                x: first.x,
                y: first.y,
                width: 0,
                height: 0,
                sharp: true,
                points: [...shape.points, { x: first.x, y: first.y }],
              };
            }
            setObjectNotice(
              shape.kind === "arrow" && shape.control
                ? "Snapped to curved arrow"
                : `Snapped to ${shape.kind}`,
            );
            window.setTimeout(() => setObjectNotice(null), 1300);
            redraw();
          }, 600);
        }
      }
    } else if (active.type === "cable") {
      const srcDev = cableDraftRef.current?.srcDevice;
      const start = srcDev
        ? getElementEdgePoint(srcDev, pt)
        : { x: active.x, y: active.y };
      active.x = start.x;
      active.y = start.y;
      active.width = pt.x - start.x;
      active.height = pt.y - start.y;
    } else {
      active.width = pt.x - active.x;
      active.height = pt.y - active.y;
    }
    redraw();
  };

  const handlePointerUp = () => {
    clearHoldTimer();
    holdAnchorRef.current = null;
    const cableDraft = cableDraftRef.current;
    cableDraftRef.current = null;
    if (panStartRef.current) {
      panStartRef.current = null;
      return;
    }

    if (rotateRef.current) {
      rotateRef.current = null;
      setRotateReadout(null);
      setUndoStack((stack) => [...stack.slice(-49), elements]);
      schedulePersist(elements, gridStyle, zoom, offset);
      return;
    }

    if (resizeRef.current) {
      resizeRef.current = null;
      setUndoStack((stack) => [...stack.slice(-49), elements]);
      schedulePersist(elements, gridStyle, zoom, offset);
      return;
    }

    if (marqueeRef.current) {
      const m = marqueeRef.current;
      const isTinyClick = Math.abs(m.width) < 4 && Math.abs(m.height) < 4;
      const ids = isTinyClick
        ? []
        : marqueeModeRef.current === "ellipse"
          ? elementsInEllipse(elements, m)
          : elementsInMarquee(elements, m);
      marqueeRef.current = null;
      setSelectedIds(ids);
      if (ids.length > 0 && tool !== "select") {
        setTool("select");
      }
      redraw();
      return;
    }

    if (dragGroupRef.current) {
      const prevSnap = dragGroupRef.current.snapshot;
      dragGroupRef.current = null;
      setUndoStack((stack) => [...stack.slice(-49), prevSnap]);
      schedulePersist(elements, gridStyle, zoom, offset);
      return;
    }

    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;
    snappedShapeRef.current = false;

    const finished = activeElementRef.current;
    activeElementRef.current = null;
    if (finished) {
      if (finished.type === "cable") {
        const endPt = {
          x: finished.x + finished.width,
          y: finished.y + finished.height,
        };
        let dstDev: CanvasElement | undefined;
        for (let i = elements.length - 1; i >= 0; i -= 1) {
          const el = elements[i]!;
          if (
            el.type !== "image" ||
            el.visible === false ||
            el.id === finished.srcDeviceId
          )
            continue;
          const b = getElementBounds(el);
          if (
            endPt.x >= b.x - 16 &&
            endPt.x <= b.x + b.width + 16 &&
            endPt.y >= b.y - 16 &&
            endPt.y <= b.y + b.height + 16
          ) {
            dstDev = el;
            break;
          }
        }
        const srcDev = finished.srcDeviceId
          ? elements.find(
              (el) => el.id === finished.srcDeviceId && el.type === "image",
            )
          : (cableDraft?.srcDevice ?? undefined);
        let startPt: CanvasPoint = { x: finished.x, y: finished.y };
        let finalEnd: CanvasPoint = { x: endPt.x, y: endPt.y };
        if (srcDev && dstDev) {
          startPt = getElementEdgePoint(srcDev, getElementCenter(dstDev));
          finalEnd = getElementEdgePoint(dstDev, getElementCenter(srcDev));
        } else if (dstDev) {
          finalEnd = getElementEdgePoint(dstDev, startPt);
        } else if (srcDev) {
          startPt = getElementEdgePoint(srcDev, finalEnd);
        }
        const cType = finished.cableType ?? "straight";
        const srcPort =
          finished.srcInterface ??
          nextInterfaceLabel(
            elements,
            finished.srcDeviceId,
            undefined,
            cType,
            false,
          );
        const dstPort = nextInterfaceLabel(
          elements,
          dstDev?.id,
          dstDev?.name,
          cType,
          true,
        );
        const completed: CanvasElement = {
          ...finished,
          x: startPt.x,
          y: startPt.y,
          width: finalEnd.x - startPt.x,
          height: finalEnd.y - startPt.y,
          dstDeviceId: dstDev?.id,
          srcInterface: srcPort,
          dstInterface: dstPort,
          name: cableLayerName({
            ...finished,
            srcInterface: srcPort,
            dstInterface: dstPort,
          }),
        };
        if (Math.hypot(completed.width, completed.height) >= 12) {
          commitElements((prev) => [...prev, completed]);
          setSelectedIds([completed.id]);
        }
      } else {
        commitElements((prev) => [...prev, finished]);
      }
    }
  };

  const handleDoubleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const pt = toWorld(e.clientX, e.clientY);

    // Double-click an interface badge to edit that port number inline.
    for (let i = elements.length - 1; i >= 0; i -= 1) {
      const el = elements[i]!;
      if (el.type !== "cable" || el.locked) continue;
      const field = hitTestCableInterfaceBadge(el, pt);
      if (field) {
        startInlineInterfaceEdit(el, field);
        return;
      }
    }

    // Double-click a device image or its label to rename the device inline.
    for (let i = elements.length - 1; i >= 0; i -= 1) {
      const el = elements[i]!;
      if (el.type !== "image" || el.locked) continue;
      if (hitTestElement(el, pt) || hitTestDeviceLabel(el, pt)) {
        startInlineDeviceEdit(el);
        return;
      }
    }

    for (let i = elements.length - 1; i >= 0; i -= 1) {
      const el = elements[i]!;
      if (
        !el.locked &&
        (el.type === "text" || el.type === "sticky") &&
        hitTestElement(el, pt)
      ) {
        setSelectedIds([el.id]);
        editingOpenedAtRef.current = Date.now();
        textEditSessionRef.current = {
          beforeElements: elements,
          elementId: el.id,
          isNew: false,
        };
        const value = el.text ?? "";
        if (el.type === "text") {
          setElements((prev) =>
            prev.map((item) =>
              item.id === el.id ? applyTextAutoSize(item, value) : item,
            ),
          );
        }
        setEditingText({ id: el.id, value });
        return;
      }
    }

    // Short cables without a visible badge still open the full interface editor.
    for (let i = elements.length - 1; i >= 0; i -= 1) {
      const el = elements[i]!;
      if (el.type === "cable" && !el.locked && hitTestElement(el, pt)) {
        setSelectedIds([el.id]);
        setTool("select");
        setOpenPanel("properties");
        return;
      }
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.1 : 0.9;
      setZoom((z) =>
        Math.max(0.25, Math.min(4, Number((z * factor).toFixed(2)))),
      );
    } else {
      setOffset((o) => ({ x: o.x - e.deltaX, y: o.y - e.deltaY }));
    }
  };

  const handleInlineTextChange = (value: string) => {
    const targetId = editingText?.id;
    if (!targetId) return;
    setEditingText((prev) => (prev ? { ...prev, value } : prev));
    setElements((prev) =>
      prev.map((el) => {
        if (el.id !== targetId) return el;
        if (el.type === "text") return applyTextAutoSize(el, value);
        if (el.type === "sticky") return applyStickyAutoSize(el, value);
        return el;
      }),
    );
  };

  const commitInlineText = () => {
    if (!editingText) return;
    const rawValue = editingText.value;
    const targetId = editingText.id;
    const session = textEditSessionRef.current;
    textEditSessionRef.current = null;
    setEditingText(null);

    const target = elements.find((el) => el.id === targetId);
    if (!target) return;

    const removesTarget = target.type === "text" && !rawValue.trim();
    const nextElements = elements
      .filter((el) => !(el.id === targetId && removesTarget))
      .map((el) => {
        if (el.id !== targetId) return el;
        if (el.type === "text") return applyTextAutoSize(el, rawValue);
        if (el.type === "sticky") return applyStickyAutoSize(el, rawValue);
        return el;
      });

    if (removesTarget) {
      setSelectedIds((prev) => prev.filter((id) => id !== targetId));
    }
    setElements(nextElements);

    // Cancelling a brand-new empty text leaves the scene unchanged.
    if (session?.isNew && removesTarget) return;

    if (session) {
      setUndoStack((stack) => [...stack.slice(-49), session.beforeElements]);
      setRedoStack([]);
    }
    schedulePersist(nextElements, gridStyle, zoom, offset);
  };

  const startInlineDeviceEdit = (el: CanvasElement) => {
    if (el.locked || el.type !== "image") return;
    inlineLabelEditSnapshotRef.current = elements;
    setSelectedIds([el.id]);
    setTool("select");
    setInlineLabelEdit({ kind: "device", id: el.id, value: el.name ?? "" });
  };

  const startInlineInterfaceEdit = (
    el: CanvasElement,
    field: "srcInterface" | "dstInterface",
  ) => {
    if (el.locked || el.type !== "cable") return;
    inlineLabelEditSnapshotRef.current = elements;
    setSelectedIds([el.id]);
    setTool("select");
    setInlineLabelEdit({
      kind: "interface",
      id: el.id,
      field,
      value: el[field] ?? "",
    });
  };

  const cancelInlineLabelEdit = () => {
    inlineLabelEditSnapshotRef.current = null;
    setInlineLabelEdit(null);
  };

  const commitInlineLabelEdit = () => {
    const edit = inlineLabelEdit;
    if (!edit) return;
    const before = inlineLabelEditSnapshotRef.current;
    inlineLabelEditSnapshotRef.current = null;
    setInlineLabelEdit(null);
    if (!before) return;

    if (edit.kind === "device") {
      const target = elements.find((el) => el.id === edit.id);
      if (!target || target.type !== "image" || target.locked) return;
      const nextName = edit.value.trim();
      const nextShowLabel = nextName.length > 0;
      if (
        (target.name ?? "") === nextName &&
        Boolean(target.showLabel) === nextShowLabel
      )
        return;
      const nextElements = elements.map((el) =>
        el.id === edit.id
          ? { ...el, name: nextName, showLabel: nextShowLabel }
          : el,
      );
      setElements(nextElements);
      setUndoStack((stack) => [...stack.slice(-49), before]);
      setRedoStack([]);
      schedulePersist(nextElements, gridStyle, zoom, offset);
      return;
    }

    const target = elements.find((el) => el.id === edit.id);
    if (!target || target.type !== "cable" || target.locked) return;
    const nextValue = edit.value.trim();
    if ((target[edit.field] ?? "") === nextValue) return;
    const patched = { ...target, [edit.field]: nextValue };
    const replacement = { ...patched, name: cableLayerName(patched) };
    const nextElements = elements.map((el) =>
      el.id === edit.id ? replacement : el,
    );
    setElements(nextElements);
    setUndoStack((stack) => [...stack.slice(-49), before]);
    setRedoStack([]);
    schedulePersist(nextElements, gridStyle, zoom, offset);
  };

  const handleExportSvg = () => {
    const svg = exportSceneToSvg(elements, canvasBg);
    const blob = new Blob([svg], { type: "image/svg+xml" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "project-canvas.svg";
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportPng = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const url = canvas.toDataURL("image/png");
    const a = document.createElement("a");
    a.href = url;
    a.download = "project-canvas.png";
    a.click();
  }, []);

  const handleExportSvgRef = useRef(handleExportSvg);
  handleExportSvgRef.current = handleExportSvg;
  useEffect(() => {
    const onPng = () => handleExportPng();
    const onSvg = () => handleExportSvgRef.current();
    window.addEventListener("project-canvas:export-png", onPng);
    window.addEventListener("project-canvas:export-svg", onSvg);
    return () => {
      window.removeEventListener("project-canvas:export-png", onPng);
      window.removeEventListener("project-canvas:export-svg", onSvg);
    };
  }, [handleExportPng]);

  const updateElementById = (id: string, patch: Partial<CanvasElement>) => {
    commitElements((prev) => {
      const target = prev.find((el) => el.id === id);
      if (!target) return prev;
      const next = prev.map((el) => (el.id === id ? { ...el, ...patch } : el));
      const movedImage =
        target.type === "image" &&
        ("x" in patch ||
          "y" in patch ||
          "width" in patch ||
          "height" in patch ||
          "rotation" in patch ||
          "flipX" in patch ||
          "flipY" in patch);
      return movedImage ? syncConnectedCables(next) : next;
    });
  };

  const updateCableInterface = (
    id: string,
    field: "srcInterface" | "dstInterface",
    value: string,
  ) => {
    commitElements((prev) => {
      let changed = false;
      const next = prev.map((el) => {
        if (el.id !== id || el.type !== "cable") return el;
        if ((el[field] ?? "") === value) return el;
        changed = true;
        const patched = { ...el, [field]: value };
        return { ...patched, name: cableLayerName(patched) };
      });
      return changed ? next : prev;
    });
  };

  const updateSelectedElements = (patch: Partial<CanvasElement>) => {
    if (selectedIds.length === 0) return;
    const set = new Set(selectedIds);
    commitElements((prev) =>
      prev.map((el) =>
        set.has(el.id) && !el.locked ? { ...el, ...patch } : el,
      ),
    );
  };

  const toggleFlipSelected = useCallback(
    (axis: "x" | "y") => {
      if (selectedIds.length === 0) return;
      const set = new Set(selectedIds);
      commitElements((prev) =>
        prev.map((el) => {
          if (!set.has(el.id) || el.locked) return el;
          return axis === "x"
            ? { ...el, flipX: !el.flipX }
            : { ...el, flipY: !el.flipY };
        }),
      );
    },
    [commitElements, selectedIds],
  );

  const reorderLayer = (id: string, direction: "up" | "down") => {
    commitElements((prev) => {
      const idx = prev.findIndex((el) => el.id === id);
      if (idx === -1) return prev;
      const swapIdx = direction === "up" ? idx + 1 : idx - 1;
      if (swapIdx < 0 || swapIdx >= prev.length) return prev;
      const next = [...prev];
      const temp = next[idx]!;
      next[idx] = next[swapIdx]!;
      next[swapIdx] = temp;
      return next;
    });
  };

  const openToolContextMenu = (
    targetTool: CanvasTool,
    clientX: number,
    clientY: number,
  ) => {
    setTool(targetTool);
    const menuWidth = 248;
    const menuHeight =
      targetTool === "pen" || targetTool === "marker" || targetTool === "text"
        ? 540
        : 340;
    const clampedX = Math.max(
      8,
      Math.min(clientX + 6, window.innerWidth - menuWidth - 12),
    );
    const clampedY = Math.max(
      8,
      Math.min(clientY, window.innerHeight - menuHeight - 12),
    );
    setToolMenu({ tool: targetTool, x: clampedX, y: clampedY });
  };

  const openCanvasContextMenu = (clientX: number, clientY: number) => {
    const pt = toWorld(clientX, clientY);
    let hitId: string | null = null;
    for (let i = elements.length - 1; i >= 0; i -= 1) {
      const el = elements[i]!;
      if (hitTestElement(el, pt)) {
        hitId = el.id;
        break;
      }
    }
    if (hitId) {
      if (!selectedIds.includes(hitId)) {
        setSelectedIds([hitId]);
      }
    }
    setToolMenu(null);
    const menuWidth = 224;
    const menuHeight = hitId || selectedIds.length > 0 ? 390 : 280;
    const clampedX = Math.max(
      8,
      Math.min(clientX + 4, window.innerWidth - menuWidth - 12),
    );
    const clampedY = Math.max(
      8,
      Math.min(clientY, window.innerHeight - menuHeight - 12),
    );
    setCanvasMenu({ x: clampedX, y: clampedY, worldPt: pt, hitId });
  };

  // Close tool context menu or canvas context menu on outside click or Escape
  useEffect(() => {
    if (!toolMenu && !canvasMenu) return;
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('[data-tool-context-menu="true"]')) return;
      if (target?.closest('[data-canvas-context-menu="true"]')) return;
      setToolMenu(null);
      setCanvasMenu(null);
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setToolMenu(null);
        setCanvasMenu(null);
      }
    };
    window.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onEsc);
    return () => {
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onEsc);
    };
  }, [toolMenu, canvasMenu]);

  const cursorStyle = hoverCursor ?? getToolCursor(tool, stroke);

  return (
    <div className="flex h-full w-full min-h-0 flex-col">
      {/* Hidden native inputs for FG/BG wells and image placement */}
      <input
        ref={fgInputRef}
        type="color"
        aria-label="Foreground stroke color"
        className="sr-only"
        value={/^#[0-9a-f]{6}$/i.test(stroke) ? stroke : defaultStroke}
        onInput={(e) => {
          const val = (e.target as HTMLInputElement).value;
          setStroke(val);
          updateSelectedElements({ stroke: val });
        }}
        onChange={(e) => {
          setStroke(e.target.value);
          updateSelectedElements({ stroke: e.target.value });
        }}
      />
      <input
        ref={boardInputRef}
        type="color"
        aria-label="Custom board color"
        className="sr-only"
        value={/^#[0-9a-f]{6}$/i.test(canvasBg) ? canvasBg : defaultBoardBg}
        onChange={(e) => {
          const val = e.target.value;
          setBoardColor(val);
          schedulePersist(elements, gridStyle, zoom, offset, val);
          setBoardPickerOpen(false);
        }}
      />
      <input
        ref={bgInputRef}
        type="color"
        aria-label="Background fill color"
        className="sr-only"
        value={/^#[0-9a-f]{6}$/i.test(fill) ? fill : "#3b82f6"}
        onInput={(e) => {
          const val = (e.target as HTMLInputElement).value;
          setFill(val);
          updateSelectedElements({ fill: val });
        }}
        onChange={(e) => {
          setFill(e.target.value);
          updateSelectedElements({ fill: e.target.value });
        }}
      />
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*,.png,.jpg,.jpeg,.webp,.gif,.bmp,.svg,.ico,.tif,.tiff,.avif,.heic,.heif,.jfif"
        className="hidden"
        onChange={handleImageFilePicked}
      />

      {/* Top Studio Options Bar (like Photoshop's Tool Options Strip) */}
      <div
        className="flex h-8 shrink-0 items-center justify-between gap-2 border-b px-2.5"
        style={{
          backgroundColor: "var(--bg-sidebar)",
          borderColor: "var(--border-subtle)",
        }}
      >
        <div className="flex items-center gap-1">
          <button
            type="button"
            disabled={undoStack.length === 0}
            onClick={handleUndo}
            title="Undo (Ctrl+Z)"
            className="flex h-6 items-center gap-1 rounded px-1.5 text-[11px] disabled:opacity-35"
            style={{ color: "var(--text-secondary)" }}
          >
            <RotateCcw size={12} strokeWidth={1.5} />
            <span>Undo</span>
          </button>
          <button
            type="button"
            disabled={redoStack.length === 0}
            onClick={handleRedo}
            title="Redo (Ctrl+Shift+Z)"
            className="flex h-6 items-center gap-1 rounded px-1.5 text-[11px] disabled:opacity-35"
            style={{ color: "var(--text-secondary)" }}
          >
            <RotateCw size={12} strokeWidth={1.5} />
            <span>Redo</span>
          </button>
          <span
            className="mx-0.5 h-3.5 w-px"
            style={{ backgroundColor: "var(--border-subtle)" }}
          />
          <span
            className="px-1 text-[11px] font-medium capitalize"
            style={{ color: "var(--text-muted)" }}
          >
            {tool.replace("-", " ")}
          </span>
          <span
            className="mx-0.5 h-3.5 w-px"
            style={{ backgroundColor: "var(--border-subtle)" }}
          />
          <button
            type="button"
            onClick={() => {
              commitElements(() => []);
              setSelectedIds([]);
            }}
            title="Clear canvas"
            className="flex h-6 items-center gap-1 rounded px-1.5 text-[11px]"
            style={{ color: "var(--text-secondary)" }}
          >
            <Trash2 size={12} strokeWidth={1.5} />
            <span>Clear</span>
          </button>
        </div>

        <div className="flex items-center gap-1">
          {/* Background pattern dropdown (Plain default, Ruled notebook lines, Dots, Grid, Ruler) */}
          <div ref={bgMenuRef} className="relative">
            <button
              type="button"
              aria-label="Background pattern"
              aria-haspopup="menu"
              aria-expanded={bgMenuOpen}
              onClick={() => {
                setBgMenuOpen((o) => !o);
                setBoardPickerOpen(false);
              }}
              className="flex h-6 items-center gap-1 rounded border px-1.5 text-[10.5px] font-medium"
              style={{
                borderColor: bgMenuOpen
                  ? "var(--accent)"
                  : "var(--border-subtle)",
                backgroundColor: "var(--bg-surface)",
                color: "var(--text-primary)",
              }}
            >
              <span>
                {gridStyle === "none"
                  ? "Plain"
                  : gridStyle === "ruled"
                    ? "Ruled"
                    : gridStyle === "dots"
                      ? "Dots"
                      : gridStyle === "lines"
                        ? "Grid"
                        : "Ruler"}
              </span>
              <ChevronDown
                size={11}
                strokeWidth={1.6}
                style={{ color: "var(--text-muted)" }}
              />
            </button>

            {bgMenuOpen ? (
              <div
                role="menu"
                aria-label="Select background pattern"
                className="absolute top-7 right-0 z-50 w-40 rounded-lg border p-1 shadow-xl"
                style={{
                  backgroundColor: "var(--bg-sidebar)",
                  borderColor: "var(--border-strong)",
                }}
              >
                {(
                  [
                    { id: "none", label: "Plain", hint: "Blank canvas" },
                    { id: "ruled", label: "Ruled", hint: "Lined notebook" },
                    { id: "dots", label: "Dots", hint: "Dot matrix" },
                    { id: "lines", label: "Grid", hint: "Square grid" },
                    { id: "ruler", label: "Ruler", hint: "Scale & graph" },
                  ] as const
                ).map((item) => {
                  const active = gridStyle === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setGridStyle(item.id);
                        setBgMenuOpen(false);
                        schedulePersist(elements, item.id, zoom, offset);
                      }}
                      className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-[11px] transition-colors"
                      style={{
                        backgroundColor: active
                          ? "var(--accent-soft)"
                          : "transparent",
                        color: active
                          ? "var(--accent-text)"
                          : "var(--text-primary)",
                      }}
                    >
                      {/* Mini visual preview swatch */}
                      <span
                        className="h-4 w-5 shrink-0 rounded-[3px] border"
                        style={{
                          borderColor: active
                            ? "var(--accent)"
                            : "var(--border-subtle)",
                          backgroundColor: "var(--bg-surface)",
                          backgroundImage:
                            item.id === "ruled"
                              ? "repeating-linear-gradient(to bottom, transparent 0 4px, rgba(56,152,214,0.75) 4px 5px)"
                              : item.id === "dots"
                                ? "radial-gradient(circle, currentColor 0.8px, transparent 0.8px)"
                                : item.id === "lines"
                                  ? "linear-gradient(to right, rgba(148,163,184,0.45) 1px, transparent 1px), linear-gradient(to bottom, rgba(148,163,184,0.45) 1px, transparent 1px)"
                                  : item.id === "ruler"
                                    ? "linear-gradient(to right, rgba(59,130,246,0.5) 1px, transparent 1px), linear-gradient(to bottom, rgba(59,130,246,0.5) 1px, transparent 1px)"
                                    : undefined,
                          backgroundSize:
                            item.id === "dots"
                              ? "5px 5px"
                              : item.id === "lines" || item.id === "ruler"
                                ? "6px 6px"
                                : undefined,
                        }}
                      />
                      <span className="flex flex-col leading-tight">
                        <span className="font-medium">{item.label}</span>
                        <span
                          className="text-[9px]"
                          style={{ color: "var(--text-muted)" }}
                        >
                          {item.hint}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : null}
          </div>

          {/* Board Background Color Picker */}
          <div className="relative">
            <button
              type="button"
              title="Board background color (incl. transparent)"
              aria-label="Board color"
              aria-expanded={boardPickerOpen}
              onClick={() => setBoardPickerOpen((o) => !o)}
              className="flex h-6 items-center gap-1 rounded border px-1.5 text-[10px] font-medium"
              style={{
                borderColor: boardPickerOpen
                  ? "var(--accent)"
                  : "var(--border-subtle)",
                backgroundColor: "var(--bg-surface)",
                color: "var(--text-secondary)",
              }}
            >
              <span
                className="h-3 w-3 rounded-sm border"
                style={{
                  borderColor: "var(--text-muted)",
                  backgroundColor: isBoardTransparent
                    ? "transparent"
                    : canvasBg,
                  backgroundImage: isBoardTransparent
                    ? "linear-gradient(45deg, rgba(148,163,184,0.5) 25%, transparent 25%, transparent 75%, rgba(148,163,184,0.5) 75%), linear-gradient(45deg, rgba(148,163,184,0.5) 25%, transparent 25%, transparent 75%, rgba(148,163,184,0.5) 75%)"
                    : undefined,
                  backgroundSize: isBoardTransparent ? "6px 6px" : undefined,
                  backgroundPosition: isBoardTransparent
                    ? "0 0, 3px 3px"
                    : undefined,
                }}
              />
              <span>Board</span>
            </button>

            {boardPickerOpen ? (
              <div
                role="dialog"
                aria-label="Board color picker"
                className="absolute top-full right-0 z-50 mt-1 flex w-48 flex-col gap-2 rounded-xl border p-2.5 shadow-lg"
                style={{
                  backgroundColor: "var(--bg-sidebar)",
                  borderColor: "var(--border-strong)",
                }}
              >
                <div
                  className="flex items-center justify-between text-[11px] font-medium"
                  style={{ color: "var(--text-primary)" }}
                >
                  <span>Board color</span>
                  <button
                    type="button"
                    onClick={() => {
                      setBoardColor("");
                      schedulePersist(elements, gridStyle, zoom, offset, "");
                      setBoardPickerOpen(false);
                    }}
                    className="text-[10px]"
                    style={{ color: "var(--accent-text)" }}
                  >
                    Default
                  </button>
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {BOARD_COLOR_PRESETS.map((preset) => {
                    const active = canvasBg === preset.value;
                    const isTrans = preset.value === "transparent";
                    return (
                      <button
                        key={preset.value}
                        type="button"
                        title={preset.label}
                        aria-label={`Board ${preset.label}`}
                        onClick={() => {
                          setBoardColor(preset.value);
                          schedulePersist(
                            elements,
                            gridStyle,
                            zoom,
                            offset,
                            preset.value,
                          );
                          setBoardPickerOpen(false);
                        }}
                        className="flex h-7 w-full items-center justify-center rounded-md border"
                        style={{
                          borderColor: active
                            ? "var(--accent)"
                            : "var(--border-subtle)",
                          backgroundColor: isTrans
                            ? "var(--bg-surface)"
                            : preset.value,
                          backgroundImage: isTrans
                            ? "linear-gradient(45deg, rgba(148,163,184,0.45) 25%, transparent 25%, transparent 75%, rgba(148,163,184,0.45) 75%), linear-gradient(45deg, rgba(148,163,184,0.45) 25%, transparent 25%, transparent 75%, rgba(148,163,184,0.45) 75%)"
                            : undefined,
                          backgroundSize: isTrans ? "8px 8px" : undefined,
                          backgroundPosition: isTrans
                            ? "0 0, 4px 4px"
                            : undefined,
                        }}
                      />
                    );
                  })}
                </div>
                <button
                  type="button"
                  onClick={() => boardInputRef.current?.click()}
                  className="h-6 w-full rounded-md border text-[11px]"
                  style={{
                    borderColor: "var(--border-subtle)",
                    backgroundColor: "var(--bg-surface)",
                    color: "var(--text-primary)",
                  }}
                >
                  Custom color…
                </button>
              </div>
            ) : null}
          </div>

          <button
            type="button"
            onClick={() =>
              setZoom((z) => Math.max(0.25, Number((z - 0.15).toFixed(2))))
            }
            className="flex h-6 w-6 items-center justify-center rounded border"
            style={{
              borderColor: "var(--border-subtle)",
              color: "var(--text-secondary)",
            }}
          >
            <Minus size={11} strokeWidth={1.5} />
          </button>
          <button
            type="button"
            onClick={() => {
              setZoom(1);
              setOffset({ x: 0, y: 0 });
            }}
            title="Reset zoom & pan"
            className="h-6 min-w-[40px] rounded px-1 text-[11px] tabular-nums"
            style={{ color: "var(--text-secondary)" }}
          >
            {Math.round(zoom * 100)}%
          </button>
          <button
            type="button"
            onClick={() =>
              setZoom((z) => Math.min(4, Number((z + 0.15).toFixed(2))))
            }
            className="flex h-6 w-6 items-center justify-center rounded border"
            style={{
              borderColor: "var(--border-subtle)",
              color: "var(--text-secondary)",
            }}
          >
            <Plus size={11} strokeWidth={1.5} />
          </button>

          <span
            className="mx-0.5 h-3.5 w-px"
            style={{ backgroundColor: "var(--border-subtle)" }}
          />

          <button
            type="button"
            onClick={() => setAutoShape((v) => !v)}
            aria-pressed={autoShape}
            title={
              autoShape
                ? "Auto-correct shapes ON — draw a circle, triangle, rect, diamond, line, or straight/curved arrow and hold pen still for a second"
                : "Auto-correct shapes OFF — pure freehand drawing"
            }
            className="flex h-6 items-center gap-1 rounded border px-1.5 text-[11px] font-medium"
            style={{
              borderColor: autoShape ? "var(--accent)" : "var(--border-subtle)",
              backgroundColor: autoShape
                ? "var(--accent-soft)"
                : "var(--bg-surface)",
              color: autoShape ? "var(--accent-text)" : "var(--text-secondary)",
            }}
          >
            <Wand2 size={11} strokeWidth={1.6} />
            <span>Auto</span>
          </button>
          <button
            type="button"
            onClick={() =>
              setOpenPanel((p) => (p === "properties" ? null : "properties"))
            }
            title="Toggle Properties panel"
            className="flex h-6 items-center gap-1 rounded border px-1.5 text-[11px] font-medium"
            style={{
              borderColor:
                openPanel === "properties"
                  ? "var(--accent)"
                  : "var(--border-subtle)",
              backgroundColor:
                openPanel === "properties"
                  ? "var(--accent-soft)"
                  : "var(--bg-surface)",
              color:
                openPanel === "properties"
                  ? "var(--accent-text)"
                  : "var(--text-secondary)",
            }}
          >
            <SlidersHorizontal size={11} strokeWidth={1.5} />
            <span>Properties</span>
          </button>
          <button
            type="button"
            onClick={() =>
              setOpenPanel((p) => (p === "layers" ? null : "layers"))
            }
            title="Toggle Layers panel"
            className="flex h-6 items-center gap-1 rounded border px-1.5 text-[11px] font-medium tabular-nums"
            style={{
              borderColor:
                openPanel === "layers"
                  ? "var(--accent)"
                  : "var(--border-subtle)",
              backgroundColor:
                openPanel === "layers"
                  ? "var(--accent-soft)"
                  : "var(--bg-surface)",
              color:
                openPanel === "layers"
                  ? "var(--accent-text)"
                  : "var(--text-secondary)",
            }}
          >
            <Layers size={11} strokeWidth={1.5} />
            <span>Layers ({elements.length})</span>
          </button>
        </div>
      </div>

      {/* Main 3-column Photoshop-style workspace */}
      <div className="flex min-h-0 flex-1">
        {/* Left Single-Column Photoshop-Style Toolbox (small icons, all tools visible) */}
        <aside
          aria-label="Drawing tools"
          className="flex w-[42px] shrink-0 flex-col items-center justify-between border-r py-1"
          style={{
            backgroundColor: "var(--bg-sidebar)",
            borderColor: "var(--border-subtle)",
          }}
        >
          <div className="flex w-full flex-col items-center gap-px overflow-x-hidden overflow-y-auto px-1">
            {TOOL_GROUPS.map((group, gIdx) => (
              <React.Fragment key={gIdx}>
                {gIdx > 0 ? (
                  <div
                    className="my-[3px] h-px w-5 shrink-0"
                    style={{ backgroundColor: "var(--border-subtle)" }}
                  />
                ) : null}
                {group.map((item) => {
                  const Icon = item.icon;
                  const active = tool === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      title={`${item.label} (${item.shortcut}) — Right-click for options`}
                      aria-label={item.label}
                      onClick={() => selectTool(item.id)}
                      onContextMenu={(e) => {
                        e.preventDefault();
                        openToolContextMenu(item.id, e.clientX, e.clientY);
                      }}
                      className="flex h-[19px] w-[26px] shrink-0 items-center justify-center rounded transition-colors"
                      style={{
                        backgroundColor: active
                          ? "var(--accent-soft)"
                          : "transparent",
                        color: active
                          ? "var(--accent-text)"
                          : "var(--text-secondary)",
                        border: active
                          ? "1px solid var(--accent)"
                          : "1px solid transparent",
                      }}
                    >
                      <Icon
                        size={13}
                        strokeWidth={item.id === "round-rect" ? 2.1 : 1.6}
                      />
                    </button>
                  );
                })}
              </React.Fragment>
            ))}

            {/* Zoom In & Zoom Out right inside the single-column toolbox */}
            <div
              className="my-0.5 h-px w-5 shrink-0"
              style={{ backgroundColor: "var(--border-subtle)" }}
            />
            <button
              type="button"
              title="Zoom in (+)"
              aria-label="Zoom in"
              onClick={() =>
                setZoom((z) => Math.min(4, Number((z * 1.2).toFixed(2))))
              }
              className="flex h-[19px] w-[26px] shrink-0 items-center justify-center rounded transition-colors"
              style={{ color: "var(--text-secondary)" }}
            >
              <ZoomIn size={13} strokeWidth={1.6} />
            </button>
            <button
              type="button"
              title="Zoom out (-)"
              aria-label="Zoom out"
              onClick={() =>
                setZoom((z) => Math.max(0.25, Number((z / 1.2).toFixed(2))))
              }
              className="flex h-[19px] w-[26px] shrink-0 items-center justify-center rounded transition-colors"
              style={{ color: "var(--text-secondary)" }}
            >
              <ZoomOut size={13} strokeWidth={1.6} />
            </button>

            {/* Objects PNG Library & Quick Upload */}
            <div
              className="my-[3px] h-px w-5 shrink-0"
              style={{ backgroundColor: "var(--border-subtle)" }}
            />
            <button
              type="button"
              title="Objects library — PNGs & stamps (Shift+O)"
              aria-label="Objects library"
              aria-pressed={objectsOpen}
              onClick={() => setObjectsOpen((o) => !o)}
              className="flex h-[19px] w-[26px] shrink-0 items-center justify-center rounded transition-colors"
              style={{
                backgroundColor: objectsOpen
                  ? "var(--accent-soft)"
                  : "transparent",
                color: objectsOpen
                  ? "var(--accent-text)"
                  : "var(--text-secondary)",
                border: objectsOpen
                  ? "1px solid var(--accent)"
                  : "1px solid transparent",
              }}
            >
              <Shapes size={13} strokeWidth={1.6} />
            </button>
            <button
              type="button"
              title="Upload image — PNG, JPG, WebP, GIF, SVG, BMP, AVIF, ICO, TIFF, HEIC (G)"
              aria-label="Upload object image"
              onClick={openImagePicker}
              className="flex h-[19px] w-[26px] shrink-0 items-center justify-center rounded transition-colors"
              style={{ color: "var(--text-secondary)" }}
            >
              <ImagePlus size={13} strokeWidth={1.6} />
            </button>
          </div>

          {/* Compact Foreground / Background Color Wells */}
          <div
            className="mt-1 flex w-full shrink-0 flex-col items-center gap-1 border-t pt-1.5"
            style={{ borderColor: "var(--border-subtle)" }}
          >
            <div className="relative h-8 w-8 shrink-0">
              {/* Background / Fill swatch */}
              <button
                type="button"
                title="Background / Fill color (includes Transparent)"
                aria-label="Background fill color"
                onClick={() => setWellPicker((w) => (w === "bg" ? null : "bg"))}
                className="absolute right-0 bottom-0 h-[18px] w-[18px] rounded-sm border"
                style={{
                  backgroundColor:
                    fill === "transparent" ? "var(--bg-surface)" : fill,
                  backgroundImage:
                    fill === "transparent"
                      ? "linear-gradient(45deg, rgba(148,163,184,0.35) 25%, transparent 25%, transparent 75%, rgba(148,163,184,0.35) 75%), linear-gradient(45deg, rgba(148,163,184,0.35) 25%, transparent 25%, transparent 75%, rgba(148,163,184,0.35) 75%)"
                      : undefined,
                  backgroundSize:
                    fill === "transparent" ? "6px 6px" : undefined,
                  backgroundPosition:
                    fill === "transparent" ? "0 0, 3px 3px" : undefined,
                  borderColor:
                    wellPicker === "bg" ? "var(--accent)" : "var(--text-muted)",
                }}
              />
              {/* Foreground / Stroke swatch */}
              <button
                type="button"
                title="Foreground / Stroke color (includes Transparent)"
                aria-label="Foreground stroke color"
                onClick={() => setWellPicker((w) => (w === "fg" ? null : "fg"))}
                className="absolute top-0 left-0 h-[18px] w-[18px] rounded-sm border"
                style={{
                  backgroundColor:
                    stroke === "transparent" ? "var(--bg-surface)" : stroke,
                  backgroundImage:
                    stroke === "transparent"
                      ? "linear-gradient(135deg, transparent 44%, #ef4444 45%, #ef4444 55%, transparent 56%)"
                      : undefined,
                  borderColor:
                    wellPicker === "fg" ? "var(--accent)" : "var(--text-muted)",
                }}
              />
              {/* Swap button */}
              <button
                type="button"
                title="Swap colors (X)"
                aria-label="Swap foreground and background colors"
                onClick={swapColors}
                className="absolute -top-0.5 -right-0.5 flex h-3 w-3 items-center justify-center rounded-sm border"
                style={{
                  backgroundColor: "var(--bg-surface)",
                  borderColor: "var(--border-subtle)",
                  color: "var(--text-secondary)",
                }}
              >
                <ArrowLeftRight size={8} strokeWidth={1.75} />
              </button>
            </div>
          </div>
        </aside>

        {/* Infinite canvas viewport (checkerboard behind canvas when board is transparent) */}
        <div
          className="relative min-w-0 flex-1 overflow-hidden"
          style={
            isBoardTransparent
              ? {
                  backgroundColor: theme === "dark" ? "#16181d" : "#ffffff",
                  backgroundImage:
                    theme === "dark"
                      ? "linear-gradient(45deg, rgba(255,255,255,0.06) 25%, transparent 25%, transparent 75%, rgba(255,255,255,0.06) 75%), linear-gradient(45deg, rgba(255,255,255,0.06) 25%, transparent 25%, transparent 75%, rgba(255,255,255,0.06) 75%)"
                      : "linear-gradient(45deg, rgba(15,23,42,0.08) 25%, transparent 25%, transparent 75%, rgba(15,23,42,0.08) 75%), linear-gradient(45deg, rgba(15,23,42,0.08) 25%, transparent 25%, transparent 75%, rgba(15,23,42,0.08) 75%)",
                  backgroundSize: "16px 16px",
                  backgroundPosition: "0 0, 8px 8px",
                }
              : undefined
          }
        >
          <canvas
            ref={canvasRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            onDragOver={handleCanvasDragOver}
            onDrop={handleCanvasDrop}
            onDoubleClick={handleDoubleClick}
            onContextMenu={(e) => {
              e.preventDefault();
              openCanvasContextMenu(e.clientX, e.clientY);
            }}
            onWheel={handleWheel}
            style={{
              width: "100%",
              height: "100%",
              display: "block",
              touchAction: "none",
              cursor: cursorStyle,
            }}
          />

          {inlineLabelEdit
            ? (() => {
                const target = elements.find(
                  (el) => el.id === inlineLabelEdit.id,
                );
                if (!target) return null;
                let anchor: CanvasPoint | null = null;
                if (
                  inlineLabelEdit.kind === "device" &&
                  target.type === "image"
                ) {
                  anchor = getDeviceLabelWorldAnchor(target);
                } else if (
                  inlineLabelEdit.kind === "interface" &&
                  target.type === "cable"
                ) {
                  const anchors = getCableInterfaceWorldAnchors(target);
                  anchor =
                    inlineLabelEdit.field === "srcInterface"
                      ? (anchors.src ?? null)
                      : (anchors.dst ?? null);
                }
                if (!anchor) return null;
                const isInterface = inlineLabelEdit.kind === "interface";
                const screenLeft = anchor.x * zoom + offset.x;
                const screenTop = anchor.y * zoom + offset.y;
                const editorWidth = Math.min(
                  240,
                  Math.max(
                    isInterface ? 88 : 116,
                    inlineLabelEdit.value.length * (isInterface ? 6.7 : 6.8) +
                      30,
                  ),
                );
                return (
                  <input
                    ref={inlineLabelInputRef}
                    type="text"
                    autoFocus
                    spellCheck={false}
                    aria-label={
                      isInterface
                        ? inlineLabelEdit.field === "srcInterface"
                          ? "Edit From port"
                          : "Edit To port"
                        : "Edit device name"
                    }
                    value={inlineLabelEdit.value}
                    onChange={(e) =>
                      setInlineLabelEdit((prev) =>
                        prev ? { ...prev, value: e.target.value } : prev,
                      )
                    }
                    onBlur={commitInlineLabelEdit}
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => e.stopPropagation()}
                    onDoubleClick={(e) => e.stopPropagation()}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        e.stopPropagation();
                        commitInlineLabelEdit();
                      } else if (e.key === "Escape") {
                        e.preventDefault();
                        e.stopPropagation();
                        cancelInlineLabelEdit();
                      } else {
                        e.stopPropagation();
                      }
                    }}
                    className="outline-none"
                    style={{
                      position: "absolute",
                      left: screenLeft,
                      top: screenTop,
                      transform: "translate(-50%, -50%)",
                      zIndex: 41,
                      width: editorWidth,
                      height: 24,
                      padding: "0 6px",
                      textAlign: "center",
                      fontFamily: isInterface
                        ? "ui-monospace, SFMono-Regular, Menlo, monospace"
                        : "Inter, -apple-system, sans-serif",
                      fontSize: isInterface ? 10 : 11,
                      fontWeight: 600,
                      color: "var(--text-primary)",
                      backgroundColor: "var(--bg-surface)",
                      border: "1px solid var(--accent)",
                      borderRadius: 5,
                      boxShadow: "0 4px 14px rgba(0, 0, 0, 0.28)",
                    }}
                  />
                );
              })()
            : null}

          {editingText && editingElement
            ? (() => {
                const isTextEditor = editingElement.type === "text";
                const fontSize = isTextEditor
                  ? (editingElement.fontSize ?? DEFAULT_TEXT_FONT_SIZE)
                  : 13;
                const editorLeft = isTextEditor
                  ? editingElement.x
                  : editingElement.x + 12;
                const editorTop = isTextEditor
                  ? editingElement.y
                  : editingElement.y + 12;
                const editorWidth = isTextEditor
                  ? editingElement.width
                  : Math.max(24, editingElement.width - 24);
                const editorHeight = isTextEditor
                  ? editingElement.height
                  : Math.max(24, editingElement.height - 24);
                const editorStyle: React.CSSProperties = {
                  position: "absolute",
                  left: editorLeft * zoom + offset.x,
                  top: editorTop * zoom + offset.y,
                  width: Math.max(1, editorWidth * zoom),
                  height: Math.max(1, editorHeight * zoom),
                  zIndex: 40,
                  boxSizing: "border-box",
                  padding: isTextEditor
                    ? `${TEXT_PADDING_Y * zoom}px ${TEXT_PADDING_X * zoom}px`
                    : 0,
                  margin: 0,
                  fontFamily: isTextEditor
                    ? getTextFontFamily(editingElement.fontFamily)
                    : getTextFontFamily("sans"),
                  fontWeight: isTextEditor
                    ? editingElement.fontBold
                      ? 700
                      : TEXT_FONT_WEIGHT
                    : 500,
                  fontStyle:
                    isTextEditor && editingElement.fontItalic
                      ? "italic"
                      : "normal",
                  fontSize: fontSize * zoom,
                  lineHeight: isTextEditor ? TEXT_LINE_HEIGHT_RATIO : 18 / 13,
                  background: "transparent",
                  color: editingElement.stroke,
                  caretColor: editingElement.stroke,
                  border: "none",
                  borderRadius: 0,
                  outline: "none",
                  resize: "none",
                  overflow: "hidden",
                  whiteSpace: isTextEditor ? "pre" : "pre-wrap",
                };
                return (
                  <textarea
                    ref={textInputRef}
                    autoFocus
                    spellCheck={false}
                    value={editingText.value}
                    onChange={(e) => handleInlineTextChange(e.target.value)}
                    onBlur={() => {
                      // Ignore synthetic blur immediately after mounting from canvas pointerdown
                      if (Date.now() - editingOpenedAtRef.current < 120) {
                        textInputRef.current?.focus();
                        return;
                      }
                      commitInlineText();
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Escape") {
                        e.preventDefault();
                        commitInlineText();
                      } else if (e.key === "Enter" && !e.shiftKey) {
                        e.preventDefault();
                        commitInlineText();
                      }
                    }}
                    placeholder={
                      isTextEditor ? TEXT_EMPTY_PLACEHOLDER : undefined
                    }
                    wrap={isTextEditor ? "off" : "soft"}
                    className={
                      isTextEditor ? "placeholder:text-slate-400" : undefined
                    }
                    style={editorStyle}
                  />
                );
              })()
            : null}

          {/* Inline FG/BG Color Picker Popover with separate Transparent option & RGB trigger */}
          {wellPicker ? (
            <div
              role="dialog"
              aria-label={
                wellPicker === "fg"
                  ? "Foreground color picker"
                  : "Fill color picker"
              }
              className="absolute bottom-2 left-2 z-50 flex w-56 flex-col gap-2.5 rounded-xl border p-3 shadow-xl"
              style={{
                backgroundColor: "var(--bg-sidebar)",
                borderColor: "var(--border-strong)",
              }}
            >
              <div
                className="flex items-center justify-between text-[11px] font-medium"
                style={{ color: "var(--text-primary)" }}
              >
                <span>
                  {wellPicker === "fg"
                    ? "Stroke / Foreground color"
                    : "Fill / Background color"}
                </span>
                <button
                  type="button"
                  aria-label="Close color picker"
                  onClick={() => setWellPicker(null)}
                  style={{ color: "var(--text-muted)" }}
                >
                  <X size={12} strokeWidth={1.6} />
                </button>
              </div>

              {/* Explicit separate Transparent button */}
              <button
                type="button"
                onClick={() => {
                  if (wellPicker === "fg") {
                    setStroke("transparent");
                    updateSelectedElements({ stroke: "transparent" });
                  } else {
                    setFill("transparent");
                    updateSelectedElements({ fill: "transparent" });
                  }
                  setWellPicker(null);
                }}
                className="flex h-7 w-full items-center justify-center gap-2 rounded-md border text-[11px] font-medium"
                style={{
                  borderColor:
                    (wellPicker === "fg" ? stroke : fill) === "transparent"
                      ? "var(--accent)"
                      : "var(--border-subtle)",
                  backgroundColor: "var(--bg-surface)",
                  color: "var(--text-primary)",
                }}
              >
                <span
                  className="h-3.5 w-3.5 rounded-sm border"
                  style={{
                    borderColor: "var(--text-muted)",
                    backgroundImage:
                      "linear-gradient(45deg, rgba(148,163,184,0.45) 25%, transparent 25%, transparent 75%, rgba(148,163,184,0.45) 75%), linear-gradient(45deg, rgba(148,163,184,0.45) 25%, transparent 25%, transparent 75%, rgba(148,163,184,0.45) 75%)",
                    backgroundSize: "6px 6px",
                    backgroundPosition: "0 0, 3px 3px",
                  }}
                />
                <span>
                  Transparent (No {wellPicker === "fg" ? "Stroke" : "Fill"})
                </span>
              </button>

              {/* Preset swatches */}
              <div className="flex flex-wrap gap-1.5">
                {(wellPicker === "fg" ? STROKE_PALETTE : FILL_PALETTE)
                  .filter((s) => s !== "transparent")
                  .map((swatch) => (
                    <button
                      key={swatch}
                      type="button"
                      onClick={() => {
                        if (wellPicker === "fg") {
                          setStroke(swatch);
                          updateSelectedElements({ stroke: swatch });
                        } else {
                          setFill(swatch);
                          updateSelectedElements({ fill: swatch });
                        }
                        setWellPicker(null);
                      }}
                      className="h-6 w-6 rounded-md border"
                      style={{
                        backgroundColor: swatch,
                        borderColor:
                          (wellPicker === "fg" ? stroke : fill) === swatch
                            ? "var(--accent)"
                            : "var(--border-subtle)",
                      }}
                    />
                  ))}
              </div>

              {/* Opacity slider (0%..100%) */}
              <div>
                <div className="mb-1 flex items-center justify-between text-[10px]">
                  <span style={{ color: "var(--text-muted)" }}>Opacity</span>
                  <span
                    className="tabular-nums"
                    style={{ color: "var(--text-secondary)" }}
                  >
                    {Math.round((selectedElement?.opacity ?? opacity) * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={selectedElement?.opacity ?? opacity}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    setOpacity(val);
                    updateSelectedElements({ opacity: val });
                  }}
                  className="w-full accent-[#3b82f6]"
                />
              </div>

              {/* Native RGB Color Dialog trigger */}
              <button
                type="button"
                onClick={() => {
                  if (wellPicker === "fg") fgInputRef.current?.click();
                  else bgInputRef.current?.click();
                  setWellPicker(null);
                }}
                className="h-7 w-full rounded-md border text-[11px] font-medium"
                style={{
                  borderColor: "var(--border-subtle)",
                  backgroundColor: "var(--bg-elevated)",
                  color: "var(--text-primary)",
                }}
              >
                Custom RGB color…
              </button>
            </div>
          ) : null}

          {rotateReadout !== null ? (
            <div
              className="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 rounded-full border px-2.5 py-0.5 text-[11px] font-medium tabular-nums"
              style={{
                backgroundColor: "var(--bg-elevated)",
                borderColor: "var(--accent)",
                color: "var(--accent-text)",
              }}
            >
              {rotateReadout}°
            </div>
          ) : null}

          {/* On-demand PNG Object Library Popover (next to left toolbox) */}
          {objectsOpen ? (
            <div
              role="dialog"
              aria-label="Objects library"
              className="absolute top-2 left-2 flex max-h-[calc(100%-16px)] w-72 flex-col overflow-hidden rounded-xl border shadow-lg"
              style={{
                backgroundColor: "var(--bg-sidebar)",
                borderColor: "var(--border-strong)",
              }}
            >
              <div
                className="flex h-8 shrink-0 items-center justify-between border-b px-2.5"
                style={{ borderColor: "var(--border-subtle)" }}
              >
                <div className="flex min-w-0 items-center gap-1.5">
                  <span
                    className="truncate text-[11px] font-medium"
                    style={{ color: "var(--text-primary)" }}
                  >
                    Objects ({storedObjects.length + BUILT_IN_OBJECTS.length})
                  </span>
                  <span
                    className="shrink-0 rounded border px-1 py-px text-[9px] leading-none font-medium"
                    style={{
                      color: "var(--text-muted)",
                      borderColor: "var(--border-subtle)",
                    }}
                  >
                    Shift+O
                  </span>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={openImagePicker}
                    title="Upload any image format (PNG, JPG, WebP, GIF, SVG, BMP, AVIF, ICO, TIFF…)"
                    className="flex h-5 items-center gap-1 rounded px-1.5 text-[10px] font-medium"
                    style={{
                      backgroundColor: "var(--accent-soft)",
                      color: "var(--accent-text)",
                    }}
                  >
                    <Upload size={10} strokeWidth={1.6} />
                    <span>Upload</span>
                  </button>
                  <button
                    type="button"
                    aria-label="Close objects library"
                    onClick={() => setObjectsOpen(false)}
                    className="flex h-5 w-5 items-center justify-center rounded"
                    style={{ color: "var(--text-muted)" }}
                  >
                    <X size={12} strokeWidth={1.5} />
                  </button>
                </div>
              </div>

              {/* Category filter tabs */}
              <div
                className="flex shrink-0 flex-wrap items-center gap-1 border-b px-2 py-1.5"
                style={{ borderColor: "var(--border-subtle)" }}
              >
                {(
                  [
                    { id: "all", label: "All" },
                    { id: "network", label: "Net" },
                    { id: "security", label: "Sec" },
                    { id: "devices", label: "Dev" },
                    { id: "general", label: "Misc" },
                  ] as const
                ).map((cat) => {
                  const active = objectCategory === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setObjectCategory(cat.id)}
                      className="h-5 flex-1 rounded px-1 text-[9.5px] font-medium transition-colors"
                      style={{
                        backgroundColor: active
                          ? "var(--accent-soft)"
                          : "transparent",
                        color: active
                          ? "var(--accent-text)"
                          : "var(--text-muted)",
                        border: active
                          ? "1px solid var(--accent)"
                          : "1px solid transparent",
                      }}
                    >
                      {cat.label}
                    </button>
                  );
                })}
              </div>

              <div className="flex-1 overflow-y-auto p-2">
                {storedObjects.length > 0 ? (
                  <div className="mb-2.5">
                    <div
                      className="mb-1.5 text-[10px] font-medium uppercase tracking-wide"
                      style={{ color: "var(--text-muted)" }}
                    >
                      Uploaded
                    </div>
                    <div className="grid grid-cols-4 gap-1.5">
                      {storedObjects.map((item) => (
                        <div key={item.id} className="group relative">
                          <button
                            type="button"
                            title={`Click to place ${item.name} in the canvas center, or drag it onto the canvas`}
                            draggable
                            onDragStart={(e) =>
                              startObjectDrag(e, item.name, item.dataUrl, false)
                            }
                            onDragEnd={endObjectDrag}
                            onClick={() =>
                              placeImageOnCanvas(item.name, item.dataUrl)
                            }
                            className="flex h-12 w-full cursor-grab items-center justify-center overflow-hidden rounded-md border p-1 transition-colors hover:border-[#3b82f6] active:cursor-grabbing"
                            style={{
                              borderColor: "var(--border-subtle)",
                              backgroundImage:
                                "linear-gradient(45deg, rgba(148,163,184,0.16) 25%, transparent 25%, transparent 75%, rgba(148,163,184,0.16) 75%), linear-gradient(45deg, rgba(148,163,184,0.16) 25%, transparent 25%, transparent 75%, rgba(148,163,184,0.16) 75%)",
                              backgroundSize: "8px 8px",
                              backgroundPosition: "0 0, 4px 4px",
                            }}
                          >
                            <img
                              src={item.dataUrl}
                              alt={item.name}
                              className="max-h-full max-w-full object-contain"
                            />
                          </button>
                          <button
                            type="button"
                            title={`Remove ${item.name}`}
                            aria-label={`Remove ${item.name}`}
                            onClick={() => handleDeleteStoredObject(item.id)}
                            className="absolute -top-1 -right-1 hidden h-4 w-4 items-center justify-center rounded-full border group-hover:flex"
                            style={{
                              backgroundColor: "var(--bg-surface)",
                              borderColor: "var(--border-strong)",
                              color: "var(--status-danger)",
                            }}
                          >
                            <X size={9} strokeWidth={2} />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null}

                <div>
                  <div
                    className="mb-1.5 text-[10px] font-medium uppercase tracking-wide"
                    style={{ color: "var(--text-muted)" }}
                  >
                    Starter PNGs
                  </div>
                  <div className="grid grid-cols-4 gap-1.5">
                    {BUILT_IN_OBJECTS.filter(
                      (item) =>
                        objectCategory === "all" ||
                        item.category === objectCategory,
                    ).map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        title={`Click to place ${item.name} in the canvas center, or drag it onto the canvas (auto-numbered)`}
                        draggable
                        onDragStart={(e) =>
                          startObjectDrag(e, item.name, item.dataUrl, true)
                        }
                        onDragEnd={endObjectDrag}
                        onClick={() =>
                          placeImageOnCanvas(item.name, item.dataUrl, true)
                        }
                        className="flex h-14 w-full cursor-grab flex-col items-center justify-center gap-0.5 rounded-md border p-1 transition-colors hover:border-[#3b82f6] active:cursor-grabbing"
                        style={{
                          backgroundColor: "var(--bg-surface)",
                          borderColor: "var(--border-subtle)",
                        }}
                      >
                        <img
                          src={item.dataUrl}
                          alt={item.name}
                          className="h-7 w-7 object-contain"
                        />
                        <span
                          className="w-full truncate text-center text-[8.5px] leading-none"
                          style={{ color: "var(--text-muted)" }}
                        >
                          {item.name}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          ) : null}

          {/* Cable & Wireless Picker Popover (opened directly from the Cable button) */}
          {cablePickerOpen ? (
            <div
              role="dialog"
              aria-label="Cable and wireless link types"
              className="absolute top-28 left-2 z-50 flex w-64 flex-col gap-2 rounded-xl border p-2.5 shadow-xl"
              style={{
                backgroundColor: "var(--bg-sidebar)",
                borderColor: "var(--border-strong)",
              }}
            >
              <div
                className="flex items-center justify-between border-b pb-1.5"
                style={{ borderColor: "var(--border-subtle)" }}
              >
                <span className="text-[11px] font-medium" style={{ color: "var(--text-primary)" }}>
                  Cables &amp; Wireless
                </span>
                <button
                  type="button"
                  aria-label="Close cable picker"
                  onClick={() => setCablePickerOpen(false)}
                  style={{ color: "var(--text-muted)" }}
                >
                  <X size={12} strokeWidth={1.6} />
                </button>
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {CABLE_LIBRARY_ITEMS.map((item) => {
                  const active = tool === "cable" && activeCableType === item.cableType;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      title={`${item.name} — drag between devices`}
                      onClick={() => {
                        setActiveCableType(item.cableType);
                        setTool("cable");
                        setCablePickerOpen(false);
                        setObjectNotice(`${item.name} — drag between devices`);
                        window.setTimeout(() => setObjectNotice(null), 2400);
                      }}
                      className="flex h-14 w-full flex-col items-center justify-center gap-0.5 rounded-md border p-1 transition-colors hover:border-[#3b82f6]"
                      style={{
                        backgroundColor: active ? "var(--accent-soft)" : "var(--bg-surface)",
                        borderColor: active ? "var(--accent)" : "var(--border-subtle)",
                      }}
                    >
                      <img src={item.dataUrl} alt={item.name} className="h-7 w-7 object-contain" />
                      <span
                        className="w-full truncate text-center text-[8.5px] leading-none"
                        style={{ color: active ? "var(--accent-text)" : "var(--text-muted)" }}
                      >
                        {item.shortName}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}

          {selectedIds.length > 0 ? (
            <div
              role="toolbar"
              aria-label="Selection actions"
              className="absolute bottom-3 left-1/2 flex h-7 -translate-x-1/2 items-center gap-1 rounded-full border px-2 text-[11px] shadow-lg"
              style={{
                backgroundColor: "var(--bg-sidebar)",
                borderColor: "var(--border-strong)",
                color: "var(--text-primary)",
              }}
            >
              <span
                className="px-1 font-medium tabular-nums"
                style={{ color: "var(--accent-text)" }}
              >
                {selectedIds.length} selected
              </span>
              <span
                className="h-3.5 w-px"
                style={{ backgroundColor: "var(--border-subtle)" }}
              />
              <button
                type="button"
                title="Copy (Ctrl+C)"
                onClick={copySelection}
                className="flex h-5 items-center gap-1 rounded px-1.5 hover:opacity-85"
                style={{ color: "var(--text-secondary)" }}
              >
                <Copy size={11} strokeWidth={1.6} />
                <span>Copy</span>
              </button>
              <button
                type="button"
                title="Cut (Ctrl+X)"
                onClick={cutSelection}
                className="flex h-5 items-center gap-1 rounded px-1.5 hover:opacity-85"
                style={{ color: "var(--text-secondary)" }}
              >
                <Scissors size={11} strokeWidth={1.6} />
                <span>Cut</span>
              </button>
              <button
                type="button"
                title="Flip horizontal"
                aria-label="Flip horizontal"
                onClick={() => toggleFlipSelected("x")}
                className="flex h-5 items-center gap-1 rounded px-1.5 hover:opacity-85"
                style={{ color: "var(--text-secondary)" }}
              >
                <FlipHorizontal2 size={11} strokeWidth={1.6} />
                <span>Flip H</span>
              </button>
              <button
                type="button"
                title="Flip vertical"
                aria-label="Flip vertical"
                onClick={() => toggleFlipSelected("y")}
                className="flex h-5 items-center gap-1 rounded px-1.5 hover:opacity-85"
                style={{ color: "var(--text-secondary)" }}
              >
                <FlipVertical2 size={11} strokeWidth={1.6} />
                <span>Flip V</span>
              </button>
              <button
                type="button"
                title="Move tool (V)"
                onClick={() => setTool("select")}
                className="flex h-5 items-center gap-1 rounded px-1.5 hover:opacity-85"
                style={{ color: "var(--text-secondary)" }}
              >
                <MousePointer2 size={11} strokeWidth={1.6} />
                <span>Move</span>
              </button>
              <button
                type="button"
                title="Delete / Erase selected (Del)"
                onClick={deleteSelection}
                className="flex h-5 items-center gap-1 rounded px-1.5 font-medium hover:opacity-85"
                style={{
                  backgroundColor: "rgba(239, 68, 68, 0.16)",
                  color: "var(--status-danger)",
                }}
              >
                <Trash2 size={11} strokeWidth={1.6} />
                <span>Delete</span>
              </button>
              <button
                type="button"
                title="Clear selection"
                aria-label="Clear selection"
                onClick={() => setSelectedIds([])}
                className="flex h-5 w-5 items-center justify-center rounded"
                style={{ color: "var(--text-muted)" }}
              >
                <X size={11} strokeWidth={1.6} />
              </button>
            </div>
          ) : null}

          {objectNotice ? (
            <div
              role="status"
              className="pointer-events-none absolute bottom-3 left-3 rounded-lg border px-2.5 py-1 text-[11px]"
              style={{
                backgroundColor: "var(--bg-elevated)",
                borderColor: "var(--border-strong)",
                color: "var(--text-primary)",
              }}
            >
              {objectNotice}
            </div>
          ) : null}

          <WhiteboardMinimap
            key={pageKey}
            elements={elements}
            viewportWidth={viewportSize.width}
            viewportHeight={viewportSize.height}
            zoom={zoom}
            offset={offset}
            theme={theme}
            boardColor={canvasBg}
            isBoardTransparent={isBoardTransparent}
            pageLabel={pageLabel}
            renderVersion={imageLoadVersion}
            renderScene={(ctx, transform, mapWidth, mapHeight) => {
              drawBoardBackground(
                ctx,
                mapWidth,
                mapHeight,
                gridStyle,
                transform.scale,
                { x: transform.offsetX, y: transform.offsetY },
                canvasBg,
                isBoardTransparent,
                gridColor,
                theme,
                true,
              );
              ctx.save();
              ctx.translate(transform.offsetX, transform.offsetY);
              ctx.scale(transform.scale, transform.scale);
              const darkCanvas = isBoardTransparent
                ? theme === "dark"
                : isDarkHexColor(canvasBg);
              for (const el of elements) {
                if (el.type === "cable") {
                  drawElement(ctx, el, imageCacheRef.current, darkCanvas, false);
                }
              }
              for (const el of elements) {
                if (el.type !== "cable") {
                  drawElement(ctx, el, imageCacheRef.current, darkCanvas, false);
                }
              }
              for (const el of elements) {
                if (el.type === "cable") {
                  drawCableInterfaceBadges(ctx, el, darkCanvas);
                }
              }
              ctx.restore();
            }}
            onNavigate={setOffset}
          />

          {/* On-demand floating Properties / Layers panel (no fixed right sidebar) */}
          {openPanel ? (
            <div
              role="dialog"
              aria-label={
                openPanel === "layers" ? "Layers panel" : "Properties panel"
              }
              className="absolute top-3 right-3 flex max-h-[calc(100%-188px)] w-60 flex-col overflow-hidden rounded-xl border"
              style={{
                backgroundColor: "var(--bg-sidebar)",
                borderColor: "var(--border-strong)",
              }}
            >
              <div
                className="flex h-9 shrink-0 items-center justify-between border-b px-3"
                style={{ borderColor: "var(--border-subtle)" }}
              >
                <span
                  className="text-[12px] font-medium"
                  style={{ color: "var(--text-primary)" }}
                >
                  {openPanel === "layers"
                    ? `Layers (${elements.length})`
                    : "Properties"}
                </span>
                <button
                  type="button"
                  aria-label="Close panel"
                  onClick={() => setOpenPanel(null)}
                  className="flex h-6 w-6 items-center justify-center rounded"
                  style={{ color: "var(--text-muted)" }}
                >
                  <X size={13} strokeWidth={1.5} />
                </button>
              </div>

              {openPanel === "properties" ? (
                <div className="flex flex-1 flex-col gap-5 overflow-y-auto p-4">
                  <div>
                    <div
                      className="mb-2 flex items-center justify-between text-[11px] font-medium"
                      style={{ color: "var(--text-muted)" }}
                    >
                      <span>Stroke color</span>
                      <button
                        type="button"
                        title="Custom stroke color"
                        onClick={() => fgInputRef.current?.click()}
                        className="text-[10px] font-medium"
                        style={{ color: "var(--accent-text)" }}
                      >
                        Custom…
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {STROKE_PALETTE.map((swatch) => (
                        <button
                          key={swatch}
                          type="button"
                          title={
                            swatch === "transparent"
                              ? "Transparent stroke"
                              : swatch
                          }
                          onClick={() => {
                            setStroke(swatch);
                            updateSelectedElements({ stroke: swatch });
                          }}
                          className="flex h-6 w-6 items-center justify-center rounded-md border"
                          style={{
                            borderColor:
                              (selectedElement?.stroke ?? stroke) === swatch
                                ? "var(--accent)"
                                : "var(--border-subtle)",
                            backgroundColor:
                              swatch === "transparent"
                                ? "transparent"
                                : undefined,
                          }}
                        >
                          {swatch === "transparent" ? (
                            <span
                              className="h-px w-4 -rotate-45"
                              style={{
                                backgroundColor: "var(--status-danger)",
                              }}
                            />
                          ) : (
                            <span
                              className="h-4 w-4 rounded-sm"
                              style={{ backgroundColor: swatch }}
                            />
                          )}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div
                      className="mb-2 flex items-center justify-between text-[11px] font-medium"
                      style={{ color: "var(--text-muted)" }}
                    >
                      <span>Fill</span>
                      <button
                        type="button"
                        title="Custom fill color"
                        onClick={() => bgInputRef.current?.click()}
                        className="text-[10px] font-medium"
                        style={{ color: "var(--accent-text)" }}
                      >
                        Custom…
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {FILL_PALETTE.map((swatch) => (
                        <button
                          key={swatch}
                          type="button"
                          onClick={() => {
                            setFill(swatch);
                            updateSelectedElements({ fill: swatch });
                          }}
                          className="flex h-6 w-6 items-center justify-center rounded-md border"
                          style={{
                            borderColor:
                              (selectedElement?.fill ?? fill) === swatch
                                ? "var(--accent)"
                                : "var(--border-subtle)",
                            backgroundColor:
                              swatch === "transparent" ? "transparent" : swatch,
                          }}
                        >
                          {swatch === "transparent" ? (
                            <span
                              className="h-px w-4 -rotate-45"
                              style={{
                                backgroundColor: "var(--status-danger)",
                              }}
                            />
                          ) : null}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div
                      className="mb-2 text-[11px] font-medium"
                      style={{ color: "var(--text-muted)" }}
                    >
                      Stroke width
                    </div>
                    <div className="flex gap-1">
                      {WIDTH_OPTIONS.map((w) => {
                        const active =
                          (selectedElement?.strokeWidth ?? strokeWidth) === w;
                        return (
                          <button
                            key={w}
                            type="button"
                            onClick={() => {
                              setStrokeWidth(w);
                              updateSelectedElements({ strokeWidth: w });
                            }}
                            className="flex h-7 flex-1 items-center justify-center rounded-md border text-[11px] tabular-nums"
                            style={{
                              borderColor: active
                                ? "var(--accent)"
                                : "var(--border-subtle)",
                              backgroundColor: active
                                ? "var(--accent-soft)"
                                : "var(--bg-surface)",
                              color: active
                                ? "var(--accent-text)"
                                : "var(--text-secondary)",
                            }}
                          >
                            {w}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {selectedElement && selectedElement.type === "text" ? (
                    <div
                      className="flex flex-col gap-2 border-t pt-4"
                      style={{ borderColor: "var(--border-subtle)" }}
                    >
                      <div
                        className="text-[11px] font-medium"
                        style={{ color: "var(--text-muted)" }}
                      >
                        Font style
                      </div>
                      <div className="grid grid-cols-3 gap-1">
                        {TEXT_FONT_OPTIONS.map((opt) => {
                          const active = (selectedElement.fontFamily ?? textFontFamily) === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => {
                                setTextFontFamily(opt.id);
                                const updated = applyTextAutoSize(
                                  { ...selectedElement, fontFamily: opt.id },
                                  selectedElement.text ?? "",
                                );
                                updateElementById(selectedElement.id, {
                                  fontFamily: opt.id,
                                  width: updated.width,
                                  height: updated.height,
                                });
                              }}
                              className="h-7 rounded border px-1 text-[10.5px]"
                              style={{
                                fontFamily: opt.cssFamily,
                                borderColor: active ? "var(--accent)" : "var(--border-subtle)",
                                backgroundColor: active ? "var(--accent-soft)" : "var(--bg-surface)",
                                color: active ? "var(--accent-text)" : "var(--text-secondary)",
                              }}
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          aria-pressed={Boolean(selectedElement.fontBold)}
                          onClick={() => {
                            const nextBold = !selectedElement.fontBold;
                            setTextBold(nextBold);
                            const updated = applyTextAutoSize(
                              { ...selectedElement, fontBold: nextBold },
                              selectedElement.text ?? "",
                            );
                            updateElementById(selectedElement.id, {
                              fontBold: nextBold,
                              width: updated.width,
                              height: updated.height,
                            });
                          }}
                          className="h-7 flex-1 rounded border text-[11px] font-bold"
                          style={{
                            borderColor: selectedElement.fontBold ? "var(--accent)" : "var(--border-subtle)",
                            backgroundColor: selectedElement.fontBold ? "var(--accent-soft)" : "var(--bg-surface)",
                            color: selectedElement.fontBold ? "var(--accent-text)" : "var(--text-secondary)",
                          }}
                        >
                          B
                        </button>
                        <button
                          type="button"
                          aria-pressed={Boolean(selectedElement.fontItalic)}
                          onClick={() => {
                            const nextItalic = !selectedElement.fontItalic;
                            setTextItalic(nextItalic);
                            const updated = applyTextAutoSize(
                              { ...selectedElement, fontItalic: nextItalic },
                              selectedElement.text ?? "",
                            );
                            updateElementById(selectedElement.id, {
                              fontItalic: nextItalic,
                              width: updated.width,
                              height: updated.height,
                            });
                          }}
                          className="h-7 flex-1 rounded border text-[11px] italic"
                          style={{
                            borderColor: selectedElement.fontItalic ? "var(--accent)" : "var(--border-subtle)",
                            backgroundColor: selectedElement.fontItalic ? "var(--accent-soft)" : "var(--bg-surface)",
                            color: selectedElement.fontItalic ? "var(--accent-text)" : "var(--text-secondary)",
                          }}
                        >
                          I
                        </button>
                      </div>
                    </div>
                  ) : null}

                  {(selectedElement && (selectedElement.type === "pen" || selectedElement.type === "marker")) ||
                  tool === "pen" ? (
                    <div
                      className="flex flex-col gap-1.5 border-t pt-4"
                      style={{ borderColor: "var(--border-subtle)" }}
                    >
                      <div
                        className="text-[11px] font-medium"
                        style={{ color: "var(--text-muted)" }}
                      >
                        Pen brush style
                      </div>
                      <div className="grid grid-cols-3 gap-1">
                        {BRUSH_STYLES.map((bStyle) => {
                          const current = selectedElement?.brushStyle ?? activeBrushStyle;
                          const active = current === bStyle.id;
                          return (
                            <button
                              key={bStyle.id}
                              type="button"
                              title={bStyle.description}
                              onClick={() => {
                                setActiveBrushStyle(bStyle.id);
                                if (selectedElement && (selectedElement.type === "pen" || selectedElement.type === "marker")) {
                                  updateElementById(selectedElement.id, { brushStyle: bStyle.id });
                                }
                              }}
                              className="h-7 rounded border px-1 text-[10px] font-medium"
                              style={{
                                borderColor: active ? "var(--accent)" : "var(--border-subtle)",
                                backgroundColor: active ? "var(--accent-soft)" : "var(--bg-surface)",
                                color: active ? "var(--accent-text)" : "var(--text-secondary)",
                              }}
                            >
                              {bStyle.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ) : null}

                  {selectedElement && selectedElement.type === "image" ? (
                    <div
                      className="flex flex-col gap-1.5 border-t pt-4"
                      style={{ borderColor: "var(--border-subtle)" }}
                    >
                      <div className="flex items-center justify-between text-[11px]">
                        <span
                          className="font-medium"
                          style={{ color: "var(--text-muted)" }}
                        >
                          Device label
                        </span>
                        <label
                          className="flex items-center gap-1 text-[10px]"
                          style={{ color: "var(--text-secondary)" }}
                        >
                          <input
                            type="checkbox"
                            checked={Boolean(selectedElement.showLabel)}
                            onChange={(e) =>
                              updateElementById(selectedElement.id, {
                                showLabel: e.target.checked,
                              })
                            }
                          />
                          Show
                        </label>
                      </div>
                      <input
                        type="text"
                        aria-label="Device name"
                        title="Double-click the device or its label on the canvas to rename"
                        value={selectedElement.name ?? ""}
                        onChange={(e) =>
                          updateElementById(selectedElement.id, {
                            name: e.target.value,
                          })
                        }
                        placeholder="e.g. Router 1"
                        className="h-7 w-full rounded border px-2 text-[11px] outline-none"
                        style={{
                          backgroundColor: "var(--bg-surface)",
                          borderColor: "var(--border-subtle)",
                          color: "var(--text-primary)",
                        }}
                      />
                      <span
                        className="text-[10px]"
                        style={{ color: "var(--text-muted)" }}
                      >
                        Tip: double-click the device or label on the canvas to
                        edit.
                      </span>
                    </div>
                  ) : null}

                  {selectedElement && selectedElement.type === "cable" ? (
                    <div
                      className="flex flex-col gap-2 border-t pt-4"
                      style={{ borderColor: "var(--border-subtle)" }}
                    >
                      <div
                        className="text-[11px] font-medium"
                        style={{ color: "var(--text-muted)" }}
                      >
                        Cable / Link
                      </div>
                      <select
                        aria-label="Cable type"
                        value={selectedElement.cableType ?? "straight"}
                        onChange={(e) => {
                          const nextType = e.target.value as CableType;
                          const def = getCableDef(nextType);
                          updateElementById(selectedElement.id, {
                            cableType: nextType,
                            stroke: isDarkHexColor(canvasBg)
                              ? def.colorDark
                              : def.colorLight,
                            strokeWidth: def.width,
                            name: cableLayerName({
                              ...selectedElement,
                              cableType: nextType,
                            }),
                          });
                        }}
                        className="h-7 w-full rounded border px-2 text-[11px] outline-none"
                        style={{
                          backgroundColor: "var(--bg-surface)",
                          borderColor: "var(--border-subtle)",
                          color: "var(--text-primary)",
                        }}
                      >
                        {CABLE_DEFS.map((d) => (
                          <option key={d.id} value={d.id}>
                            {d.label}
                          </option>
                        ))}
                      </select>
                      <div className="grid grid-cols-2 gap-1.5">
                        <label
                          className="flex flex-col gap-0.5 text-[10px]"
                          style={{ color: "var(--text-muted)" }}
                        >
                          <span>From port</span>
                          <input
                            type="text"
                            aria-label="From port"
                            title="Double-click the From interface badge on the canvas to edit"
                            value={selectedElement.srcInterface ?? ""}
                            onChange={(e) =>
                              updateCableInterface(
                                selectedElement.id,
                                "srcInterface",
                                e.target.value,
                              )
                            }
                            placeholder="Gi0/0"
                            className="h-7 w-full rounded border px-1.5 font-mono text-[11px] outline-none"
                            style={{
                              backgroundColor: "var(--bg-surface)",
                              borderColor: "var(--border-subtle)",
                              color: "var(--text-primary)",
                            }}
                          />
                        </label>
                        <label
                          className="flex flex-col gap-0.5 text-[10px]"
                          style={{ color: "var(--text-muted)" }}
                        >
                          <span>To port</span>
                          <input
                            type="text"
                            aria-label="To port"
                            title="Double-click the To interface badge on the canvas to edit"
                            value={selectedElement.dstInterface ?? ""}
                            onChange={(e) =>
                              updateCableInterface(
                                selectedElement.id,
                                "dstInterface",
                                e.target.value,
                              )
                            }
                            placeholder="Fa0/1"
                            className="h-7 w-full rounded border px-1.5 font-mono text-[11px] outline-none"
                            style={{
                              backgroundColor: "var(--bg-surface)",
                              borderColor: "var(--border-subtle)",
                              color: "var(--text-primary)",
                            }}
                          />
                        </label>
                      </div>
                      <span
                        className="text-[10px]"
                        style={{ color: "var(--text-muted)" }}
                      >
                        Tip: double-click an interface badge on the canvas to
                        edit that port.
                      </span>
                    </div>
                  ) : null}

                  <div>
                    <div className="mb-2 flex items-center justify-between text-[11px]">
                      <span
                        className="font-medium"
                        style={{ color: "var(--text-muted)" }}
                      >
                        Opacity
                      </span>
                      <span
                        className="tabular-nums"
                        style={{ color: "var(--text-secondary)" }}
                      >
                        {Math.round(
                          (selectedElement?.opacity ?? opacity) * 100,
                        )}
                        %
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={selectedElement?.opacity ?? opacity}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        setOpacity(val);
                        updateSelectedElements({ opacity: val });
                      }}
                      className="w-full accent-[#3b82f6]"
                    />
                  </div>

                  {selectedElement ? (
                    <div
                      className="flex flex-col gap-2 border-t pt-4"
                      style={{ borderColor: "var(--border-subtle)" }}
                    >
                      <div
                        className="text-[11px] font-medium"
                        style={{ color: "var(--text-muted)" }}
                      >
                        Transform
                      </div>
                      <div className="grid grid-cols-2 gap-2 text-[11px] tabular-nums">
                        {(["x", "y", "width", "height"] as const).map(
                          (field) => (
                            <label
                              key={field}
                              className="flex items-center gap-1.5"
                            >
                              <span
                                className="w-3 uppercase"
                                style={{ color: "var(--text-muted)" }}
                              >
                                {field[0]}
                              </span>
                              <input
                                type="number"
                                value={Math.round(selectedElement[field])}
                                onChange={(e) =>
                                  updateElementById(selectedElement.id, {
                                    [field]: Number(e.target.value) || 0,
                                  })
                                }
                                className="h-6 w-full rounded border px-1.5 text-[11px] focus:outline-none"
                                style={{
                                  backgroundColor: "var(--bg-surface)",
                                  borderColor: "var(--border-subtle)",
                                  color: "var(--text-primary)",
                                }}
                              />
                            </label>
                          ),
                        )}
                      </div>
                      {/* Corner radius control for Rectangles */}
                      {selectedElement.type === "rect" ? (
                        <div className="mt-1 flex flex-col gap-1.5">
                          <div className="flex items-center justify-between text-[11px]">
                            <span
                              className="font-medium"
                              style={{ color: "var(--text-muted)" }}
                            >
                              Corner radius
                            </span>
                            <span
                              className="tabular-nums"
                              style={{ color: "var(--text-secondary)" }}
                            >
                              {Math.round(selectedElement.borderRadius ?? 0)} px
                            </span>
                          </div>
                          <input
                            type="range"
                            min={0}
                            max={64}
                            step={1}
                            value={Math.round(
                              selectedElement.borderRadius ?? 0,
                            )}
                            onChange={(e) => {
                              const val = Number(e.target.value);
                              setRectRadius(val);
                              updateElementById(selectedElement.id, {
                                borderRadius: val,
                              });
                            }}
                            className="w-full accent-[#3b82f6]"
                          />
                          <div className="flex gap-1">
                            {[0, 8, 16, 32].map((r) => (
                              <button
                                key={r}
                                type="button"
                                onClick={() => {
                                  setRectRadius(r);
                                  updateElementById(selectedElement.id, {
                                    borderRadius: r,
                                  });
                                }}
                                className="h-6 flex-1 rounded border text-[10px] tabular-nums"
                                style={{
                                  borderColor:
                                    Math.round(
                                      selectedElement.borderRadius ?? 0,
                                    ) === r
                                      ? "var(--accent)"
                                      : "var(--border-subtle)",
                                  backgroundColor:
                                    Math.round(
                                      selectedElement.borderRadius ?? 0,
                                    ) === r
                                      ? "var(--accent-soft)"
                                      : "var(--bg-surface)",
                                  color: "var(--text-secondary)",
                                }}
                              >
                                {r}
                              </button>
                            ))}
                          </div>
                        </div>
                      ) : null}
                      {/* Rotation angle control */}
                      <div className="mt-1 flex flex-col gap-1.5">
                        <div className="flex items-center justify-between text-[11px]">
                          <span
                            className="font-medium"
                            style={{ color: "var(--text-muted)" }}
                          >
                            Rotation
                          </span>
                          <span
                            className="tabular-nums"
                            style={{ color: "var(--text-secondary)" }}
                          >
                            {Math.round(selectedElement.rotation ?? 0)}°
                          </span>
                        </div>
                        <input
                          type="range"
                          min={-180}
                          max={180}
                          step={1}
                          value={Math.round(selectedElement.rotation ?? 0)}
                          onChange={(e) =>
                            updateElementById(selectedElement.id, {
                              rotation: Number(e.target.value),
                            })
                          }
                          className="w-full accent-[#3b82f6]"
                        />
                        <div className="flex gap-1">
                          {([-90, 0, 90] as const).map((deg) => (
                            <button
                              key={deg}
                              type="button"
                              onClick={() =>
                                updateElementById(selectedElement.id, {
                                  rotation:
                                    deg === 0
                                      ? 0
                                      : (((selectedElement.rotation ?? 0) +
                                          deg +
                                          180) %
                                          360) -
                                        180,
                                })
                              }
                              className="h-6 flex-1 rounded border text-[10px] tabular-nums"
                              style={{
                                borderColor: "var(--border-subtle)",
                                backgroundColor: "var(--bg-surface)",
                                color: "var(--text-secondary)",
                              }}
                            >
                              {deg === 0
                                ? "0°"
                                : deg > 0
                                  ? `+${deg}°`
                                  : `${deg}°`}
                            </button>
                          ))}
                        </div>
                        <div className="grid grid-cols-2 gap-1.5 pt-1">
                          <button
                            type="button"
                            aria-pressed={Boolean(selectedElement.flipX)}
                            onClick={() => toggleFlipSelected("x")}
                            className="flex h-7 items-center justify-center gap-1.5 rounded-md border text-[11px]"
                            style={{
                              borderColor: selectedElement.flipX
                                ? "var(--accent)"
                                : "var(--border-subtle)",
                              backgroundColor: selectedElement.flipX
                                ? "var(--accent-soft)"
                                : "var(--bg-surface)",
                              color: selectedElement.flipX
                                ? "var(--accent-text)"
                                : "var(--text-secondary)",
                            }}
                          >
                            <FlipHorizontal2 size={12} strokeWidth={1.6} />
                            <span>Flip H</span>
                          </button>
                          <button
                            type="button"
                            aria-pressed={Boolean(selectedElement.flipY)}
                            onClick={() => toggleFlipSelected("y")}
                            className="flex h-7 items-center justify-center gap-1.5 rounded-md border text-[11px]"
                            style={{
                              borderColor: selectedElement.flipY
                                ? "var(--accent)"
                                : "var(--border-subtle)",
                              backgroundColor: selectedElement.flipY
                                ? "var(--accent-soft)"
                                : "var(--bg-surface)",
                              color: selectedElement.flipY
                                ? "var(--accent-text)"
                                : "var(--text-secondary)",
                            }}
                          >
                            <FlipVertical2 size={12} strokeWidth={1.6} />
                            <span>Flip V</span>
                          </button>
                        </div>
                      </div>
                      <div className="mt-1 grid grid-cols-2 gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            const dup = duplicateElement(selectedElement);
                            commitElements((prev) => [...prev, dup]);
                            setSelectedIds([dup.id]);
                          }}
                          className="flex h-7 items-center justify-center gap-1 rounded-md border text-[11px]"
                          style={{
                            borderColor: "var(--border-subtle)",
                            color: "var(--text-secondary)",
                          }}
                        >
                          <Copy size={12} strokeWidth={1.5} />
                          <span>Duplicate</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            commitElements((prev) =>
                              prev.filter((el) => el.id !== selectedElement.id),
                            );
                            setSelectedIds([]);
                          }}
                          className="flex h-7 items-center justify-center gap-1 rounded-md border text-[11px]"
                          style={{
                            borderColor: "var(--border-subtle)",
                            color: "var(--status-danger)",
                          }}
                        >
                          <Trash2 size={12} strokeWidth={1.5} />
                          <span>Delete</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            commitElements((prev) => [
                              ...prev.filter(
                                (el) => el.id !== selectedElement.id,
                              ),
                              selectedElement,
                            ])
                          }
                          className="flex h-7 items-center justify-center gap-1 rounded-md border text-[11px]"
                          style={{
                            borderColor: "var(--border-subtle)",
                            color: "var(--text-secondary)",
                          }}
                        >
                          <ArrowUpToLine size={12} strokeWidth={1.5} />
                          <span>Front</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            commitElements((prev) => [
                              selectedElement,
                              ...prev.filter(
                                (el) => el.id !== selectedElement.id,
                              ),
                            ])
                          }
                          className="flex h-7 items-center justify-center gap-1 rounded-md border text-[11px]"
                          style={{
                            borderColor: "var(--border-subtle)",
                            color: "var(--text-secondary)",
                          }}
                        >
                          <ArrowDownToLine size={12} strokeWidth={1.5} />
                          <span>Back</span>
                        </button>
                      </div>
                    </div>
                  ) : selectedIds.length > 1 ? (
                    <div
                      className="flex flex-col gap-2 border-t pt-4"
                      style={{ borderColor: "var(--border-subtle)" }}
                    >
                      <div
                        className="text-[12px] font-medium"
                        style={{ color: "var(--text-primary)" }}
                      >
                        {selectedIds.length} objects selected
                      </div>
                      <div className="grid grid-cols-2 gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            const clones = elements
                              .filter((el) => selectedIds.includes(el.id))
                              .map((el) => duplicateElement(el));
                            commitElements((prev) => [...prev, ...clones]);
                            setSelectedIds(clones.map((c) => c.id));
                          }}
                          className="h-7 rounded-md border text-[11px]"
                          style={{
                            borderColor: "var(--border-subtle)",
                            color: "var(--text-secondary)",
                          }}
                        >
                          Duplicate all
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const set = new Set(selectedIds);
                            commitElements((prev) =>
                              prev.filter((el) => !set.has(el.id)),
                            );
                            setSelectedIds([]);
                          }}
                          className="h-7 rounded-md border text-[11px]"
                          style={{
                            borderColor: "var(--border-subtle)",
                            color: "var(--status-danger)",
                          }}
                        >
                          Delete all
                        </button>
                      </div>
                    </div>
                  ) : null}
                </div>
              ) : (
                /* Photoshop-style Layers Panel */
                <div className="flex min-h-0 flex-1 flex-col">
                  <div className="flex-1 overflow-y-auto p-2">
                    {elements.length === 0 ? (
                      <div
                        className="px-3 py-10 text-center text-[12px]"
                        style={{ color: "var(--text-muted)" }}
                      >
                        No layers yet. Draw or add a shape to create your first
                        layer.
                      </div>
                    ) : (
                      <div className="flex flex-col gap-1">
                        {[...elements].reverse().map((el, revIdx) => {
                          const isSelected = selectedIds.includes(el.id);
                          const label =
                            el.name ||
                            defaultLayerLabel(
                              el.type,
                              elements.length - revIdx,
                            );
                          const isRenaming = renamingLayerId === el.id;

                          return (
                            <div
                              key={el.id}
                              onClick={() => setSelectedIds([el.id])}
                              className="flex h-8 cursor-pointer items-center gap-1.5 rounded-md border px-1.5 text-[12px]"
                              style={{
                                backgroundColor: isSelected
                                  ? "var(--accent-soft)"
                                  : "var(--bg-surface)",
                                borderColor: isSelected
                                  ? "var(--accent)"
                                  : "var(--border-subtle)",
                                opacity: el.visible === false ? 0.5 : 1,
                              }}
                            >
                              <button
                                type="button"
                                title={
                                  el.visible === false
                                    ? "Show layer"
                                    : "Hide layer"
                                }
                                onClick={(e) => {
                                  e.stopPropagation();
                                  updateElementById(el.id, {
                                    visible: el.visible === false,
                                  });
                                }}
                                style={{ color: "var(--text-secondary)" }}
                              >
                                {el.visible === false ? (
                                  <EyeOff size={13} strokeWidth={1.5} />
                                ) : (
                                  <Eye size={13} strokeWidth={1.5} />
                                )}
                              </button>

                              <span
                                className="h-3 w-3 shrink-0 rounded-sm border"
                                style={{
                                  backgroundColor:
                                    el.fill !== "transparent"
                                      ? el.fill
                                      : el.stroke,
                                  borderColor: "var(--border-strong)",
                                }}
                              />

                              {isRenaming ? (
                                <input
                                  autoFocus
                                  value={layerDraftName}
                                  onChange={(e) =>
                                    setLayerDraftName(e.target.value)
                                  }
                                  onBlur={() => {
                                    if (layerDraftName.trim()) {
                                      updateElementById(el.id, {
                                        name: layerDraftName.trim(),
                                      });
                                    }
                                    setRenamingLayerId(null);
                                  }}
                                  onKeyDown={(e) => {
                                    if (e.key === "Enter") {
                                      if (layerDraftName.trim()) {
                                        updateElementById(el.id, {
                                          name: layerDraftName.trim(),
                                        });
                                      }
                                      setRenamingLayerId(null);
                                    }
                                    if (e.key === "Escape")
                                      setRenamingLayerId(null);
                                  }}
                                  className="min-w-0 flex-1 rounded border px-1 text-[11px] focus:outline-none"
                                  style={{
                                    backgroundColor: "var(--bg-app)",
                                    borderColor: "var(--accent)",
                                    color: "var(--text-primary)",
                                  }}
                                />
                              ) : (
                                <span
                                  onDoubleClick={(e) => {
                                    e.stopPropagation();
                                    setRenamingLayerId(el.id);
                                    setLayerDraftName(label);
                                  }}
                                  className="min-w-0 flex-1 truncate text-[11px]"
                                  style={{ color: "var(--text-primary)" }}
                                  title="Double-click to rename layer"
                                >
                                  {label}
                                </span>
                              )}

                              <button
                                type="button"
                                title={
                                  el.locked ? "Unlock layer" : "Lock layer"
                                }
                                onClick={(e) => {
                                  e.stopPropagation();
                                  updateElementById(el.id, {
                                    locked: !el.locked,
                                  });
                                }}
                                style={{
                                  color: el.locked
                                    ? "var(--status-warn)"
                                    : "var(--text-muted)",
                                }}
                              >
                                {el.locked ? (
                                  <Lock size={12} strokeWidth={1.5} />
                                ) : (
                                  <Unlock size={12} strokeWidth={1.5} />
                                )}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Bottom layer footer actions */}
                  <div
                    className="flex h-9 shrink-0 items-center justify-between border-t px-2"
                    style={{ borderColor: "var(--border-subtle)" }}
                  >
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={!selectedElement}
                        onClick={() =>
                          selectedElement &&
                          reorderLayer(selectedElement.id, "up")
                        }
                        title="Move layer up"
                        className="flex h-6 w-6 items-center justify-center rounded disabled:opacity-35"
                        style={{ color: "var(--text-secondary)" }}
                      >
                        <ArrowUp size={13} strokeWidth={1.5} />
                      </button>
                      <button
                        type="button"
                        disabled={!selectedElement}
                        onClick={() =>
                          selectedElement &&
                          reorderLayer(selectedElement.id, "down")
                        }
                        title="Move layer down"
                        className="flex h-6 w-6 items-center justify-center rounded disabled:opacity-35"
                        style={{ color: "var(--text-secondary)" }}
                      >
                        <ArrowDown size={13} strokeWidth={1.5} />
                      </button>
                      <button
                        type="button"
                        disabled={!selectedElement}
                        onClick={() => {
                          if (!selectedElement) return;
                          const dup = duplicateElement(selectedElement);
                          commitElements((prev) => [...prev, dup]);
                          setSelectedIds([dup.id]);
                        }}
                        title="Duplicate layer"
                        className="flex h-6 w-6 items-center justify-center rounded disabled:opacity-35"
                        style={{ color: "var(--text-secondary)" }}
                      >
                        <Copy size={12} strokeWidth={1.5} />
                      </button>
                    </div>

                    <button
                      type="button"
                      disabled={!selectedElement}
                      onClick={() => {
                        if (!selectedElement) return;
                        commitElements((prev) =>
                          prev.filter((el) => el.id !== selectedElement.id),
                        );
                        setSelectedIds([]);
                      }}
                      title="Delete selected layer"
                      className="flex h-6 w-6 items-center justify-center rounded disabled:opacity-35"
                      style={{ color: "var(--status-danger)" }}
                    >
                      <Trash2 size={13} strokeWidth={1.5} />
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : null}
        </div>
      </div>

      {/* Right-Click Context Menu for Everything on Canvas (Objects, Multi-Selection & Empty Canvas) */}
      {canvasMenu ? (
        <div
          data-canvas-context-menu="true"
          role="menu"
          aria-label="Canvas actions"
          style={{
            position: "fixed",
            left: canvasMenu.x,
            top: canvasMenu.y,
            width: 224,
            zIndex: 60,
            backgroundColor: "var(--bg-sidebar)",
            borderColor: "var(--border-strong)",
          }}
          className="flex flex-col rounded-xl border py-1.5 text-[12px] shadow-xl"
        >
          {selectedIds.length > 0 || canvasMenu.hitId ? (
            <>
              <div
                className="mb-1 flex items-center justify-between border-b px-3 pb-1.5 text-[11px] font-medium"
                style={{
                  borderColor: "var(--border-subtle)",
                  color: "var(--text-muted)",
                }}
              >
                <span>
                  {selectedIds.length > 1
                    ? `${selectedIds.length} objects selected`
                    : selectedElement?.name || "Selected object"}
                </span>
              </div>

              {/* Quick Move / Nudge row */}
              <div className="flex items-center justify-between gap-1 px-2.5 py-1">
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setTool("select");
                    setCanvasMenu(null);
                  }}
                  className="flex h-6 items-center gap-1 rounded px-1.5 text-[11px]"
                  style={{
                    color: "var(--text-primary)",
                    backgroundColor: "var(--bg-surface)",
                  }}
                >
                  <MousePointer2 size={11} strokeWidth={1.6} />
                  <span>Move</span>
                </button>
                <div className="flex items-center gap-0.5">
                  {(
                    [
                      { label: "←", title: "Nudge left", dx: -10, dy: 0 },
                      { label: "↑", title: "Nudge up", dx: 0, dy: -10 },
                      { label: "↓", title: "Nudge down", dx: 0, dy: 10 },
                      { label: "→", title: "Nudge right", dx: 10, dy: 0 },
                    ] as const
                  ).map((dir) => (
                    <button
                      key={dir.label}
                      type="button"
                      title={dir.title}
                      onClick={() => nudgeSelection(dir.dx, dir.dy)}
                      className="flex h-6 w-6 items-center justify-center rounded border text-[11px]"
                      style={{
                        borderColor: "var(--border-subtle)",
                        backgroundColor: "var(--bg-surface)",
                        color: "var(--text-secondary)",
                      }}
                    >
                      {dir.label}
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  copySelection();
                  setCanvasMenu(null);
                }}
                className="flex h-7 items-center justify-between px-3 text-left"
                style={{ color: "var(--text-primary)" }}
              >
                <span className="flex items-center gap-2">
                  <Copy size={12} strokeWidth={1.5} />
                  Copy
                </span>
                <span
                  className="font-mono text-[10px]"
                  style={{ color: "var(--text-muted)" }}
                >
                  Ctrl+C
                </span>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  cutSelection();
                  setCanvasMenu(null);
                }}
                className="flex h-7 items-center justify-between px-3 text-left"
                style={{ color: "var(--text-primary)" }}
              >
                <span className="flex items-center gap-2">
                  <Scissors size={12} strokeWidth={1.5} />
                  Cut
                </span>
                <span
                  className="font-mono text-[10px]"
                  style={{ color: "var(--text-muted)" }}
                >
                  Ctrl+X
                </span>
              </button>
              <button
                type="button"
                role="menuitem"
                disabled={clipboardRef.current.length === 0}
                onClick={() => {
                  pasteClipboard(canvasMenu.worldPt);
                  setCanvasMenu(null);
                }}
                className="flex h-7 items-center justify-between px-3 text-left disabled:opacity-40"
                style={{ color: "var(--text-primary)" }}
              >
                <span className="flex items-center gap-2">
                  <ClipboardPaste size={12} strokeWidth={1.5} />
                  Paste here
                </span>
                <span
                  className="font-mono text-[10px]"
                  style={{ color: "var(--text-muted)" }}
                >
                  Ctrl+V
                </span>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  const set = new Set(selectedIds);
                  const clones = elements
                    .filter((el) => set.has(el.id))
                    .map((el) => duplicateElement(el));
                  commitElements((prev) => [...prev, ...clones]);
                  setSelectedIds(clones.map((c) => c.id));
                  setCanvasMenu(null);
                }}
                className="flex h-7 items-center justify-between px-3 text-left"
                style={{ color: "var(--text-primary)" }}
              >
                <span className="flex items-center gap-2">
                  <Plus size={12} strokeWidth={1.5} />
                  Duplicate
                </span>
                <span
                  className="font-mono text-[10px]"
                  style={{ color: "var(--text-muted)" }}
                >
                  Ctrl+D
                </span>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  toggleFlipSelected("x");
                  setCanvasMenu(null);
                }}
                className="flex h-7 items-center gap-2 px-3 text-left"
                style={{ color: "var(--text-primary)" }}
              >
                <FlipHorizontal2 size={12} strokeWidth={1.5} />
                Flip horizontal
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  toggleFlipSelected("y");
                  setCanvasMenu(null);
                }}
                className="flex h-7 items-center gap-2 px-3 text-left"
                style={{ color: "var(--text-primary)" }}
              >
                <FlipVertical2 size={12} strokeWidth={1.5} />
                Flip vertical
              </button>

              <div
                className="my-1 h-px"
                style={{ backgroundColor: "var(--border-subtle)" }}
              />

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  bringSelectionToFront();
                  setCanvasMenu(null);
                }}
                className="flex h-7 items-center gap-2 px-3 text-left"
                style={{ color: "var(--text-primary)" }}
              >
                <ArrowUpToLine size={12} strokeWidth={1.5} />
                Bring to front
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  sendSelectionToBack();
                  setCanvasMenu(null);
                }}
                className="flex h-7 items-center gap-2 px-3 text-left"
                style={{ color: "var(--text-primary)" }}
              >
                <ArrowDownToLine size={12} strokeWidth={1.5} />
                Send to back
              </button>
              {selectedElement ? (
                <>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      updateElementById(selectedElement.id, {
                        locked: !selectedElement.locked,
                      });
                      setCanvasMenu(null);
                    }}
                    className="flex h-7 items-center gap-2 px-3 text-left"
                    style={{ color: "var(--text-primary)" }}
                  >
                    {selectedElement.locked ? (
                      <Unlock size={12} strokeWidth={1.5} />
                    ) : (
                      <Lock size={12} strokeWidth={1.5} />
                    )}
                    {selectedElement.locked ? "Unlock" : "Lock"}
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      updateElementById(selectedElement.id, { visible: false });
                      setSelectedIds([]);
                      setCanvasMenu(null);
                    }}
                    className="flex h-7 items-center gap-2 px-3 text-left"
                    style={{ color: "var(--text-primary)" }}
                  >
                    <EyeOff size={12} strokeWidth={1.5} />
                    Hide layer
                  </button>
                </>
              ) : null}

              <div
                className="my-1 h-px"
                style={{ backgroundColor: "var(--border-subtle)" }}
              />

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  const { x, y } = canvasMenu;
                  setCanvasMenu(null);
                  openToolContextMenu(tool, x, y);
                }}
                className="flex h-7 items-center gap-2 px-3 text-left"
                style={{ color: "var(--text-secondary)" }}
              >
                <SlidersHorizontal size={12} strokeWidth={1.5} />
                Tool options…
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  deleteSelection();
                  setCanvasMenu(null);
                }}
                className="flex h-7 items-center justify-between px-3 text-left font-medium"
                style={{ color: "var(--status-danger)" }}
              >
                <span className="flex items-center gap-2">
                  <Trash2 size={12} strokeWidth={1.5} />
                  {selectedIds.length > 1
                    ? `Delete ${selectedIds.length} selected`
                    : "Delete"}
                </span>
                <span className="font-mono text-[10px]">Del</span>
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                role="menuitem"
                disabled={clipboardRef.current.length === 0}
                onClick={() => {
                  pasteClipboard(canvasMenu.worldPt);
                  setCanvasMenu(null);
                }}
                className="flex h-7 items-center justify-between px-3 text-left disabled:opacity-40"
                style={{ color: "var(--text-primary)" }}
              >
                <span className="flex items-center gap-2">
                  <ClipboardPaste size={12} strokeWidth={1.5} />
                  Paste here
                </span>
                <span
                  className="font-mono text-[10px]"
                  style={{ color: "var(--text-muted)" }}
                >
                  Ctrl+V
                </span>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  selectAllElements();
                  setCanvasMenu(null);
                }}
                className="flex h-7 items-center justify-between px-3 text-left"
                style={{ color: "var(--text-primary)" }}
              >
                <span className="flex items-center gap-2">
                  <BoxSelect size={12} strokeWidth={1.5} />
                  Select all
                </span>
                <span
                  className="font-mono text-[10px]"
                  style={{ color: "var(--text-muted)" }}
                >
                  Ctrl+A
                </span>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setTool("circle-select");
                  setCanvasMenu(null);
                }}
                className="flex h-7 items-center justify-between px-3 text-left"
                style={{ color: "var(--text-primary)" }}
              >
                <span className="flex items-center gap-2">
                  <CircleDashed size={12} strokeWidth={1.5} />
                  Circle select
                </span>
                <span
                  className="font-mono text-[10px]"
                  style={{ color: "var(--text-muted)" }}
                >
                  C
                </span>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setTool("marquee");
                  setCanvasMenu(null);
                }}
                className="flex h-7 items-center justify-between px-3 text-left"
                style={{ color: "var(--text-primary)" }}
              >
                <span className="flex items-center gap-2">
                  <BoxSelect size={12} strokeWidth={1.5} />
                  Box select
                </span>
                <span
                  className="font-mono text-[10px]"
                  style={{ color: "var(--text-muted)" }}
                >
                  M
                </span>
              </button>

              <div
                className="my-1 h-px"
                style={{ backgroundColor: "var(--border-subtle)" }}
              />

              <button
                type="button"
                role="menuitem"
                disabled={undoStack.length === 0}
                onClick={() => {
                  handleUndo();
                  setCanvasMenu(null);
                }}
                className="flex h-7 items-center justify-between px-3 text-left disabled:opacity-40"
                style={{ color: "var(--text-primary)" }}
              >
                <span className="flex items-center gap-2">
                  <RotateCcw size={12} strokeWidth={1.5} />
                  Undo
                </span>
                <span
                  className="font-mono text-[10px]"
                  style={{ color: "var(--text-muted)" }}
                >
                  Ctrl+Z
                </span>
              </button>
              <button
                type="button"
                role="menuitem"
                disabled={redoStack.length === 0}
                onClick={() => {
                  handleRedo();
                  setCanvasMenu(null);
                }}
                className="flex h-7 items-center justify-between px-3 text-left disabled:opacity-40"
                style={{ color: "var(--text-primary)" }}
              >
                <span className="flex items-center gap-2">
                  <RotateCw size={12} strokeWidth={1.5} />
                  Redo
                </span>
                <span
                  className="font-mono text-[10px]"
                  style={{ color: "var(--text-muted)" }}
                >
                  Ctrl+Shift+Z
                </span>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  const { x, y } = canvasMenu;
                  setCanvasMenu(null);
                  openToolContextMenu(tool, x, y);
                }}
                className="flex h-7 items-center gap-2 px-3 text-left"
                style={{ color: "var(--text-secondary)" }}
              >
                <SlidersHorizontal size={12} strokeWidth={1.5} />
                Tool options…
              </button>

              <div
                className="my-1 h-px"
                style={{ backgroundColor: "var(--border-subtle)" }}
              />

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  commitElements(() => []);
                  setSelectedIds([]);
                  setCanvasMenu(null);
                }}
                className="flex h-7 items-center gap-2 px-3 text-left font-medium"
                style={{ color: "var(--status-danger)" }}
              >
                <Trash2 size={12} strokeWidth={1.5} />
                Clear canvas
              </button>
            </>
          )}
        </div>
      ) : null}

      {/* Photoshop-style Right-Click Tool Options Context Menu */}
      {toolMenu ? (
        <div
          data-tool-context-menu="true"
          role="dialog"
          aria-label={`${toolMenu.tool} options`}
          style={{
            position: "fixed",
            left: toolMenu.x,
            top: toolMenu.y,
            width: 248,
            maxHeight: "calc(100vh - 16px)",
            overflowY: "auto",
            zIndex: 60,
            backgroundColor: "var(--bg-sidebar)",
            borderColor: "var(--border-strong)",
          }}
          className="flex flex-col gap-3 rounded-xl border p-3.5 text-[12px]"
        >
          <div
            className="flex items-center justify-between border-b pb-2"
            style={{ borderColor: "var(--border-subtle)" }}
          >
            <span
              className="font-medium capitalize"
              style={{ color: "var(--text-primary)" }}
            >
              {toolMenu.tool === "pen"
                ? "Brush / Pen options"
                : `${toolMenu.tool.replace("-", " ")} options`}
            </span>
            <button
              type="button"
              aria-label="Close tool options"
              onClick={() => setToolMenu(null)}
              style={{ color: "var(--text-muted)" }}
            >
              <X size={13} strokeWidth={1.5} />
            </button>
          </div>

          {toolMenu.tool === "eraser" ? (
            <>
              <div>
                <div className="mb-1.5 flex items-center justify-between text-[11px]">
                  <span style={{ color: "var(--text-muted)" }}>
                    Eraser size
                  </span>
                  <span
                    className="tabular-nums"
                    style={{ color: "var(--text-primary)" }}
                  >
                    {eraserSize} px
                  </span>
                </div>
                <input
                  type="range"
                  min={4}
                  max={48}
                  step={2}
                  value={eraserSize}
                  onChange={(e) => setEraserSize(Number(e.target.value))}
                  className="w-full accent-[#3b82f6]"
                />
                <div className="mt-1.5 flex gap-1">
                  {[6, 12, 20, 32, 44].map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => setEraserSize(sz)}
                      className="h-6 flex-1 rounded border text-[10px] tabular-nums"
                      style={{
                        borderColor:
                          eraserSize === sz
                            ? "var(--accent)"
                            : "var(--border-subtle)",
                        backgroundColor:
                          eraserSize === sz
                            ? "var(--accent-soft)"
                            : "var(--bg-surface)",
                        color:
                          eraserSize === sz
                            ? "var(--accent-text)"
                            : "var(--text-secondary)",
                      }}
                    >
                      {sz}
                    </button>
                  ))}
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  commitElements(() => []);
                  setSelectedIds([]);
                  setToolMenu(null);
                }}
                className="flex h-7 items-center justify-center gap-1.5 rounded-md border text-[11px]"
                style={{
                  borderColor: "var(--border-subtle)",
                  color: "var(--status-danger)",
                }}
              >
                <Trash2 size={12} strokeWidth={1.5} />
                <span>Clear entire canvas</span>
              </button>
            </>
          ) : (
            <>
              {/* Stroke size slider + quick presets for drawing/shape/line tools */}
              {toolMenu.tool === "pen" ||
              toolMenu.tool === "marker" ||
              toolMenu.tool === "line" ||
              toolMenu.tool === "arrow" ||
              toolMenu.tool === "rect" ||
              toolMenu.tool === "round-rect" ||
              toolMenu.tool === "ellipse" ||
              toolMenu.tool === "diamond" ? (
                <div>
                  <div className="mb-1.5 flex items-center justify-between text-[11px]">
                    <span style={{ color: "var(--text-muted)" }}>
                      Stroke size
                    </span>
                    <span
                      className="tabular-nums"
                      style={{ color: "var(--text-primary)" }}
                    >
                      {strokeWidth} px
                    </span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={32}
                    step={0.5}
                    value={strokeWidth}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setStrokeWidth(val);
                      updateSelectedElements({ strokeWidth: val });
                    }}
                    className="w-full accent-[#3b82f6]"
                  />
                  {/* Live dot size preview */}
                  <div
                    className="my-2 flex h-9 items-center justify-center rounded-md border"
                    style={{
                      backgroundColor: "var(--bg-app)",
                      borderColor: "var(--border-subtle)",
                    }}
                  >
                    <span
                      style={{
                        width: Math.min(30, Math.max(2, strokeWidth)),
                        height: Math.min(30, Math.max(2, strokeWidth)),
                        borderRadius: "9999px",
                        backgroundColor: stroke,
                        opacity:
                          toolMenu.tool === "marker"
                            ? Math.min(0.45, opacity)
                            : opacity,
                      }}
                    />
                  </div>
                  <div className="flex gap-1">
                    {[1.5, 2.5, 4, 6, 10, 18].map((w) => (
                      <button
                        key={w}
                        type="button"
                        onClick={() => {
                          setStrokeWidth(w);
                          updateSelectedElements({ strokeWidth: w });
                        }}
                        className="h-6 flex-1 rounded border text-[10px] tabular-nums"
                        style={{
                          borderColor:
                            strokeWidth === w
                              ? "var(--accent)"
                              : "var(--border-subtle)",
                          backgroundColor:
                            strokeWidth === w
                              ? "var(--accent-soft)"
                              : "var(--bg-surface)",
                          color:
                            strokeWidth === w
                              ? "var(--accent-text)"
                              : "var(--text-secondary)",
                        }}
                      >
                        {w}
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}

              {/* Opacity */}
              <div>
                <div className="mb-1 flex items-center justify-between text-[11px]">
                  <span style={{ color: "var(--text-muted)" }}>Opacity</span>
                  <span
                    className="tabular-nums"
                    style={{ color: "var(--text-primary)" }}
                  >
                    {Math.round(opacity * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={opacity}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    setOpacity(val);
                    updateSelectedElements({ opacity: val });
                  }}
                  className="w-full accent-[#3b82f6]"
                />
              </div>

              {/* Ink / Stroke swatches */}
              <div>
                <div
                  className="mb-1.5 text-[11px]"
                  style={{ color: "var(--text-muted)" }}
                >
                  Color
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {STROKE_PALETTE.map((swatch) => (
                    <button
                      key={swatch}
                      type="button"
                      title={
                        swatch === "transparent" ? "Transparent stroke" : swatch
                      }
                      onClick={() => {
                        setStroke(swatch);
                        updateSelectedElements({ stroke: swatch });
                      }}
                      className="flex h-6 w-6 items-center justify-center rounded-md border"
                      style={{
                        borderColor:
                          stroke === swatch
                            ? "var(--accent)"
                            : "var(--border-subtle)",
                        backgroundColor:
                          swatch === "transparent" ? "transparent" : undefined,
                      }}
                    >
                      {swatch === "transparent" ? (
                        <span
                          className="h-px w-4 -rotate-45"
                          style={{ backgroundColor: "var(--status-danger)" }}
                        />
                      ) : (
                        <span
                          className="h-4 w-4 rounded-sm"
                          style={{ backgroundColor: swatch }}
                        />
                      )}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => fgInputRef.current?.click()}
                    className="h-6 rounded-md border px-1.5 text-[10px]"
                    style={{
                      borderColor: "var(--border-subtle)",
                      color: "var(--text-secondary)",
                    }}
                  >
                    Custom
                  </button>
                </div>
              </div>

              {/* Corner radius control when right-clicking Rectangle tool */}
              {toolMenu.tool === "rect" ? (
                <div>
                  <div className="mb-1 flex items-center justify-between text-[11px]">
                    <span style={{ color: "var(--text-muted)" }}>
                      Corner radius
                    </span>
                    <span
                      className="tabular-nums"
                      style={{ color: "var(--text-primary)" }}
                    >
                      {rectRadius} px
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={64}
                    step={1}
                    value={rectRadius}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setRectRadius(val);
                      if (selectedElement && selectedElement.type === "rect") {
                        updateElementById(selectedElement.id, {
                          borderRadius: val,
                        });
                      }
                    }}
                    className="w-full accent-[#3b82f6]"
                  />
                  <div className="mt-1.5 flex gap-1">
                    {[0, 8, 16, 32].map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => {
                          setRectRadius(r);
                          if (
                            selectedElement &&
                            selectedElement.type === "rect"
                          ) {
                            updateElementById(selectedElement.id, {
                              borderRadius: r,
                            });
                          }
                        }}
                        className="h-6 flex-1 rounded border text-[10px] tabular-nums"
                        style={{
                          borderColor:
                            rectRadius === r
                              ? "var(--accent)"
                              : "var(--border-subtle)",
                          backgroundColor:
                            rectRadius === r
                              ? "var(--accent-soft)"
                              : "var(--bg-surface)",
                          color:
                            rectRadius === r
                              ? "var(--accent-text)"
                              : "var(--text-secondary)",
                        }}
                      >
                        {r}
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}

              {/* Fill swatches for shape & note tools */}
              {toolMenu.tool === "rect" ||
              toolMenu.tool === "round-rect" ||
              toolMenu.tool === "ellipse" ||
              toolMenu.tool === "diamond" ||
              toolMenu.tool === "sticky" ? (
                <div>
                  <div
                    className="mb-1.5 text-[11px]"
                    style={{ color: "var(--text-muted)" }}
                  >
                    Fill
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {FILL_PALETTE.map((swatch) => (
                      <button
                        key={swatch}
                        type="button"
                        onClick={() => {
                          setFill(swatch);
                          updateSelectedElements({ fill: swatch });
                        }}
                        className="flex h-6 w-6 items-center justify-center rounded-md border"
                        style={{
                          borderColor:
                            fill === swatch
                              ? "var(--accent)"
                              : "var(--border-subtle)",
                          backgroundColor:
                            swatch === "transparent" ? "transparent" : swatch,
                        }}
                      >
                        {swatch === "transparent" ? (
                          <span
                            className="h-px w-4 -rotate-45"
                            style={{ backgroundColor: "var(--status-danger)" }}
                          />
                        ) : null}
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}

              {/* Quick variant switching like Photoshop grouped flyouts */}
              {toolMenu.tool === "pen" || toolMenu.tool === "marker" ? (
                <div
                  className="flex gap-1 border-t pt-2.5"
                  style={{ borderColor: "var(--border-subtle)" }}
                >
                  {(["pen", "marker"] as const).map((variant) => (
                    <button
                      key={variant}
                      type="button"
                      onClick={() => {
                        setTool(variant);
                        setToolMenu({ ...toolMenu, tool: variant });
                      }}
                      className="h-7 flex-1 rounded-md border text-[11px] font-medium capitalize"
                      style={{
                        borderColor:
                          tool === variant
                            ? "var(--accent)"
                            : "var(--border-subtle)",
                        backgroundColor:
                          tool === variant
                            ? "var(--accent-soft)"
                            : "var(--bg-surface)",
                        color:
                          tool === variant
                            ? "var(--accent-text)"
                            : "var(--text-secondary)",
                      }}
                    >
                      {variant === "pen" ? "Brush / Pen" : "Marker"}
                    </button>
                  ))}
                </div>
              ) : null}

              {toolMenu.tool === "pen" || toolMenu.tool === "marker" ? (
                <div
                  className="flex flex-col gap-1.5 border-t pt-2.5"
                  style={{ borderColor: "var(--border-subtle)" }}
                >
                  <span className="text-[10.5px]" style={{ color: "var(--text-muted)" }}>
                    Writing brush style
                  </span>
                  <div className="grid grid-cols-3 gap-1">
                    {BRUSH_STYLES.map((bStyle) => {
                      const active = activeBrushStyle === bStyle.id;
                      return (
                        <button
                          key={bStyle.id}
                          type="button"
                          title={bStyle.description}
                          onClick={() => {
                            setActiveBrushStyle(bStyle.id);
                            setTool("pen");
                            updateSelectedElements({ brushStyle: bStyle.id });
                          }}
                          className="h-6 rounded border px-1 text-[10px] font-medium"
                          style={{
                            borderColor: active ? "var(--accent)" : "var(--border-subtle)",
                            backgroundColor: active ? "var(--accent-soft)" : "var(--bg-surface)",
                            color: active ? "var(--accent-text)" : "var(--text-secondary)",
                          }}
                        >
                          {bStyle.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : null}

              {toolMenu.tool === "text" ? (
                <div
                  className="flex flex-col gap-1.5 border-t pt-2.5"
                  style={{ borderColor: "var(--border-subtle)" }}
                >
                  <span className="text-[10.5px]" style={{ color: "var(--text-muted)" }}>
                    Font style
                  </span>
                  <div className="grid grid-cols-3 gap-1">
                    {TEXT_FONT_OPTIONS.map((opt) => {
                      const active = textFontFamily === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setTextFontFamily(opt.id)}
                          className="h-6 rounded border px-1 text-[10px]"
                          style={{
                            fontFamily: opt.cssFamily,
                            borderColor: active ? "var(--accent)" : "var(--border-subtle)",
                            backgroundColor: active ? "var(--accent-soft)" : "var(--bg-surface)",
                            color: active ? "var(--accent-text)" : "var(--text-secondary)",
                          }}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                  <div className="flex gap-1">
                    <button
                      type="button"
                      aria-pressed={textBold}
                      onClick={() => setTextBold((v) => !v)}
                      className="h-6 flex-1 rounded border text-[11px] font-bold"
                      style={{
                        borderColor: textBold ? "var(--accent)" : "var(--border-subtle)",
                        backgroundColor: textBold ? "var(--accent-soft)" : "var(--bg-surface)",
                        color: textBold ? "var(--accent-text)" : "var(--text-secondary)",
                      }}
                    >
                      B
                    </button>
                    <button
                      type="button"
                      aria-pressed={textItalic}
                      onClick={() => setTextItalic((v) => !v)}
                      className="h-6 flex-1 rounded border text-[11px] italic"
                      style={{
                        borderColor: textItalic ? "var(--accent)" : "var(--border-subtle)",
                        backgroundColor: textItalic ? "var(--accent-soft)" : "var(--bg-surface)",
                        color: textItalic ? "var(--accent-text)" : "var(--text-secondary)",
                      }}
                    >
                      I
                    </button>
                  </div>
                </div>
              ) : null}

              {toolMenu.tool === "line" || toolMenu.tool === "arrow" ? (
                <div
                  className="flex gap-1 border-t pt-2.5"
                  style={{ borderColor: "var(--border-subtle)" }}
                >
                  {(["line", "arrow"] as const).map((variant) => (
                    <button
                      key={variant}
                      type="button"
                      onClick={() => {
                        setTool(variant);
                        setToolMenu({ ...toolMenu, tool: variant });
                      }}
                      className="h-7 flex-1 rounded-md border text-[11px] font-medium capitalize"
                      style={{
                        borderColor:
                          tool === variant
                            ? "var(--accent)"
                            : "var(--border-subtle)",
                        backgroundColor:
                          tool === variant
                            ? "var(--accent-soft)"
                            : "var(--bg-surface)",
                        color:
                          tool === variant
                            ? "var(--accent-text)"
                            : "var(--text-secondary)",
                      }}
                    >
                      {variant}
                    </button>
                  ))}
                </div>
              ) : null}

              <div
                className="flex items-center justify-between border-t pt-2 text-[10px]"
                style={{
                  borderColor: "var(--border-subtle)",
                  color: "var(--text-muted)",
                }}
              >
                <span>Resize shortcut</span>
                <span>
                  <span className="keycap">[</span>{" "}
                  <span className="keycap">]</span>
                </span>
              </div>
            </>
          )}
        </div>
      ) : null}
    </div>
  );
});
