import React, { useEffect, useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Crosshair,
  Maximize2,
  Minimize2,
  Sparkles,
} from "lucide-react";
import {
  getCableDef,
  getElementBounds,
  getElementCenter,
  sampleDualSineWaves,
  type CanvasElement,
} from "@project-canvas/whiteboard";
import { useAppStore } from "../stores/useAppStore";

function renderSlideToCanvas(
  canvas: HTMLCanvasElement,
  elements: CanvasElement[],
  boardColor: string | undefined,
  theme: "dark" | "light",
): void {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const dpr = window.devicePixelRatio || 1;
  const w = canvas.width / dpr;
  const h = canvas.height / dpr;

  ctx.save();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  if (boardColor === "transparent") {
    ctx.clearRect(0, 0, w, h);
  } else {
    ctx.fillStyle = boardColor || (theme === "dark" ? "#101114" : "#f7f8fa");
    ctx.fillRect(0, 0, w, h);
  }

  const visible = elements.filter((el) => el.visible !== false);
  if (visible.length === 0) {
    ctx.restore();
    return;
  }

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const el of visible) {
    const b = getElementBounds(el);
    minX = Math.min(minX, b.x);
    minY = Math.min(minY, b.y);
    maxX = Math.max(maxX, b.x + b.width);
    maxY = Math.max(maxY, b.y + b.height);
  }

  const contentW = Math.max(100, maxX - minX);
  const contentH = Math.max(100, maxY - minY);
  const pad = 48;
  const scale = Math.min((w - pad * 2) / contentW, (h - pad * 2) / contentH, 2);
  const tx = (w - contentW * scale) / 2 - minX * scale;
  const ty = (h - contentH * scale) / 2 - minY * scale;

  ctx.translate(tx, ty);
  ctx.scale(scale, scale);

  for (const el of visible) {
    ctx.save();
    if (el.rotation || el.flipX || el.flipY) {
      const c = getElementCenter(el);
      ctx.translate(c.x, c.y);
      if (el.rotation) {
        ctx.rotate((el.rotation * Math.PI) / 180);
      }
      if (el.flipX || el.flipY) {
        ctx.scale(el.flipX ? -1 : 1, el.flipY ? -1 : 1);
      }
      ctx.translate(-c.x, -c.y);
    }
    ctx.globalAlpha = el.opacity;
    ctx.strokeStyle = el.stroke;
    ctx.fillStyle = el.fill;
    ctx.lineWidth = el.strokeWidth;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    if ((el.type === "pen" || el.type === "marker") && el.points && el.points.length > 0) {
      ctx.beginPath();
      const first = el.points[0]!;
      ctx.moveTo(first.x, first.y);
      if (el.sharp) {
        for (let i = 1; i < el.points.length; i += 1) {
          ctx.lineTo(el.points[i]!.x, el.points[i]!.y);
        }
      } else {
        for (let i = 1; i < el.points.length - 1; i += 1) {
          const curr = el.points[i]!;
          const next = el.points[i + 1]!;
          ctx.quadraticCurveTo(curr.x, curr.y, (curr.x + next.x) / 2, (curr.y + next.y) / 2);
        }
        ctx.lineTo(el.points[el.points.length - 1]!.x, el.points[el.points.length - 1]!.y);
      }
      ctx.stroke();
    } else if (el.type === "line" || el.type === "arrow") {
      const x2 = el.x + el.width;
      const y2 = el.y + el.height;
      const hasCurve = el.type === "arrow" && el.controlOffset;
      const cx = hasCurve ? el.x + el.controlOffset!.x : el.x;
      const cy = hasCurve ? el.y + el.controlOffset!.y : el.y;
      ctx.beginPath();
      ctx.moveTo(el.x, el.y);
      if (hasCurve) {
        ctx.quadraticCurveTo(cx, cy, x2, y2);
      } else {
        ctx.lineTo(x2, y2);
      }
      ctx.stroke();
      if (el.type === "arrow") {
        const angle = Math.atan2(y2 - cy, x2 - cx);
        const head = el.headSize ?? Math.max(11, el.strokeWidth * 4);
        ctx.beginPath();
        ctx.moveTo(x2, y2);
        ctx.lineTo(x2 - head * Math.cos(angle - Math.PI / 6), y2 - head * Math.sin(angle - Math.PI / 6));
        ctx.moveTo(x2, y2);
        ctx.lineTo(x2 - head * Math.cos(angle + Math.PI / 6), y2 - head * Math.sin(angle + Math.PI / 6));
        ctx.stroke();
      }
    } else if (el.type === "rect" || el.type === "round-rect" || el.type === "sticky") {
      const b = getElementBounds(el);
      const radius =
        el.type === "round-rect"
          ? 18
          : el.type === "sticky"
            ? 6
            : Math.max(0, Math.min(el.borderRadius ?? 2, Math.min(b.width, b.height) / 2));
      ctx.beginPath();
      ctx.roundRect(b.x, b.y, b.width, b.height, radius);
      if (el.type === "sticky") {
        ctx.fillStyle = el.fill === "transparent" ? "rgba(245, 158, 11, 0.22)" : el.fill;
        ctx.fill();
      } else if (el.fill && el.fill !== "transparent") {
        ctx.fill();
      }
      ctx.stroke();
      if (el.type === "sticky" && el.text) {
        ctx.fillStyle = el.stroke;
        ctx.font = "500 13px Inter, -apple-system, sans-serif";
        ctx.textBaseline = "top";
        el.text.split("\n").forEach((line, idx) => {
          ctx.fillText(line, b.x + 12, b.y + 12 + idx * 18, Math.max(20, b.width - 24));
        });
      }
    } else if (el.type === "diamond") {
      const b = getElementBounds(el);
      const mx = b.x + b.width / 2;
      const my = b.y + b.height / 2;
      ctx.beginPath();
      ctx.moveTo(mx, b.y);
      ctx.lineTo(b.x + b.width, my);
      ctx.lineTo(mx, b.y + b.height);
      ctx.lineTo(b.x, my);
      ctx.closePath();
      if (el.fill && el.fill !== "transparent") ctx.fill();
      ctx.stroke();
    } else if (el.type === "ellipse") {
      const b = getElementBounds(el);
      ctx.beginPath();
      ctx.ellipse(b.x + b.width / 2, b.y + b.height / 2, b.width / 2, b.height / 2, 0, 0, Math.PI * 2);
      if (el.fill && el.fill !== "transparent") ctx.fill();
      ctx.stroke();
    } else if (el.type === "text" && el.text) {
      ctx.fillStyle = el.stroke;
      ctx.font = "500 18px Inter, -apple-system, sans-serif";
      ctx.textBaseline = "top";
      el.text.split("\n").forEach((line, idx) => {
        ctx.fillText(line, el.x, el.y + idx * 24);
      });
    } else if (el.type === "cable") {
      const def = getCableDef(el.cableType);
      const x2 = el.x + el.width;
      const y2 = el.y + el.height;
      ctx.strokeStyle = el.stroke && el.stroke !== "transparent" ? el.stroke : def.colorDark;
      ctx.lineWidth = el.strokeWidth || def.width;
      ctx.setLineDash(def.dash);
      ctx.beginPath();
      if (def.style === "serial") {
        ctx.setLineDash([]);
        const mx = (el.x + x2) / 2;
        const my = (el.y + y2) / 2;
        const angle = Math.atan2(y2 - el.y, x2 - el.x);
        const ux = Math.cos(angle);
        const uy = Math.sin(angle);
        ctx.moveTo(el.x, el.y);
        ctx.lineTo(mx - ux * 11, my - uy * 11);
        ctx.lineTo(mx - uy * 8, my + ux * 8);
        ctx.lineTo(mx + uy * 8, my - ux * 8);
        ctx.lineTo(mx + ux * 11, my + uy * 11);
        ctx.lineTo(x2, y2);
      } else if (def.style === "wireless") {
        const dist = Math.hypot(x2 - el.x, y2 - el.y);
        const { waveA, waveB } = sampleDualSineWaves(
          el.x,
          el.y,
          x2,
          y2,
          Math.min(10, Math.max(6, dist * 0.055)),
          Math.max(2, Math.min(6, Math.round(dist / 65))),
          52,
        );
        const trace = (pts: { x: number; y: number }[]) => {
          if (pts.length === 0) return;
          ctx.beginPath();
          ctx.moveTo(pts[0]!.x, pts[0]!.y);
          for (let i = 1; i < pts.length; i += 1) ctx.lineTo(pts[i]!.x, pts[i]!.y);
          ctx.stroke();
        };
        trace(waveA);
        ctx.save();
        ctx.globalAlpha = el.opacity * 0.72;
        ctx.lineWidth = Math.max(1.2, (el.strokeWidth || def.width) * 0.85);
        trace(waveB);
        ctx.restore();
      } else {
        ctx.moveTo(el.x, el.y);
        ctx.lineTo(x2, y2);
      }
      ctx.stroke();
      ctx.setLineDash([]);
    } else if (el.type === "image" && el.imageDataUrl) {
      const b = getElementBounds(el);
      const img = new Image();
      img.src = el.imageDataUrl;
      if (img.complete && img.naturalWidth > 0) {
        ctx.drawImage(img, b.x, b.y, b.width, b.height);
      }
      if (el.showLabel && el.name) {
        ctx.fillStyle = "#f1f5f9";
        ctx.font = "600 11px Inter, -apple-system, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "top";
        ctx.fillText(el.name, b.x + b.width / 2, b.y + b.height + 4);
      }
    }

    ctx.restore();
  }

  ctx.restore();
}

export function PresentationPage(): React.ReactElement {
  const project = useAppStore((s) => s.project);
  const theme = useAppStore((s) => s.theme);
  const [frameIndex, setFrameIndex] = useState(0);
  const [pointerMode, setPointerMode] = useState<"none" | "laser" | "spotlight">("laser");
  const [cursor, setCursor] = useState({ x: 50, y: 50 });
  const [isFullscreen, setIsFullscreen] = useState(false);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const slideCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const pages = project.pages;
  const activePage = pages[Math.min(frameIndex, Math.max(0, pages.length - 1))];
  const scene = (activePage?.scene ?? {}) as { elements?: CanvasElement[]; boardColor?: string };
  const elements = Array.isArray(scene.elements) ? scene.elements : [];

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight" || e.key === " ") {
        setFrameIndex((i) => Math.min(pages.length - 1, i + 1));
      } else if (e.key === "ArrowLeft") {
        setFrameIndex((i) => Math.max(0, i - 1));
      }
    };
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    window.addEventListener("keydown", onKeyDown);
    document.addEventListener("fullscreenchange", onFsChange);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("fullscreenchange", onFsChange);
    };
  }, [pages.length]);

  useEffect(() => {
    const canvas = slideCanvasRef.current;
    if (!canvas) return;
    const draw = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.max(1, Math.round(rect.width * dpr));
      canvas.height = Math.max(1, Math.round(rect.height * dpr));
      renderSlideToCanvas(canvas, elements, scene.boardColor, theme);
    };
    draw();
    const obs = new ResizeObserver(draw);
    obs.observe(canvas);
    return () => obs.disconnect();
  }, [elements, scene.boardColor, theme, frameIndex]);

  const toggleFullscreen = async () => {
    if (!document.fullscreenElement) {
      await stageRef.current?.requestFullscreen?.();
    } else {
      await document.exitFullscreen?.();
    }
  };

  return (
    <div ref={stageRef} className="flex h-full min-h-0 flex-col" style={{ backgroundColor: "var(--bg-app)" }}>
      {/* Controls bar */}
      <div
        className="flex h-10 shrink-0 items-center justify-between border-b px-4"
        style={{ backgroundColor: "var(--bg-sidebar)", borderColor: "var(--border-subtle)" }}
      >
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={frameIndex <= 0}
            onClick={() => setFrameIndex((i) => Math.max(0, i - 1))}
            className="flex h-7 w-7 items-center justify-center rounded-md disabled:opacity-40"
            style={{ color: "var(--text-secondary)" }}
          >
            <ChevronLeft size={15} strokeWidth={1.5} />
          </button>
          <span className="tabular-nums text-[12px]" style={{ color: "var(--text-primary)" }}>
            Frame {frameIndex + 1} / {pages.length} · {activePage?.name ?? "Slide"}
          </span>
          <button
            type="button"
            disabled={frameIndex >= pages.length - 1}
            onClick={() => setFrameIndex((i) => Math.min(pages.length - 1, i + 1))}
            className="flex h-7 w-7 items-center justify-center rounded-md disabled:opacity-40"
            style={{ color: "var(--text-secondary)" }}
          >
            <ChevronRight size={15} strokeWidth={1.5} />
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setPointerMode((m) => (m === "laser" ? "none" : "laser"))}
            className="flex h-7 items-center gap-1.5 rounded-md border px-2.5 text-[11px]"
            style={{
              backgroundColor: pointerMode === "laser" ? "var(--accent-soft)" : "var(--bg-surface)",
              borderColor: pointerMode === "laser" ? "var(--accent)" : "var(--border-subtle)",
              color: pointerMode === "laser" ? "var(--accent-text)" : "var(--text-secondary)",
            }}
          >
            <Crosshair size={13} strokeWidth={1.5} />
            <span>Laser</span>
          </button>
          <button
            type="button"
            onClick={() => setPointerMode((m) => (m === "spotlight" ? "none" : "spotlight"))}
            className="flex h-7 items-center gap-1.5 rounded-md border px-2.5 text-[11px]"
            style={{
              backgroundColor: pointerMode === "spotlight" ? "var(--accent-soft)" : "var(--bg-surface)",
              borderColor: pointerMode === "spotlight" ? "var(--accent)" : "var(--border-subtle)",
              color: pointerMode === "spotlight" ? "var(--accent-text)" : "var(--text-secondary)",
            }}
          >
            <Sparkles size={13} strokeWidth={1.5} />
            <span>Spotlight</span>
          </button>
          <button
            type="button"
            onClick={() => void toggleFullscreen()}
            className="flex h-7 items-center gap-1.5 rounded-md px-3 text-[11px] font-medium"
            style={{ backgroundColor: "var(--accent)", color: "#ffffff" }}
          >
            {isFullscreen ? (
              <Minimize2 size={13} strokeWidth={1.5} />
            ) : (
              <Maximize2 size={13} strokeWidth={1.5} />
            )}
            <span>{isFullscreen ? "Exit fullscreen" : "Present"}</span>
          </button>
        </div>
      </div>

      {/* Live Whiteboard Frame Stage */}
      <div
        className="relative flex flex-1 items-center justify-center overflow-hidden p-6"
        onPointerMove={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          setCursor({
            x: ((e.clientX - rect.left) / Math.max(1, rect.width)) * 100,
            y: ((e.clientY - rect.top) / Math.max(1, rect.height)) * 100,
          });
        }}
      >
        <div
          className="relative aspect-video w-full max-w-5xl overflow-hidden rounded-xl border"
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: "var(--border-strong)",
          }}
        >
          <canvas ref={slideCanvasRef} className="block h-full w-full" />
          {elements.length === 0 ? (
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
              <h2 className="text-[24px] font-medium tracking-[-0.02em]" style={{ color: "var(--text-primary)" }}>
                {activePage?.name ?? "Empty Slide"}
              </h2>
              <p className="mt-1.5 text-[12px]" style={{ color: "var(--text-muted)" }}>
                Draw on this page in the Whiteboard tab to present it here
              </p>
            </div>
          ) : null}
        </div>

        {/* Spotlight lens */}
        {pointerMode === "spotlight" ? (
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background: `radial-gradient(circle 120px at ${cursor.x}% ${cursor.y}%, transparent 0%, rgba(0, 0, 0, 0.72) 100%)`,
            }}
          />
        ) : null}

        {/* Laser dot */}
        {pointerMode === "laser" ? (
          <div
            className="pointer-events-none absolute h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full"
            style={{
              left: `${cursor.x}%`,
              top: `${cursor.y}%`,
              backgroundColor: "#ef4444",
              border: "2px solid rgba(255,255,255,0.85)",
            }}
          />
        ) : null}
      </div>

      {/* Frame strip */}
      <div
        className="flex h-12 shrink-0 items-center gap-2 overflow-x-auto border-t px-4"
        style={{ backgroundColor: "var(--bg-sidebar)", borderColor: "var(--border-subtle)" }}
      >
        {pages.map((page, idx) => (
          <button
            key={page.id}
            type="button"
            onClick={() => setFrameIndex(idx)}
            className="flex h-8 shrink-0 items-center gap-2 rounded-md border px-3 text-[11px]"
            style={{
              backgroundColor: idx === frameIndex ? "var(--bg-active)" : "var(--bg-surface)",
              borderColor: idx === frameIndex ? "var(--accent)" : "var(--border-subtle)",
              color: idx === frameIndex ? "var(--text-primary)" : "var(--text-secondary)",
            }}
          >
            <span className="tabular-nums text-[10px]" style={{ color: "var(--text-muted)" }}>
              {idx + 1}
            </span>
            <span>{page.name}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
