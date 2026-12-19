import React from "react";
import {
  FolderOpen,
  Moon,
  Save,
  SquareMousePointer,
  Sun,
} from "lucide-react";
import { useAppStore, type NavRoute } from "../stores/useAppStore";
import {
  openProjectFile,
  saveActiveProject,
  toggleScreenOverlay,
} from "../lib/project-actions";

const ROUTE_TITLES: Record<NavRoute, string> = {
  home: "Home",
  whiteboard: "Whiteboard",
  overlay: "Screen annotation",
  network: "Network designer",
  pdf: "PDF workspace",
  presentation: "Presentation",
  recordings: "Recordings",
  projects: "Projects",
  assets: "Assets & templates",
  settings: "Settings",
};

export function TopToolbar(): React.ReactElement {
  const activeRoute = useAppStore((s) => s.activeRoute);
  const theme = useAppStore((s) => s.theme);
  const toggleTheme = useAppStore((s) => s.toggleTheme);
  const project = useAppStore((s) => s.project);
  const isDirty = useAppStore((s) => s.isDirty);
  const overlayState = useAppStore((s) => s.overlayState);
  const renameProject = useAppStore((s) => s.renameProject);

  const isOverlayActive = overlayState !== "inactive";

  return (
    <header
      className="flex h-12 shrink-0 items-center justify-between gap-4 border-b px-4"
      style={{
        backgroundColor: "var(--bg-sidebar)",
        borderColor: "var(--border-subtle)",
      }}
    >
      <div className="flex min-w-0 items-center gap-3">
        <h1
          className="text-[13px] font-medium whitespace-nowrap"
          style={{ color: "var(--text-primary)" }}
        >
          {ROUTE_TITLES[activeRoute]}
        </h1>

        {activeRoute === "whiteboard" ? (
          <>
            <span style={{ color: "var(--border-strong)" }}>/</span>
            <input
              type="text"
              value={project.manifest.name}
              onChange={(e) => renameProject(e.target.value)}
              aria-label="Project name"
              className="h-7 w-52 rounded-md border border-transparent bg-transparent px-2 text-[13px] transition-colors focus:outline-none"
              style={{ color: "var(--text-primary)" }}
            />
            {isDirty ? (
              <span
                className="text-[11px]"
                style={{ color: "var(--text-muted)" }}
              >
                Unsaved
              </span>
            ) : null}
          </>
        ) : null}
      </div>

      <div className="flex items-center gap-2">
        {activeRoute === "whiteboard" ? (
          <>
            <button
              type="button"
              onClick={() => void openProjectFile()}
              className="flex h-8 items-center gap-1.5 rounded-md border px-2.5 text-[12px] font-medium transition-colors"
              style={{
                borderColor: "var(--border-subtle)",
                color: "var(--text-secondary)",
                backgroundColor: "var(--bg-surface)",
              }}
            >
              <FolderOpen size={14} strokeWidth={1.5} />
              <span>Open</span>
            </button>
            <button
              type="button"
              onClick={() => void saveActiveProject()}
              className="flex h-8 items-center gap-1.5 rounded-md border px-2.5 text-[12px] font-medium transition-colors"
              style={{
                borderColor: "var(--border-subtle)",
                color: "var(--text-primary)",
                backgroundColor: "var(--bg-elevated)",
              }}
            >
              <Save size={14} strokeWidth={1.5} />
              <span>Save</span>
            </button>
          </>
        ) : null}

        <button
          type="button"
          onClick={() => void toggleScreenOverlay()}
          className="flex h-8 items-center gap-2 rounded-md px-3 text-[12px] font-medium transition-colors"
          style={{
            backgroundColor: isOverlayActive ? "var(--accent-soft)" : "var(--accent)",
            color: isOverlayActive ? "var(--accent-text)" : "#ffffff",
            border: isOverlayActive ? "1px solid var(--accent)" : "1px solid transparent",
          }}
        >
          <SquareMousePointer size={14} strokeWidth={1.5} />
          <span>{isOverlayActive ? "Stop annotation" : "Annotate screen"}</span>
        </button>

        <button
          type="button"
          onClick={toggleTheme}
          title={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
          aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
          className="flex h-8 w-8 items-center justify-center rounded-md border transition-colors"
          style={{
            borderColor: "var(--border-subtle)",
            color: "var(--text-secondary)",
            backgroundColor: "var(--bg-surface)",
          }}
        >
          {theme === "dark" ? (
            <Sun size={15} strokeWidth={1.5} />
          ) : (
            <Moon size={15} strokeWidth={1.5} />
          )}
        </button>
      </div>
    </header>
  );
}
