import React from "react";
import { Plus } from "lucide-react";
import { WhiteboardCanvas, type WhiteboardSceneData } from "@project-canvas/whiteboard";
import { useAppStore } from "../stores/useAppStore";

export function WhiteboardPage(): React.ReactElement {
  const theme = useAppStore((s) => s.theme);
  const project = useAppStore((s) => s.project);
  const activePageId = useAppStore((s) => s.activePageId);
  const setActivePage = useAppStore((s) => s.setActivePage);
  const addPage = useAppStore((s) => s.addPage);
  const updateActivePageScene = useAppStore((s) => s.updateActivePageScene);

  const activePage =
    project.pages.find((page) => page.id === activePageId) ?? project.pages[0];

  const handleSceneChange = React.useCallback(
    (scene: WhiteboardSceneData) => {
      updateActivePageScene(scene as Record<string, unknown>);
    },
    [updateActivePageScene],
  );

  if (!activePage) {
    return <div className="p-6 text-[13px]" style={{ color: "var(--text-muted)" }}>No page loaded.</div>;
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* Main Excalidraw Canvas */}
      <div className="relative min-h-0 flex-1">
        <WhiteboardCanvas
          pageKey={`${project.manifest.id}:${activePage.id}`}
          theme={theme}
          initialData={activePage.scene as WhiteboardSceneData}
          onSceneChange={handleSceneChange}
        />
      </div>

      {/* Bottom page navigation bar */}
      <div
        className="flex h-10 shrink-0 items-center justify-between border-t px-3"
        style={{
          backgroundColor: "var(--bg-sidebar)",
          borderColor: "var(--border-subtle)",
        }}
      >
        <div className="flex items-center gap-1 overflow-x-auto">
          {project.pages.map((page) => {
            const isSelected = page.id === activePage.id;
            return (
              <button
                key={page.id}
                type="button"
                onClick={() => setActivePage(page.id)}
                className="flex h-7 items-center rounded-md px-3 text-[12px] transition-colors whitespace-nowrap"
                style={{
                  backgroundColor: isSelected ? "var(--bg-active)" : "transparent",
                  color: isSelected ? "var(--text-primary)" : "var(--text-secondary)",
                  fontWeight: isSelected ? 500 : 400,
                }}
              >
                {page.name}
              </button>
            );
          })}
          <button
            type="button"
            onClick={addPage}
            className="flex h-7 items-center gap-1 rounded-md px-2 text-[12px] transition-colors"
            style={{ color: "var(--text-muted)" }}
            title="Add new page"
          >
            <Plus size={14} strokeWidth={1.5} />
            <span>Page</span>
          </button>
        </div>

        <div className="flex items-center gap-3 text-[11px] tabular-nums" style={{ color: "var(--text-muted)" }}>
          <span>{project.pages.length} {project.pages.length === 1 ? "page" : "pages"}</span>
          <span>Offline local</span>
        </div>
      </div>
    </div>
  );
}
