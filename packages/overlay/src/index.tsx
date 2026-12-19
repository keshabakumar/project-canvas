import React, { useCallback, useEffect, useImperativeHandle, useRef, useState } from "react";
import {
  createStrokeId,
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
  getStrokeCount: () => number;
}

export interface OverlayCanvasProps {
  tool: AnnotationTool;
  color: string;
  strokeWidth: number;
  autoShape?: boolean;
  disabled?: boolean;
  className?: string;
  onStrokesChange?: (count: number) => void;
}

function drawArrowHead(
  ctx: CanvasRenderingContext2D,
  from: Point,
  to: Point,
  width: number,
): void {
  const angle = Math.atan2(to.y - from.y, to.x - from.x);
  const headLength = Math.max(12, width * 3.5);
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

function renderStroke(ctx: CanvasRenderingContext2D, stroke: AnnotationStroke): void {
  if (stroke.points.length === 0) return;

  ctx.save();
  ctx.strokeStyle = stroke.color;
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

  if (stroke.tool === "pen" || stroke.tool === "highlighter") {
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
  } else if (stroke.tool === "rect") {
    ctx.strokeRect(first.x, first.y, last.x - first.x, last.y - first.y);
  } else if (stroke.tool === "ellipse") {
    const cx = (first.x + last.x) / 2;
    const cy = (first.y + last.y) / 2;
    const rx = Math.abs(last.x - first.x) / 2;
    const ry = Math.abs(last.y - first.y) / 2;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();
  } else if (stroke.tool === "arrow") {
    ctx.beginPath();
    ctx.moveTo(first.x, first.y);
    ctx.lineTo(last.x, last.y);
    ctx.stroke();
    drawArrowHead(ctx, first, last, stroke.width);
  }

  ctx.restore();
}

export const OverlayCanvas = React.forwardRef<OverlayCanvasHandle, OverlayCanvasProps>(
  function OverlayCanvas(
    { tool, color, strokeWidth, autoShape = true, disabled = false, className, onStrokesChange },
    ref,
  ) {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const activeStrokeRef = useRef<AnnotationStroke | null>(null);
    const isDrawingRef = useRef(false);
    const holdTimerRef = useRef<number | null>(null);
    const holdAnchorRef = useRef<Point | null>(null);
    const snappedRef = useRef(false);
    const [strokes, setStrokes] = useState<AnnotationStroke[]>([]);
    const [redoStack, setRedoStack] = useState<AnnotationStroke[][]>([]);

    const clearHoldTimer = useCallback(() => {
      if (holdTimerRef.current !== null) {
        window.clearTimeout(holdTimerRef.current);
        holdTimerRef.current = null;
      }
    }, []);

    useEffect(() => () => clearHoldTimer(), [clearHoldTimer]);

    const redraw = useCallback((committed: AnnotationStroke[], active: AnnotationStroke | null) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      const dpr = window.devicePixelRatio || 1;
      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      for (const stroke of committed) {
        renderStroke(ctx, stroke);
      }
      if (active) {
        renderStroke(ctx, active);
      }
      ctx.restore();
    }, []);

    useEffect(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;

      const resize = () => {
        const rect = canvas.getBoundingClientRect();
        const dpr = window.devicePixelRatio || 1;
        canvas.width = Math.max(1, Math.round(rect.width * dpr));
        canvas.height = Math.max(1, Math.round(rect.height * dpr));
        redraw(strokes, activeStrokeRef.current);
      };

      resize();
      const observer = new ResizeObserver(resize);
      observer.observe(canvas);
      return () => observer.disconnect();
    }, [redraw, strokes]);

    useEffect(() => {
      redraw(strokes, activeStrokeRef.current);
      onStrokesChange?.(strokes.length);
    }, [strokes, redraw, onStrokesChange]);

    useImperativeHandle(
      ref,
      () => ({
        clear: () => {
          setStrokes((prev) => {
            if (prev.length === 0) return prev;
            // Push cleared snapshot onto undo stack so cleared annotations can be restored
            setRedoStack((r) => [...r, prev]);
            return [];
          });
        },
        undo: () => {
          setStrokes((prev) => {
            if (prev.length === 0) {
              // Restore last cleared snapshot if canvas is currently empty
              setRedoStack((r) => {
                if (r.length === 0) return r;
                const last = r[r.length - 1];
                if (last) setStrokes(last);
                return r.slice(0, -1);
              });
              return prev;
            }
            const next = prev.slice(0, -1);
            setRedoStack((r) => [...r, prev]);
            return next;
          });
        },
        redo: () => {
          setRedoStack((prevRedo) => {
            if (prevRedo.length === 0) return prevRedo;
            const restored = prevRedo[prevRedo.length - 1];
            if (restored) {
              setStrokes(restored);
            }
            return prevRedo.slice(0, -1);
          });
        },
        getStrokeCount: () => strokes.length,
      }),
      [strokes.length],
    );

    const getPoint = (e: React.PointerEvent<HTMLCanvasElement>): Point => {
      const rect = e.currentTarget.getBoundingClientRect();
      return {
        x: e.clientX - rect.left,
        y: e.clientY - rect.top,
        pressure: e.pressure || 0.5,
      };
    };

    const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (disabled || e.button !== 0) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      const pt = getPoint(e);

      if (tool === "eraser") {
        setStrokes((prev) => {
          const next = prev.filter((s) => !hitTestStroke(s, pt, 12));
          if (next.length !== prev.length) {
            setRedoStack((r) => [...r, prev]);
          }
          return next;
        });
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
        width: isHighlighter ? strokeWidth * 3.5 : strokeWidth,
        opacity: isHighlighter ? 0.32 : 1,
        points: [pt],
      };
      redraw(strokes, activeStrokeRef.current);
    };

    const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (!isDrawingRef.current || disabled) return;
      const pt = getPoint(e);

      if (tool === "eraser") {
        setStrokes((prev) => {
          const next = prev.filter((s) => !hitTestStroke(s, pt, 12));
          return next.length === prev.length ? prev : next;
        });
        return;
      }

      const active = activeStrokeRef.current;
      if (!active) return;

      if (active.tool === "pen" || active.tool === "highlighter") {
        if (snappedRef.current) return;
        active.points.push(pt);
        // Hold-to-auto-correct: if pen stays still for 600ms, snap uneven shape to geometry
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
                current.points = shapeToPoints(recognized);
                current.sharp =
                  recognized.kind !== "circle" && recognized.kind !== "ellipse";
                redraw(strokes, current);
              }
            }, 600);
          }
        }
      } else {
        active.points = [active.points[0] ?? pt, pt];
      }
      redraw(strokes, active);
    };

    const finishStroke = () => {
      clearHoldTimer();
      holdAnchorRef.current = null;
      if (!isDrawingRef.current) return;
      isDrawingRef.current = false;
      snappedRef.current = false;
      const active = activeStrokeRef.current;
      activeStrokeRef.current = null;
      if (active && active.points.length > 0) {
        setRedoStack([]);
        setStrokes((prev) => [...prev, active]);
      }
    };

    return (
      <canvas
        ref={canvasRef}
        className={className}
        style={{
          width: "100%",
          height: "100%",
          display: "block",
          touchAction: "none",
          pointerEvents: disabled ? "none" : "auto",
          cursor: disabled ? "default" : tool === "eraser" ? "cell" : "crosshair",
        }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishStroke}
        onPointerCancel={finishStroke}
      />
    );
  },
);
