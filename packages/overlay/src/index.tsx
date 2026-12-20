import React, { useCallback, useEffect, useImperativeHandle, useRef, useState } from "react";
import {
  createStrokeId,
  getToolCursor,
  hitTestStroke,
  recognizeShapeFromStroke,
  shapeToPoints,
  type AnnotationStroke,
  type AnnotationTool,
  type Point,
} from "@project-canvas/drawing-core";

export interface OverlayCanvasHandle {
  clear: () => void;
  undo: () => void;
  redo: () => void;
  zoomIn: () => void;
  zoomOut: () => void;
  resetView: () => void;
  deleteSelected: () => void;
  placeImage: (dataUrl: string, label?: string, width?: number, height?: number) => void;
  startPan: (clientX: number, clientY: number) => void;
  movePan: (clientX: number, clientY: number) => void;
  startMarquee: (clientX: number, clientY: number) => void;
  moveMarquee: (clientX: number, clientY: number) => void;
  finishGesture: () => void;
  getStrokeCount: () => number;
}

export interface OverlayCanvasProps {
  tool: AnnotationTool;
  color: string;
  fill?: string;
  strokeWidth: number;
  autoShape?: boolean;
  borderRadius?: number;
  cableType?: string;
  brushStyle?: string;
  disabled?: boolean;
  className?: string;
  onPickColor?: (hex: string) => void;
  onStrokesChange?: (count: number) => void;
}

interface StrokeBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

const CABLE_STYLE_MAP: Record<
  string,
  { color: string; dash: number[]; width: number; mode: "line" | "serial" | "wireless" }
> = {
  straight: { color: "#e2e8f0", dash: [], width: 2.5, mode: "line" },
  crossover: { color: "#f97316", dash: [8, 5], width: 2.5, mode: "line" },
  fiber: { color: "#facc15", dash: [], width: 2.8, mode: "line" },
  console: { color: "#38bdf8", dash: [], width: 2.4, mode: "line" },
  serial: { color: "#ef4444", dash: [], width: 2.5, mode: "serial" },
  coax: { color: "#a855f7", dash: [12, 4, 2, 4], width: 2.6, mode: "line" },
  usb: { color: "#22c55e", dash: [4, 4], width: 2.4, mode: "line" },
  wireless: { color: "#06b6d4", dash: [], width: 2.2, mode: "wireless" },
};

function drawArrowHead(
  ctx: CanvasRenderingContext2D,
  from: Point,
  to: Point,
  width: number,
  customLength?: number,
): void {
  const angle = Math.atan2(to.y - from.y, to.x - from.x);
  const headLength = customLength ?? Math.max(12, width * 3.5);
  ctx.beginPath();
  ctx.moveTo(to.x, to.y);
  ctx.lineTo(
    to.x - headLength * Math.cos(angle - Math.PI / 6),
    to.y - headLength * Math.sin(angle - Math.PI / 6),
  );
  ctx.moveTo(to.x, to.y);
  ctx.lineTo(
    to.x - headLength * Math.cos(angle + Math.PI / 6),
    to.y - headLength * Math.sin(angle + Math.PI / 6),
  );
  ctx.stroke();
}

function getStrokeBounds(stroke: AnnotationStroke): StrokeBounds {
  if (stroke.tool === "text") {
    const first = stroke.points[0] ?? { x: 0, y: 0 };
    const lines = (stroke.text ?? "").split("\n");
    const fontSize = Math.max(16, stroke.width * 4.5);
    const maxLen = Math.max(4, ...lines.map((l) => l.length));
    return {
      x: first.x,
      y: first.y,
      width: maxLen * fontSize * 0.6 + 8,
      height: Math.max(24, lines.length * Math.max(22, stroke.width * 5.8)),
    };
  }
  if (stroke.tool === "sticky") {
    const first = stroke.points[0] ?? { x: 0, y: 0 };
    return { x: first.x, y: first.y, width: 180, height: 110 };
  }
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const pt of stroke.points) {
    if (pt.x < minX) minX = pt.x;
    if (pt.y < minY) minY = pt.y;
    if (pt.x > maxX) maxX = pt.x;
    if (pt.y > maxY) maxY = pt.y;
  }
  if (!Number.isFinite(minX)) return { x: 0, y: 0, width: 0, height: 0 };
  return {
    x: minX,
    y: minY,
    width: Math.max(4, maxX - minX),
    height: Math.max(4, maxY - minY),
  };
}

function translateStroke(stroke: AnnotationStroke, dx: number, dy: number): AnnotationStroke {
  return {
    ...stroke,
    points: stroke.points.map((pt) => ({ ...pt, x: pt.x + dx, y: pt.y + dy })),
    control: stroke.control ? { ...stroke.control, x: stroke.control.x + dx, y: stroke.control.y + dy } : undefined,
  };
}

function drawDualSineWaves(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  baseWidth: number,
  baseOpacity: number,
): void {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const dist = Math.hypot(dx, dy);
  if (dist < 2) return;
  const ux = dx / dist;
  const uy = dy / dist;
  const px = -uy;
  const py = ux;
  const amp = Math.min(10, Math.max(6, dist * 0.055));
  const cycles = Math.max(2, Math.min(6, Math.round(dist / 65)));
  const steps = 52;

  const trace = (phase: number) => {
    ctx.beginPath();
    for (let i = 0; i <= steps; i += 1) {
      const t = i / steps;
      const envelope = Math.sin(Math.PI * t);
      const offset = Math.sin(t * cycles * Math.PI * 2 + phase) * amp * Math.min(1, envelope * 2.5);
      const sx = x1 + ux * (t * dist) + px * offset;
      const sy = y1 + uy * (t * dist) + py * offset;
      if (i === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.stroke();
  };

  trace(0);
  ctx.save();
  ctx.globalAlpha = baseOpacity * 0.72;
  ctx.lineWidth = Math.max(1.2, baseWidth * 0.85);
  trace(Math.PI);
  ctx.restore();
}

function renderStroke(
  ctx: CanvasRenderingContext2D,
  stroke: AnnotationStroke,
  imageCache: Map<string, HTMLImageElement>,
): void {
  if (stroke.points.length === 0) return;

  ctx.save();
  ctx.strokeStyle = stroke.color;
  ctx.fillStyle = stroke.color;
  ctx.lineWidth = stroke.width;
  ctx.globalAlpha = stroke.opacity;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  const first = stroke.points[0];
  const last = stroke.points[stroke.points.length - 1];
  if (!first || !last) {
    ctx.restore();
    return;
  }

  if (stroke.imageDataUrl) {
    const b = getStrokeBounds(stroke);
    const img = imageCache.get(stroke.imageDataUrl);
    if (img && img.complete && img.naturalWidth > 0) {
      ctx.drawImage(img, b.x, b.y, b.width, b.height);
    } else {
      ctx.strokeStyle = "#3b82f6";
      ctx.strokeRect(b.x, b.y, b.width, b.height);
    }
    if (stroke.label) {
      ctx.font = "600 10px Inter, -apple-system, sans-serif";
      const tw = Math.ceil(ctx.measureText(stroke.label).width) + 10;
      const lx = b.x + b.width / 2;
      const ly = b.y + b.height + 11;
      ctx.fillStyle = "rgba(15, 23, 42, 0.88)";
      ctx.beginPath();
      ctx.roundRect(lx - tw / 2, ly - 7, tw, 14, 4);
      ctx.fill();
      ctx.fillStyle = "#f1f5f9";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(stroke.label, lx, ly);
    }
    ctx.restore();
    return;
  }

  if (stroke.color === "transparent" && (!stroke.fill || stroke.fill === "transparent") && stroke.tool !== "sticky" && stroke.tool !== "cable") {
    ctx.restore();
    return;
  }

  if (stroke.tool === "pen" || stroke.tool === "highlighter") {
    const style = stroke.brushStyle ?? (stroke.tool === "highlighter" ? "marker" : "ballpoint");
    if (style === "dashed") {
      ctx.setLineDash([stroke.width * 2.5, stroke.width * 1.9]);
    } else if (style === "pencil") {
      ctx.globalAlpha = stroke.opacity * 0.68;
      ctx.lineWidth = Math.max(0.8, stroke.width * 0.85);
    } else if (style === "marker" && stroke.tool === "pen") {
      ctx.globalAlpha = Math.min(0.45, stroke.opacity);
      ctx.lineWidth = Math.max(stroke.width, stroke.width * 1.45);
      ctx.lineCap = "square";
    }

    if ((style === "calligraphy" || style === "fountain") && stroke.points.length > 2) {
      const baseW = stroke.width;
      for (let i = 1; i < stroke.points.length; i += 1) {
        const a = stroke.points[i - 1]!;
        const b = stroke.points[i]!;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const segLen = Math.hypot(dx, dy);
        if (segLen < 0.05) continue;
        if (style === "calligraphy") {
          const angle = Math.atan2(dy, dx);
          const nibFactor = Math.abs(Math.sin(angle - Math.PI / 4));
          ctx.lineWidth = Math.max(1, baseW * (0.45 + 1.45 * nibFactor));
        } else {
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
      ctx.moveTo(first.x, first.y);
      if (stroke.points.length === 1) {
        ctx.lineTo(first.x + 0.1, first.y + 0.1);
      } else if (stroke.sharp) {
        for (let i = 1; i < stroke.points.length; i += 1) {
          const pt = stroke.points[i];
          if (pt) ctx.lineTo(pt.x, pt.y);
        }
      } else {
        for (let i = 1; i < stroke.points.length - 1; i += 1) {
          const curr = stroke.points[i];
          const next = stroke.points[i + 1];
          if (curr && next) {
            const midX = (curr.x + next.x) / 2;
            const midY = (curr.y + next.y) / 2;
            ctx.quadraticCurveTo(curr.x, curr.y, midX, midY);
          }
        }
        ctx.lineTo(last.x, last.y);
      }
      ctx.stroke();
      if (style === "pencil" && stroke.points.length > 2) {
        ctx.globalAlpha = stroke.opacity * 0.25;
        ctx.translate(0.7, 0.5);
        ctx.stroke();
      }
    }
    ctx.setLineDash([]);
  } else if (stroke.tool === "line") {
    ctx.beginPath();
    ctx.moveTo(first.x, first.y);
    ctx.lineTo(last.x, last.y);
    ctx.stroke();
  } else if (stroke.tool === "cable") {
    const def = CABLE_STYLE_MAP[stroke.cableType ?? "straight"] ?? CABLE_STYLE_MAP.straight!;
    ctx.strokeStyle = stroke.color && stroke.color !== "transparent" ? stroke.color : def.color;
    ctx.lineWidth = Math.max(1.5, stroke.width * 0.75 || def.width);
    ctx.setLineDash(def.dash);
    if (def.mode === "serial") {
      ctx.setLineDash([]);
      const mx = (first.x + last.x) / 2;
      const my = (first.y + last.y) / 2;
      const angle = Math.atan2(last.y - first.y, last.x - first.x);
      const ux = Math.cos(angle);
      const uy = Math.sin(angle);
      const px = -uy;
      const py = ux;
      ctx.beginPath();
      ctx.moveTo(first.x, first.y);
      ctx.lineTo(mx - ux * 11, my - uy * 11);
      ctx.lineTo(mx + px * 8, my + py * 8);
      ctx.lineTo(mx - px * 8, my - py * 8);
      ctx.lineTo(mx + ux * 11, my + uy * 11);
      ctx.lineTo(last.x, last.y);
      ctx.stroke();
    } else if (def.mode === "wireless") {
      ctx.setLineDash([]);
      drawDualSineWaves(ctx, first.x, first.y, last.x, last.y, ctx.lineWidth, stroke.opacity);
    } else {
      ctx.beginPath();
      ctx.moveTo(first.x, first.y);
      ctx.lineTo(last.x, last.y);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.fillStyle = ctx.strokeStyle;
    ctx.beginPath();
    ctx.arc(first.x, first.y, 3, 0, Math.PI * 2);
    ctx.arc(last.x, last.y, 3, 0, Math.PI * 2);
    ctx.fill();
  } else if (stroke.tool === "rect") {
    const x = Math.min(first.x, last.x);
    const y = Math.min(first.y, last.y);
    const w = Math.abs(last.x - first.x);
    const h = Math.abs(last.y - first.y);
    const r = Math.max(0, Math.min(stroke.sharp ? 0 : stroke.borderRadius ?? 0, Math.min(w, h) / 2));
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    if (stroke.fill && stroke.fill !== "transparent") {
      ctx.fillStyle = stroke.fill;
      ctx.fill();
    }
    if (stroke.color !== "transparent") ctx.stroke();
  } else if (stroke.tool === "round-rect") {
    const x = Math.min(first.x, last.x);
    const y = Math.min(first.y, last.y);
    const w = Math.abs(last.x - first.x);
    const h = Math.abs(last.y - first.y);
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, Math.min(18, Math.min(w, h) / 4));
    if (stroke.fill && stroke.fill !== "transparent") {
      ctx.fillStyle = stroke.fill;
      ctx.fill();
    }
    if (stroke.color !== "transparent") ctx.stroke();
  } else if (stroke.tool === "diamond") {
    const x = Math.min(first.x, last.x);
    const y = Math.min(first.y, last.y);
    const w = Math.abs(last.x - first.x);
    const h = Math.abs(last.y - first.y);
    const mx = x + w / 2;
    const my = y + h / 2;
    ctx.beginPath();
    ctx.moveTo(mx, y);
    ctx.lineTo(x + w, my);
    ctx.lineTo(mx, y + h);
    ctx.lineTo(x, my);
    ctx.closePath();
    if (stroke.fill && stroke.fill !== "transparent") {
      ctx.fillStyle = stroke.fill;
      ctx.fill();
    }
    if (stroke.color !== "transparent") ctx.stroke();
  } else if (stroke.tool === "ellipse") {
    const cx = (first.x + last.x) / 2;
    const cy = (first.y + last.y) / 2;
    const rx = Math.abs(last.x - first.x) / 2;
    const ry = Math.abs(last.y - first.y) / 2;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    if (stroke.fill && stroke.fill !== "transparent") {
      ctx.fillStyle = stroke.fill;
      ctx.fill();
    }
    if (stroke.color !== "transparent") ctx.stroke();
  } else if (stroke.tool === "arrow") {
    if (stroke.control) {
      ctx.beginPath();
      ctx.moveTo(first.x, first.y);
      ctx.quadraticCurveTo(stroke.control.x, stroke.control.y, last.x, last.y);
      ctx.stroke();
      drawArrowHead(ctx, stroke.control, last, stroke.width, stroke.headSize);
    } else {
      ctx.beginPath();
      ctx.moveTo(first.x, first.y);
      ctx.lineTo(last.x, last.y);
      ctx.stroke();
      drawArrowHead(ctx, first, last, stroke.width, stroke.headSize);
    }
  } else if (stroke.tool === "text" && stroke.text) {
    ctx.font = `600 ${Math.max(16, stroke.width * 4.5)}px Inter, -apple-system, sans-serif`;
    ctx.textBaseline = "top";
    stroke.text.split("\n").forEach((line, idx) => {
      ctx.fillText(line, first.x, first.y + idx * Math.max(22, stroke.width * 5.8));
    });
  } else if (stroke.tool === "sticky") {
    ctx.fillStyle = stroke.fill && stroke.fill !== "transparent" ? stroke.fill : "rgba(254, 243, 199, 0.96)";
    ctx.strokeStyle = stroke.color && stroke.color !== "transparent" ? stroke.color : "#f59e0b";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(first.x, first.y, 180, 110, 8);
    ctx.fill();
    ctx.stroke();
    if (stroke.text) {
      ctx.fillStyle = "#78350f";
      ctx.font = "500 13px Inter, -apple-system, sans-serif";
      ctx.textBaseline = "top";
      stroke.text.split("\n").forEach((line, idx) => {
        ctx.fillText(line, first.x + 10, first.y + 10 + idx * 18, 160);
      });
    }
  }

  ctx.restore();
}

function rgbToHex(r: number, g: number, b: number): string {
  return `#${[r, g, b].map((c) => c.toString(16).padStart(2, "0")).join("")}`;
}

export const OverlayCanvas = React.forwardRef<OverlayCanvasHandle, OverlayCanvasProps>(
  function OverlayCanvas(
    {
      tool,
      color,
      fill = "transparent",
      strokeWidth,
      autoShape = true,
      borderRadius = 0,
      cableType = "straight",
      brushStyle = "ballpoint",
      disabled = false,
      className,
      onPickColor,
      onStrokesChange,
    },
    ref,
  ) {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const activeStrokeRef = useRef<AnnotationStroke | null>(null);
    const imageCacheRef = useRef<Map<string, HTMLImageElement>>(new Map());
    const isDrawingRef = useRef(false);
    const panRef = useRef<{ x: number; y: number; origX: number; origY: number } | null>(null);
    const dragRef = useRef<{ x: number; y: number; snapshot: AnnotationStroke[] } | null>(null);
    const marqueeRef = useRef<{ start: Point; end: Point; mode: "rect" | "circle" } | null>(null);
    const holdTimerRef = useRef<number | null>(null);
    const holdAnchorRef = useRef<Point | null>(null);
    const snappedRef = useRef(false);
    const editorRef = useRef<HTMLTextAreaElement | null>(null);
    const editorOpenedAtRef = useRef(0);
    const strokesRef = useRef<AnnotationStroke[]>([]);

    const [strokes, setStrokes] = useState<AnnotationStroke[]>([]);
    const [redoStack, setRedoStack] = useState<AnnotationStroke[][]>([]);
    const [undoStack, setUndoStack] = useState<AnnotationStroke[][]>([]);
    const [selectedIds, setSelectedIds] = useState<string[]>([]);
    const [zoom, setZoom] = useState(1);
    const [offset, setOffset] = useState<Point>({ x: 0, y: 0 });
    const [editingNote, setEditingNote] = useState<{
      kind: "text" | "sticky";
      x: number;
      y: number;
      value: string;
    } | null>(null);

    strokesRef.current = strokes;

    const pushHistory = useCallback((snapshot: AnnotationStroke[]) => {
      setUndoStack((prev) => [...prev.slice(-49), snapshot]);
      setRedoStack([]);
    }, []);

    const clearHoldTimer = useCallback(() => {
      if (holdTimerRef.current !== null) {
        window.clearTimeout(holdTimerRef.current);
        holdTimerRef.current = null;
      }
    }, []);

    useEffect(() => () => clearHoldTimer(), [clearHoldTimer]);

    useEffect(() => {
      if (!editingNote) return;
      const raf = window.requestAnimationFrame(() => editorRef.current?.focus());
      return () => window.cancelAnimationFrame(raf);
    }, [editingNote]);

    const redraw = useCallback(
      (committed: AnnotationStroke[], active: AnnotationStroke | null) => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        const dpr = window.devicePixelRatio || 1;
        ctx.save();
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.translate(offset.x, offset.y);
        ctx.scale(zoom, zoom);

        for (const stroke of committed) {
          renderStroke(ctx, stroke, imageCacheRef.current);
        }
        if (active) {
          renderStroke(ctx, active, imageCacheRef.current);
        }

        if (selectedIds.length > 0) {
          ctx.save();
          ctx.strokeStyle = "#3b82f6";
          ctx.lineWidth = 1.5 / zoom;
          ctx.setLineDash([4 / zoom, 3 / zoom]);
          for (const stroke of committed) {
            if (!selectedIds.includes(stroke.id)) continue;
            const b = getStrokeBounds(stroke);
            ctx.strokeRect(b.x - 4 / zoom, b.y - 4 / zoom, b.width + 8 / zoom, b.height + 8 / zoom);
          }
          ctx.restore();
        }

        const marquee = marqueeRef.current;
        if (marquee) {
          const x = Math.min(marquee.start.x, marquee.end.x);
          const y = Math.min(marquee.start.y, marquee.end.y);
          const w = Math.abs(marquee.end.x - marquee.start.x);
          const h = Math.abs(marquee.end.y - marquee.start.y);
          ctx.save();
          ctx.fillStyle = "rgba(59, 130, 246, 0.12)";
          ctx.strokeStyle = "#3b82f6";
          ctx.lineWidth = 1.5 / zoom;
          ctx.setLineDash([5 / zoom, 4 / zoom]);
          ctx.beginPath();
          if (marquee.mode === "circle") {
            ctx.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
          } else {
            ctx.rect(x, y, w, h);
          }
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }

        ctx.restore();
      },
      [offset, selectedIds, zoom],
    );

    useEffect(() => {
      for (const s of strokes) {
        if (s.imageDataUrl && !imageCacheRef.current.has(s.imageDataUrl)) {
          const img = new Image();
          img.onload = () => redraw(strokesRef.current, activeStrokeRef.current);
          img.src = s.imageDataUrl;
          imageCacheRef.current.set(s.imageDataUrl, img);
        }
      }
    }, [strokes, redraw]);

    useEffect(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;

      const resize = () => {
        const rect = canvas.getBoundingClientRect();
        const dpr = window.devicePixelRatio || 1;
        canvas.width = Math.max(1, Math.round(rect.width * dpr));
        canvas.height = Math.max(1, Math.round(rect.height * dpr));
        redraw(strokesRef.current, activeStrokeRef.current);
      };

      resize();
      const observer = new ResizeObserver(resize);
      observer.observe(canvas);
      return () => observer.disconnect();
    }, [redraw]);

    useEffect(() => {
      redraw(strokes, activeStrokeRef.current);
      onStrokesChange?.(strokes.length);
    }, [strokes, redraw, onStrokesChange]);

    const doUndo = useCallback(() => {
      if (undoStack.length === 0) return;
      const previous = undoStack[undoStack.length - 1]!;
      setUndoStack((prev) => prev.slice(0, -1));
      setRedoStack((prev) => [...prev, strokesRef.current]);
      setStrokes(previous);
      setSelectedIds([]);
    }, [undoStack]);

    const doRedo = useCallback(() => {
      if (redoStack.length === 0) return;
      const restored = redoStack[redoStack.length - 1]!;
      setRedoStack((prev) => prev.slice(0, -1));
      setUndoStack((prev) => [...prev, strokesRef.current]);
      setStrokes(restored);
      setSelectedIds([]);
    }, [redoStack]);

    const doDeleteSelected = useCallback(() => {
      if (selectedIds.length === 0) return;
      pushHistory(strokesRef.current);
      setStrokes((prev) => prev.filter((s) => !selectedIds.includes(s.id)));
      setSelectedIds([]);
    }, [pushHistory, selectedIds]);

    useEffect(() => {
      const onKeyDown = (e: KeyboardEvent) => {
        if (disabled || editingNote) return;
        if ((e.key === "Delete" || e.key === "Backspace") && selectedIds.length > 0) {
          e.preventDefault();
          doDeleteSelected();
        }
      };
      window.addEventListener("keydown", onKeyDown);
      return () => window.removeEventListener("keydown", onKeyDown);
    }, [disabled, editingNote, selectedIds, doDeleteSelected]);

    useImperativeHandle(
      ref,
      () => ({
        clear: () => {
          if (strokesRef.current.length === 0) return;
          pushHistory(strokesRef.current);
          setStrokes([]);
          setSelectedIds([]);
        },
        undo: doUndo,
        redo: doRedo,
        zoomIn: () => setZoom((z) => Math.min(4, Math.round((z + 0.15) * 100) / 100)),
        zoomOut: () => setZoom((z) => Math.max(0.35, Math.round((z - 0.15) * 100) / 100)),
        resetView: () => {
          setZoom(1);
          setOffset({ x: 0, y: 0 });
        },
        deleteSelected: doDeleteSelected,
        placeImage: (dataUrl: string, label?: string, width = 88, height = 88) => {
          const canvas = canvasRef.current;
          const rect = canvas?.getBoundingClientRect();
          const cx = ((rect?.width ?? window.innerWidth) / 2 - offset.x) / zoom;
          const cy = ((rect?.height ?? window.innerHeight) / 2 - offset.y) / zoom;
          const img = new Image();
          img.onload = () => redraw(strokesRef.current, activeStrokeRef.current);
          img.src = dataUrl;
          imageCacheRef.current.set(dataUrl, img);

          const id = createStrokeId();
          pushHistory(strokesRef.current);
          setStrokes((prev) => [
            ...prev,
            {
              id,
              tool: "rect",
              color: "transparent",
              width: 1,
              opacity: 1,
              points: [
                { x: cx - width / 2, y: cy - height / 2 },
                { x: cx + width / 2, y: cy + height / 2 },
              ],
              imageDataUrl: dataUrl,
              label,
            },
          ]);
          setSelectedIds([id]);
        },
        startPan: (clientX: number, clientY: number) => {
          panRef.current = { x: clientX, y: clientY, origX: offset.x, origY: offset.y };
        },
        movePan: (clientX: number, clientY: number) => {
          if (!panRef.current) return;
          setOffset({
            x: panRef.current.origX + (clientX - panRef.current.x),
            y: panRef.current.origY + (clientY - panRef.current.y),
          });
        },
        startMarquee: (clientX: number, clientY: number) => {
          const rect = canvasRef.current?.getBoundingClientRect();
          const start = {
            x: ((clientX - (rect?.left ?? 0) - offset.x) / zoom),
            y: ((clientY - (rect?.top ?? 0) - offset.y) / zoom),
          };
          marqueeRef.current = { start, end: start, mode: "rect" };
          redraw(strokesRef.current, null);
        },
        moveMarquee: (clientX: number, clientY: number) => {
          if (!marqueeRef.current) return;
          const rect = canvasRef.current?.getBoundingClientRect();
          marqueeRef.current = {
            ...marqueeRef.current,
            end: {
              x: ((clientX - (rect?.left ?? 0) - offset.x) / zoom),
              y: ((clientY - (rect?.top ?? 0) - offset.y) / zoom),
            },
          };
          redraw(strokesRef.current, null);
        },
        finishGesture: () => {
          if (panRef.current) {
            panRef.current = null;
            return;
          }
          if (!marqueeRef.current) return;
          const m = marqueeRef.current;
          marqueeRef.current = null;
          const mx = Math.min(m.start.x, m.end.x);
          const my = Math.min(m.start.y, m.end.y);
          const mw = Math.abs(m.end.x - m.start.x);
          const mh = Math.abs(m.end.y - m.start.y);
          const ids = strokesRef.current
            .filter((s) => {
              const b = getStrokeBounds(s);
              return b.x + b.width >= mx && b.x <= mx + mw && b.y + b.height >= my && b.y <= my + mh;
            })
            .map((s) => s.id);
          setSelectedIds(ids);
          redraw(strokesRef.current, null);
        },
        getStrokeCount: () => strokes.length,
      }),
      [doDeleteSelected, doRedo, doUndo, offset.x, offset.y, pushHistory, redraw, strokes.length, zoom],
    );

    const getPoint = (e: React.PointerEvent<HTMLCanvasElement>): Point => {
      const rect = e.currentTarget.getBoundingClientRect();
      return {
        x: (e.clientX - rect.left - offset.x) / zoom,
        y: (e.clientY - rect.top - offset.y) / zoom,
        pressure: e.pressure || 0.5,
      };
    };

    const commitNote = () => {
      if (!editingNote) return;
      const note = editingNote;
      setEditingNote(null);
      if (note.kind === "text" && !note.value.trim()) return;
      pushHistory(strokesRef.current);
      setStrokes((prev) => [
        ...prev,
        {
          id: createStrokeId(),
          tool: note.kind,
          color,
          fill: note.kind === "sticky" ? fill : undefined,
          width: strokeWidth,
          opacity: 1,
          points: [{ x: note.x, y: note.y }],
          text: note.value,
        },
      ]);
    };

    const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (disabled || e.button !== 0) return;
      if (editingNote) {
        commitNote();
        return;
      }
      const pt = getPoint(e);

      if (tool === "eyedropper") {
        const canvas = canvasRef.current;
        const ctx = canvas?.getContext("2d");
        if (canvas && ctx) {
          const rect = canvas.getBoundingClientRect();
          const dpr = window.devicePixelRatio || 1;
          const px = Math.round((e.clientX - rect.left) * dpr);
          const py = Math.round((e.clientY - rect.top) * dpr);
          const pixel = ctx.getImageData(px, py, 1, 1).data;
          if (pixel[3] && pixel[3] > 20) {
            onPickColor?.(rgbToHex(pixel[0] ?? 0, pixel[1] ?? 0, pixel[2] ?? 0));
          }
        }
        return;
      }

      if (tool === "pan") {
        e.currentTarget.setPointerCapture(e.pointerId);
        panRef.current = { x: e.clientX, y: e.clientY, origX: offset.x, origY: offset.y };
        return;
      }

      if (tool === "select") {
        const hit = [...strokesRef.current].reverse().find((s) => hitTestStroke(s, pt, 12 / zoom));
        if (hit) {
          const nextSelected = selectedIds.includes(hit.id) ? selectedIds : [hit.id];
          setSelectedIds(nextSelected);
          dragRef.current = { x: pt.x, y: pt.y, snapshot: strokesRef.current };
          e.currentTarget.setPointerCapture(e.pointerId);
        } else {
          setSelectedIds([]);
        }
        return;
      }

      if (tool === "marquee" || tool === "circle-select") {
        e.currentTarget.setPointerCapture(e.pointerId);
        marqueeRef.current = {
          start: pt,
          end: pt,
          mode: tool === "circle-select" ? "circle" : "rect",
        };
        redraw(strokesRef.current, null);
        return;
      }

      if (tool === "text" || tool === "sticky") {
        e.preventDefault();
        editorOpenedAtRef.current = Date.now();
        setEditingNote({ kind: tool, x: pt.x, y: pt.y, value: "" });
        return;
      }

      e.currentTarget.setPointerCapture(e.pointerId);

      if (tool === "eraser") {
        const before = strokesRef.current;
        const next = before.filter((s) => !hitTestStroke(s, pt, 12 / zoom));
        if (next.length !== before.length) {
          pushHistory(before);
          setStrokes(next);
        }
        isDrawingRef.current = true;
        return;
      }

      isDrawingRef.current = true;
      snappedRef.current = false;
      holdAnchorRef.current = pt;
      clearHoldTimer();
      const isHighlighter = tool === "highlighter";
      activeStrokeRef.current = {
        id: createStrokeId(),
        tool,
        color,
        fill,
        width: isHighlighter ? strokeWidth * 3.5 : strokeWidth,
        opacity: isHighlighter ? 0.32 : 1,
        points: [pt],
        borderRadius: tool === "rect" ? borderRadius : undefined,
        brushStyle: tool === "pen" ? brushStyle : undefined,
        cableType: tool === "cable" ? cableType : undefined,
      };
      redraw(strokesRef.current, activeStrokeRef.current);
    };

    const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (disabled) return;

      if (panRef.current) {
        setOffset({
          x: panRef.current.origX + (e.clientX - panRef.current.x),
          y: panRef.current.origY + (e.clientY - panRef.current.y),
        });
        return;
      }

      const pt = getPoint(e);

      if (dragRef.current) {
        const dx = pt.x - dragRef.current.x;
        const dy = pt.y - dragRef.current.y;
        const snap = dragRef.current.snapshot;
        setStrokes(snap.map((s) => (selectedIds.includes(s.id) ? translateStroke(s, dx, dy) : s)));
        return;
      }

      if (marqueeRef.current) {
        marqueeRef.current = { ...marqueeRef.current, end: pt };
        redraw(strokesRef.current, null);
        return;
      }

      if (!isDrawingRef.current) return;

      if (tool === "eraser") {
        setStrokes((prev) => {
          const next = prev.filter((s) => !hitTestStroke(s, pt, 12 / zoom));
          return next.length === prev.length ? prev : next;
        });
        return;
      }

      const active = activeStrokeRef.current;
      if (!active) return;

      if (active.tool === "pen" || active.tool === "highlighter") {
        if (snappedRef.current) return;
        active.points.push(pt);
        if (autoShape && active.tool === "pen") {
          const anchor = holdAnchorRef.current;
          const moved = anchor ? Math.hypot(pt.x - anchor.x, pt.y - anchor.y) : Infinity;
          if (moved > 6 || holdTimerRef.current === null) {
            holdAnchorRef.current = pt;
            clearHoldTimer();
            holdTimerRef.current = window.setTimeout(() => {
              holdTimerRef.current = null;
              const current = activeStrokeRef.current;
              if (!current || !isDrawingRef.current || snappedRef.current) return;
              const recognized = recognizeShapeFromStroke(current.points);
              if (recognized) {
                snappedRef.current = true;
                if (recognized.kind === "arrow") {
                  current.tool = "arrow";
                  current.points = [recognized.start, recognized.end];
                  current.control = recognized.control;
                  current.headSize = recognized.headSize;
                  current.sharp = true;
                } else {
                  current.points = shapeToPoints(recognized);
                  current.sharp = recognized.kind !== "circle" && recognized.kind !== "ellipse";
                }
                redraw(strokesRef.current, current);
              }
            }, 600);
          }
        }
      } else {
        active.points = [active.points[0] ?? pt, pt];
      }
      redraw(strokesRef.current, active);
    };

    const finishStroke = () => {
      if (panRef.current) {
        panRef.current = null;
        return;
      }
      if (dragRef.current) {
        pushHistory(dragRef.current.snapshot);
        dragRef.current = null;
        return;
      }
      if (marqueeRef.current) {
        const m = marqueeRef.current;
        marqueeRef.current = null;
        const mx = Math.min(m.start.x, m.end.x);
        const my = Math.min(m.start.y, m.end.y);
        const mw = Math.abs(m.end.x - m.start.x);
        const mh = Math.abs(m.end.y - m.start.y);
        const cx = mx + mw / 2;
        const cy = my + mh / 2;
        const rx = Math.max(1, mw / 2);
        const ry = Math.max(1, mh / 2);
        const ids = strokesRef.current
          .filter((s) => {
            const b = getStrokeBounds(s);
            const sx = b.x + b.width / 2;
            const sy = b.y + b.height / 2;
            if (m.mode === "circle") {
              return ((sx - cx) / rx) ** 2 + ((sy - cy) / ry) ** 2 <= 1;
            }
            return b.x + b.width >= mx && b.x <= mx + mw && b.y + b.height >= my && b.y <= my + mh;
          })
          .map((s) => s.id);
        setSelectedIds(ids);
        redraw(strokesRef.current, null);
        return;
      }

      clearHoldTimer();
      holdAnchorRef.current = null;
      if (!isDrawingRef.current) return;
      isDrawingRef.current = false;
      snappedRef.current = false;
      const active = activeStrokeRef.current;
      activeStrokeRef.current = null;
      if (active && active.points.length > 0) {
        pushHistory(strokesRef.current);
        setStrokes((prev) => [...prev, active]);
      }
    };

    return (
      <div className="relative h-full w-full">
        <canvas
          ref={canvasRef}
          className={className}
          style={{
            width: "100%",
            height: "100%",
            display: "block",
            touchAction: "none",
            pointerEvents: disabled ? "none" : "auto",
            cursor: disabled ? "default" : getToolCursor(tool, color),
          }}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={finishStroke}
          onPointerCancel={finishStroke}
        />

        {editingNote ? (
          <textarea
            ref={editorRef}
            autoFocus
            value={editingNote.value}
            onChange={(e) => setEditingNote({ ...editingNote, value: e.target.value })}
            onBlur={() => {
              if (Date.now() - editorOpenedAtRef.current < 120) {
                editorRef.current?.focus();
                return;
              }
              commitNote();
            }}
            onKeyDown={(e) => {
              if (e.key === "Escape" || (e.key === "Enter" && !e.shiftKey)) {
                e.preventDefault();
                commitNote();
              }
            }}
            placeholder={editingNote.kind === "sticky" ? "Sticky note…" : "Type text…"}
            style={{
              position: "absolute",
              left: editingNote.x * zoom + offset.x,
              top: editingNote.y * zoom + offset.y,
              zIndex: 50,
              minWidth: editingNote.kind === "sticky" ? 180 : 150,
              minHeight: editingNote.kind === "sticky" ? 110 : 34,
              padding: "6px 8px",
              fontSize: editingNote.kind === "sticky" ? 13 : 16,
              background:
                editingNote.kind === "sticky"
                  ? fill !== "transparent"
                    ? fill
                    : "#fef3c7"
                  : "rgba(20,22,26,0.92)",
              color: editingNote.kind === "sticky" ? "#78350f" : "#f8fafc",
              border: "1.5px solid #3b82f6",
              borderRadius: 6,
              outline: "none",
            }}
          />
        ) : null}
      </div>
    );
  },
);
