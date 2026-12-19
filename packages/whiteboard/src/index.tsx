import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowDownToLine,
  ArrowUpToLine,
  Circle,
  Copy,
  Download,
  Eraser,
  Hand,
  Highlighter,
  Minus,
  MousePointer2,
  MoveUpRight,
  PanelRight,
  PenTool,
  Plus,
  RotateCcw,
  RotateCw,
  Square,
  StickyNote,
  Trash2,
  Type,
} from "lucide-react";
import {
  FILL_PALETTE,
  STROKE_PALETTE,
  WIDTH_OPTIONS,
  createElementId,
  duplicateElement,
  exportSceneToSvg,
  getElementBounds,
  hitTestElement,
  moveElement,
  type CanvasElement,
  type CanvasPoint,
  type CanvasScene,
  type CanvasTool,
  type GridStyle,
} from "./engine";

export type { CanvasElement, CanvasScene, CanvasTool, GridStyle };

export interface WhiteboardSceneData {
  elements?: readonly Record<string, unknown>[];
  appState?: Record<string, unknown>;
  files?: Record<string, unknown>;
  gridStyle?: GridStyle;
  zoom?: number;
  offsetX?: number;
  offsetY?: number;
}

export interface WhiteboardCanvasProps {
  pageKey: string;
  theme: "dark" | "light";
  initialData?: WhiteboardSceneData;
  onSceneChange?: (scene: WhiteboardSceneData) => void;
}

const TOOL_RAIL: Array<{
  id: CanvasTool;
  label: string;
  shortcut: string;
  icon: React.ComponentType<{ size?: number; strokeWidth?: number }>;
}> = [
  { id: "select", label: "Select", shortcut: "V", icon: MousePointer2 },
  { id: "pan", label: "Pan canvas", shortcut: "H", icon: Hand },
  { id: "pen", label: "Pen", shortcut: "P", icon: PenTool },
  { id: "marker", label: "Marker", shortcut: "M", icon: Highlighter },
  { id: "line", label: "Line", shortcut: "L", icon: Minus },
  { id: "arrow", label: "Arrow", shortcut: "A", icon: MoveUpRight },
  { id: "rect", label: "Rectangle", shortcut: "R", icon: Square },
  { id: "ellipse", label: "Ellipse", shortcut: "O", icon: Circle },
  { id: "sticky", label: "Sticky note", shortcut: "S", icon: StickyNote },
  { id: "text", label: "Text", shortcut: "T", icon: Type },
  { id: "eraser", label: "Eraser", shortcut: "E", icon: Eraser },
];

function drawElement(ctx: CanvasRenderingContext2D, el: CanvasElement): void {
  ctx.save();
  ctx.globalAlpha = el.opacity;
  ctx.strokeStyle = el.stroke;
  ctx.fillStyle = el.fill;
  ctx.lineWidth = el.strokeWidth;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  if ((el.type === "pen" || el.type === "marker") && el.points && el.points.length > 0) {
    ctx.beginPath();
    const first = el.points[0]!;
    ctx.moveTo(first.x, first.y);
    if (el.points.length === 1) {
      ctx.lineTo(first.x + 0.1, first.y + 0.1);
    } else {
      for (let i = 1; i < el.points.length - 1; i += 1) {
        const curr = el.points[i]!;
        const next = el.points[i + 1]!;
        ctx.quadraticCurveTo(curr.x, curr.y, (curr.x + next.x) / 2, (curr.y + next.y) / 2);
      }
      const last = el.points[el.points.length - 1]!;
      ctx.lineTo(last.x, last.y);
    }
    ctx.stroke();
  } else if (el.type === "line" || el.type === "arrow") {
    const x2 = el.x + el.width;
    const y2 = el.y + el.height;
    ctx.beginPath();
    ctx.moveTo(el.x, el.y);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    if (el.type === "arrow") {
      const angle = Math.atan2(y2 - el.y, x2 - el.x);
      const head = Math.max(11, el.strokeWidth * 4);
      ctx.beginPath();
      ctx.moveTo(x2, y2);
      ctx.lineTo(x2 - head * Math.cos(angle - Math.PI / 6), y2 - head * Math.sin(angle - Math.PI / 6));
      ctx.moveTo(x2, y2);
      ctx.lineTo(x2 - head * Math.cos(angle + Math.PI / 6), y2 - head * Math.sin(angle + Math.PI / 6));
      ctx.stroke();
    }
  } else if (el.type === "rect" || el.type === "sticky") {
    const b = getElementBounds(el);
    const radius = el.type === "sticky" ? 6 : 8;
    ctx.beginPath();
    ctx.roundRect(b.x, b.y, b.width, b.height, radius);
    if (el.type === "sticky") {
      ctx.fillStyle = el.fill === "transparent" ? "rgba(245, 158, 11, 0.22)" : el.fill;
      ctx.fill();
    } else if (el.fill && el.fill !== "transparent") {
      ctx.fill();
    }
    ctx.stroke();
    if (el.type === "sticky" && el.text) {
      ctx.fillStyle = el.stroke;
      ctx.font = "500 13px Inter, -apple-system, sans-serif";
      ctx.textBaseline = "top";
      const lines = el.text.split("\n");
      lines.forEach((line, idx) => {
        ctx.fillText(line, b.x + 12, b.y + 12 + idx * 18, Math.max(20, b.width - 24));
      });
    }
  } else if (el.type === "ellipse") {
    const b = getElementBounds(el);
    ctx.beginPath();
    ctx.ellipse(b.x + b.width / 2, b.y + b.height / 2, b.width / 2, b.height / 2, 0, 0, Math.PI * 2);
    if (el.fill && el.fill !== "transparent") ctx.fill();
    ctx.stroke();
  } else if (el.type === "text" && el.text) {
    ctx.fillStyle = el.stroke;
    ctx.font = "500 18px Inter, -apple-system, sans-serif";
    ctx.textBaseline = "top";
    const lines = el.text.split("\n");
    lines.forEach((line, idx) => {
      ctx.fillText(line, el.x, el.y + idx * 24);
    });
  }

  ctx.restore();
}

function parseInitialElements(initialData?: WhiteboardSceneData): CanvasElement[] {
  const raw = initialData?.elements;
  if (!Array.isArray(raw)) return [];
  return raw.filter((item): item is CanvasElement => {
    if (!item || typeof item !== "object") return false;
    const type = (item as { type?: unknown }).type;
    return (
      type === "pen" ||
      type === "marker" ||
      type === "line" ||
      type === "arrow" ||
      type === "rect" ||
      type === "ellipse" ||
      type === "sticky" ||
      type === "text"
    );
  });
}

export const WhiteboardCanvas = React.memo(function WhiteboardCanvas({
  pageKey,
  theme,
  initialData,
  onSceneChange,
}: WhiteboardCanvasProps): React.ReactElement {
  const defaultStroke = theme === "dark" ? "#f1f3f5" : "#111827";
  const canvasBg = theme === "dark" ? "#101114" : "#f7f8fa";
  const gridColor = theme === "dark" ? "rgba(255,255,255,0.08)" : "rgba(15,23,42,0.09)";

  const [tool, setTool] = useState<CanvasTool>("pen");
  const [stroke, setStroke] = useState<string>(defaultStroke);
  const [fill, setFill] = useState<string>("transparent");
  const [strokeWidth, setStrokeWidth] = useState<number>(2.5);
  const [opacity, setOpacity] = useState<number>(1);
  const [gridStyle, setGridStyle] = useState<GridStyle>(initialData?.gridStyle ?? "dots");
  const [showInspector, setShowInspector] = useState<boolean>(true);

  const [elements, setElements] = useState<CanvasElement[]>(() =>
    parseInitialElements(initialData),
  );
  const [undoStack, setUndoStack] = useState<CanvasElement[][]>([]);
  const [redoStack, setRedoStack] = useState<CanvasElement[][]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState<{
    id: string;
    x: number;
    y: number;
    value: string;
  } | null>(null);

  const [zoom, setZoom] = useState<number>(initialData?.zoom ?? 1);
  const [offset, setOffset] = useState<CanvasPoint>({
    x: initialData?.offsetX ?? 0,
    y: initialData?.offsetY ?? 0,
  });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const activeElementRef = useRef<CanvasElement | null>(null);
  const panStartRef = useRef<{ x: number; y: number; origX: number; origY: number } | null>(null);
  const dragStartRef = useRef<{ id: string; x: number; y: number; base: CanvasElement } | null>(null);
  const isDrawingRef = useRef(false);
  const debounceRef = useRef<number | null>(null);
  const onSceneChangeRef = useRef(onSceneChange);
  onSceneChangeRef.current = onSceneChange;

  // Reset state cleanly when switching project/page
  useEffect(() => {
    setElements(parseInitialElements(initialData));
    setGridStyle(initialData?.gridStyle ?? "dots");
    setZoom(initialData?.zoom ?? 1);
    setOffset({ x: initialData?.offsetX ?? 0, y: initialData?.offsetY ?? 0 });
    setUndoStack([]);
    setRedoStack([]);
    setSelectedId(null);
    setEditingText(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pageKey]);

  // Keep default pen readable when toggling dark/light theme
  useEffect(() => {
    setStroke((prev) => {
      if (theme === "dark" && prev === "#111827") return "#f1f3f5";
      if (theme === "light" && prev === "#f1f3f5") return "#111827";
      return prev;
    });
  }, [theme]);

  const schedulePersist = useCallback(
    (nextElements: CanvasElement[], nextGrid: GridStyle, nextZoom: number, nextOffset: CanvasPoint) => {
      if (debounceRef.current !== null) window.clearTimeout(debounceRef.current);
      debounceRef.current = window.setTimeout(() => {
        debounceRef.current = null;
        onSceneChangeRef.current?.({
          elements: nextElements as unknown as readonly Record<string, unknown>[],
          gridStyle: nextGrid,
          zoom: nextZoom,
          offsetX: nextOffset.x,
          offsetY: nextOffset.y,
        });
      }, 220);
    },
    [],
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
    ctx.fillStyle = canvasBg;
    ctx.fillRect(0, 0, width, height);

    // Subtle drafting grid
    if (gridStyle !== "none") {
      const step = 28 * zoom;
      if (step >= 8) {
        const startX = ((offset.x % step) + step) % step;
        const startY = ((offset.y % step) + step) % step;
        ctx.fillStyle = gridColor;
        ctx.strokeStyle = gridColor;
        ctx.lineWidth = 1;
        if (gridStyle === "dots") {
          for (let x = startX; x < width; x += step) {
            for (let y = startY; y < height; y += step) {
              ctx.fillRect(Math.round(x) - 0.5, Math.round(y) - 0.5, 1.5, 1.5);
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
    }

    ctx.translate(offset.x, offset.y);
    ctx.scale(zoom, zoom);

    for (const el of elements) {
      drawElement(ctx, el);
    }
    if (activeElementRef.current) {
      drawElement(ctx, activeElementRef.current);
    }

    // Crisp selection outline
    if (selectedId) {
      const selected = elements.find((el) => el.id === selectedId);
      if (selected) {
        const b = getElementBounds(selected);
        const pad = 6 / zoom;
        ctx.save();
        ctx.strokeStyle = "#3b82f6";
        ctx.lineWidth = 1.5 / zoom;
        ctx.setLineDash([5 / zoom, 4 / zoom]);
        ctx.strokeRect(b.x - pad, b.y - pad, b.width + pad * 2, b.height + pad * 2);
        ctx.setLineDash([]);
        ctx.fillStyle = "#3b82f6";
        const hs = 6 / zoom;
        const handles: ReadonlyArray<readonly [number, number]> = [
          [b.x - pad, b.y - pad],
          [b.x + b.width + pad, b.y - pad],
          [b.x - pad, b.y + b.height + pad],
          [b.x + b.width + pad, b.y + b.height + pad],
        ];
        for (const [cx, cy] of handles) {
          ctx.fillRect(cx - hs / 2, cy - hs / 2, hs, hs);
        }
        ctx.restore();
      }
    }

    ctx.restore();
  }, [canvasBg, elements, gridColor, gridStyle, offset.x, offset.y, selectedId, zoom]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.max(1, Math.round(rect.width * dpr));
      canvas.height = Math.max(1, Math.round(rect.height * dpr));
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

  // Keyboard tool shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) return;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "d" && selectedId) {
        e.preventDefault();
        const found = elements.find((el) => el.id === selectedId);
        if (found) {
          const dup = duplicateElement(found);
          commitElements((prev) => [...prev, dup]);
          setSelectedId(dup.id);
        }
        return;
      }
      if ((e.key === "Delete" || e.key === "Backspace") && selectedId) {
        e.preventDefault();
        commitElements((prev) => prev.filter((el) => el.id !== selectedId));
        setSelectedId(null);
        return;
      }

      const key = e.key.toLowerCase();
      const map: Record<string, CanvasTool> = {
        v: "select",
        h: "pan",
        p: "pen",
        m: "marker",
        l: "line",
        a: "arrow",
        r: "rect",
        o: "ellipse",
        s: "sticky",
        t: "text",
        e: "eraser",
      };
      if (!e.ctrlKey && !e.metaKey && !e.altKey && map[key]) {
        setTool(map[key]!);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [commitElements, elements, handleRedo, handleUndo, selectedId]);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (editingText) return;
    e.currentTarget.setPointerCapture(e.pointerId);

    // Middle mouse or Pan tool pans the canvas
    if (e.button === 1 || tool === "pan") {
      panStartRef.current = { x: e.clientX, y: e.clientY, origX: offset.x, origY: offset.y };
      return;
    }
    if (e.button !== 0) return;

    const pt = toWorld(e.clientX, e.clientY);

    if (tool === "select") {
      for (let i = elements.length - 1; i >= 0; i -= 1) {
        const el = elements[i]!;
        if (hitTestElement(el, pt)) {
          setSelectedId(el.id);
          dragStartRef.current = { id: el.id, x: pt.x, y: pt.y, base: el };
          return;
        }
      }
      setSelectedId(null);
      return;
    }

    if (tool === "eraser") {
      isDrawingRef.current = true;
      commitElements((prev) => prev.filter((el) => !hitTestElement(el, pt, 12)));
      return;
    }

    if (tool === "text") {
      const id = createElementId();
      const textEl: CanvasElement = {
        id,
        type: "text",
        x: pt.x,
        y: pt.y,
        width: 160,
        height: 30,
        stroke,
        fill: "transparent",
        strokeWidth: 2,
        opacity,
        text: "",
      };
      commitElements((prev) => [...prev, textEl]);
      setSelectedId(id);
      setEditingText({ id, x: pt.x, y: pt.y, value: "" });
      setTool("select");
      return;
    }

    if (tool === "sticky") {
      const id = createElementId();
      const noteEl: CanvasElement = {
        id,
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
      commitElements((prev) => [...prev, noteEl]);
      setSelectedId(id);
      setEditingText({ id, x: pt.x + 12, y: pt.y + 12, value: "" });
      setTool("select");
      return;
    }

    isDrawingRef.current = true;
    const isMarker = tool === "marker";
    activeElementRef.current = {
      id: createElementId(),
      type: tool,
      x: pt.x,
      y: pt.y,
      width: 0,
      height: 0,
      stroke,
      fill,
      strokeWidth: isMarker ? Math.max(10, strokeWidth * 3.5) : strokeWidth,
      opacity: isMarker ? Math.min(0.38, opacity) : opacity,
      points: tool === "pen" || tool === "marker" ? [pt] : undefined,
    };
    redraw();
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (panStartRef.current) {
      const dx = e.clientX - panStartRef.current.x;
      const dy = e.clientY - panStartRef.current.y;
      setOffset({ x: panStartRef.current.origX + dx, y: panStartRef.current.origY + dy });
      return;
    }

    const pt = toWorld(e.clientX, e.clientY);

    if (dragStartRef.current) {
      const { id, x, y, base } = dragStartRef.current;
      const moved = moveElement(base, pt.x - x, pt.y - y);
      setElements((prev) => prev.map((el) => (el.id === id ? moved : el)));
      return;
    }

    if (!isDrawingRef.current) return;

    if (tool === "eraser") {
      setElements((prev) => prev.filter((el) => !hitTestElement(el, pt, 12)));
      return;
    }

    const active = activeElementRef.current;
    if (!active) return;

    if (active.type === "pen" || active.type === "marker") {
      active.points?.push(pt);
    } else {
      active.width = pt.x - active.x;
      active.height = pt.y - active.y;
    }
    redraw();
  };

  const handlePointerUp = () => {
    if (panStartRef.current) {
      panStartRef.current = null;
      return;
    }

    if (dragStartRef.current) {
      const finalId = dragStartRef.current.id;
      dragStartRef.current = null;
      setUndoStack((stack) => [...stack.slice(-49), elements]);
      schedulePersist(elements, gridStyle, zoom, offset);
      setSelectedId(finalId);
      return;
    }

    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;

    const finished = activeElementRef.current;
    activeElementRef.current = null;
    if (finished) {
      commitElements((prev) => [...prev, finished]);
    }
  };

  const handleDoubleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const pt = toWorld(e.clientX, e.clientY);
    for (let i = elements.length - 1; i >= 0; i -= 1) {
      const el = elements[i]!;
      if ((el.type === "text" || el.type === "sticky") && hitTestElement(el, pt)) {
        setSelectedId(el.id);
        setEditingText({
          id: el.id,
          x: el.type === "sticky" ? el.x + 12 : el.x,
          y: el.type === "sticky" ? el.y + 12 : el.y,
          value: el.text ?? "",
        });
        return;
      }
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.1 : 0.9;
      setZoom((z) => Math.max(0.25, Math.min(4, Number((z * factor).toFixed(2)))));
    } else {
      setOffset((o) => ({ x: o.x - e.deltaX, y: o.y - e.deltaY }));
    }
  };

  const commitInlineText = () => {
    if (!editingText) return;
    const trimmed = editingText.value;
    const targetId = editingText.id;
    setEditingText(null);
    commitElements((prev) =>
      prev
        .map((el) => (el.id === targetId ? { ...el, text: trimmed } : el))
        .filter((el) => !(el.id === targetId && el.type === "text" && !trimmed.trim())),
    );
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

  const handleExportPng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const url = canvas.toDataURL("image/png");
    const a = document.createElement("a");
    a.href = url;
    a.download = "project-canvas.png";
    a.click();
  };

  const selectedElement = selectedId ? elements.find((el) => el.id === selectedId) ?? null : null;

  const updateSelected = (patch: Partial<CanvasElement>) => {
    if (!selectedId) return;
    commitElements((prev) =>
      prev.map((el) => (el.id === selectedId ? { ...el, ...patch } : el)),
    );
  };

  const cursorStyle =
    tool === "pan"
      ? "grab"
      : tool === "select"
        ? "default"
        : tool === "eraser"
          ? "cell"
          : tool === "text"
            ? "text"
            : "crosshair";

  return (
    <div className="flex h-full w-full min-h-0 flex-col">
      {/* Studio mini action bar */}
      <div
        className="flex h-10 shrink-0 items-center justify-between gap-2 border-b px-3"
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
            className="flex h-7 items-center gap-1 rounded-md px-2 text-[12px] disabled:opacity-35"
            style={{ color: "var(--text-secondary)" }}
          >
            <RotateCcw size={13} strokeWidth={1.5} />
            <span>Undo</span>
          </button>
          <button
            type="button"
            disabled={redoStack.length === 0}
            onClick={handleRedo}
            title="Redo (Ctrl+Shift+Z)"
            className="flex h-7 items-center gap-1 rounded-md px-2 text-[12px] disabled:opacity-35"
            style={{ color: "var(--text-secondary)" }}
          >
            <RotateCw size={13} strokeWidth={1.5} />
            <span>Redo</span>
          </button>
          <span className="mx-1.5 h-4 w-px" style={{ backgroundColor: "var(--border-subtle)" }} />
          <button
            type="button"
            onClick={() => {
              commitElements(() => []);
              setSelectedId(null);
            }}
            title="Clear page"
            className="flex h-7 items-center gap-1 rounded-md px-2 text-[12px]"
            style={{ color: "var(--text-secondary)" }}
          >
            <Trash2 size={13} strokeWidth={1.5} />
            <span>Clear</span>
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          {/* Grid switcher */}
          <div
            className="flex rounded-md border p-0.5 text-[11px]"
            style={{ borderColor: "var(--border-subtle)", backgroundColor: "var(--bg-elevated)" }}
          >
            {(["dots", "lines", "none"] as const).map((style) => (
              <button
                key={style}
                type="button"
                onClick={() => {
                  setGridStyle(style);
                  schedulePersist(elements, style, zoom, offset);
                }}
                className="h-5 rounded px-2 capitalize"
                style={{
                  backgroundColor: gridStyle === style ? "var(--bg-surface)" : "transparent",
                  color: gridStyle === style ? "var(--text-primary)" : "var(--text-muted)",
                }}
              >
                {style}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.25, Number((z - 0.15).toFixed(2))))}
            className="flex h-7 w-7 items-center justify-center rounded-md border"
            style={{ borderColor: "var(--border-subtle)", color: "var(--text-secondary)" }}
            title="Zoom out"
          >
            <Minus size={12} strokeWidth={1.5} />
          </button>
          <button
            type="button"
            onClick={() => {
              setZoom(1);
              setOffset({ x: 0, y: 0 });
            }}
            title="Reset view"
            className="h-7 min-w-[46px] rounded-md px-1.5 text-[11px] tabular-nums"
            style={{ color: "var(--text-secondary)" }}
          >
            {Math.round(zoom * 100)}%
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(4, Number((z + 0.15).toFixed(2))))}
            className="flex h-7 w-7 items-center justify-center rounded-md border"
            style={{ borderColor: "var(--border-subtle)", color: "var(--text-secondary)" }}
            title="Zoom in"
          >
            <Plus size={12} strokeWidth={1.5} />
          </button>

          <span className="mx-1 h-4 w-px" style={{ backgroundColor: "var(--border-subtle)" }} />

          <button
            type="button"
            onClick={handleExportPng}
            className="flex h-7 items-center gap-1 rounded-md border px-2 text-[11px] font-medium"
            style={{
              borderColor: "var(--border-subtle)",
              color: "var(--text-primary)",
              backgroundColor: "var(--bg-surface)",
            }}
          >
            <Download size={12} strokeWidth={1.5} />
            <span>PNG</span>
          </button>
          <button
            type="button"
            onClick={handleExportSvg}
            className="flex h-7 items-center gap-1 rounded-md border px-2 text-[11px] font-medium"
            style={{
              borderColor: "var(--border-subtle)",
              color: "var(--text-primary)",
              backgroundColor: "var(--bg-surface)",
            }}
          >
            <Download size={12} strokeWidth={1.5} />
            <span>SVG</span>
          </button>
          <button
            type="button"
            onClick={() => setShowInspector((s) => !s)}
            title="Toggle inspector"
            className="flex h-7 w-7 items-center justify-center rounded-md border"
            style={{
              borderColor: showInspector ? "var(--accent)" : "var(--border-subtle)",
              backgroundColor: showInspector ? "var(--accent-soft)" : "transparent",
              color: showInspector ? "var(--accent-text)" : "var(--text-secondary)",
            }}
          >
            <PanelRight size={14} strokeWidth={1.5} />
          </button>
        </div>
      </div>

      {/* Main 3-column drafting layout */}
      <div className="flex min-h-0 flex-1">
        {/* Left vertical tool rail */}
        <aside
          aria-label="Drawing tools"
          className="flex w-[52px] shrink-0 flex-col items-center gap-1 border-r py-2.5"
          style={{
            backgroundColor: "var(--bg-sidebar)",
            borderColor: "var(--border-subtle)",
          }}
        >
          {TOOL_RAIL.map((item) => {
            const Icon = item.icon;
            const active = tool === item.id;
            return (
              <button
                key={item.id}
                type="button"
                title={`${item.label} (${item.shortcut})`}
                aria-label={item.label}
                onClick={() => setTool(item.id)}
                className="flex h-9 w-9 items-center justify-center rounded-lg transition-colors"
                style={{
                  backgroundColor: active ? "var(--accent-soft)" : "transparent",
                  color: active ? "var(--accent-text)" : "var(--text-secondary)",
                  border: active ? "1px solid var(--accent)" : "1px solid transparent",
                }}
              >
                <Icon size={16} strokeWidth={1.5} />
              </button>
            );
          })}
        </aside>

        {/* Infinite drafting canvas */}
        <div className="relative min-w-0 flex-1 overflow-hidden">
          <canvas
            ref={canvasRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            onDoubleClick={handleDoubleClick}
            onWheel={handleWheel}
            style={{
              width: "100%",
              height: "100%",
              display: "block",
              touchAction: "none",
              cursor: cursorStyle,
            }}
          />

          {/* Inline text editor overlay */}
          {editingText ? (
            <textarea
              autoFocus
              value={editingText.value}
              onChange={(e) => setEditingText({ ...editingText, value: e.target.value })}
              onBlur={commitInlineText}
              onKeyDown={(e) => {
                if (e.key === "Escape") commitInlineText();
              }}
              placeholder="Type note…"
              style={{
                position: "absolute",
                left: editingText.x * zoom + offset.x,
                top: editingText.y * zoom + offset.y,
                minWidth: 140,
                minHeight: 36,
                padding: 4,
                fontSize: 15,
                lineHeight: 1.35,
                background: "var(--bg-surface)",
                color: "var(--text-primary)",
                border: "1px solid var(--accent)",
                borderRadius: 6,
                outline: "none",
                resize: "both",
              }}
            />
          ) : null}
        </div>

        {/* Right contextual properties inspector */}
        {showInspector ? (
          <aside
            className="flex w-56 shrink-0 flex-col gap-5 overflow-y-auto border-l p-4"
            style={{
              backgroundColor: "var(--bg-sidebar)",
              borderColor: "var(--border-subtle)",
            }}
          >
            <div>
              <div className="mb-2 text-[11px] font-medium" style={{ color: "var(--text-muted)" }}>
                Stroke color
              </div>
              <div className="flex flex-wrap gap-1.5">
                {STROKE_PALETTE.map((swatch) => {
                  const active = (selectedElement?.stroke ?? stroke) === swatch;
                  return (
                    <button
                      key={swatch}
                      type="button"
                      onClick={() => {
                        setStroke(swatch);
                        if (selectedElement) updateSelected({ stroke: swatch });
                      }}
                      className="flex h-6 w-6 items-center justify-center rounded-md border"
                      style={{
                        borderColor: active ? "var(--accent)" : "var(--border-subtle)",
                      }}
                    >
                      <span className="h-4 w-4 rounded-sm" style={{ backgroundColor: swatch }} />
                    </button>
                  );
                })}
                <input
                  type="color"
                  aria-label="Custom stroke color"
                  value={selectedElement?.stroke ?? stroke}
                  onChange={(e) => {
                    setStroke(e.target.value);
                    if (selectedElement) updateSelected({ stroke: e.target.value });
                  }}
                  className="h-6 w-6 cursor-pointer rounded-md border bg-transparent p-0"
                  style={{ borderColor: "var(--border-subtle)" }}
                />
              </div>
            </div>

            <div>
              <div className="mb-2 text-[11px] font-medium" style={{ color: "var(--text-muted)" }}>
                Fill
              </div>
              <div className="flex flex-wrap gap-1.5">
                {FILL_PALETTE.map((swatch) => {
                  const active = (selectedElement?.fill ?? fill) === swatch;
                  return (
                    <button
                      key={swatch}
                      type="button"
                      onClick={() => {
                        setFill(swatch);
                        if (selectedElement) updateSelected({ fill: swatch });
                      }}
                      title={swatch === "transparent" ? "No fill" : swatch}
                      className="flex h-6 w-6 items-center justify-center rounded-md border"
                      style={{
                        borderColor: active ? "var(--accent)" : "var(--border-subtle)",
                        backgroundColor:
                          swatch === "transparent" ? "transparent" : swatch,
                      }}
                    >
                      {swatch === "transparent" ? (
                        <span className="h-px w-4 -rotate-45" style={{ backgroundColor: "var(--status-danger)" }} />
                      ) : null}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="mb-2 text-[11px] font-medium" style={{ color: "var(--text-muted)" }}>
                Stroke width
              </div>
              <div className="flex gap-1">
                {WIDTH_OPTIONS.map((w) => {
                  const active = (selectedElement?.strokeWidth ?? strokeWidth) === w;
                  return (
                    <button
                      key={w}
                      type="button"
                      onClick={() => {
                        setStrokeWidth(w);
                        if (selectedElement) updateSelected({ strokeWidth: w });
                      }}
                      className="flex h-7 flex-1 items-center justify-center rounded-md border text-[11px] tabular-nums"
                      style={{
                        borderColor: active ? "var(--accent)" : "var(--border-subtle)",
                        backgroundColor: active ? "var(--accent-soft)" : "var(--bg-surface)",
                        color: active ? "var(--accent-text)" : "var(--text-secondary)",
                      }}
                    >
                      {w}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between text-[11px]">
                <span className="font-medium" style={{ color: "var(--text-muted)" }}>
                  Opacity
                </span>
                <span className="tabular-nums" style={{ color: "var(--text-secondary)" }}>
                  {Math.round((selectedElement?.opacity ?? opacity) * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0.1}
                max={1}
                step={0.05}
                value={selectedElement?.opacity ?? opacity}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setOpacity(val);
                  if (selectedElement) updateSelected({ opacity: val });
                }}
                className="w-full accent-[#3b82f6]"
              />
            </div>

            {selectedElement ? (
              <div
                className="flex flex-col gap-2 border-t pt-4"
                style={{ borderColor: "var(--border-subtle)" }}
              >
                <div className="text-[11px] font-medium" style={{ color: "var(--text-muted)" }}>
                  Selection ({selectedElement.type})
                </div>
                <div className="grid grid-cols-2 gap-2 text-[11px] tabular-nums" style={{ color: "var(--text-secondary)" }}>
                  <span>X: {Math.round(selectedElement.x)}</span>
                  <span>Y: {Math.round(selectedElement.y)}</span>
                  <span>W: {Math.round(Math.abs(selectedElement.width))}</span>
                  <span>H: {Math.round(Math.abs(selectedElement.height))}</span>
                </div>
                <div className="mt-1 grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      const dup = duplicateElement(selectedElement);
                      commitElements((prev) => [...prev, dup]);
                      setSelectedId(dup.id);
                    }}
                    className="flex h-7 items-center justify-center gap-1 rounded-md border text-[11px]"
                    style={{ borderColor: "var(--border-subtle)", color: "var(--text-secondary)" }}
                  >
                    <Copy size={12} strokeWidth={1.5} />
                    <span>Duplicate</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      commitElements((prev) => prev.filter((el) => el.id !== selectedElement.id));
                      setSelectedId(null);
                    }}
                    className="flex h-7 items-center justify-center gap-1 rounded-md border text-[11px]"
                    style={{ borderColor: "var(--border-subtle)", color: "var(--status-danger)" }}
                  >
                    <Trash2 size={12} strokeWidth={1.5} />
                    <span>Delete</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      commitElements((prev) => [
                        ...prev.filter((el) => el.id !== selectedElement.id),
                        selectedElement,
                      ])
                    }
                    className="flex h-7 items-center justify-center gap-1 rounded-md border text-[11px]"
                    style={{ borderColor: "var(--border-subtle)", color: "var(--text-secondary)" }}
                  >
                    <ArrowUpToLine size={12} strokeWidth={1.5} />
                    <span>Front</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      commitElements((prev) => [
                        selectedElement,
                        ...prev.filter((el) => el.id !== selectedElement.id),
                      ])
                    }
                    className="flex h-7 items-center justify-center gap-1 rounded-md border text-[11px]"
                    style={{ borderColor: "var(--border-subtle)", color: "var(--text-secondary)" }}
                  >
                    <ArrowDownToLine size={12} strokeWidth={1.5} />
                    <span>Back</span>
                  </button>
                </div>
              </div>
            ) : (
              <div
                className="border-t pt-4 text-[11px] tabular-nums"
                style={{ borderColor: "var(--border-subtle)", color: "var(--text-muted)" }}
              >
                {elements.length} {elements.length === 1 ? "object" : "objects"} on page
              </div>
            )}
          </aside>
        ) : null}
      </div>
    </div>
  );
});
