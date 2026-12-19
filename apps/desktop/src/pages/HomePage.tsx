import React from "react";
import {
  FileText,
  FolderOpen,
  Network,
  PenTool,
  Presentation,
  SquareMousePointer,
  Video,
} from "lucide-react";
import { useAppStore } from "../stores/useAppStore";
import {
  discardRecoverySnapshot,
  openProjectFile,
  pickPdfDocument,
  restoreRecoverySnapshot,
  toggleScreenOverlay,
} from "../lib/project-actions";

const STARTER_TEMPLATES = [
  {
    id: "blank-canvas",
    name: "Blank whiteboard",
    category: "Whiteboard",
    description: "Start with an open drafting canvas and single page",
  },
  {
    id: "office-lan",
    name: "Office LAN topology",
    category: "Network",
    description: "Core router, switch stack, firewall, and subnet labels",
  },
  {
    id: "architecture-flow",
    name: "System diagram",
    category: "Whiteboard",
    description: "Service boundaries, data flow arrows, and notes",
  },
  {
    id: "review-deck",
    name: "Presentation frames",
    category: "Presentation",
    description: "Three linked frames prepared for full-screen walkthrough",
  },
] as const;

export function HomePage(): React.ReactElement {
  const newProject = useAppStore((s) => s.newProject);
  const recentProjects = useAppStore((s) => s.recentProjects);
  const recoverableSnapshots = useAppStore((s) => s.recoverableSnapshots);
  const setRoute = useAppStore((s) => s.setRoute);
  const displays = useAppStore((s) => s.displays);

  return (
    <div className="mx-auto flex w-full max-w-[1280px] flex-col gap-8 px-8 py-8">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2
            className="text-[22px] font-medium tracking-[-0.02em]"
            style={{ color: "var(--text-primary)" }}
          >
            Drafting workspace
          </h2>
          <p className="mt-1 text-[13px]" style={{ color: "var(--text-secondary)" }}>
            Create whiteboards, annotate over live windows, and keep every file local to this device
          </p>
        </div>
        <div className="flex items-center gap-2 text-[12px]" style={{ color: "var(--text-muted)" }}>
          <span>Overlay shortcut</span>
          <span className="keycap">Ctrl+Shift+A</span>
        </div>
      </div>

      {/* Recovery banner if unsaved snapshots exist */}
      {recoverableSnapshots.length > 0 ? (
        <section
          aria-label="Recovery snapshots"
          className="rounded-xl border px-5 py-4"
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: "var(--border-strong)",
          }}
        >
          <div className="mb-2 text-[12px] font-medium" style={{ color: "var(--text-primary)" }}>
            Unsaved recovery snapshots available
          </div>
          <div className="flex flex-col gap-2">
            {recoverableSnapshots.map((snap) => (
              <div
                key={snap.projectId}
                className="flex flex-wrap items-center justify-between gap-3 text-[12px]"
              >
                <div style={{ color: "var(--text-secondary)" }}>
                  <span className="font-medium" style={{ color: "var(--text-primary)" }}>
                    {snap.projectName}
                  </span>
                  <span className="mx-2" style={{ color: "var(--text-muted)" }}>·</span>
                  <span className="tabular-nums">
                    {snap.pageCount} {snap.pageCount === 1 ? "page" : "pages"}
                  </span>
                  <span className="mx-2" style={{ color: "var(--text-muted)" }}>·</span>
                  <span className="tabular-nums" style={{ color: "var(--text-muted)" }}>
                    Autosaved {new Date(snap.savedAt).toLocaleString()}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void discardRecoverySnapshot(snap.projectId)}
                    className="h-7 rounded-md border px-2.5 text-[12px]"
                    style={{
                      borderColor: "var(--border-subtle)",
                      color: "var(--text-secondary)",
                    }}
                  >
                    Discard
                  </button>
                  <button
                    type="button"
                    onClick={() => void restoreRecoverySnapshot(snap.projectId)}
                    className="h-7 rounded-md px-2.5 text-[12px] font-medium"
                    style={{ backgroundColor: "var(--accent)", color: "#ffffff" }}
                  >
                    Restore
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {/* Primary actions */}
      <section aria-label="Quick actions" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => newProject("Untitled Canvas")}
          className="flex flex-col items-start rounded-xl border p-5 text-left transition-colors"
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: "var(--border-subtle)",
          }}
        >
          <span
            className="flex h-8 w-8 items-center justify-center rounded-lg"
            style={{ backgroundColor: "var(--accent-soft)", color: "var(--accent-text)" }}
          >
            <PenTool size={16} strokeWidth={1.5} />
          </span>
          <span className="mt-4 text-[14px] font-medium" style={{ color: "var(--text-primary)" }}>
            New whiteboard
          </span>
          <span className="mt-1 text-[12px]" style={{ color: "var(--text-secondary)" }}>
            Infinite canvas with multi-page storage
          </span>
        </button>

        <button
          type="button"
          onClick={() => void openProjectFile()}
          className="flex flex-col items-start rounded-xl border p-5 text-left transition-colors"
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: "var(--border-subtle)",
          }}
        >
          <span
            className="flex h-8 w-8 items-center justify-center rounded-lg"
            style={{ backgroundColor: "var(--bg-elevated)", color: "var(--text-secondary)" }}
          >
            <FolderOpen size={16} strokeWidth={1.5} />
          </span>
          <span className="mt-4 text-[14px] font-medium" style={{ color: "var(--text-primary)" }}>
            Open project
          </span>
          <span className="mt-1 text-[12px]" style={{ color: "var(--text-secondary)" }}>
            Load a local .pcanvas file from disk
          </span>
        </button>

        <button
          type="button"
          onClick={() => void pickPdfDocument()}
          className="flex flex-col items-start rounded-xl border p-5 text-left transition-colors"
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: "var(--border-subtle)",
          }}
        >
          <span
            className="flex h-8 w-8 items-center justify-center rounded-lg"
            style={{ backgroundColor: "var(--bg-elevated)", color: "var(--text-secondary)" }}
          >
            <FileText size={16} strokeWidth={1.5} />
          </span>
          <span className="mt-4 text-[14px] font-medium" style={{ color: "var(--text-primary)" }}>
            Open PDF
          </span>
          <span className="mt-1 text-[12px]" style={{ color: "var(--text-secondary)" }}>
            Prepare a document for markup and export
          </span>
        </button>

        <button
          type="button"
          onClick={() => void toggleScreenOverlay()}
          className="flex flex-col items-start rounded-xl border p-5 text-left transition-colors"
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: "var(--border-subtle)",
          }}
        >
          <span
            className="flex h-8 w-8 items-center justify-center rounded-lg"
            style={{ backgroundColor: "var(--bg-elevated)", color: "var(--text-secondary)" }}
          >
            <SquareMousePointer size={16} strokeWidth={1.5} />
          </span>
          <span className="mt-4 text-[14px] font-medium" style={{ color: "var(--text-primary)" }}>
            Start screen annotation
          </span>
          <span className="mt-1 text-[12px]" style={{ color: "var(--text-secondary)" }}>
            Draw over {displays.length > 1 ? `${displays.length} displays` : "your screen"} with click-through
          </span>
        </button>
      </section>

      {/* Main split: Recent projects + Recordings & workspace summary */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <section
          className="flex flex-col rounded-xl border lg:col-span-2"
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: "var(--border-subtle)",
          }}
        >
          <div
            className="flex h-12 items-center justify-between border-b px-5"
            style={{ borderColor: "var(--border-subtle)" }}
          >
            <h3 className="text-[13px] font-medium" style={{ color: "var(--text-primary)" }}>
              Recent projects
            </h3>
            <button
              type="button"
              onClick={() => setRoute("projects")}
              className="text-[12px] transition-colors"
              style={{ color: "var(--accent-text)" }}
            >
              View all
            </button>
          </div>

          {recentProjects.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center px-6 py-12 text-center">
              <FolderOpen size={20} strokeWidth={1.5} style={{ color: "var(--text-muted)" }} />
              <p className="mt-3 text-[13px] font-medium" style={{ color: "var(--text-primary)" }}>
                No saved projects yet
              </p>
              <p className="mt-1 max-w-xs text-[12px]" style={{ color: "var(--text-muted)" }}>
                Save a whiteboard as a .pcanvas file to reopen it quickly from here
              </p>
            </div>
          ) : (
            <div className="divide-y" style={{ borderColor: "var(--border-subtle)" }}>
              {recentProjects.slice(0, 6).map((item) => (
                <button
                  key={item.filePath}
                  type="button"
                  onClick={() => void openProjectFile(item.filePath)}
                  className="flex h-14 w-full items-center justify-between gap-4 px-5 text-left transition-colors"
                  style={{ color: "var(--text-primary)" }}
                >
                  <div className="min-w-0">
                    <div className="truncate text-[13px] font-medium">{item.name}</div>
                    <div className="truncate text-[11px]" style={{ color: "var(--text-muted)" }}>
                      {item.filePath}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-4 text-[12px] tabular-nums" style={{ color: "var(--text-muted)" }}>
                    <span>{item.pageCount} {item.pageCount === 1 ? "page" : "pages"}</span>
                    <span>{new Date(item.updatedAt).toLocaleDateString()}</span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>

        <section
          className="flex flex-col rounded-xl border"
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: "var(--border-subtle)",
          }}
        >
          <div
            className="flex h-12 items-center justify-between border-b px-5"
            style={{ borderColor: "var(--border-subtle)" }}
          >
            <h3 className="text-[13px] font-medium" style={{ color: "var(--text-primary)" }}>
              Recent recordings
            </h3>
            <span className="tabular-nums text-[11px]" style={{ color: "var(--text-muted)" }}>
              0 files
            </span>
          </div>
          <div className="flex flex-1 flex-col items-center justify-center px-6 py-12 text-center">
            <Video size={20} strokeWidth={1.5} style={{ color: "var(--text-muted)" }} />
            <p className="mt-3 text-[13px] font-medium" style={{ color: "var(--text-primary)" }}>
              No recordings stored
            </p>
            <p className="mt-1 text-[12px]" style={{ color: "var(--text-muted)" }}>
              Screen and microphone capture arrives in Milestone 8
            </p>
          </div>
        </section>
      </div>

      {/* Templates */}
      <section aria-label="Templates">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-[13px] font-medium" style={{ color: "var(--text-primary)" }}>
            Starter templates
          </h3>
          <button
            type="button"
            onClick={() => setRoute("assets")}
            className="text-[12px]"
            style={{ color: "var(--accent-text)" }}
          >
            Browse library
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {STARTER_TEMPLATES.map((tpl) => {
            const Icon =
              tpl.category === "Network"
                ? Network
                : tpl.category === "Presentation"
                  ? Presentation
                  : PenTool;
            return (
              <button
                key={tpl.id}
                type="button"
                onClick={() => newProject(tpl.name)}
                className="flex flex-col items-start rounded-xl border p-4 text-left transition-colors"
                style={{
                  backgroundColor: "var(--bg-surface)",
                  borderColor: "var(--border-subtle)",
                }}
              >
                <div className="flex w-full items-center justify-between">
                  <Icon size={15} strokeWidth={1.5} style={{ color: "var(--text-secondary)" }} />
                  <span className="text-[11px]" style={{ color: "var(--text-muted)" }}>
                    {tpl.category}
                  </span>
                </div>
                <span className="mt-3 text-[13px] font-medium" style={{ color: "var(--text-primary)" }}>
                  {tpl.name}
                </span>
                <span className="mt-1 text-[12px]" style={{ color: "var(--text-muted)" }}>
                  {tpl.description}
                </span>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
