import React, { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  Circle,
  Eraser,
  Highlighter,
  MousePointerClick,
  MoveUpRight,
  PenTool,
  RotateCcw,
  RotateCw,
  Square,
  Trash2,
  X,
} from "lucide-react";
import {
  ANNOTATION_COLORS,
  type AnnotationTool,
} from "@project-canvas/drawing-core";
import { OverlayCanvas, type OverlayCanvasHandle } from "@project-canvas/overlay";
import type { OverlayState } from "@project-canvas/shared-types";
import "./styles/index.css";

const OVERLAY_TOOLS: Array<{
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

function OverlayApp(): React.ReactElement {
  const [tool, setTool] = useState<AnnotationTool>("pen");
  const [color, setColor] = useState<string>(ANNOTATION_COLORS[0]);
  const [overlayState, setOverlayState] = useState<OverlayState>("drawing");
  const [frozenImage, setFrozenImage] = useState<string | null>(null);
  const canvasRef = useRef<OverlayCanvasHandle | null>(null);

  useEffect(() => {
    if (!window.desktopAPI) return;

    const unsubState = window.desktopAPI.overlay.onStateChanged((next) => {
      setOverlayState(next);
      if (next === "frozen") {
        void window.desktopAPI?.screenshot.captureScreen().then((dataUrl) => {
          setFrozenImage(dataUrl);
        });
      } else {
        setFrozenImage(null);
      }
    });

    const unsubClear = window.desktopAPI.overlay.onClearRequested(() => {
      canvasRef.current?.clear();
    });

    return () => {
      unsubState();
      unsubClear();
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        void window.desktopAPI?.overlay.deactivate();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) canvasRef.current?.redo();
        else canvasRef.current?.undo();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        background: frozenImage ? `url(${frozenImage}) center/cover no-repeat` : "transparent",
        overflow: "hidden",
      }}
    >
      <OverlayCanvas
        ref={canvasRef}
        tool={tool}
        color={color}
        strokeWidth={3.5}
        disabled={overlayState === "click-through"}
      />

      {/* Compact floating annotation bar */}
      <div
        className="fixed bottom-6 left-1/2 flex -translate-x-1/2 items-center gap-1 rounded-xl border px-2 py-1.5"
        style={{
          backgroundColor: "rgba(22, 23, 26, 0.94)",
          borderColor: "rgba(255, 255, 255, 0.14)",
          color: "#f1f3f5",
        }}
      >
        {OVERLAY_TOOLS.map((item) => {
          const Icon = item.icon;
          const active = tool === item.id;
          return (
            <button
              key={item.id}
              type="button"
              title={item.label}
              onClick={() => setTool(item.id)}
              className="flex h-8 w-8 items-center justify-center rounded-lg"
              style={{
                backgroundColor: active ? "rgba(59, 130, 246, 0.22)" : "transparent",
                color: active ? "#60a5fa" : "#d1d5db",
              }}
            >
              <Icon size={15} strokeWidth={1.5} />
            </button>
          );
        })}

        <span className="mx-1.5 h-5 w-px" style={{ backgroundColor: "rgba(255,255,255,0.12)" }} />

        {ANNOTATION_COLORS.slice(0, 5).map((swatch) => (
          <button
            key={swatch}
            type="button"
            aria-label={`Color ${swatch}`}
            onClick={() => setColor(swatch)}
            className="flex h-6 w-6 items-center justify-center rounded-full border"
            style={{
              borderColor: color === swatch ? "#ffffff" : "transparent",
            }}
          >
            <span className="h-3.5 w-3.5 rounded-full" style={{ backgroundColor: swatch }} />
          </button>
        ))}

        <span className="mx-1.5 h-5 w-px" style={{ backgroundColor: "rgba(255,255,255,0.12)" }} />

        <button
          type="button"
          title="Undo (Ctrl+Z)"
          onClick={() => canvasRef.current?.undo()}
          className="flex h-8 w-8 items-center justify-center rounded-lg"
          style={{ color: "#d1d5db" }}
        >
          <RotateCcw size={14} strokeWidth={1.5} />
        </button>
        <button
          type="button"
          title="Redo (Ctrl+Shift+Z)"
          onClick={() => canvasRef.current?.redo()}
          className="flex h-8 w-8 items-center justify-center rounded-lg"
          style={{ color: "#d1d5db" }}
        >
          <RotateCw size={14} strokeWidth={1.5} />
        </button>
        <button
          type="button"
          title="Clear"
          onClick={() => canvasRef.current?.clear()}
          className="flex h-8 w-8 items-center justify-center rounded-lg"
          style={{ color: "#d1d5db" }}
        >
          <Trash2 size={14} strokeWidth={1.5} />
        </button>
        <button
          type="button"
          title="Click-through (Ctrl+Shift+X)"
          onClick={() =>
            void window.desktopAPI?.overlay.setClickThrough(overlayState !== "click-through")
          }
          className="flex h-8 w-8 items-center justify-center rounded-lg"
          style={{
            color: overlayState === "click-through" ? "#60a5fa" : "#d1d5db",
          }}
        >
          <MousePointerClick size={14} strokeWidth={1.5} />
        </button>
        <button
          type="button"
          title="Close overlay (Esc)"
          onClick={() => void window.desktopAPI?.overlay.deactivate()}
          className="flex h-8 w-8 items-center justify-center rounded-lg"
          style={{ color: "#f87171" }}
        >
          <X size={15} strokeWidth={1.5} />
        </button>
      </div>
    </div>
  );
}

const overlayRoot = document.getElementById("overlay-root");
if (overlayRoot) {
  createRoot(overlayRoot).render(
    <React.StrictMode>
      <OverlayApp />
    </React.StrictMode>,
  );
}
