import React, { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { ANNOTATION_COLORS } from "@project-canvas/drawing-core";
import { OverlayCanvas, type OverlayCanvasHandle } from "@project-canvas/overlay";
import type { OverlayState, OverlayToolState } from "@project-canvas/shared-types";
import "./styles/index.css";

function OverlayApp(): React.ReactElement {
  const [toolState, setToolState] = useState<OverlayToolState>({
    tool: "pen",
    color: ANNOTATION_COLORS[0],
    strokeWidth: 3.5,
    autoShape: true,
  });
  const [overlayState, setOverlayState] = useState<OverlayState>("drawing");
  const [frozenImage, setFrozenImage] = useState<string | null>(null);
  const canvasRef = useRef<OverlayCanvasHandle | null>(null);

  useEffect(() => {
    if (!window.desktopAPI) return;

    void window.desktopAPI.overlay.getState().then(setOverlayState).catch(() => {});
    void window.desktopAPI.overlay.getToolState().then(setToolState).catch(() => {});

    const unsubState = window.desktopAPI.overlay.onStateChanged((next) => {
      setOverlayState(next);
      if (next === "frozen") {
        void window.desktopAPI?.screenshot.captureScreen().then((dataUrl) => {
          setFrozenImage(dataUrl);
        });
      } else if (next !== "click-through") {
        setFrozenImage(null);
      }
    });

    const unsubTool = window.desktopAPI.overlay.onToolStateChanged((next) => {
      setToolState(next);
    });

    const unsubAction = window.desktopAPI.overlay.onActionRequested((action) => {
      if (action === "undo") canvasRef.current?.undo();
      else if (action === "redo") canvasRef.current?.redo();
      else if (action === "clear") canvasRef.current?.clear();
    });

    const unsubClear = window.desktopAPI.overlay.onClearRequested(() => {
      canvasRef.current?.clear();
    });

    return () => {
      unsubState();
      unsubTool();
      unsubAction();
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
        tool={toolState.tool}
        color={toolState.color}
        strokeWidth={toolState.strokeWidth}
        autoShape={toolState.autoShape ?? true}
        borderRadius={toolState.borderRadius ?? 0}
        disabled={overlayState === "click-through"}
      />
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
