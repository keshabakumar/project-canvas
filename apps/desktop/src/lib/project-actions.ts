import { serializeProject } from "@project-canvas/project-storage";
import { useAppStore } from "../stores/useAppStore";

export async function refreshRecentProjects(): Promise<void> {
  if (!window.desktopAPI) return;
  try {
    const recent = await window.desktopAPI.project.getRecent();
    useAppStore.getState().setRecentProjects(recent);
  } catch (err) {
    console.error("Failed to load recent projects", err);
  }
}

export async function refreshRecoverableSnapshots(): Promise<void> {
  if (!window.desktopAPI) return;
  try {
    const snapshots = await window.desktopAPI.project.listRecoverable();
    useAppStore.getState().setRecoverableSnapshots(snapshots);
  } catch (err) {
    console.error("Failed to load recovery snapshots", err);
  }
}

export async function restoreRecoverySnapshot(projectId: string): Promise<void> {
  const store = useAppStore.getState();
  if (!window.desktopAPI) return;
  const result = await window.desktopAPI.project.restoreRecovery(projectId);
  if (!result.canceled && result.document) {
    store.loadProject(result.document, result.filePath);
    useAppStore.setState({ isDirty: true, autosaveStatus: "saved" });
    await refreshRecoverableSnapshots();
    store.setStatusMessage(`Recovered "${result.document.manifest.name}"`);
  }
}

export async function discardRecoverySnapshot(projectId: string): Promise<void> {
  if (!window.desktopAPI) return;
  await window.desktopAPI.project.discardRecovery(projectId);
  await refreshRecoverableSnapshots();
}

export async function saveActiveProject(): Promise<void> {
  const store = useAppStore.getState();
  if (window.desktopAPI) {
    try {
      const result = await window.desktopAPI.project.save({
        filePath: store.projectFilePath ?? undefined,
        document: store.project,
      });
      if (!result.canceled && result.filePath) {
        store.markSaved(result.filePath);
        await refreshRecentProjects();
        await refreshRecoverableSnapshots();
      }
    } catch (err) {
      store.setStatusMessage(
        err instanceof Error ? `Save failed: ${err.message}` : "Save failed",
      );
    }
    return;
  }

  // Standalone browser fallback for previewing UI without Electron shell
  try {
    const blob = new Blob([serializeProject(store.project)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${store.project.manifest.name}.pcanvas`;
    a.click();
    URL.revokeObjectURL(url);
    store.markSaved(`${store.project.manifest.name}.pcanvas`);
  } catch (err) {
    store.setStatusMessage(err instanceof Error ? err.message : "Save failed");
  }
}

export async function openProjectFile(filePath?: string): Promise<void> {
  const store = useAppStore.getState();
  if (!window.desktopAPI) {
    store.setStatusMessage("Open dialog is available in the desktop app");
    return;
  }
  try {
    const result = await window.desktopAPI.project.open(filePath);
    if (!result.canceled && result.document) {
      store.loadProject(result.document, result.filePath);
      await refreshRecentProjects();
    }
  } catch (err) {
    store.setStatusMessage(
      err instanceof Error ? `Open failed: ${err.message}` : "Open failed",
    );
  }
}

export async function pickPdfDocument(): Promise<void> {
  const store = useAppStore.getState();
  if (!window.desktopAPI) {
    store.setRoute("pdf");
    store.setStatusMessage("PDF file dialog runs inside the Electron desktop app");
    return;
  }
  const picked = await window.desktopAPI.project.pickPdf();
  if (picked) {
    store.setLastPickedPdf(picked);
    store.setRoute("pdf");
    store.setStatusMessage(`Selected ${picked.split(/[/\\]/).pop() ?? picked}`);
  }
}

export async function toggleScreenOverlay(displayId?: number): Promise<void> {
  const store = useAppStore.getState();
  if (!window.desktopAPI) {
    store.setRoute("overlay");
    store.setStatusMessage("System-wide overlay requires the Electron desktop app");
    return;
  }
  if (store.overlayState === "inactive") {
    const next = await window.desktopAPI.overlay.activate(displayId);
    store.setOverlayState(next);
  } else {
    const next = await window.desktopAPI.overlay.deactivate();
    store.setOverlayState(next);
  }
}
