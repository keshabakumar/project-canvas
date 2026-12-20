import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  ArrowLeftRight,
  BoxSelect,
  Cable,
  Camera,
  Check,
  Circle,
  CircleDashed,
  Eraser,
  GripHorizontal,
  GripVertical,
  Hand,
  Highlighter,
  Home,
  ImagePlus,
  Minus,
  Monitor,
  MoreHorizontal,
  MousePointer2,
  MoveUpRight,
  PenTool,
  Pipette,
  RotateCcw,
  RotateCw,
  Shapes,
  Snowflake,
  Square,
  SquarePen,
  StickyNote,
  Trash2,
  Type,
  Wand2,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import {
  ANNOTATION_COLORS,
  ANNOTATION_STROKE_WIDTHS,
  type AnnotationTool,
} from "@project-canvas/drawing-core";
import {
  BRUSH_STYLES,
  BUILT_IN_OBJECTS,
  CABLE_DEFS,
} from "@project-canvas/whiteboard";
import type {
  DisplayInfo,
  OverlayState,
  OverlayToolState,
  ToolbarDockState,
  ToolbarPopover,
} from "@project-canvas/shared-types";
import { handleAnnotationKeyDown } from "./lib/annotation-shortcuts";
import "./styles/index.css";

interface ToolItem {
  id: AnnotationTool;
  label: string;
  icon: React.ComponentType<{ size?: number; strokeWidth?: number }>;
}

const SELECT_TOOLS: ToolItem[] = [
  { id: "select", label: "Move / Select", icon: MousePointer2 },
  { id: "marquee", label: "Box Select", icon: BoxSelect },
  { id: "circle-select", label: "Circle Select", icon: CircleDashed },
  { id: "pan", label: "Hand Pan", icon: Hand },
];

const DRAW_TOOLS: ToolItem[] = [
  { id: "pen", label: "Brush / Pen", icon: PenTool },
  { id: "highlighter", label: "Marker / Highlighter", icon: Highlighter },
  { id: "eyedropper", label: "Eyedropper", icon: Pipette },
  { id: "line", label: "Line", icon: Minus },
  { id: "arrow", label: "Arrow", icon: MoveUpRight },
  { id: "text", label: "Text", icon: Type },
  { id: "sticky", label: "Sticky Note", icon: StickyNote },
];

const SHAPE_TOOLS: ToolItem[] = [
  { id: "rect", label: "Rectangle", icon: Square },
  { id: "ellipse", label: "Circle", icon: Circle },
];

const OBJECT_CATEGORIES = [
  { id: "all", label: "All" },
  { id: "network", label: "Net" },
  { id: "security", label: "Sec" },
  { id: "devices", label: "Dev" },
] as const;

const NO_DRAG: React.CSSProperties = {
  WebkitAppRegion: "no-drag",
} as React.CSSProperties;

function QuickToolbarApp(): React.ReactElement {
  const [overlayState, setOverlayState] = useState<OverlayState>("drawing");
  const [toolState, setToolState] = useState<OverlayToolState>({
    tool: "pen",
    color: ANNOTATION_COLORS[0],
    fill: "transparent",
    strokeWidth: 3.5,
    autoShape: true,
    borderRadius: 0,
    cableType: "straight",
    brushStyle: "ballpoint",
  });
  const [dock, setDock] = useState<ToolbarDockState>({
    orientation: "horizontal",
    edge: "bottom",
  });
  const [displays, setDisplays] = useState<DisplayInfo[]>([]);
  const [activeDisplayId, setActiveDisplayId] = useState<number | null>(null);
  const [popover, setPopover] = useState<ToolbarPopover>("none");
  const [colorTarget, setColorTarget] = useState<"stroke" | "fill">("stroke");
  const [objectCategory, setObjectCategory] = useState<string>("all");
  const colorInputRef = useRef<HTMLInputElement | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const toolStateRef = useRef(toolState);
  toolStateRef.current = toolState;
  const popoverStateRef = useRef(popover);
  popoverStateRef.current = popover;
  const overlayStateRef = useRef(overlayState);
  overlayStateRef.current = overlayState;

  const setOpenPopover = useCallback((next: ToolbarPopover) => {
    setPopover(next);
    void window.desktopAPI?.overlay.setToolbarPopover(next);
  }, []);

  // Measure the rendered popover and report its exact pixel size so Electron
  // resizes the floating window without clipping on any dock edge.
  useLayoutEffect(() => {
    if (popover === "none" || !popoverRef.current) return;
    const el = popoverRef.current;
    const report = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        void window.desktopAPI?.overlay.setToolbarPopover(popover, {
          width: Math.ceil(rect.width) + 12,
          height: Math.ceil(rect.height) + 12,
        });
      }
    };
    const raf = window.requestAnimationFrame(report);
    const ro = new ResizeObserver(report);
    ro.observe(el);
    return () => {
      window.cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [popover, objectCategory, dock.orientation, displays.length]);

  const refreshDisplays = useCallback(() => {
    if (!window.desktopAPI) return;
    void window.desktopAPI.system
      .getDisplays()
      .then((list) => setDisplays(list))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!window.desktopAPI) return;
    void window.desktopAPI.overlay.getState().then(setOverlayState).catch(() => {});
    void window.desktopAPI.overlay.getToolState().then(setToolState).catch(() => {});
    void window.desktopAPI.overlay.getToolbarDock().then(setDock).catch(() => {});
    void window.desktopAPI.overlay.getActiveDisplayId().then(setActiveDisplayId).catch(() => {});
    refreshDisplays();

    const unsubState = window.desktopAPI.overlay.onStateChanged((next) => {
      setOverlayState(next);
      if (next === "inactive") {
        setPopover("none");
      } else {
        refreshDisplays();
      }
    });
    const unsubTool = window.desktopAPI.overlay.onToolStateChanged(setToolState);
    const unsubDock = window.desktopAPI.overlay.onToolbarDockChanged((nextDock) => {
      setDock(nextDock);
      setPopover("none");
    });
    const unsubDisplay = window.desktopAPI.overlay.onActiveDisplayChanged(setActiveDisplayId);
    const unsubTogglePopover = window.desktopAPI.overlay.onToggleToolbarPopoverRequested(
      (requested) => {
        if (requested === "none") {
          setOpenPopover("none");
          return;
        }
        const next = popoverStateRef.current === requested ? "none" : requested;
        if (next === "displays") refreshDisplays();
        setOpenPopover(next);
      },
    );
    const unsubUpload = window.desktopAPI.overlay.onUploadImageRequested(() => {
      setOpenPopover("none");
      imageInputRef.current?.click();
    });

    return () => {
      unsubState();
      unsubTool();
      unsubDock();
      unsubDisplay();
      unsubTogglePopover();
      unsubUpload();
    };
  }, [refreshDisplays, setOpenPopover]);

  const isVertical = dock.orientation === "vertical";
  const isClickThrough = overlayState === "click-through";

  const updateTool = (patch: Partial<OverlayToolState>) => {
    const next = { ...toolState, ...patch };
    setToolState(next);
    void window.desktopAPI?.overlay.setToolState(next);
  };

  const togglePopover = useCallback((target: Exclude<ToolbarPopover, "none">) => {
    const next = popover === target ? "none" : target;
    if (next === "displays") refreshDisplays();
    setOpenPopover(next);
  }, [popover, refreshDisplays, setOpenPopover]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      handleAnnotationKeyDown(e, {
        getToolState: () => toolStateRef.current,
        updateTool: (patch) => {
          const next = { ...toolStateRef.current, ...patch };
          setToolState(next);
          void window.desktopAPI?.overlay.setToolState(next);
          if (patch.tool && overlayStateRef.current === "click-through") {
            void window.desktopAPI?.overlay.setClickThrough(false);
          }
        },
        sendAction: (action) => {
          void window.desktopAPI?.overlay.sendAction(action);
        },
        togglePopover: (target) => {
          const next = popoverStateRef.current === target ? "none" : target;
          if (next === "displays") refreshDisplays();
          setOpenPopover(next);
        },
        triggerUploadImage: () => {
          setOpenPopover("none");
          imageInputRef.current?.click();
        },
        onEscape: () => {
          if (popoverStateRef.current !== "none") {
            setOpenPopover("none");
          } else {
            void window.desktopAPI?.overlay.setClickThrough(true);
          }
        },
      });
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [refreshDisplays, setOpenPopover]);

  const selectDisplay = (displayId: number) => {
    setActiveDisplayId(displayId);
    void window.desktopAPI?.overlay.setDisplay(displayId);
    setOpenPopover("none");
  };

  const pickTool = (id: AnnotationTool) => {
    updateTool({ tool: id });
    if (isClickThrough) {
      void window.desktopAPI?.overlay.setClickThrough(false);
    }
    setOpenPopover("none");
  };

  const placeObject = (name: string, dataUrl: string, size = 72) => {
    if (isClickThrough) {
      void window.desktopAPI?.overlay.setClickThrough(false);
    }
    void window.desktopAPI?.overlay.placeObject({
      name,
      dataUrl,
      width: size,
      height: size,
    });
    updateTool({ tool: "select" });
    setOpenPopover("none");
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== "string") return;
      const img = new Image();
      img.onload = () => {
        const maxDim = 240;
        const scale = Math.min(1, maxDim / Math.max(1, img.naturalWidth, img.naturalHeight));
        const width = Math.max(32, Math.round(img.naturalWidth * scale));
        const height = Math.max(32, Math.round(img.naturalHeight * scale));
        if (isClickThrough) {
          void window.desktopAPI?.overlay.setClickThrough(false);
        }
        void window.desktopAPI?.overlay.placeObject({
          name: file.name.replace(/\.[^.]+$/, "") || "Image",
          dataUrl: reader.result as string,
          width,
          height,
        });
        updateTool({ tool: "select" });
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  };

  const swapColors = () => {
    const prevStroke = toolState.color;
    const prevFill = toolState.fill ?? "transparent";
    updateTool({ color: prevFill, fill: prevStroke });
  };

  const activeColor = colorTarget === "stroke" ? toolState.color : (toolState.fill ?? "transparent");

  const activeDisplayIndex = Math.max(
    0,
    displays.findIndex((d) => d.id === activeDisplayId),
  );

  const isSelectActive =
    !isClickThrough && SELECT_TOOLS.some((t) => t.id === toolState.tool);
  const isDrawActive =
    !isClickThrough && DRAW_TOOLS.some((t) => t.id === toolState.tool);
  const isShapeActive =
    !isClickThrough && SHAPE_TOOLS.some((t) => t.id === toolState.tool);
  const isCableActive = !isClickThrough && toolState.tool === "cable";

  const SelectIcon = isClickThrough
    ? MousePointer2
    : (SELECT_TOOLS.find((t) => t.id === toolState.tool)?.icon ?? MousePointer2);
  const DrawIcon =
    DRAW_TOOLS.find((t) => t.id === toolState.tool)?.icon ?? PenTool;
  const ShapeIcon =
    SHAPE_TOOLS.find((t) => t.id === toolState.tool)?.icon ?? Square;

  const filteredObjects = BUILT_IN_OBJECTS.filter((item) =>
    objectCategory === "all" ? true : item.category === objectCategory,
  );

  const containerClass = isVertical
    ? dock.edge === "left"
      ? "flex-row items-center justify-start"
      : "flex-row-reverse items-center justify-start"
    : dock.edge === "top"
      ? "flex-col items-center justify-start"
      : "flex-col-reverse items-center justify-start";

  const dividerClass = isVertical ? "my-0.5 h-px w-5 shrink-0" : "mx-0.5 h-4 w-px shrink-0";
  const btnClass =
    "relative flex h-[26px] w-[26px] shrink-0 items-center justify-center rounded-md transition-colors";

  const popoverSurface: React.CSSProperties = {
    ...NO_DRAG,
    backgroundColor: "rgba(20, 22, 26, 0.98)",
    borderColor: "rgba(255, 255, 255, 0.18)",
    color: "#f1f3f5",
  };

  return (
    <div
      className={`flex h-screen w-screen gap-1.5 bg-transparent p-0.5 ${containerClass}`}
      style={{ cursor: "default" }}
    >
      {/* Hidden file input for direct image upload onto annotation overlay */}
      <input
        ref={imageInputRef}
        type="file"
        accept="image/*,.svg,.png,.jpg,.jpeg,.webp,.gif,.bmp,.avif,.ico"
        className="hidden"
        onChange={handleImageUpload}
      />

      {/* Hidden custom color picker */}
      <input
        ref={colorInputRef}
        type="color"
        aria-label="Custom color"
        className="sr-only"
        value={/^#[0-9a-f]{6}$/i.test(activeColor) ? activeColor : "#ef4444"}
        onInput={(e) => {
          const val = (e.target as HTMLInputElement).value;
          updateTool(colorTarget === "stroke" ? { color: val } : { fill: val });
        }}
        onChange={(e) => {
          const val = e.target.value;
          updateTool(colorTarget === "stroke" ? { color: val } : { fill: val });
        }}
      />

      {/* Categorized compact floating Annotation Pill with full Whiteboard toolbox parity */}
      <div
        className={`flex shrink-0 items-center gap-0.5 rounded-xl border p-1 ${
          isVertical ? "flex-col" : "flex-row"
        }`}
        style={{
          backgroundColor: "rgba(20, 22, 26, 0.96)",
          borderColor: "rgba(255, 255, 255, 0.16)",
          color: "#f1f3f5",
        }}
      >
        {/* Drag handle across single or multiple displays */}
        <div
          title="Drag bar (left/right = vertical, top/bottom = horizontal)"
          className={`flex cursor-grab items-center justify-center ${
            isVertical ? "h-4 w-[26px]" : "h-[26px] w-4"
          }`}
          style={{
            color: "#7c8594",
            WebkitAppRegion: "drag",
          } as React.CSSProperties}
        >
          {isVertical ? (
            <GripHorizontal size={13} strokeWidth={1.6} />
          ) : (
            <GripVertical size={13} strokeWidth={1.6} />
          )}
        </div>

        {/* Combined Cursor (Desktop click-through) & Select/Pan bundle */}
        <button
          type="button"
          title="Cursor & Select (Desktop click-through, Move, Box, Circle, Pan)"
          aria-label="Cursor and select tools"
          aria-expanded={popover === "select"}
          onClick={() => togglePopover("select")}
          className={btnClass}
          style={{
            ...NO_DRAG,
            cursor: "pointer",
            backgroundColor:
              isClickThrough || isSelectActive || popover === "select"
                ? "rgba(59, 130, 246, 0.28)"
                : "transparent",
            color:
              isClickThrough || isSelectActive || popover === "select"
                ? "#60a5fa"
                : "#d1d5db",
          }}
        >
          <SelectIcon size={14} strokeWidth={1.6} />
          <span className="absolute right-0.5 bottom-0.5 h-1 w-1 rounded-full bg-current opacity-65" />
        </button>

        {/* Draw bundle (Pen, Highlighter, Eyedropper, Line, Arrow, Text, Sticky, Brush Styles, Auto-Shape) */}
        <button
          type="button"
          title="Pen & Draw tools (Pen, Highlighter, Eyedropper, Line, Arrow, Text, Note, Brushes, Auto-Shape)"
          aria-label="Draw tools"
          aria-expanded={popover === "draw"}
          onClick={() => togglePopover("draw")}
          className={btnClass}
          style={{
            ...NO_DRAG,
            cursor: "pointer",
            backgroundColor:
              isDrawActive || popover === "draw" ? "rgba(59, 130, 246, 0.28)" : "transparent",
            color: isDrawActive || popover === "draw" ? "#60a5fa" : "#d1d5db",
          }}
        >
          <DrawIcon size={14} strokeWidth={1.6} />
          <span className="absolute right-0.5 bottom-0.5 h-1 w-1 rounded-full bg-current opacity-65" />
        </button>

        {/* Shapes bundle (Rectangle & Circle + Corner radius) */}
        <button
          type="button"
          title="Shapes (Rectangle & Circle + Corner radius)"
          aria-label="Shapes"
          aria-expanded={popover === "shapes"}
          onClick={() => togglePopover("shapes")}
          className={btnClass}
          style={{
            ...NO_DRAG,
            cursor: "pointer",
            backgroundColor:
              isShapeActive || popover === "shapes" ? "rgba(59, 130, 246, 0.28)" : "transparent",
            color: isShapeActive || popover === "shapes" ? "#60a5fa" : "#d1d5db",
          }}
        >
          <ShapeIcon size={14} strokeWidth={1.6} />
          <span className="absolute right-0.5 bottom-0.5 h-1 w-1 rounded-full bg-current opacity-65" />
        </button>

        {/* Cable & Wireless bundle */}
        <button
          type="button"
          title="Network Cables & Dual-Wave Wireless"
          aria-label="Network cables"
          aria-expanded={popover === "cable"}
          onClick={() => togglePopover("cable")}
          className={btnClass}
          style={{
            ...NO_DRAG,
            cursor: "pointer",
            backgroundColor:
              isCableActive || popover === "cable" ? "rgba(59, 130, 246, 0.28)" : "transparent",
            color: isCableActive || popover === "cable" ? "#60a5fa" : "#d1d5db",
          }}
        >
          <Cable size={14} strokeWidth={1.6} />
          <span className="absolute right-0.5 bottom-0.5 h-1 w-1 rounded-full bg-current opacity-65" />
        </button>

        {/* Eraser */}
        <button
          type="button"
          title="Eraser"
          aria-label="Eraser"
          onClick={() => pickTool("eraser")}
          className={btnClass}
          style={{
            ...NO_DRAG,
            cursor: "pointer",
            backgroundColor:
              !isClickThrough && toolState.tool === "eraser"
                ? "rgba(59, 130, 246, 0.28)"
                : "transparent",
            color: !isClickThrough && toolState.tool === "eraser" ? "#60a5fa" : "#d1d5db",
          }}
        >
          <Eraser size={14} strokeWidth={1.6} />
        </button>

        <span className={dividerClass} style={{ backgroundColor: "rgba(255,255,255,0.12)" }} />

        {/* Zoom In */}
        <button
          type="button"
          title="Zoom in"
          aria-label="Zoom in"
          onClick={() => void window.desktopAPI?.overlay.sendAction("zoom-in")}
          className={btnClass}
          style={{ ...NO_DRAG, cursor: "pointer", color: "#d1d5db" }}
        >
          <ZoomIn size={14} strokeWidth={1.6} />
        </button>

        {/* Zoom Out */}
        <button
          type="button"
          title="Zoom out"
          aria-label="Zoom out"
          onClick={() => void window.desktopAPI?.overlay.sendAction("zoom-out")}
          className={btnClass}
          style={{ ...NO_DRAG, cursor: "pointer", color: "#d1d5db" }}
        >
          <ZoomOut size={14} strokeWidth={1.6} />
        </button>

        {/* Objects Library */}
        <button
          type="button"
          title="Starter Objects & Network Devices (Shift+O)"
          aria-label="Objects library"
          aria-expanded={popover === "objects"}
          onClick={() => togglePopover("objects")}
          className={btnClass}
          style={{
            ...NO_DRAG,
            cursor: "pointer",
            backgroundColor: popover === "objects" ? "rgba(59, 130, 246, 0.28)" : "transparent",
            color: popover === "objects" ? "#60a5fa" : "#d1d5db",
          }}
        >
          <Shapes size={14} strokeWidth={1.6} />
          <span className="absolute right-0.5 bottom-0.5 h-1 w-1 rounded-full bg-current opacity-65" />
        </button>

        {/* Upload Image */}
        <button
          type="button"
          title="Upload image onto annotation"
          aria-label="Upload image"
          onClick={() => {
            if (popover !== "none") setOpenPopover("none");
            imageInputRef.current?.click();
          }}
          className={btnClass}
          style={{ ...NO_DRAG, cursor: "pointer", color: "#d1d5db" }}
        >
          <ImagePlus size={14} strokeWidth={1.6} />
        </button>

        {/* Dual FG / BG Color Wells */}
        <button
          type="button"
          title="Stroke & Fill colors, Swap, Transparent & Brush width"
          aria-label="Stroke and fill colors"
          aria-expanded={popover === "color"}
          onClick={() => togglePopover("color")}
          className="relative flex h-[26px] w-[28px] shrink-0 items-center justify-center rounded-md transition-colors"
          style={{
            ...NO_DRAG,
            cursor: "pointer",
            backgroundColor: popover === "color" ? "rgba(255,255,255,0.14)" : "transparent",
            border: "1px solid rgba(255,255,255,0.14)",
          }}
        >
          {/* BG / Fill swatch */}
          <span
            className="absolute right-1 bottom-1 h-3 w-3 rounded-[3px] border border-white/50"
            style={{
              backgroundColor:
                (toolState.fill ?? "transparent") === "transparent"
                  ? "#1f2937"
                  : toolState.fill,
              backgroundImage:
                (toolState.fill ?? "transparent") === "transparent"
                  ? "linear-gradient(135deg, transparent 44%, #f87171 44%, #f87171 56%, transparent 56%)"
                  : undefined,
            }}
          />
          {/* FG / Stroke swatch */}
          <span
            className="absolute top-1 left-1 h-3 w-3 rounded-[3px] border border-white/80 shadow"
            style={{
              backgroundColor:
                toolState.color === "transparent" ? "#1f2937" : toolState.color,
              backgroundImage:
                toolState.color === "transparent"
                  ? "linear-gradient(135deg, transparent 44%, #f87171 44%, #f87171 56%, transparent 56%)"
                  : undefined,
            }}
          />
        </button>

        <span className={dividerClass} style={{ backgroundColor: "rgba(255,255,255,0.12)" }} />

        {/* Undo */}
        <button
          type="button"
          title="Undo"
          aria-label="Undo"
          onClick={() => {
            if (popover !== "none") setOpenPopover("none");
            void window.desktopAPI?.overlay.sendAction("undo");
          }}
          className={btnClass}
          style={{ ...NO_DRAG, cursor: "pointer", color: "#d1d5db" }}
        >
          <RotateCcw size={13} strokeWidth={1.6} />
        </button>

        {/* Redo */}
        <button
          type="button"
          title="Redo"
          aria-label="Redo"
          onClick={() => {
            if (popover !== "none") setOpenPopover("none");
            void window.desktopAPI?.overlay.sendAction("redo");
          }}
          className={btnClass}
          style={{ ...NO_DRAG, cursor: "pointer", color: "#d1d5db" }}
        >
          <RotateCw size={13} strokeWidth={1.6} />
        </button>

        {/* More actions */}
        <button
          type="button"
          title="More actions (Delete selected, Reset zoom, Freeze, Screenshot, Clear)"
          aria-label="More actions"
          aria-expanded={popover === "actions"}
          onClick={() => togglePopover("actions")}
          className={btnClass}
          style={{
            ...NO_DRAG,
            cursor: "pointer",
            backgroundColor: popover === "actions" ? "rgba(255,255,255,0.14)" : "transparent",
            color: "#d1d5db",
          }}
        >
          <MoreHorizontal size={14} strokeWidth={1.6} />
        </button>

        {/* Multi-display selector */}
        {displays.length > 1 ? (
          <button
            type="button"
            title={`Active display ${activeDisplayIndex + 1}/${displays.length}`}
            aria-label="Select display"
            onClick={() => togglePopover("displays")}
            className={btnClass}
            style={{
              ...NO_DRAG,
              cursor: "pointer",
              backgroundColor:
                popover === "displays" ? "rgba(59, 130, 246, 0.28)" : "rgba(255,255,255,0.06)",
              color: popover === "displays" ? "#60a5fa" : "#e5e7eb",
            }}
          >
            <Monitor size={13} strokeWidth={1.6} />
            <span
              className="absolute right-0 bottom-0 text-[8px] font-bold leading-none"
              style={{ color: "#60a5fa" }}
            >
              {activeDisplayIndex + 1}
            </span>
          </button>
        ) : null}

        <span className={dividerClass} style={{ backgroundColor: "rgba(255,255,255,0.12)" }} />

        {/* Direct Open Dashboard button */}
        <button
          type="button"
          title="Open Dashboard (Home)"
          aria-label="Open Dashboard"
          onClick={() => {
            if (popover !== "none") setOpenPopover("none");
            void window.desktopAPI?.overlay.openDashboard();
          }}
          className={btnClass}
          style={{
            ...NO_DRAG,
            cursor: "pointer",
            backgroundColor: "rgba(16, 185, 129, 0.16)",
            color: "#34d399",
          }}
        >
          <Home size={14} strokeWidth={1.6} />
        </button>

        {/* Direct Open Whiteboard button */}
        <button
          type="button"
          title="Open Whiteboard directly"
          aria-label="Open Whiteboard"
          onClick={() => {
            if (popover !== "none") setOpenPopover("none");
            void window.desktopAPI?.overlay.openWhiteboard();
          }}
          className={btnClass}
          style={{
            ...NO_DRAG,
            cursor: "pointer",
            backgroundColor: "rgba(59, 130, 246, 0.18)",
            color: "#60a5fa",
          }}
        >
          <SquarePen size={14} strokeWidth={1.6} />
        </button>

        {/* Close annotation overlay (quits app completely if main window is closed) */}
        <button
          type="button"
          title="Close annotation tab (quits app if main window is closed)"
          aria-label="Close annotation"
          onClick={() => {
            if (popover !== "none") setOpenPopover("none");
            void window.desktopAPI?.overlay.deactivate();
          }}
          className={btnClass}
          style={{
            ...NO_DRAG,
            cursor: "pointer",
            backgroundColor: "rgba(239, 68, 68, 0.18)",
            color: "#f87171",
          }}
        >
          <X size={14} strokeWidth={1.8} />
        </button>
      </div>

      {/* Popover: Combined Desktop Cursor & Select/Pan tools */}
      {popover === "select" ? (
        <div
          ref={popoverRef}
          role="dialog"
          aria-label="Cursor and select menu"
          className="flex w-[176px] shrink-0 flex-col gap-1.5 rounded-xl border p-2"
          style={popoverSurface}
        >
          <button
            type="button"
            title="Click through to Windows desktop (Ctrl+Shift+X / Esc)"
            aria-pressed={isClickThrough}
            onClick={() => {
              void window.desktopAPI?.overlay.setClickThrough(!isClickThrough);
              setOpenPopover("none");
            }}
            className="flex h-8 w-full items-center justify-between gap-2 rounded-md border px-2 text-[10px] font-medium"
            style={{
              cursor: "pointer",
              borderColor: isClickThrough ? "#3b82f6" : "rgba(255,255,255,0.14)",
              backgroundColor: isClickThrough
                ? "rgba(59,130,246,0.28)"
                : "rgba(255,255,255,0.04)",
              color: isClickThrough ? "#60a5fa" : "#e5e7eb",
            }}
          >
            <span className="flex items-center gap-1.5">
              <MousePointer2 size={12} strokeWidth={1.6} />
              <span>Desktop cursor</span>
            </span>
            <span
              className="rounded px-1 py-px text-[8px] font-semibold"
              style={{
                backgroundColor: isClickThrough
                  ? "rgba(59,130,246,0.32)"
                  : "rgba(255,255,255,0.08)",
                color: isClickThrough ? "#93c5fd" : "#9ca3af",
              }}
            >
              {isClickThrough ? "ON" : "OFF"}
            </span>
          </button>
          <div
            className="grid grid-cols-2 gap-1 border-t pt-1.5"
            style={{ borderColor: "rgba(255,255,255,0.1)" }}
          >
            {SELECT_TOOLS.map((item) => {
              const Icon = item.icon;
              const active = !isClickThrough && toolState.tool === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  title={item.label}
                  onClick={() => pickTool(item.id)}
                  className="flex h-7 items-center gap-1.5 rounded-md border px-2 text-[10px]"
                  style={{
                    cursor: "pointer",
                    borderColor: active ? "#3b82f6" : "rgba(255,255,255,0.1)",
                    backgroundColor: active ? "rgba(59,130,246,0.25)" : "transparent",
                    color: active ? "#60a5fa" : "#e5e7eb",
                  }}
                >
                  <Icon size={12} strokeWidth={1.6} />
                  <span className="truncate">{item.label.split(" ")[0]}</span>
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

      {/* Popover: Pen & Draw category + Brush styles + Auto-Shape */}
      {popover === "draw" ? (
        <div
          ref={popoverRef}
          role="dialog"
          aria-label="Draw tools menu"
          className="flex w-[214px] shrink-0 flex-col gap-2 rounded-xl border p-2"
          style={popoverSurface}
        >
          <div className="grid grid-cols-4 gap-1">
            {DRAW_TOOLS.map((item) => {
              const Icon = item.icon;
              const active = !isClickThrough && toolState.tool === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  title={item.label}
                  onClick={() => pickTool(item.id)}
                  className="flex h-8 flex-col items-center justify-center rounded-md border text-[8px]"
                  style={{
                    cursor: "pointer",
                    borderColor: active ? "#3b82f6" : "rgba(255,255,255,0.1)",
                    backgroundColor: active ? "rgba(59, 130, 246, 0.25)" : "transparent",
                    color: active ? "#60a5fa" : "#d1d5db",
                  }}
                >
                  <Icon size={12} strokeWidth={1.6} />
                </button>
              );
            })}
          </div>
          <div className="border-t pt-1.5" style={{ borderColor: "rgba(255,255,255,0.1)" }}>
            <div className="mb-1 text-[9px] font-medium uppercase tracking-wide" style={{ color: "#9ca3af" }}>
              Brush style
            </div>
            <div className="grid grid-cols-3 gap-1">
              {BRUSH_STYLES.map((b) => {
                const active = (toolState.brushStyle ?? "ballpoint") === b.id;
                return (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => updateTool({ tool: "pen", brushStyle: b.id })}
                    className="h-6 rounded border text-[9px] font-medium"
                    style={{
                      cursor: "pointer",
                      borderColor: active ? "#3b82f6" : "rgba(255,255,255,0.12)",
                      backgroundColor: active ? "rgba(59,130,246,0.22)" : "transparent",
                      color: active ? "#60a5fa" : "#e5e7eb",
                    }}
                  >
                    {b.label}
                  </button>
                );
              })}
            </div>
          </div>
          <button
            type="button"
            aria-pressed={toolState.autoShape ?? true}
            onClick={() => updateTool({ autoShape: !(toolState.autoShape ?? true) })}
            className="flex h-6 w-full items-center justify-center gap-1.5 rounded-md border text-[10px] font-medium"
            style={{
              cursor: "pointer",
              borderColor: (toolState.autoShape ?? true) ? "#3b82f6" : "rgba(255,255,255,0.12)",
              backgroundColor: (toolState.autoShape ?? true) ? "rgba(59,130,246,0.2)" : "transparent",
              color: (toolState.autoShape ?? true) ? "#60a5fa" : "#9ca3af",
            }}
          >
            <Wand2 size={11} strokeWidth={1.6} />
            <span>Auto-Shape {(toolState.autoShape ?? true) ? "ON" : "OFF"}</span>
          </button>
        </div>
      ) : null}

      {/* Popover: Shapes category (ONLY Rectangle & Circle + Corner Radius) */}
      {popover === "shapes" ? (
        <div
          ref={popoverRef}
          role="dialog"
          aria-label="Shapes menu"
          className="flex w-[166px] shrink-0 flex-col gap-2 rounded-xl border p-2"
          style={popoverSurface}
        >
          <div className="flex gap-1">
            {SHAPE_TOOLS.map((item) => {
              const Icon = item.icon;
              const active = !isClickThrough && toolState.tool === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => pickTool(item.id)}
                  className="flex h-8 flex-1 items-center justify-center gap-1 rounded-md border text-[11px] font-medium"
                  style={{
                    cursor: "pointer",
                    borderColor: active ? "#3b82f6" : "rgba(255,255,255,0.12)",
                    backgroundColor: active ? "rgba(59, 130, 246, 0.25)" : "transparent",
                    color: active ? "#60a5fa" : "#e5e7eb",
                  }}
                >
                  <Icon size={13} strokeWidth={1.6} />
                  <span>{item.id === "rect" ? "Rect" : "Circle"}</span>
                </button>
              );
            })}
          </div>
          <div className="flex flex-col gap-1 border-t pt-1.5" style={{ borderColor: "rgba(255,255,255,0.1)" }}>
            <div className="flex items-center justify-between text-[10px]" style={{ color: "#9ca3af" }}>
              <span>Corner radius</span>
              <span className="tabular-nums text-white">{toolState.borderRadius ?? 0}px</span>
            </div>
            <div className="flex gap-1">
              {[0, 8, 16, 28].map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => {
                    updateTool({ tool: "rect", borderRadius: r });
                    setOpenPopover("none");
                  }}
                  className="h-5 flex-1 rounded border text-[10px] tabular-nums"
                  style={{
                    cursor: "pointer",
                    borderColor:
                      (toolState.borderRadius ?? 0) === r ? "#3b82f6" : "rgba(255,255,255,0.12)",
                    backgroundColor:
                      (toolState.borderRadius ?? 0) === r ? "rgba(59,130,246,0.22)" : "transparent",
                    color: "#e5e7eb",
                  }}
                >
                  {r}
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : null}

      {/* Popover: Network Cables & Dual-Wave Wireless */}
      {popover === "cable" ? (
        <div
          ref={popoverRef}
          role="dialog"
          aria-label="Network cables menu"
          className="flex w-[200px] shrink-0 flex-col gap-1 rounded-xl border p-2"
          style={popoverSurface}
        >
          <div className="mb-0.5 text-[10px] font-medium" style={{ color: "#9ca3af" }}>
            Cables & Wireless
          </div>
          <div className="grid grid-cols-1 gap-0.5">
            {CABLE_DEFS.map((c) => {
              const active = !isClickThrough && toolState.tool === "cable" && (toolState.cableType ?? "straight") === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    updateTool({ tool: "cable", cableType: c.id });
                    if (isClickThrough) {
                      void window.desktopAPI?.overlay.setClickThrough(false);
                    }
                    setOpenPopover("none");
                  }}
                  className="flex h-6 w-full items-center justify-between gap-2 rounded-md px-2 text-left text-[10px]"
                  style={{
                    cursor: "pointer",
                    backgroundColor: active ? "rgba(59,130,246,0.26)" : "transparent",
                    color: active ? "#60a5fa" : "#e5e7eb",
                  }}
                >
                  <span className="truncate">{c.label}</span>
                  <span
                    className="h-2 w-4 shrink-0 rounded-full"
                    style={{ backgroundColor: c.colorDark }}
                  />
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

      {/* Popover: Objects Library (click to place on overlay) */}
      {popover === "objects" ? (
        <div
          ref={popoverRef}
          role="dialog"
          aria-label="Objects library menu"
          className="flex w-[264px] shrink-0 flex-col gap-1.5 rounded-xl border p-2"
          style={popoverSurface}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex flex-1 items-center gap-1">
              {OBJECT_CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setObjectCategory(cat.id)}
                  className="h-5 flex-1 rounded px-1.5 text-[9px] font-medium"
                  style={{
                    cursor: "pointer",
                    backgroundColor:
                      objectCategory === cat.id ? "rgba(59,130,246,0.28)" : "rgba(255,255,255,0.06)",
                    color: objectCategory === cat.id ? "#60a5fa" : "#d1d5db",
                  }}
                >
                  {cat.label}
                </button>
              ))}
            </div>
            <span
              className="shrink-0 rounded border px-1 py-px text-[8px] font-medium leading-none"
              style={{
                borderColor: "rgba(255,255,255,0.16)",
                color: "#9ca3af",
              }}
            >
              Shift+O
            </span>
          </div>
          <div className="grid max-h-[210px] grid-cols-4 gap-1 overflow-y-auto pr-0.5">
            {filteredObjects.map((item) => (
              <button
                key={item.id}
                type="button"
                title={item.name}
                onClick={() => placeObject(item.name, item.dataUrl, 64)}
                className="flex flex-col items-center gap-0.5 rounded-md border p-1 text-[8px] transition-colors hover:bg-white/10"
                style={{
                  cursor: "pointer",
                  borderColor: "rgba(255,255,255,0.1)",
                  color: "#e5e7eb",
                }}
              >
                <img
                  src={item.dataUrl}
                  alt={item.name}
                  className="h-7 w-7 object-contain"
                />
                <span className="w-full truncate text-center">{item.name}</span>
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {/* Popover: FG Stroke / BG Fill Color, Swap, Transparent, Custom & Stroke Width */}
      {popover === "color" ? (
        <div
          ref={popoverRef}
          role="dialog"
          aria-label="Color menu"
          className="flex w-[198px] shrink-0 flex-col gap-2 rounded-xl border p-2"
          style={popoverSurface}
        >
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setColorTarget("stroke")}
              className="h-6 flex-1 rounded border text-[10px] font-medium"
              style={{
                cursor: "pointer",
                borderColor: colorTarget === "stroke" ? "#3b82f6" : "rgba(255,255,255,0.12)",
                backgroundColor: colorTarget === "stroke" ? "rgba(59,130,246,0.22)" : "transparent",
                color: colorTarget === "stroke" ? "#60a5fa" : "#d1d5db",
              }}
            >
              Stroke
            </button>
            <button
              type="button"
              onClick={swapColors}
              title="Swap Stroke & Fill colors"
              aria-label="Swap colors"
              className="flex h-6 w-6 shrink-0 items-center justify-center rounded border"
              style={{
                cursor: "pointer",
                borderColor: "rgba(255,255,255,0.12)",
                color: "#d1d5db",
              }}
            >
              <ArrowLeftRight size={11} strokeWidth={1.6} />
            </button>
            <button
              type="button"
              onClick={() => setColorTarget("fill")}
              className="h-6 flex-1 rounded border text-[10px] font-medium"
              style={{
                cursor: "pointer",
                borderColor: colorTarget === "fill" ? "#3b82f6" : "rgba(255,255,255,0.12)",
                backgroundColor: colorTarget === "fill" ? "rgba(59,130,246,0.22)" : "transparent",
                color: colorTarget === "fill" ? "#60a5fa" : "#d1d5db",
              }}
            >
              Fill
            </button>
          </div>
          <div className="grid grid-cols-4 gap-1.5">
            {(["transparent", ...ANNOTATION_COLORS] as const).map((swatch) => {
              const selected = activeColor.toLowerCase() === swatch.toLowerCase();
              const isTrans = swatch === "transparent";
              return (
                <button
                  key={swatch}
                  type="button"
                  title={isTrans ? "Transparent" : swatch}
                  aria-label={isTrans ? "Color transparent" : `Color ${swatch}`}
                  onClick={() => {
                    updateTool(
                      colorTarget === "stroke" ? { color: swatch } : { fill: swatch },
                    );
                    setOpenPopover("none");
                  }}
                  className="flex h-6 w-6 items-center justify-center justify-self-center rounded-full border transition-transform hover:scale-110"
                  style={{
                    cursor: "pointer",
                    borderColor: selected ? "#ffffff" : "rgba(255,255,255,0.22)",
                    backgroundColor: isTrans ? "transparent" : swatch,
                  }}
                >
                  {isTrans ? (
                    <span className="h-px w-4 -rotate-45 bg-red-400" />
                  ) : selected ? (
                    <Check
                      size={11}
                      strokeWidth={2.5}
                      color={swatch === "#f8fafc" || swatch === "#eab308" ? "#111214" : "#ffffff"}
                    />
                  ) : null}
                </button>
              );
            })}
            <button
              type="button"
              title="Custom color picker"
              aria-label="Custom color picker"
              onClick={() => colorInputRef.current?.click()}
              className="flex h-6 w-6 items-center justify-center justify-self-center rounded-full border"
              style={{
                cursor: "pointer",
                borderColor: "rgba(255,255,255,0.24)",
                backgroundColor: "rgba(255,255,255,0.08)",
                color: "#d1d5db",
              }}
            >
              <Pipette size={11} strokeWidth={1.6} />
            </button>
          </div>
          <div
            className="flex items-center justify-center gap-1 border-t pt-1.5"
            style={{ borderColor: "rgba(255,255,255,0.1)" }}
          >
            {ANNOTATION_STROKE_WIDTHS.map((w) => {
              const active = Math.abs(toolState.strokeWidth - w) < 1;
              return (
                <button
                  key={w}
                  type="button"
                  title={`${w} px`}
                  onClick={() => {
                    updateTool({ strokeWidth: w });
                    setOpenPopover("none");
                  }}
                  className="flex h-6 w-6 items-center justify-center rounded-md"
                  style={{
                    cursor: "pointer",
                    backgroundColor: active ? "rgba(59, 130, 246, 0.28)" : "transparent",
                  }}
                >
                  <span
                    className="rounded-full"
                    style={{
                      width: Math.max(4, Math.min(12, w + 2)),
                      height: Math.max(4, Math.min(12, w + 2)),
                      backgroundColor: active ? "#60a5fa" : "#d1d5db",
                    }}
                  />
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

      {/* Popover: More actions bundle */}
      {popover === "actions" ? (
        <div
          ref={popoverRef}
          role="dialog"
          aria-label="More actions menu"
          className="flex w-[166px] shrink-0 flex-col gap-0.5 rounded-xl border p-1.5 text-[11px]"
          style={popoverSurface}
        >
          <button
            type="button"
            onClick={() => {
              void window.desktopAPI?.overlay.sendAction("delete-selected");
              setOpenPopover("none");
            }}
            className="flex h-7 items-center gap-2 rounded-md px-2 text-left"
            style={{ cursor: "pointer", color: "#e5e7eb" }}
          >
            <Trash2 size={12} strokeWidth={1.6} />
            <span>Delete selected</span>
          </button>
          <button
            type="button"
            onClick={() => {
              void window.desktopAPI?.overlay.sendAction("zoom-reset");
              setOpenPopover("none");
            }}
            className="flex h-7 items-center gap-2 rounded-md px-2 text-left"
            style={{ cursor: "pointer", color: "#e5e7eb" }}
          >
            <ZoomIn size={12} strokeWidth={1.6} />
            <span>Reset zoom (100%)</span>
          </button>
          <button
            type="button"
            onClick={() => {
              void window.desktopAPI?.overlay.setFrozen(overlayState !== "frozen");
              setOpenPopover("none");
            }}
            className="flex h-7 items-center gap-2 rounded-md px-2 text-left"
            style={{
              cursor: "pointer",
              color: overlayState === "frozen" ? "#60a5fa" : "#e5e7eb",
            }}
          >
            <Snowflake size={12} strokeWidth={1.6} />
            <span>{overlayState === "frozen" ? "Unfreeze" : "Freeze screen"}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              void window.desktopAPI?.screenshot.saveScreen();
              setOpenPopover("none");
            }}
            className="flex h-7 items-center gap-2 rounded-md px-2 text-left"
            style={{ cursor: "pointer", color: "#e5e7eb" }}
          >
            <Camera size={12} strokeWidth={1.6} />
            <span>Screenshot</span>
          </button>
          <button
            type="button"
            onClick={() => {
              void window.desktopAPI?.overlay.sendAction("clear");
              setOpenPopover("none");
            }}
            className="flex h-7 items-center gap-2 rounded-md px-2 text-left"
            style={{ cursor: "pointer", color: "#f87171" }}
          >
            <Trash2 size={12} strokeWidth={1.6} />
            <span>Clear all</span>
          </button>
        </div>
      ) : null}

      {/* Popover: Multi-display switcher */}
      {popover === "displays" ? (
        <div
          ref={popoverRef}
          className="flex w-[176px] shrink-0 flex-col gap-1 rounded-xl border p-1.5"
          style={popoverSurface}
        >
          {displays.map((d, idx) => {
            const active = d.id === activeDisplayId;
            return (
              <button
                key={d.id}
                type="button"
                onClick={() => selectDisplay(d.id)}
                className="flex h-7 w-full items-center justify-between gap-2 rounded-lg px-2 text-left text-[11px] transition-colors"
                style={{
                  cursor: "pointer",
                  backgroundColor: active ? "rgba(59, 130, 246, 0.26)" : "transparent",
                  color: active ? "#60a5fa" : "#e5e7eb",
                }}
              >
                <span className="flex items-center gap-1.5 truncate">
                  <Monitor size={12} strokeWidth={1.6} />
                  <span className="truncate">
                    {`Display ${idx + 1}${d.primary ? " (Main)" : ""}`}
                  </span>
                </span>
                {active ? <Check size={12} strokeWidth={2} /> : null}
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}

const root = document.getElementById("toolbar-root");
if (root) {
  createRoot(root).render(
    <React.StrictMode>
      <QuickToolbarApp />
    </React.StrictMode>,
  );
}
