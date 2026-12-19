import React, { useEffect, useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Crosshair,
  Maximize2,
  Minimize2,
  Sparkles,
} from "lucide-react";
import { useAppStore } from "../stores/useAppStore";

export function PresentationPage(): React.ReactElement {
  const project = useAppStore((s) => s.project);
  const [frameIndex, setFrameIndex] = useState(0);
  const [pointerMode, setPointerMode] = useState<"none" | "laser" | "spotlight">("laser");
  const [cursor, setCursor] = useState({ x: 50, y: 50 });
  const [isFullscreen, setIsFullscreen] = useState(false);
  const stageRef = useRef<HTMLDivElement | null>(null);

  const pages = project.pages;
  const activePage = pages[Math.min(frameIndex, Math.max(0, pages.length - 1))];
  const elementCount = Array.isArray((activePage?.scene as { elements?: unknown[] })?.elements)
    ? ((activePage?.scene as { elements?: unknown[] }).elements?.length ?? 0)
    : 0;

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
        className="flex h-12 shrink-0 items-center justify-between border-b px-4"
        style={{ backgroundColor: "var(--bg-sidebar)", borderColor: "var(--border-subtle)" }}
      >
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={frameIndex <= 0}
            onClick={() => setFrameIndex((i) => Math.max(0, i - 1))}
            className="flex h-8 w-8 items-center justify-center rounded-md disabled:opacity-40"
            style={{ color: "var(--text-secondary)" }}
          >
            <ChevronLeft size={15} strokeWidth={1.5} />
          </button>
          <span className="tabular-nums text-[12px]" style={{ color: "var(--text-primary)" }}>
            Frame {frameIndex + 1} / {pages.length}
          </span>
          <button
            type="button"
            disabled={frameIndex >= pages.length - 1}
            onClick={() => setFrameIndex((i) => Math.min(pages.length - 1, i + 1))}
            className="flex h-8 w-8 items-center justify-center rounded-md disabled:opacity-40"
            style={{ color: "var(--text-secondary)" }}
          >
            <ChevronRight size={15} strokeWidth={1.5} />
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setPointerMode((m) => (m === "laser" ? "none" : "laser"))}
            className="flex h-8 items-center gap-1.5 rounded-md border px-2.5 text-[12px]"
            style={{
              backgroundColor: pointerMode === "laser" ? "var(--accent-soft)" : "var(--bg-surface)",
              borderColor: pointerMode === "laser" ? "var(--accent)" : "var(--border-subtle)",
              color: pointerMode === "laser" ? "var(--accent-text)" : "var(--text-secondary)",
            }}
          >
            <Crosshair size={14} strokeWidth={1.5} />
            <span>Laser pointer</span>
          </button>
          <button
            type="button"
            onClick={() => setPointerMode((m) => (m === "spotlight" ? "none" : "spotlight"))}
            className="flex h-8 items-center gap-1.5 rounded-md border px-2.5 text-[12px]"
            style={{
              backgroundColor: pointerMode === "spotlight" ? "var(--accent-soft)" : "var(--bg-surface)",
              borderColor: pointerMode === "spotlight" ? "var(--accent)" : "var(--border-subtle)",
              color: pointerMode === "spotlight" ? "var(--accent-text)" : "var(--text-secondary)",
            }}
          >
            <Sparkles size={14} strokeWidth={1.5} />
            <span>Spotlight</span>
          </button>
          <button
            type="button"
            onClick={() => void toggleFullscreen()}
            className="flex h-8 items-center gap-1.5 rounded-md px-3 text-[12px] font-medium"
            style={{ backgroundColor: "var(--accent)", color: "#ffffff" }}
          >
            {isFullscreen ? (
              <Minimize2 size={14} strokeWidth={1.5} />
            ) : (
              <Maximize2 size={14} strokeWidth={1.5} />
            )}
            <span>{isFullscreen ? "Exit fullscreen" : "Present"}</span>
          </button>
        </div>
      </div>

      {/* Stage */}
      <div
        className="relative flex flex-1 items-center justify-center overflow-hidden p-8"
        onPointerMove={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          setCursor({
            x: ((e.clientX - rect.left) / Math.max(1, rect.width)) * 100,
            y: ((e.clientY - rect.top) / Math.max(1, rect.height)) * 100,
          });
        }}
      >
        <div
          className="flex aspect-video w-full max-w-4xl flex-col items-center justify-center rounded-xl border p-10 text-center"
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: "var(--border-strong)",
          }}
        >
          <span className="text-[12px] tabular-nums" style={{ color: "var(--text-muted)" }}>
            {project.manifest.name} · Frame {frameIndex + 1}
          </span>
          <h2 className="mt-3 text-[28px] font-medium tracking-[-0.02em]" style={{ color: "var(--text-primary)" }}>
            {activePage?.name ?? "Untitled Frame"}
          </h2>
          <p className="mt-2 text-[13px] tabular-nums" style={{ color: "var(--text-secondary)" }}>
            {elementCount} whiteboard {elementCount === 1 ? "object" : "objects"} on this page
          </p>
          <div className="mt-6 flex items-center gap-3 text-[11px]" style={{ color: "var(--text-muted)" }}>
            <span className="keycap">←</span>
            <span className="keycap">→</span>
            <span>Navigate frames</span>
          </div>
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
        className="flex h-16 shrink-0 items-center gap-2 overflow-x-auto border-t px-4"
        style={{ backgroundColor: "var(--bg-sidebar)", borderColor: "var(--border-subtle)" }}
      >
        {pages.map((page, idx) => (
          <button
            key={page.id}
            type="button"
            onClick={() => setFrameIndex(idx)}
            className="flex h-10 shrink-0 items-center gap-2 rounded-md border px-3 text-[12px]"
            style={{
              backgroundColor: idx === frameIndex ? "var(--bg-active)" : "var(--bg-surface)",
              borderColor: idx === frameIndex ? "var(--accent)" : "var(--border-subtle)",
              color: idx === frameIndex ? "var(--text-primary)" : "var(--text-secondary)",
            }}
          >
            <span className="tabular-nums text-[11px]" style={{ color: "var(--text-muted)" }}>
              {idx + 1}
            </span>
            <span>{page.name}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
