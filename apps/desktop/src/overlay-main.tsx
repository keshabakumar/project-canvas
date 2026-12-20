import React, { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { ANNOTATION_COLORS } from "@project-canvas/drawing-core";
import { OverlayCanvas, type OverlayCanvasHandle } from "@project-canvas/overlay";
import type { OverlayState, OverlayToolState } from "@project-canvas/shared-types";
import { handleAnnotationKeyDown } from "./lib/annotation-shortcuts";
import "./styles/index.css";

function OverlayApp(): React.ReactElement {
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
  const [overlayState, setOverlayState] = useState<OverlayState>("drawing");
  const [frozenImage, setFrozenImage] = useState<string | null>(null);
  const canvasRef = useRef<OverlayCanvasHandle | null>(null);
  const toolStateRef = useRef(toolState);
  toolStateRef.current = toolState;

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
      else if (action === "zoom-in") canvasRef.current?.zoomIn();
      else if (action === "zoom-out") canvasRef.current?.zoomOut();
      else if (action === "zoom-reset") canvasRef.current?.resetView();
      else if (action === "delete-selected") canvasRef.current?.deleteSelected();
    });

    const unsubMouseGesture = window.desktopAPI.overlay.onMouseGesture((payload) => {
      if (payload.type === "pan-start") {
        canvasRef.current?.startPan(payload.x, payload.y);
      } else if (payload.type === "pan-move") {
        canvasRef.current?.movePan(payload.x, payload.y);
      } else if (payload.type === "marquee-start") {
        canvasRef.current?.startMarquee(payload.x, payload.y);
      } else if (payload.type === "marquee-move") {
        canvasRef.current?.moveMarquee(payload.x, payload.y);
      } else if (payload.type === "gesture-end") {
        canvasRef.current?.finishGesture();
      }
    });

    const unsubPlace = window.desktopAPI.overlay.onPlaceObjectRequested((obj) => {
      canvasRef.current?.placeImage(obj.dataUrl, obj.name, obj.width, obj.height);
    });

    const unsubClear = window.desktopAPI.overlay.onClearRequested(() => {
      canvasRef.current?.clear();
    });

    return () => {
      unsubState();
      unsubTool();
      unsubAction();
      unsubMouseGesture();
      unsubPlace();
      unsubClear();
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      handleAnnotationKeyDown(e, {
        getToolState: () => toolStateRef.current,
        updateTool: (patch) => {
          const next = { ...toolStateRef.current, ...patch };
          setToolState(next);
          void window.desktopAPI?.overlay.setToolState(next);
          if (patch.tool) {
            void window.desktopAPI?.overlay.setClickThrough(false);
          }
        },
        sendAction: (action) => {
          if (action === "undo") canvasRef.current?.undo();
          else if (action === "redo") canvasRef.current?.redo();
          else if (action === "clear") canvasRef.current?.clear();
          else if (action === "zoom-in") canvasRef.current?.zoomIn();
          else if (action === "zoom-out") canvasRef.current?.zoomOut();
          else if (action === "zoom-reset") canvasRef.current?.resetView();
          else if (action === "delete-selected") canvasRef.current?.deleteSelected();
        },
        togglePopover: (popover) => {
          void window.desktopAPI?.overlay.toggleToolbarPopover(popover);
        },
        triggerUploadImage: () => {
          void window.desktopAPI?.overlay.triggerUploadImage();
        },
        onEscape: () => {
          // Exit drawing mode cleanly into click-through; clicking X on the floating tab closes/quits.
          void window.desktopAPI?.overlay.setClickThrough(true);
        },
      });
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
        fill={toolState.fill ?? "transparent"}
        strokeWidth={toolState.strokeWidth}
        autoShape={toolState.autoShape ?? true}
        borderRadius={toolState.borderRadius ?? 0}
        cableType={toolState.cableType ?? "straight"}
        brushStyle={toolState.brushStyle ?? "ballpoint"}
        disabled={overlayState === "click-through"}
        onPickColor={(hex) => {
          const next = { ...toolStateRef.current, color: hex };
          setToolState(next);
          void window.desktopAPI?.overlay.setToolState(next);
        }}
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
