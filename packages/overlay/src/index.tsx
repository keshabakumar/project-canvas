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
  borderRadius?: number;
  disabled?: boolean;
  className?: string;
  onStrokesChange?: (count: number) => void;
}

function drawArrowHead(
  ctx: CanvasRenderingContext2D,
  from: Point,
  to: Point,
  width: number,
  customLength?: number,
): void {
  const angle = Math.atan2(to.y - from.y, to.x - from.x);
  const headLength = customLength ?? Math.max(12, width * 3.5);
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
  ctx.fillStyle = stroke.color;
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

  if (stroke.color === "transparent" && stroke.tool !== "sticky") {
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
  } else if (stroke.tool === "line") {
    ctx.beginPath();
    ctx.moveTo(first.x, first.y);
    ctx.lineTo(last.x, last.y);
    ctx.stroke();
  } else if (stroke.tool === "rect") {
    const x = Math.min(first.x, last.x);
    const y = Math.min(first.y, last.y);
    const w = Math.abs(last.x - first.x);
    const h = Math.abs(last.y - first.y);
    const r = Math.max(0, Math.min(stroke.sharp ? 0 : (stroke.width > 0 ? (stroke as { borderRadius?: number }).borderRadius ?? 0 : 0), Math.min(w, h) / 2));
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.stroke();
  } else if (stroke.tool === "round-rect") {
    const x = Math.min(first.x, last.x);
    const y = Math.min(first.y, last.y);
    const w = Math.abs(last.x - first.x);
    const h = Math.abs(last.y - first.y);
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, Math.min(18, Math.min(w, h) / 4));
    ctx.stroke();
  } else if (stroke.tool === "diamond") {
    const x = Math.min(first.x, last.x);
    const y = Math.min(first.y, last.y);
    const w = Math.abs(last.x - first.x);
    const h = Math.abs(last.y - first.y);
    const mx = x + w / 2;
    const my = y + h / 2;
    ctx.beginPath();
    ctx.moveTo(mx, y);
    ctx.lineTo(x + w, my);
    ctx.lineTo(mx, y + h);
    ctx.lineTo(x, my);
    ctx.closePath();
    ctx.stroke();
  } else if (stroke.tool === "ellipse") {
    const cx = (first.x + last.x) / 2;
    const cy = (first.y + last.y) / 2;
    const rx = Math.abs(last.x - first.x) / 2;
    const ry = Math.abs(last.y - first.y) / 2;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();
  } else if (stroke.tool === "arrow") {
    if (stroke.control) {
      ctx.beginPath();
      ctx.moveTo(first.x, first.y);
      ctx.quadraticCurveTo(stroke.control.x, stroke.control.y, last.x, last.y);
      ctx.stroke();
      drawArrowHead(ctx, stroke.control, last, stroke.width, stroke.headSize);
    } else {
      ctx.beginPath();
      ctx.moveTo(first.x, first.y);
      ctx.lineTo(last.x, last.y);
      ctx.stroke();
      drawArrowHead(ctx, first, last, stroke.width, stroke.headSize);
    }
  } else if (stroke.tool === "text" && stroke.text) {
    ctx.font = `600 ${Math.max(16, stroke.width * 4.5)}px Inter, -apple-system, sans-serif`;
    ctx.textBaseline = "top";
    stroke.text.split("\n").forEach((line, idx) => {
      ctx.fillText(line, first.x, first.y + idx * Math.max(22, stroke.width * 5.8));
    });
  } else if (stroke.tool === "sticky") {
    ctx.fillStyle = "rgba(254, 243, 199, 0.96)";
    ctx.strokeStyle = "#f59e0b";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(first.x, first.y, 180, 110, 8);
    ctx.fill();
    ctx.stroke();
    if (stroke.text) {
      ctx.fillStyle = "#78350f";
      ctx.font = "500 13px Inter, -apple-system, sans-serif";
      ctx.textBaseline = "top";
      stroke.text.split("\n").forEach((line, idx) => {
        ctx.fillText(line, first.x + 10, first.y + 10 + idx * 18, 160);
      });
    }
  }

  ctx.restore();
}

export const OverlayCanvas = React.forwardRef<OverlayCanvasHandle, OverlayCanvasProps>(
  function OverlayCanvas(
    { tool, color, strokeWidth, autoShape = true, borderRadius = 0, disabled = false, className, onStrokesChange },
    ref,
  ) {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const activeStrokeRef = useRef<AnnotationStroke | null>(null);
    const isDrawingRef = useRef(false);
    const holdTimerRef = useRef<number | null>(null);
    const holdAnchorRef = useRef<Point | null>(null);
    const snappedRef = useRef(false);
    const editorRef = useRef<HTMLTextAreaElement | null>(null);
    const editorOpenedAtRef = useRef(0);
    const [strokes, setStrokes] = useState<AnnotationStroke[]>([]);
    const [redoStack, setRedoStack] = useState<AnnotationStroke[][]>([]);
    const [editingNote, setEditingNote] = useState<{
      kind: "text" | "sticky";
      x: number;
      y: number;
      value: string;
    } | null>(null);

    const clearHoldTimer = useCallback(() => {
      if (holdTimerRef.current !== null) {
        window.clearTimeout(holdTimerRef.current);
        holdTimerRef.current = null;
      }
    }, []);

    useEffect(() => () => clearHoldTimer(), [clearHoldTimer]);

    useEffect(() => {
      if (!editingNote) return;
      const raf = window.requestAnimationFrame(() => editorRef.current?.focus());
      return () => window.cancelAnimationFrame(raf);
    }, [editingNote]);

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
            setRedoStack((r) => [...r, prev]);
            return [];
          });
        },
        undo: () => {
          setStrokes((prev) => {
            if (prev.length === 0) {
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

    const commitNote = () => {
      if (!editingNote) return;
      const note = editingNote;
      setEditingNote(null);
      if (note.kind === "text" && !note.value.trim()) return;
      setRedoStack([]);
      setStrokes((prev) => [
        ...prev,
        {
          id: createStrokeId(),
          tool: note.kind,
          color,
          width: strokeWidth,
          opacity: 1,
          points: [{ x: note.x, y: note.y }],
          text: note.value,
        },
      ]);
    };

    const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (disabled || e.button !== 0) return;
      if (editingNote) {
        commitNote();
        return;
      }
      const pt = getPoint(e);

      if (tool === "text" || tool === "sticky") {
        e.preventDefault();
        editorOpenedAtRef.current = Date.now();
        setEditingNote({ kind: tool, x: pt.x, y: pt.y, value: "" });
        return;
      }

      e.currentTarget.setPointerCapture(e.pointerId);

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
        ...(tool === "rect" ? ({ borderRadius } as Partial<AnnotationStroke>) : {}),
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
                if (recognized.kind === "arrow") {
                  current.tool = "arrow";
                  current.points = [recognized.start, recognized.end];
                  current.control = recognized.control;
                  current.headSize = recognized.headSize;
                  current.sharp = true;
                } else {
                  current.points = shapeToPoints(recognized);
                  current.sharp =
                    recognized.kind !== "circle" && recognized.kind !== "ellipse";
                }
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
      <div className="relative h-full w-full">
        <canvas
          ref={canvasRef}
          className={className}
          style={{
            width: "100%",
            height: "100%",
            display: "block",
            touchAction: "none",
            pointerEvents: disabled ? "none" : "auto",
            cursor: disabled
              ? "default"
              : tool === "eraser"
                ? "cell"
                : tool === "text"
                  ? "text"
                  : "crosshair",
          }}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={finishStroke}
          onPointerCancel={finishStroke}
        />

        {editingNote ? (
          <textarea
            ref={editorRef}
            autoFocus
            value={editingNote.value}
            onChange={(e) => setEditingNote({ ...editingNote, value: e.target.value })}
            onBlur={() => {
              if (Date.now() - editorOpenedAtRef.current < 120) {
                editorRef.current?.focus();
                return;
              }
              commitNote();
            }}
            onKeyDown={(e) => {
              if (e.key === "Escape" || (e.key === "Enter" && !e.shiftKey)) {
                e.preventDefault();
                commitNote();
              }
            }}
            placeholder={editingNote.kind === "sticky" ? "Sticky note…" : "Type text…"}
            style={{
              position: "absolute",
              left: editingNote.x,
              top: editingNote.y,
              zIndex: 50,
              minWidth: editingNote.kind === "sticky" ? 180 : 150,
              minHeight: editingNote.kind === "sticky" ? 110 : 34,
              padding: "6px 8px",
              fontSize: editingNote.kind === "sticky" ? 13 : 16,
              background: editingNote.kind === "sticky" ? "#fef3c7" : "rgba(20,22,26,0.92)",
              color: editingNote.kind === "sticky" ? "#78350f" : "#f8fafc",
              border: "1.5px solid #3b82f6",
              borderRadius: 6,
              outline: "none",
            }}
          />
        ) : null}
      </div>
    );
  },
);
