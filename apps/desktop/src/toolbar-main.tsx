import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  Camera,
  Circle,
  Eraser,
  GripVertical,
  Highlighter,
  MousePointer2,
  MoveUpRight,
  PenTool,
  RotateCcw,
  RotateCw,
  Snowflake,
  Square,
  Trash2,
  X,
} from "lucide-react";
import {
  ANNOTATION_COLORS,
  type AnnotationTool,
} from "@project-canvas/drawing-core";
import type { OverlayState, OverlayToolState } from "@project-canvas/shared-types";
import "./styles/index.css";

const TOOLS: Array<{
  id: AnnotationTool;
  label: string;
  icon: React.ComponentType<{ size?: number; strokeWidth?: number }>;
}> = [
  { id: "pen", label: "Pen", icon: PenTool },
  { id: "highlighter", label: "Highlighter", icon: Highlighter },
  { id: "arrow", label: "Arrow", icon: MoveUpRight },
  { id: "rect", label: "Rectangle", icon: Square },
  { id: "ellipse", label: "Ellipse", icon: Circle },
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
  });

  useEffect(() => {
    if (!window.desktopAPI) return;
    void window.desktopAPI.overlay.getState().then(setOverlayState).catch(() => {});
    void window.desktopAPI.overlay.getToolState().then(setToolState).catch(() => {});

    const unsubState = window.desktopAPI.overlay.onStateChanged(setOverlayState);
    const unsubTool = window.desktopAPI.overlay.onToolStateChanged(setToolState);
    return () => {
      unsubState();
      unsubTool();
    };
  }, []);

  const isClickThrough = overlayState === "click-through";

  const updateTool = (patch: Partial<OverlayToolState>) => {
    const next = { ...toolState, ...patch };
    setToolState(next);
    void window.desktopAPI?.overlay.setToolState(next);
  };

  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        width: "100vw",
        height: "100vh",
        background: "transparent",
        cursor: "default",
      }}
    >
      <div
        className="flex items-center gap-1 rounded-xl border px-2 py-1.5"
        style={{
          backgroundColor: "rgba(22, 23, 26, 0.97)",
          borderColor: "rgba(255, 255, 255, 0.16)",
          color: "#f1f3f5",
          cursor: "default",
        }}
      >
        {/* Drag handle for repositioning toolbar freely across monitors */}
        <div
          title="Drag toolbar"
          className="flex h-8 w-5 cursor-grab items-center justify-center"
          style={{
            color: "#6e7684",
            WebkitAppRegion: "drag",
          } as React.CSSProperties}
        >
          <GripVertical size={14} strokeWidth={1.5} />
        </div>

        {/* Pointer / Click-through mode button — lets user click Windows apps, taskbar & Close normally */}
        <button
          type="button"
          title="Pointer / interact with Windows (Ctrl+Shift+X)"
          onClick={() => void window.desktopAPI?.overlay.setClickThrough(true)}
          className="flex h-8 items-center gap-1 rounded-lg px-2 text-[11px] font-medium transition-colors"
          style={{
            ...NO_DRAG,
            cursor: "pointer",
            backgroundColor: isClickThrough ? "rgba(59, 130, 246, 0.25)" : "transparent",
            color: isClickThrough ? "#60a5fa" : "#d1d5db",
          }}
        >
          <MousePointer2 size={14} strokeWidth={1.5} />
          <span>Cursor</span>
        </button>

        <span className="mx-1 h-5 w-px" style={{ backgroundColor: "rgba(255,255,255,0.12)" }} />

        {TOOLS.map((item) => {
          const Icon = item.icon;
          const active = !isClickThrough && toolState.tool === item.id;
          return (
            <button
              key={item.id}
              type="button"
              title={item.label}
              onClick={() => {
                updateTool({ tool: item.id });
                if (isClickThrough) {
                  void window.desktopAPI?.overlay.setClickThrough(false);
                }
              }}
              className="flex h-8 w-8 items-center justify-center rounded-lg transition-colors"
              style={{
                ...NO_DRAG,
                cursor: "pointer",
                backgroundColor: active ? "rgba(59, 130, 246, 0.25)" : "transparent",
                color: active ? "#60a5fa" : "#d1d5db",
              }}
            >
              <Icon size={15} strokeWidth={1.5} />
            </button>
          );
        })}

        <span className="mx-1 h-5 w-px" style={{ backgroundColor: "rgba(255,255,255,0.12)" }} />

        {ANNOTATION_COLORS.slice(0, 5).map((swatch) => (
          <button
            key={swatch}
            type="button"
            aria-label={`Color ${swatch}`}
            onClick={() => updateTool({ color: swatch })}
            className="flex h-6 w-6 items-center justify-center rounded-full border"
            style={{
              ...NO_DRAG,
              cursor: "pointer",
              borderColor: toolState.color === swatch ? "#ffffff" : "transparent",
            }}
          >
            <span className="h-3.5 w-3.5 rounded-full" style={{ backgroundColor: swatch }} />
          </button>
        ))}

        <span className="mx-1 h-5 w-px" style={{ backgroundColor: "rgba(255,255,255,0.12)" }} />

        <button
          type="button"
          title="Undo / Restore cleared"
          onClick={() => void window.desktopAPI?.overlay.sendAction("undo")}
          className="flex h-8 w-8 items-center justify-center rounded-lg"
          style={{ ...NO_DRAG, cursor: "pointer", color: "#d1d5db" }}
        >
          <RotateCcw size={14} strokeWidth={1.5} />
        </button>
        <button
          type="button"
          title="Redo"
          onClick={() => void window.desktopAPI?.overlay.sendAction("redo")}
          className="flex h-8 w-8 items-center justify-center rounded-lg"
          style={{ ...NO_DRAG, cursor: "pointer", color: "#d1d5db" }}
        >
          <RotateCw size={14} strokeWidth={1.5} />
        </button>
        <button
          type="button"
          title="Clear annotations"
          onClick={() => void window.desktopAPI?.overlay.sendAction("clear")}
          className="flex h-8 w-8 items-center justify-center rounded-lg"
          style={{ ...NO_DRAG, cursor: "pointer", color: "#d1d5db" }}
        >
          <Trash2 size={14} strokeWidth={1.5} />
        </button>

        <span className="mx-1 h-5 w-px" style={{ backgroundColor: "rgba(255,255,255,0.12)" }} />

        <button
          type="button"
          title={overlayState === "frozen" ? "Unfreeze screen (Ctrl+Shift+F)" : "Freeze screen (Ctrl+Shift+F)"}
          onClick={() => void window.desktopAPI?.overlay.setFrozen(overlayState !== "frozen")}
          className="flex h-8 w-8 items-center justify-center rounded-lg"
          style={{
            ...NO_DRAG,
            cursor: "pointer",
            backgroundColor: overlayState === "frozen" ? "rgba(59, 130, 246, 0.25)" : "transparent",
            color: overlayState === "frozen" ? "#60a5fa" : "#d1d5db",
          }}
        >
          <Snowflake size={14} strokeWidth={1.5} />
        </button>
        <button
          type="button"
          title="Save screenshot (PNG)"
          onClick={() => void window.desktopAPI?.screenshot.saveScreen()}
          className="flex h-8 w-8 items-center justify-center rounded-lg"
          style={{ ...NO_DRAG, cursor: "pointer", color: "#d1d5db" }}
        >
          <Camera size={14} strokeWidth={1.5} />
        </button>
        <button
          type="button"
          title="Close overlay (Esc)"
          onClick={() => void window.desktopAPI?.overlay.deactivate()}
          className="flex h-8 items-center gap-1 rounded-lg px-2 text-[11px] font-medium"
          style={{
            ...NO_DRAG,
            cursor: "pointer",
            backgroundColor: "rgba(239, 68, 68, 0.16)",
            color: "#f87171",
          }}
        >
          <X size={14} strokeWidth={1.5} />
          <span>Exit</span>
        </button>
      </div>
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
