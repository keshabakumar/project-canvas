import React, { useRef, useState } from "react";
import {
  Camera,
  Circle,
  Eraser,
  Highlighter,
  MousePointerClick,
  MoveUpRight,
  PenTool,
  Play,
  RotateCcw,
  RotateCw,
  Snowflake,
  Square,
  SquareX,
  Trash2,
} from "lucide-react";
import {
  ANNOTATION_COLORS,
  type AnnotationTool,
} from "@project-canvas/drawing-core";
import { OverlayCanvas, type OverlayCanvasHandle } from "@project-canvas/overlay";
import { useAppStore } from "../stores/useAppStore";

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

export function ScreenAnnotationPage(): React.ReactElement {
  const overlayState = useAppStore((s) => s.overlayState);
  const setOverlayState = useAppStore((s) => s.setOverlayState);
  const displays = useAppStore((s) => s.displays);
  const setStatusMessage = useAppStore((s) => s.setStatusMessage);

  const [selectedDisplayId, setSelectedDisplayId] = useState<number | undefined>(
    displays[0]?.id,
  );
  const [tool, setTool] = useState<AnnotationTool>("pen");
  const [color, setColor] = useState<string>(ANNOTATION_COLORS[0]);
  const [strokeCount, setStrokeCount] = useState(0);
  const canvasRef = useRef<OverlayCanvasHandle | null>(null);

  const runOverlayAction = async (fn: () => Promise<void>) => {
    if (!window.desktopAPI) {
      setStatusMessage("Global screen overlay runs inside the Electron desktop app");
      return;
    }
    await fn();
  };

  return (
    <div className="mx-auto flex h-full w-full max-w-[1280px] flex-col gap-6 overflow-y-auto px-8 py-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-[20px] font-medium tracking-[-0.02em]" style={{ color: "var(--text-primary)" }}>
            Screen annotation overlay
          </h2>
          <p className="mt-1 text-[13px]" style={{ color: "var(--text-secondary)" }}>
            Explicit state machine controlling drawing, click-through passthrough, and freeze-screen modes
          </p>
        </div>
        <div className="flex items-center gap-2 text-[12px]" style={{ color: "var(--text-muted)" }}>
          <span>State:</span>
          <span
            className="rounded-md border px-2 py-0.5 font-medium"
            style={{
              backgroundColor: overlayState === "inactive" ? "var(--bg-surface)" : "var(--accent-soft)",
              borderColor: overlayState === "inactive" ? "var(--border-subtle)" : "var(--accent)",
              color: overlayState === "inactive" ? "var(--text-secondary)" : "var(--accent-text)",
            }}
          >
            {overlayState}
          </span>
        </div>
      </div>

      {/* Controls + Display selector */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div
          className="flex flex-col gap-4 rounded-xl border p-5 lg:col-span-2"
          style={{ backgroundColor: "var(--bg-surface)", borderColor: "var(--border-subtle)" }}
        >
          <div className="text-[13px] font-medium" style={{ color: "var(--text-primary)" }}>
            Overlay session controls
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() =>
                void runOverlayAction(async () => {
                  const next = await window.desktopAPI!.overlay.activate(selectedDisplayId);
                  setOverlayState(next);
                })
              }
              className="flex h-9 items-center gap-2 rounded-md px-3 text-[12px] font-medium"
              style={{ backgroundColor: "var(--accent)", color: "#ffffff" }}
            >
              <Play size={14} strokeWidth={1.5} />
              <span>Start drawing</span>
            </button>

            <button
              type="button"
              onClick={() =>
                void runOverlayAction(async () => {
                  const next = await window.desktopAPI!.overlay.setClickThrough(
                    overlayState !== "click-through",
                  );
                  setOverlayState(next);
                })
              }
              className="flex h-9 items-center gap-2 rounded-md border px-3 text-[12px] font-medium"
              style={{
                backgroundColor: "var(--bg-elevated)",
                borderColor: "var(--border-subtle)",
                color: "var(--text-primary)",
              }}
            >
              <MousePointerClick size={14} strokeWidth={1.5} />
              <span>{overlayState === "click-through" ? "Resume drawing" : "Click-through"}</span>
            </button>

            <button
              type="button"
              onClick={() =>
                void runOverlayAction(async () => {
                  const next = await window.desktopAPI!.overlay.setFrozen(overlayState !== "frozen");
                  setOverlayState(next);
                })
              }
              className="flex h-9 items-center gap-2 rounded-md border px-3 text-[12px] font-medium"
              style={{
                backgroundColor: "var(--bg-elevated)",
                borderColor: "var(--border-subtle)",
                color: "var(--text-primary)",
              }}
            >
              <Snowflake size={14} strokeWidth={1.5} />
              <span>{overlayState === "frozen" ? "Unfreeze" : "Freeze mode"}</span>
            </button>

            <button
              type="button"
              onClick={() =>
                void runOverlayAction(async () => {
                  const res = await window.desktopAPI!.screenshot.saveScreen(selectedDisplayId);
                  if (!res.canceled && res.filePath) {
                    setStatusMessage(`Saved screenshot to ${res.filePath.split(/[/\\]/).pop() ?? res.filePath}`);
                  }
                })
              }
              className="flex h-9 items-center gap-2 rounded-md border px-3 text-[12px] font-medium"
              style={{
                backgroundColor: "var(--bg-elevated)",
                borderColor: "var(--border-subtle)",
                color: "var(--text-primary)",
              }}
            >
              <Camera size={14} strokeWidth={1.5} />
              <span>Save screenshot</span>
            </button>

            <button
              type="button"
              onClick={() =>
                void runOverlayAction(async () => {
                  await window.desktopAPI!.overlay.clear();
                })
              }
              className="flex h-9 items-center gap-2 rounded-md border px-3 text-[12px]"
              style={{
                backgroundColor: "transparent",
                borderColor: "var(--border-subtle)",
                color: "var(--text-secondary)",
              }}
            >
              <Trash2 size={14} strokeWidth={1.5} />
              <span>Clear overlay</span>
            </button>

            <button
              type="button"
              onClick={() =>
                void runOverlayAction(async () => {
                  const next = await window.desktopAPI!.overlay.deactivate();
                  setOverlayState(next);
                })
              }
              className="flex h-9 items-center gap-2 rounded-md border px-3 text-[12px]"
              style={{
                backgroundColor: "transparent",
                borderColor: "var(--border-subtle)",
                color: "var(--text-secondary)",
              }}
            >
              <SquareX size={14} strokeWidth={1.5} />
              <span>Close</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-4 pt-2 text-[12px]" style={{ color: "var(--text-muted)" }}>
            <div className="flex items-center gap-2">
              <span className="keycap">Ctrl+Shift+A</span>
              <span>Toggle overlay</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="keycap">Ctrl+Shift+X</span>
              <span>Toggle click-through</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="keycap">Ctrl+Shift+F</span>
              <span>Freeze screen</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="keycap">Shift+O</span>
              <span>Objects library</span>
            </div>
          </div>
        </div>

        <div
          className="flex flex-col gap-3 rounded-xl border p-5"
          style={{ backgroundColor: "var(--bg-surface)", borderColor: "var(--border-subtle)" }}
        >
          <div className="text-[13px] font-medium" style={{ color: "var(--text-primary)" }}>
            Target display
          </div>
          {displays.length === 0 ? (
            <p className="text-[12px]" style={{ color: "var(--text-muted)" }}>
              Display enumeration activates inside the Electron desktop shell
            </p>
          ) : (
            <div className="flex flex-col gap-1.5">
              {displays.map((d) => {
                const selected = (selectedDisplayId ?? displays[0]?.id) === d.id;
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => setSelectedDisplayId(d.id)}
                    className="flex items-center justify-between rounded-md border px-3 py-2 text-left text-[12px]"
                    style={{
                      backgroundColor: selected ? "var(--bg-active)" : "transparent",
                      borderColor: selected ? "var(--border-strong)" : "var(--border-subtle)",
                      color: "var(--text-primary)",
                    }}
                  >
                    <span className="truncate font-medium">
                      {d.label}{d.primary ? " (Primary)" : ""}
                    </span>
                    <span className="tabular-nums text-[11px]" style={{ color: "var(--text-muted)" }}>
                      {d.bounds.width}x{d.bounds.height} @ {d.scaleFactor}x
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Interactive practice pad reusing @project-canvas/overlay */}
      <section
        className="flex min-h-[340px] flex-1 flex-col overflow-hidden rounded-xl border"
        style={{ backgroundColor: "var(--bg-surface)", borderColor: "var(--border-subtle)" }}
      >
        <div
          className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-2.5"
          style={{ borderColor: "var(--border-subtle)" }}
        >
          <div className="flex items-center gap-1">
            {TOOLS.map((item) => {
              const Icon = item.icon;
              const active = tool === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTool(item.id)}
                  title={item.label}
                  className="flex h-8 w-8 items-center justify-center rounded-md transition-colors"
                  style={{
                    backgroundColor: active ? "var(--accent-soft)" : "transparent",
                    color: active ? "var(--accent-text)" : "var(--text-secondary)",
                  }}
                >
                  <Icon size={15} strokeWidth={1.5} />
                </button>
              );
            })}
            <span className="mx-2 h-5 w-px" style={{ backgroundColor: "var(--border-subtle)" }} />
            {ANNOTATION_COLORS.map((swatch) => (
              <button
                key={swatch}
                type="button"
                aria-label={`Select color ${swatch}`}
                onClick={() => setColor(swatch)}
                className="flex h-6 w-6 items-center justify-center rounded-full border"
                style={{
                  borderColor: color === swatch ? "var(--text-primary)" : "var(--border-subtle)",
                }}
              >
                <span
                  className="h-3.5 w-3.5 rounded-full"
                  style={{ backgroundColor: swatch }}
                />
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1">
            <span className="mr-2 tabular-nums text-[11px]" style={{ color: "var(--text-muted)" }}>
              {strokeCount} strokes
            </span>
            <button
              type="button"
              onClick={() => canvasRef.current?.undo()}
              title="Undo"
              className="flex h-8 w-8 items-center justify-center rounded-md"
              style={{ color: "var(--text-secondary)" }}
            >
              <RotateCcw size={14} strokeWidth={1.5} />
            </button>
            <button
              type="button"
              onClick={() => canvasRef.current?.redo()}
              title="Redo"
              className="flex h-8 w-8 items-center justify-center rounded-md"
              style={{ color: "var(--text-secondary)" }}
            >
              <RotateCw size={14} strokeWidth={1.5} />
            </button>
            <button
              type="button"
              onClick={() => canvasRef.current?.clear()}
              title="Clear pad"
              className="flex h-8 w-8 items-center justify-center rounded-md"
              style={{ color: "var(--text-secondary)" }}
            >
              <Trash2 size={14} strokeWidth={1.5} />
            </button>
          </div>
        </div>

        <div
          className="relative flex-1"
          style={{
            backgroundImage:
              "radial-gradient(var(--border-strong) 1px, transparent 1px)",
            backgroundSize: "20px 20px",
          }}
        >
          <OverlayCanvas
            ref={canvasRef}
            tool={tool}
            color={color}
            strokeWidth={3}
            onStrokesChange={setStrokeCount}
          />
        </div>
      </section>
    </div>
  );
}
