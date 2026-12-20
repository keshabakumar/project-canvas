import React, { useCallback, useEffect, useState } from "react";
import { Plus, X } from "lucide-react";
import {
  WhiteboardCanvas,
  type SyncedToolState,
  type WhiteboardSceneData,
} from "@project-canvas/whiteboard";
import { useAppStore } from "../stores/useAppStore";

export function WhiteboardPage(): React.ReactElement {
  const theme = useAppStore((s) => s.theme);
  const project = useAppStore((s) => s.project);
  const activePageId = useAppStore((s) => s.activePageId);
  const isDirty = useAppStore((s) => s.isDirty);
  const autosaveStatus = useAppStore((s) => s.autosaveStatus);
  const setActivePage = useAppStore((s) => s.setActivePage);
  const addPage = useAppStore((s) => s.addPage);
  const renamePage = useAppStore((s) => s.renamePage);
  const deletePage = useAppStore((s) => s.deletePage);
  const updateActivePageScene = useAppStore((s) => s.updateActivePageScene);

  const [editingPageId, setEditingPageId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState("");
  const [syncedToolState, setSyncedToolState] = useState<SyncedToolState | null>(null);

  // Two-way live tool/color/stroke sync with Screen Annotation overlay
  useEffect(() => {
    if (!window.desktopAPI) return;
    void window.desktopAPI.overlay
      .getToolState()
      .then((state) => setSyncedToolState(state))
      .catch(() => {});

    const unsub = window.desktopAPI.overlay.onToolStateChanged((next) => {
      setSyncedToolState(next);
    });
    return () => unsub();
  }, []);

  const handleSyncedToolStateChange = useCallback((next: SyncedToolState) => {
    if (!window.desktopAPI) return;
    void window.desktopAPI.overlay.setToolState(next);
  }, []);

  const activePage =
    project.pages.find((page) => page.id === activePageId) ?? project.pages[0];

  const handleSceneChange = React.useCallback(
    (scene: WhiteboardSceneData) => {
      updateActivePageScene(scene as Record<string, unknown>);
    },
    [updateActivePageScene],
  );

  const commitRename = () => {
    if (editingPageId && draftName.trim()) {
      renamePage(editingPageId, draftName);
    }
    setEditingPageId(null);
  };

  if (!activePage) {
    return (
      <div className="p-6 text-[13px]" style={{ color: "var(--text-muted)" }}>
        No page loaded.
      </div>
    );
  }

  const statusLabel =
    autosaveStatus === "saving"
      ? "Saving recovery…"
      : autosaveStatus === "saved"
        ? "Recovery saved"
        : isDirty
          ? "Unsaved changes"
          : "Saved (.pcanvas)";

  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* Custom Project Canvas Drafting Studio */}
      <div className="relative min-h-0 flex-1">
        <WhiteboardCanvas
          pageKey={`${project.manifest.id}:${activePage.id}`}
          pageLabel={activePage.name}
          theme={theme}
          initialData={activePage.scene as WhiteboardSceneData}
          onSceneChange={handleSceneChange}
          syncedToolState={syncedToolState}
          onSyncedToolStateChange={handleSyncedToolStateChange}
        />
      </div>

      {/* Bottom page navigation bar */}
      <div
        className="flex h-7 shrink-0 items-center justify-between gap-3 border-t px-2.5"
        style={{
          backgroundColor: "var(--bg-sidebar)",
          borderColor: "var(--border-subtle)",
        }}
      >
        <div className="flex min-w-0 items-center gap-1 overflow-x-auto">
          {project.pages.map((page) => {
            const isSelected = page.id === activePage.id;
            const isEditing = editingPageId === page.id;

            if (isEditing) {
              return (
                <input
                  key={page.id}
                  type="text"
                  autoFocus
                  value={draftName}
                  onChange={(e) => setDraftName(e.target.value)}
                  onBlur={commitRename}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") commitRename();
                    if (e.key === "Escape") setEditingPageId(null);
                  }}
                  aria-label="Rename page"
                  className="h-5 w-24 rounded border px-1.5 text-[11px] focus:outline-none"
                  style={{
                    backgroundColor: "var(--bg-surface)",
                    borderColor: "var(--accent)",
                    color: "var(--text-primary)",
                  }}
                />
              );
            }

            return (
              <div
                key={page.id}
                className="group flex h-5 shrink-0 items-center rounded transition-colors"
                style={{
                  backgroundColor: isSelected ? "var(--bg-active)" : "transparent",
                }}
              >
                <button
                  type="button"
                  onClick={() => setActivePage(page.id)}
                  onDoubleClick={() => {
                    setEditingPageId(page.id);
                    setDraftName(page.name);
                  }}
                  title="Double-click to rename page"
                  className="h-full px-2 text-[11px] leading-none whitespace-nowrap"
                  style={{
                    color: isSelected ? "var(--text-primary)" : "var(--text-secondary)",
                    fontWeight: isSelected ? 500 : 400,
                  }}
                >
                  {page.name}
                </button>
                {project.pages.length > 1 ? (
                  <button
                    type="button"
                    onClick={() => deletePage(page.id)}
                    title={`Delete ${page.name}`}
                    aria-label={`Delete ${page.name}`}
                    className="mr-0.5 flex h-4 w-4 items-center justify-center rounded opacity-60 hover:opacity-100"
                    style={{ color: "var(--text-muted)" }}
                  >
                    <X size={10} strokeWidth={1.5} />
                  </button>
                ) : null}
              </div>
            );
          })}
          <button
            type="button"
            onClick={addPage}
            className="flex h-5 shrink-0 items-center gap-0.5 rounded px-1.5 text-[11px] leading-none transition-colors"
            style={{ color: "var(--text-muted)" }}
            title="Add new page"
          >
            <Plus size={12} strokeWidth={1.5} />
            <span>Page</span>
          </button>
        </div>

        <div
          className="flex shrink-0 items-center gap-2.5 text-[10px] tabular-nums"
          style={{ color: "var(--text-muted)" }}
        >
          <span>{statusLabel}</span>
          <span>
            {project.pages.length} {project.pages.length === 1 ? "page" : "pages"}
          </span>
        </div>
      </div>
    </div>
  );
}
