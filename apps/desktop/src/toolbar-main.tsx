import React, { useCallback, useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  Camera,
  Check,
  Circle,
  Diamond,
  Eraser,
  GripHorizontal,
  GripVertical,
  Highlighter,
  Minus,
  Monitor,
  MousePointer2,
  MoveUpRight,
  PenTool,
  Pipette,
  RotateCcw,
  RotateCw,
  Snowflake,
  Square,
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

const TOOLS: Array<{
  id: AnnotationTool;
  label: string;
  icon: React.ComponentType<{ size?: number; strokeWidth?: number }>;
}> = [
  { id: "pen", label: "Pen", icon: PenTool },
  { id: "highlighter", label: "Highlighter", icon: Highlighter },
  { id: "line", label: "Line", icon: Minus },
  { id: "arrow", label: "Arrow", icon: MoveUpRight },
  { id: "rect", label: "Rectangle", icon: Square },
  { id: "round-rect", label: "Rounded Rect", icon: Square },
  { id: "ellipse", label: "Ellipse", icon: Circle },
  { id: "diamond", label: "Diamond", icon: Diamond },
  { id: "text", label: "Text", icon: Type },
  { id: "sticky", label: "Sticky Note", icon: StickyNote },
  { id: "eraser", label: "Eraser", icon: Eraser },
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

  const activeDisplayIndex = Math.max(
    0,
    displays.findIndex((d) => d.id === activeDisplayId),
  );

  // Align bar flush against the docked edge so popovers grow strictly inward toward the screen
  const containerClass = isVertical
    ? dock.edge === "left"
      ? "flex-row items-center justify-start"
      : "flex-row-reverse items-center justify-start"
    : dock.edge === "top"
      ? "flex-col items-center justify-start"
      : "flex-col-reverse items-center justify-start";

  const dividerClass = isVertical ? "my-0.5 h-px w-5 shrink-0" : "mx-0.5 h-4 w-px shrink-0";
  const btnClass =
    "flex h-[24px] w-[24px] shrink-0 items-center justify-center rounded-md transition-colors";

  return (
    <div
      className={`flex h-screen w-screen gap-1.5 bg-transparent p-0.5 ${containerClass}`}
      style={{ cursor: "default" }}
    >
      {/* Main ultra-compact pill toolbar */}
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
          title="Drag bar (edges auto-switch vertical / horizontal)"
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

        {/* Click-through pointer mode */}
        <button
          type="button"
          title="Cursor / click through to Windows"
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

        {/* Drawing tools */}
        {TOOLS.map((item) => {
          const Icon = item.icon;
          const active = !isClickThrough && toolState.tool === item.id;
          return (
            <button
              key={item.id}
              type="button"
              title={item.label}
              onClick={() => {
                if (popover !== "none") setOpenPopover("none");
                updateTool({ tool: item.id });
                if (isClickThrough) {
                  void window.desktopAPI?.overlay.setClickThrough(false);
                }
              }}
              className={btnClass}
              style={{
                ...NO_DRAG,
                cursor: "pointer",
                backgroundColor: active ? "rgba(59, 130, 246, 0.28)" : "transparent",
                color: active ? "#60a5fa" : "#d1d5db",
              }}
            >
              <Icon size={13} strokeWidth={item.id === "round-rect" ? 2.2 : 1.6} />
            </button>
          );
        })}

        <span className={dividerClass} style={{ backgroundColor: "rgba(255,255,255,0.12)" }} />

        {/* Auto-Correct Shape on Hold toggle */}
        <button
          type="button"
          title={
            (toolState.autoShape ?? true)
              ? "Auto-correct shapes ON (hold pen still at end of circle, triangle, rect, line)"
              : "Auto-correct shapes OFF (pure freehand)"
          }
          aria-label="Auto-correct shapes"
          aria-pressed={toolState.autoShape ?? true}
          onClick={() => updateTool({ autoShape: !(toolState.autoShape ?? true) })}
          className={btnClass}
          style={{
            ...NO_DRAG,
            cursor: "pointer",
            backgroundColor: (toolState.autoShape ?? true) ? "rgba(59, 130, 246, 0.28)" : "transparent",
            color: (toolState.autoShape ?? true) ? "#60a5fa" : "#9ca3af",
          }}
        >
          <Wand2 size={13} strokeWidth={1.6} />
        </button>

        {/* Single compact Color & Stroke picker button (replaces row of color buttons) */}
        <button
          type="button"
          title="Color & brush size"
          aria-label="Color and brush size"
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
          className="hidden"
          value={toolState.color === "transparent" ? "#ef4444" : toolState.color}
          onChange={(e) => {
            updateTool({ color: e.target.value });
            setOpenPopover("none");
          }}
        />

        <span className={dividerClass} style={{ backgroundColor: "rgba(255,255,255,0.12)" }} />

        {/* History actions */}
        <button
          type="button"
          title="Undo"
          onClick={() => {
            if (popover !== "none") setOpenPopover("none");
            void window.desktopAPI?.overlay.sendAction("undo");
          }}
          className={btnClass}
          style={{ ...NO_DRAG, cursor: "pointer", color: "#d1d5db" }}
        >
          <RotateCcw size={13} strokeWidth={1.6} />
        </button>
        <button
          type="button"
          title="Redo"
          onClick={() => {
            if (popover !== "none") setOpenPopover("none");
            void window.desktopAPI?.overlay.sendAction("redo");
          }}
          className={btnClass}
          style={{ ...NO_DRAG, cursor: "pointer", color: "#d1d5db" }}
        >
          <RotateCw size={13} strokeWidth={1.6} />
        </button>
        <button
          type="button"
          title="Clear annotations"
          onClick={() => {
            if (popover !== "none") setOpenPopover("none");
            void window.desktopAPI?.overlay.sendAction("clear");
          }}
          className={btnClass}
          style={{ ...NO_DRAG, cursor: "pointer", color: "#d1d5db" }}
        >
          <Trash2 size={13} strokeWidth={1.6} />
        </button>

        <span className={dividerClass} style={{ backgroundColor: "rgba(255,255,255,0.12)" }} />

        {/* Screen actions */}
        <button
          type="button"
          title={overlayState === "frozen" ? "Unfreeze screen (Ctrl+Shift+F)" : "Freeze screen (Ctrl+Shift+F)"}
          onClick={() => {
            if (popover !== "none") setOpenPopover("none");
            void window.desktopAPI?.overlay.setFrozen(overlayState !== "frozen");
          }}
          className={btnClass}
          style={{
            ...NO_DRAG,
            cursor: "pointer",
            backgroundColor: overlayState === "frozen" ? "rgba(59, 130, 246, 0.28)" : "transparent",
            color: overlayState === "frozen" ? "#60a5fa" : "#d1d5db",
          }}
        >
          <Snowflake size={13} strokeWidth={1.6} />
        </button>
        <button
          type="button"
          title="Save screenshot (PNG)"
          onClick={() => {
            if (popover !== "none") setOpenPopover("none");
            void window.desktopAPI?.screenshot.saveScreen();
          }}
          className={btnClass}
          style={{ ...NO_DRAG, cursor: "pointer", color: "#d1d5db" }}
        >
          <Camera size={13} strokeWidth={1.6} />
        </button>

        {/* Display selector button (appears automatically when 2+ displays are connected) */}
        {displays.length > 1 ? (
          <button
            type="button"
            title={`Active display: ${activeDisplayIndex + 1} of ${displays.length} (click to switch)`}
            aria-label="Select display"
            onClick={() => togglePopover("displays")}
            className="relative flex h-[26px] w-[26px] shrink-0 items-center justify-center rounded-md transition-colors"
            style={{
              ...NO_DRAG,
              cursor: "pointer",
              backgroundColor: popover === "displays" ? "rgba(59, 130, 246, 0.28)" : "rgba(255,255,255,0.06)",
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

        {/* Exit overlay */}
        <button
          type="button"
          title="Disable annotation overlay (Esc)"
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

      {/* Expandable Color & Stroke Width Popover */}
      {popover === "color" ? (
        <div
          className={`flex shrink-0 gap-2 rounded-xl border p-2 ${
            isVertical ? "w-[106px] flex-col" : "flex-col"
          }`}
          style={{
            ...NO_DRAG,
            backgroundColor: "rgba(20, 22, 26, 0.98)",
            borderColor: "rgba(255, 255, 255, 0.18)",
            color: "#f1f3f5",
          }}
        >
          <div className={isVertical ? "grid grid-cols-3 gap-1.5" : "flex items-center gap-1.5"}>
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
            className={`flex items-center gap-1 ${
              isVertical ? "justify-between border-t pt-1.5" : "justify-center border-t pt-1.5"
            }`}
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

      {/* Expandable Display Switcher Popover */}
      {popover === "displays" ? (
        <div
          className="flex w-[176px] shrink-0 flex-col gap-1 rounded-xl border p-1.5"
          style={{
            ...NO_DRAG,
            backgroundColor: "rgba(20, 22, 26, 0.98)",
            borderColor: "rgba(255, 255, 255, 0.18)",
            color: "#f1f3f5",
          }}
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
