import React, { useEffect } from "react";
import { X } from "lucide-react";
import { Sidebar } from "./components/Sidebar";
import { TopToolbar } from "./components/TopToolbar";
import { HomePage } from "./pages/HomePage";
import { WhiteboardPage } from "./pages/WhiteboardPage";
import { ScreenAnnotationPage } from "./pages/ScreenAnnotationPage";
import {
  AssetsTemplatesPage,
  NetworkDesignerPage,
  PdfWorkspacePage,
  PresentationPage,
  ProjectsPage,
  RecordingsPage,
  SettingsPage,
} from "./pages/ModuleWorkspacePages";
import { useAppStore } from "./stores/useAppStore";
import {
  refreshRecentProjects,
  refreshRecoverableSnapshots,
  saveActiveProject,
} from "./lib/project-actions";

export function App(): React.ReactElement {
  const activeRoute = useAppStore((s) => s.activeRoute);
  const theme = useAppStore((s) => s.theme);
  const setOverlayState = useAppStore((s) => s.setOverlayState);
  const setDisplays = useAppStore((s) => s.setDisplays);
  const setAppInfo = useAppStore((s) => s.setAppInfo);
  const project = useAppStore((s) => s.project);
  const projectFilePath = useAppStore((s) => s.projectFilePath);
  const isDirty = useAppStore((s) => s.isDirty);
  const setAutosaveStatus = useAppStore((s) => s.setAutosaveStatus);
  const statusMessage = useAppStore((s) => s.statusMessage);
  const setStatusMessage = useAppStore((s) => s.setStatusMessage);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    void window.desktopAPI?.theme.set(theme);
  }, [theme]);

  useEffect(() => {
    if (!window.desktopAPI) return;

    void window.desktopAPI.system.getDisplays().then(setDisplays).catch(() => {});
    void window.desktopAPI.system.getAppInfo().then(setAppInfo).catch(() => {});
    void window.desktopAPI.overlay.getState().then(setOverlayState).catch(() => {});
    void refreshRecentProjects();
    void refreshRecoverableSnapshots();

    const unsubscribe = window.desktopAPI.overlay.onStateChanged((state) => {
      setOverlayState(state);
    });
    return () => unsubscribe();
  }, [setAppInfo, setDisplays, setOverlayState]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        if (useAppStore.getState().activeRoute === "whiteboard") {
          e.preventDefault();
          void saveActiveProject();
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    if (!window.desktopAPI || !isDirty) return;

    const timer = window.setTimeout(() => {
      setAutosaveStatus("saving");
      void window.desktopAPI?.project
        .saveAutosave({
          originalPath: projectFilePath,
          document: project,
        })
        .then(() => {
          setAutosaveStatus("saved");
          void refreshRecoverableSnapshots();
        })
        .catch(() => {
          setAutosaveStatus("idle");
        });
    }, 2500);

    return () => window.clearTimeout(timer);
  }, [isDirty, project, projectFilePath, setAutosaveStatus]);

  useEffect(() => {
    if (!statusMessage) return;
    const timer = window.setTimeout(() => setStatusMessage(null), 4000);
    return () => window.clearTimeout(timer);
  }, [statusMessage, setStatusMessage]);

  const renderContent = () => {
    switch (activeRoute) {
      case "home":
        return (
          <div className="h-full overflow-y-auto">
            <HomePage />
          </div>
        );
      case "whiteboard":
        return <WhiteboardPage />;
      case "overlay":
        return <ScreenAnnotationPage />;
      case "network":
        return (
          <div className="h-full overflow-y-auto">
            <NetworkDesignerPage />
          </div>
        );
      case "pdf":
        return (
          <div className="h-full overflow-y-auto">
            <PdfWorkspacePage />
          </div>
        );
      case "presentation":
        return (
          <div className="h-full overflow-y-auto">
            <PresentationPage />
          </div>
        );
      case "recordings":
        return (
          <div className="h-full overflow-y-auto">
            <RecordingsPage />
          </div>
        );
      case "projects":
        return (
          <div className="h-full overflow-y-auto">
            <ProjectsPage />
          </div>
        );
      case "assets":
        return (
          <div className="h-full overflow-y-auto">
            <AssetsTemplatesPage />
          </div>
        );
      case "settings":
        return (
          <div className="h-full overflow-y-auto">
            <SettingsPage />
          </div>
        );
    }
  };

  return (
    <div className="flex h-screen w-screen overflow-hidden" style={{ backgroundColor: "var(--bg-app)" }}>
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <TopToolbar />
        <main className="relative min-h-0 flex-1 overflow-hidden">
          {renderContent()}

          {statusMessage ? (
            <div
              role="status"
              className="absolute right-4 bottom-4 flex items-center gap-3 rounded-lg border px-3 py-2 text-[12px]"
              style={{
                backgroundColor: "var(--bg-elevated)",
                borderColor: "var(--border-strong)",
                color: "var(--text-primary)",
              }}
            >
              <span>{statusMessage}</span>
              <button
                type="button"
                onClick={() => setStatusMessage(null)}
                aria-label="Dismiss notification"
                style={{ color: "var(--text-muted)" }}
              >
                <X size={13} strokeWidth={1.5} />
              </button>
            </div>
          ) : null}
        </main>
      </div>
    </div>
  );
}
