import React, { useCallback, useEffect, useRef, useState } from "react";
import { ChevronDown, ChevronUp, Map as MapIcon } from "lucide-react";
import {
  getElementBounds,
  getElementCenter,
  type CanvasElement,
  type CanvasPoint,
} from "./engine";
import {
  computeMinimapNavigationOffset,
  computeMinimapTransform,
  worldPointToMinimap,
  type MinimapTransform,
} from "./minimap-utils";

export const MINIMAP_WIDTH = 180;
export const MINIMAP_HEIGHT = 108;
const MINIMAP_PADDING = 6;
const MINIMAP_COLLAPSED_KEY = "project-canvas.minimap-minimized";

function readInitialMinimized(): boolean {
  try {
    return typeof window !== "undefined" &&
      window.localStorage.getItem(MINIMAP_COLLAPSED_KEY) === "1";
  } catch {
    return false;
  }
}

export interface WhiteboardMinimapProps {
  elements: readonly CanvasElement[];
  viewportWidth: number;
  viewportHeight: number;
  zoom: number;
  offset: CanvasPoint;
  theme: "dark" | "light";
  boardColor: string;
  isBoardTransparent: boolean;
  pageLabel?: string;
  /** Optional scene revision counter to trigger exact redraws (e.g. async image load or live stroke). */
  renderVersion?: number;
  /** Optional exact renderer that draws background pattern, elements, images, labels, and links. */
  renderScene?: (
    ctx: CanvasRenderingContext2D,
    transform: MinimapTransform,
    mapWidth: number,
    mapHeight: number,
  ) => void;
  onNavigate: (offset: CanvasPoint) => void;
}

function drawMinimapElements(
  ctx: CanvasRenderingContext2D,
  elements: readonly CanvasElement[],
  transform: MinimapTransform,
): void {
  const { scale, offsetX, offsetY } = transform;
  if (!(scale > 0)) return;

  ctx.save();
  ctx.translate(offsetX, offsetY);
  ctx.scale(scale, scale);
  const minStroke = 1.15 / scale;

  for (const el of elements) {
    if (el.visible === false) continue;

    ctx.save();
    ctx.globalAlpha = Math.max(0.35, Math.min(1, el.opacity ?? 1));

    if (el.rotation) {
      const center = getElementCenter(el);
      ctx.translate(center.x, center.y);
      ctx.rotate((el.rotation * Math.PI) / 180);
      ctx.translate(-center.x, -center.y);
    }

    const bounds = getElementBounds(el);
    const stroke = el.stroke && el.stroke !== "transparent" ? el.stroke : "#94a3b8";
    const fill = el.fill && el.fill !== "transparent" ? el.fill : null;
    const lineWidth = Math.max(el.strokeWidth || 1, minStroke);

    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    if (el.type === "image") {
      ctx.fillStyle = "rgba(96, 165, 250, 0.32)";
      ctx.fillRect(bounds.x, bounds.y, bounds.width, bounds.height);
      ctx.strokeStyle = "#60a5fa";
      ctx.strokeRect(bounds.x, bounds.y, bounds.width, bounds.height);
    } else if (el.type === "pen" || el.type === "marker") {
      if (el.points && el.points.length > 0) {
        const first = el.points[0];
        if (first) {
          ctx.beginPath();
          ctx.moveTo(first.x, first.y);
          for (let i = 1; i < el.points.length; i += 1) {
            const point = el.points[i];
            if (point) ctx.lineTo(point.x, point.y);
          }
          ctx.stroke();
        }
      } else {
        ctx.strokeRect(bounds.x, bounds.y, bounds.width, bounds.height);
      }
    } else if (el.type === "line" || el.type === "arrow") {
      ctx.beginPath();
      ctx.moveTo(el.x, el.y);
      if (el.type === "arrow" && el.controlOffset) {
        ctx.quadraticCurveTo(
          el.x + el.controlOffset.x,
          el.y + el.controlOffset.y,
          el.x + el.width,
          el.y + el.height,
        );
      } else {
        ctx.lineTo(el.x + el.width, el.y + el.height);
      }
      ctx.stroke();
    } else if (el.type === "rect" || el.type === "round-rect" || el.type === "sticky") {
      if (el.type === "sticky" && !fill) {
        ctx.fillStyle = "rgba(245, 158, 11, 0.55)";
        ctx.fillRect(bounds.x, bounds.y, bounds.width, bounds.height);
      } else if (fill) {
        ctx.fillStyle = fill;
        ctx.fillRect(bounds.x, bounds.y, bounds.width, bounds.height);
      }
      ctx.strokeRect(bounds.x, bounds.y, bounds.width, bounds.height);
    } else if (el.type === "diamond") {
      const midX = bounds.x + bounds.width / 2;
      const midY = bounds.y + bounds.height / 2;
      ctx.beginPath();
      ctx.moveTo(midX, bounds.y);
      ctx.lineTo(bounds.x + bounds.width, midY);
      ctx.lineTo(midX, bounds.y + bounds.height);
      ctx.lineTo(bounds.x, midY);
      ctx.closePath();
      if (fill) {
        ctx.fillStyle = fill;
        ctx.fill();
      }
      ctx.stroke();
    } else if (el.type === "ellipse") {
      ctx.beginPath();
      ctx.ellipse(
        bounds.x + bounds.width / 2,
        bounds.y + bounds.height / 2,
        bounds.width / 2,
        bounds.height / 2,
        0,
        0,
        Math.PI * 2,
      );
      if (fill) {
        ctx.fillStyle = fill;
        ctx.fill();
      }
      ctx.stroke();
    } else if (el.type === "text") {
      ctx.fillStyle = stroke;
      ctx.globalAlpha *= 0.72;
      ctx.fillRect(bounds.x, bounds.y, bounds.width, bounds.height);
    } else {
      if (fill) {
        ctx.fillStyle = fill;
        ctx.fillRect(bounds.x, bounds.y, bounds.width, bounds.height);
      }
      ctx.strokeRect(bounds.x, bounds.y, bounds.width, bounds.height);
    }

    ctx.restore();
  }

  ctx.restore();
}

export function WhiteboardMinimap({
  elements,
  viewportWidth,
  viewportHeight,
  zoom,
  offset,
  theme,
  boardColor,
  isBoardTransparent,
  pageLabel,
  renderVersion,
  renderScene,
  onNavigate,
}: WhiteboardMinimapProps): React.ReactElement {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const dragRef = useRef<{ pointerId: number; transform: MinimapTransform } | null>(null);
  const [dragging, setDragging] = useState(false);
  const [minimized, setMinimized] = useState<boolean>(readInitialMinimized);

  const toggleMinimized = useCallback(() => {
    setMinimized((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(MINIMAP_COLLAPSED_KEY, next ? "1" : "0");
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, []);

  const getTransform = useCallback(
    () =>
      computeMinimapTransform({
        elements,
        viewportWidth,
        viewportHeight,
        zoom,
        offset,
        mapWidth: MINIMAP_WIDTH,
        mapHeight: MINIMAP_HEIGHT,
        padding: MINIMAP_PADDING,
      }),
    [elements, offset, viewportHeight, viewportWidth, zoom],
  );

  useEffect(() => {
    if (minimized) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const pixelWidth = Math.max(1, Math.round(MINIMAP_WIDTH * dpr));
    const pixelHeight = Math.max(1, Math.round(MINIMAP_HEIGHT * dpr));
    if (canvas.width !== pixelWidth) canvas.width = pixelWidth;
    if (canvas.height !== pixelHeight) canvas.height = pixelHeight;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const transform = getTransform();

    if (renderScene) {
      ctx.save();
      ctx.clearRect(0, 0, MINIMAP_WIDTH, MINIMAP_HEIGHT);
      renderScene(ctx, transform, MINIMAP_WIDTH, MINIMAP_HEIGHT);
      ctx.restore();
    } else {
      ctx.fillStyle = isBoardTransparent
        ? theme === "dark"
          ? "#16181d"
          : "#ffffff"
        : boardColor;
      ctx.fillRect(0, 0, MINIMAP_WIDTH, MINIMAP_HEIGHT);
      drawMinimapElements(ctx, elements, transform);
    }

    const { viewportBounds } = transform;
    const topLeft = worldPointToMinimap(
      { x: viewportBounds.x, y: viewportBounds.y },
      transform,
    );
    const bottomRight = worldPointToMinimap(
      { x: viewportBounds.x + viewportBounds.width, y: viewportBounds.y + viewportBounds.height },
      transform,
    );
    const x1 = Math.max(0, Math.min(MINIMAP_WIDTH, topLeft.x));
    const y1 = Math.max(0, Math.min(MINIMAP_HEIGHT, topLeft.y));
    const x2 = Math.max(0, Math.min(MINIMAP_WIDTH, bottomRight.x));
    const y2 = Math.max(0, Math.min(MINIMAP_HEIGHT, bottomRight.y));
    const indicatorWidth = x2 - x1;
    const indicatorHeight = y2 - y1;

    if (indicatorWidth > 0.5 && indicatorHeight > 0.5) {
      ctx.fillStyle = "rgba(59, 130, 246, 0.12)";
      ctx.fillRect(x1, y1, indicatorWidth, indicatorHeight);
      ctx.strokeStyle = "#3b82f6";
      ctx.lineWidth = 1.5;
      const inset = indicatorWidth > 3 && indicatorHeight > 3 ? 0.75 : 0;
      ctx.strokeRect(
        x1 + inset,
        y1 + inset,
        Math.max(0.5, indicatorWidth - inset * 2),
        Math.max(0.5, indicatorHeight - inset * 2),
      );
    }
  }, [
    boardColor,
    elements,
    getTransform,
    isBoardTransparent,
    minimized,
    offset,
    renderScene,
    renderVersion,
    theme,
    viewportHeight,
    viewportWidth,
    zoom,
  ]);

  const navigateTo = useCallback(
    (clientX: number, clientY: number, canvas: HTMLCanvasElement, transform: MinimapTransform) => {
      if (viewportWidth <= 0 || viewportHeight <= 0) return;
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const mapPoint: CanvasPoint = {
        x: ((clientX - rect.left) / rect.width) * MINIMAP_WIDTH,
        y: ((clientY - rect.top) / rect.height) * MINIMAP_HEIGHT,
      };
      onNavigate(
        computeMinimapNavigationOffset(
          mapPoint,
          transform,
          viewportWidth,
          viewportHeight,
          zoom,
        ),
      );
    },
    [onNavigate, viewportHeight, viewportWidth, zoom],
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.button !== 0 || viewportWidth <= 0 || viewportHeight <= 0) return;
    e.preventDefault();
    e.stopPropagation();
    const transform = getTransform();
    dragRef.current = { pointerId: e.pointerId, transform };
    setDragging(true);
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    navigateTo(e.clientX, e.clientY, e.currentTarget, transform);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    e.preventDefault();
    navigateTo(e.clientX, e.clientY, e.currentTarget, drag.transform);
  };

  const handlePointerEnd = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    dragRef.current = null;
    setDragging(false);
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const label = pageLabel?.trim() || "Page";

  if (minimized) {
    return (
      <div
        className="absolute right-3 bottom-3 z-30 flex h-7 items-center gap-1.5 overflow-hidden rounded-lg border px-2 shadow-lg"
        style={{
          backgroundColor: "var(--bg-sidebar)",
          borderColor: "var(--border-strong)",
        }}
      >
        <MapIcon size={11} strokeWidth={1.7} style={{ color: "var(--text-secondary)" }} />
        <span
          className="text-[10px] font-medium"
          style={{ color: "var(--text-secondary)" }}
        >
          {label} map
        </span>
        <span
          className="text-[10px] tabular-nums"
          style={{ color: "var(--text-muted)" }}
        >
          {Math.round(zoom * 100)}%
        </span>
        <button
          type="button"
          onClick={toggleMinimized}
          title="Expand minimap"
          aria-label="Expand minimap"
          aria-expanded={false}
          className="ml-0.5 flex h-5 w-5 items-center justify-center rounded transition-colors hover:bg-black/10"
          style={{ color: "var(--text-secondary)", cursor: "pointer" }}
        >
          <ChevronUp size={12} strokeWidth={1.8} />
        </button>
      </div>
    );
  }

  return (
    <div
      className="absolute right-3 bottom-3 z-30 w-[196px] overflow-hidden rounded-xl border shadow-lg"
      style={{
        backgroundColor: "var(--bg-sidebar)",
        borderColor: "var(--border-strong)",
      }}
    >
      <div
        className="flex h-6 items-center justify-between gap-1 border-b px-2"
        style={{ borderColor: "var(--border-subtle)" }}
      >
        <span
          className="truncate text-[10px] font-medium"
          style={{ color: "var(--text-secondary)" }}
          title={`${label} minimap`}
        >
          {label} map
        </span>
        <div className="flex shrink-0 items-center gap-1">
          <span
            className="text-[10px] tabular-nums"
            style={{ color: "var(--text-muted)" }}
          >
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={toggleMinimized}
            title="Minimize minimap"
            aria-label="Minimize minimap"
            aria-expanded={true}
            className="flex h-4 w-4 items-center justify-center rounded transition-colors hover:bg-black/10"
            style={{ color: "var(--text-muted)", cursor: "pointer" }}
          >
            <ChevronDown size={11} strokeWidth={1.8} />
          </button>
        </div>
      </div>
      <div className="p-2">
        <canvas
          ref={canvasRef}
          width={MINIMAP_WIDTH}
          height={MINIMAP_HEIGHT}
          role="img"
          aria-label={`${label} minimap. Click or drag to pan the page.`}
          title="Click or drag to pan the page"
          className="block touch-none rounded-md select-none"
          style={{
            width: MINIMAP_WIDTH,
            height: MINIMAP_HEIGHT,
            cursor: dragging ? "grabbing" : "crosshair",
          }}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerEnd}
          onPointerCancel={handlePointerEnd}
        />
      </div>
    </div>
  );
}
