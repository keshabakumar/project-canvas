import React, { useCallback, useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  Camera,
  Check,
  Circle,
  Eraser,
  GripHorizontal,
  GripVertical,
  Highlighter,
  Minus,
  Monitor,
  MoreHorizontal,
  MousePointer2,
  MoveUpRight,
  PenTool,
  Pipette,
  RotateCcw,
  RotateCw,
  Snowflake,
  Square,
  SquarePen,
  StickyNote,
  Trash2,
  Type,
  Wand2,
  X,
} from "lucide-react";
import {
  ANNOTATION_COLORS,
  ANNOTATION_STROKE_WIDTHS,
  type AnnotationTool,
} from "@project-canvas/drawing-core";
import type {
  DisplayInfo,
  OverlayState,
  OverlayToolState,
  ToolbarDockState,
  ToolbarPopover,
} from "@project-canvas/shared-types";
import "./styles/index.css";

const DRAW_TOOLS: Array<{
  id: AnnotationTool;
  label: string;
  icon: React.ComponentType<{ size?: number; strokeWidth?: number }>;
}> = [
    { id: "pen", label: "Pen", icon: PenTool },
    { id: "highlighter", label: "Highlighter", icon: Highlighter },
    { id: "line", label: "Line", icon: Minus },
    { id: "arrow", label: "Arrow", icon: MoveUpRight },
    { id: "text", label: "Text", icon: Type },
    { id: "sticky", label: "Sticky Note", icon: StickyNote },
  ];

const SHAPE_TOOLS: Array<{
  id: AnnotationTool;
  label: string;
  icon: React.ComponentType<{ size?: number; strokeWidth?: number }>;
}> = [
    { id: "rect", label: "Rectangle", icon: Square },
    { id: "ellipse", label: "Circle", icon: Circle },
  ];

const NO_DRAG: React.CSSProperties = {
  WebkitAppRegion: "no-drag",
} as React.CSSProperties;

function QuickToolbarApp(): React.ReactElement {
  const [overlayState, setOverlayState] = useState<OverlayState>("drawing");
  const [toolState, setToolState] = useState<OverlayToolState>({
    tool: "pen",
    color: ANNOTATION_COLORS[0],
    strokeWidth: 3.5,
    autoShape: true,
    borderRadius: 0,
  });
  const [dock, setDock] = useState<ToolbarDockState>({
    orientation: "horizontal",
    edge: "bottom",
  });
  const [displays, setDisplays] = useState<DisplayInfo[]>([]);
  const [activeDisplayId, setActiveDisplayId] = useState<number | null>(null);
  const [popover, setPopover] = useState<ToolbarPopover>("none");
  const colorInputRef = useRef<HTMLInputElement | null>(null);

  const setOpenPopover = useCallback((next: ToolbarPopover) => {
    setPopover(next);
    void window.desktopAPI?.overlay.setToolbarPopover(next);
  }, []);

  const refreshDisplays = useCallback(() => {
    if (!window.desktopAPI) return;
    void window.desktopAPI.system
      .getDisplays()
      .then((list) => setDisplays(list))
      .catch(() => { });
  }, []);

  useEffect(() => {
    if (!window.desktopAPI) return;
    void window.desktopAPI.overlay.getState().then(setOverlayState).catch(() => { });
    void window.desktopAPI.overlay.getToolState().then(setToolState).catch(() => { });
    void window.desktopAPI.overlay.getToolbarDock().then(setDock).catch(() => { });
    void window.desktopAPI.overlay.getActiveDisplayId().then(setActiveDisplayId).catch(() => { });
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

    return () => {
      unsubState();
      unsubTool();
      unsubDock();
      unsubDisplay();
    };
  }, [refreshDisplays]);

  const isVertical = dock.orientation === "vertical";
  const isClickThrough = overlayState === "click-through";

  const updateTool = (patch: Partial<OverlayToolState>) => {
    const next = { ...toolState, ...patch };
    setToolState(next);
    void window.desktopAPI?.overlay.setToolState(next);
  };

  const togglePopover = (target: Exclude<ToolbarPopover, "none">) => {
    if (popover === target) {
      setOpenPopover("none");
    } else {
      if (target === "displays") refreshDisplays();
      setOpenPopover(target);
    }
  };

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

  const activeDisplayIndex = Math.max(
    0,
    displays.findIndex((d) => d.id === activeDisplayId),
  );

  const isDrawActive =
    !isClickThrough && DRAW_TOOLS.some((t) => t.id === toolState.tool);
  const isShapeActive =
    !isClickThrough && SHAPE_TOOLS.some((t) => t.id === toolState.tool);
  const activeDrawIcon =
    DRAW_TOOLS.find((t) => t.id === toolState.tool)?.icon ?? PenTool;
  const activeShapeIcon =
    SHAPE_TOOLS.find((t) => t.id === toolState.tool)?.icon ?? Square;
  const DrawIcon = activeDrawIcon;
  const ShapeIcon = activeShapeIcon;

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
      {/* Categorized ultra-compact floating Annotation Pill */}
      <div
        className={`flex shrink-0 items-center gap-0.5 rounded-xl border p-1 ${isVertical ? "flex-col" : "flex-row"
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
          className={`flex cursor-grab items-center justify-center ${isVertical ? "h-4 w-[26px]" : "h-[26px] w-4"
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

        {/* Cursor / Click-through */}
        <button
          type="button"
          title="Cursor / click through to Windows"
          aria-label="Cursor mode"
          onClick={() => {
            if (popover !== "none") setOpenPopover("none");
            void window.desktopAPI?.overlay.setClickThrough(!isClickThrough);
          }}
          className={btnClass}
          style={{
            ...NO_DRAG,
            cursor: "pointer",
            backgroundColor: isClickThrough ? "rgba(59, 130, 246, 0.28)" : "transparent",
            color: isClickThrough ? "#60a5fa" : "#d1d5db",
          }}
        >
          <MousePointer2 size={14} strokeWidth={1.6} />
        </button>

        <span className={dividerClass} style={{ backgroundColor: "rgba(255,255,255,0.12)" }} />

        {/* Category 1: Pen & Draw bundle (Pen, Highlighter, Line, Arrow, Text, Sticky, Auto) */}
        <button
          type="button"
          title="Pen & Draw tools (Pen, Highlighter, Line, Arrow, Text, Note, Auto-Correct)"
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

        {/* Category 2: Shapes bundle (ONLY Rectangle & Circle + Corner Radius) */}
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

        {/* Category 3: Eraser (direct 1-click) */}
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

        {/* Category 4: Color & Brush Size */}
        <button
          type="button"
          title="Color, transparent & brush size"
          aria-label="Color and brush size"
          aria-expanded={popover === "color"}
          onClick={() => togglePopover("color")}
          className={btnClass}
          style={{
            ...NO_DRAG,
            cursor: "pointer",
            backgroundColor: popover === "color" ? "rgba(255,255,255,0.14)" : "transparent",
            border: "1px solid rgba(255,255,255,0.14)",
          }}
        >
          <span
            className="h-3.5 w-3.5 rounded-full border border-white/50"
            style={{
              backgroundColor: toolState.color === "transparent" ? "transparent" : toolState.color,
              backgroundImage:
                toolState.color === "transparent"
                  ? "linear-gradient(45deg, rgba(248,113,113,0.9) 0, rgba(248,113,113,0.9) 100%)"
                  : undefined,
              backgroundSize: toolState.color === "transparent" ? "100% 2px" : undefined,
              backgroundRepeat: "no-repeat",
              backgroundPosition: "center",
            }}
          />
        </button>

        <input
          ref={colorInputRef}
          type="color"
          aria-label="Custom ink color"
          className="sr-only"
          value={/^#[0-9a-f]{6}$/i.test(toolState.color) ? toolState.color : "#ef4444"}
          onInput={(e) => {
            updateTool({ color: (e.target as HTMLInputElement).value });
          }}
          onChange={(e) => {
            updateTool({ color: e.target.value });
            setOpenPopover("none");
          }}
        />

        <span className={dividerClass} style={{ backgroundColor: "rgba(255,255,255,0.12)" }} />

        {/* 1-click Undo */}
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

        {/* 1-click Redo */}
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

        {/* Category 5: More actions (Redo, Clear, Freeze, Screenshot) */}
        <button
          type="button"
          title="More actions (Redo, Clear, Freeze, Screenshot)"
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

        {/* Multi-display selector (when 2+ monitors connected) */}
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

        {/* Exit overlay */}
        <button
          type="button"
          title="Close annotation overlay (Esc)"
          aria-label="Exit annotation overlay"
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

      {/* Popover: Pen & Draw category */}
      {popover === "draw" ? (
        <div
          role="dialog"
          aria-label="Draw tools menu"
          className="flex w-[160px] shrink-0 flex-col gap-1.5 rounded-xl border p-2"
          style={popoverSurface}
        >
          <div className="grid grid-cols-3 gap-1">
            {DRAW_TOOLS.map((item) => {
              const Icon = item.icon;
              const active = !isClickThrough && toolState.tool === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  title={item.label}
                  onClick={() => pickTool(item.id)}
                  className="flex h-7 flex-col items-center justify-center rounded-md border text-[9px]"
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
          role="dialog"
          aria-label="Shapes menu"
          className="flex w-[156px] shrink-0 flex-col gap-2 rounded-xl border p-2"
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

      {/* Popover: Color & Stroke Width */}
      {popover === "color" ? (
        <div
          role="dialog"
          aria-label="Color menu"
          className={`flex shrink-0 flex-col gap-2 rounded-xl border p-2 ${isVertical ? "w-[136px]" : ""
            }`}
          style={popoverSurface}
        >
          <div className={isVertical ? "grid grid-cols-4 gap-1.5" : "flex items-center gap-1.5"}>
            {(["transparent", ...ANNOTATION_COLORS] as const).map((swatch) => {
              const selected = toolState.color.toLowerCase() === swatch.toLowerCase();
              const isTrans = swatch === "transparent";
              return (
                <button
                  key={swatch}
                  type="button"
                  title={isTrans ? "Transparent" : swatch}
                  aria-label={isTrans ? "Color transparent" : `Color ${swatch}`}
                  onClick={() => {
                    updateTool({ color: swatch });
                    setOpenPopover("none");
                  }}
                  className="flex h-6 w-6 items-center justify-center rounded-full border transition-transform hover:scale-110"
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
              aria-label="Custom color"
              onClick={() => colorInputRef.current?.click()}
              className="flex h-6 w-6 items-center justify-center rounded-full border"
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
          role="dialog"
          aria-label="More actions menu"
          className="flex w-[150px] shrink-0 flex-col gap-0.5 rounded-xl border p-1.5 text-[11px]"
          style={popoverSurface}
        >
          <button
            type="button"
            onClick={() => {
              void window.desktopAPI?.overlay.sendAction("redo");
              setOpenPopover("none");
            }}
            className="flex h-7 items-center gap-2 rounded-md px-2 text-left"
            style={{ cursor: "pointer", color: "#e5e7eb" }}
          >
            <RotateCw size={12} strokeWidth={1.6} />
            <span>Redo</span>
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
