import {
  app,
  desktopCapturer,
  dialog,
  ipcMain,
  nativeTheme,
  screen,
  type BrowserWindow,
} from "electron";
import fs from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import {
  IPC_CHANNELS,
  MAX_IPC_PAYLOAD_BYTES,
  SaveAutosaveRequestSchema,
  SaveProjectRequestSchema,
  ThemeModeSchema,
  type AppInfo,
  type DisplayInfo,
  type OpenProjectResult,
  type ProjectSummary,
  type SaveProjectResult,
} from "@project-canvas/shared-types";
import {
  PROJECT_FILE_EXTENSION,
  readProjectArchive,
  writeProjectArchive,
} from "@project-canvas/project-storage";
import type { OverlayManager } from "./overlay-manager";
import type { MetadataDatabase } from "./metadata-db";
import type { AutosaveManager } from "./autosave-manager";

const LEGACY_RECENT_PROJECTS_FILE = "recent-projects.json";

async function migrateLegacyRecentProjects(db: MetadataDatabase): Promise<void> {
  try {
    const legacyPath = path.join(app.getPath("userData"), LEGACY_RECENT_PROJECTS_FILE);
    const raw = await fs.readFile(legacyPath, "utf8");
    const parsed: unknown = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      db.importLegacyRecentProjects(parsed as ProjectSummary[]);
    }
  } catch {
    // No legacy file to migrate
  }
}

function getAllDisplaysInfo(): DisplayInfo[] {
  const primaryId = screen.getPrimaryDisplay().id;
  return screen.getAllDisplays().map((display, index) => ({
    id: display.id,
    label: display.label || `Display ${index + 1}`,
    bounds: display.bounds,
    workArea: display.workArea,
    scaleFactor: display.scaleFactor,
    primary: display.id === primaryId,
  }));
}

async function writeAtomicBytes(filePath: string, content: Uint8Array): Promise<void> {
  const tempPath = `${filePath}.tmp-${process.pid}-${Date.now()}`;
  await fs.writeFile(tempPath, content);
  await fs.rename(tempPath, filePath);
}

export function registerIpcHandlers(
  getMainWindow: () => BrowserWindow | null,
  overlayManager: OverlayManager,
  metadataDb: MetadataDatabase,
  autosaveManager: AutosaveManager,
): void {
  void migrateLegacyRecentProjects(metadataDb);

  const optionalDisplayIdSchema = z.number().int().optional();
  const optionalPathSchema = z.string().min(1).max(2048).optional();
  const projectIdSchema = z.string().min(1).max(120);
  const booleanSchema = z.boolean();

  overlayManager.onStateChanged((state) => {
    const main = getMainWindow();
    if (main && !main.isDestroyed()) {
      main.webContents.send(IPC_CHANNELS.overlayStateChanged, state);
    }
  });

  ipcMain.handle(IPC_CHANNELS.overlayActivate, (_event, displayId: unknown) => {
    return overlayManager.activate(optionalDisplayIdSchema.parse(displayId));
  });

  ipcMain.handle(IPC_CHANNELS.overlayDeactivate, () => {
    return overlayManager.deactivate();
  });

  ipcMain.handle(IPC_CHANNELS.overlaySetClickThrough, (_event, enabled: unknown) => {
    return overlayManager.setClickThrough(booleanSchema.parse(enabled));
  });

  ipcMain.handle(IPC_CHANNELS.overlaySetFrozen, (_event, enabled: unknown) => {
    return overlayManager.setFrozen(booleanSchema.parse(enabled));
  });

  ipcMain.handle(IPC_CHANNELS.overlayClear, () => {
    overlayManager.clear();
  });

  ipcMain.handle(IPC_CHANNELS.overlayGetState, () => {
    return overlayManager.getState();
  });

  ipcMain.handle(IPC_CHANNELS.screenshotCaptureScreen, async (_event, displayId: unknown) => {
    const parsedId = optionalDisplayIdSchema.parse(displayId);
    const displays = screen.getAllDisplays();
    const target =
      parsedId !== undefined
        ? (displays.find((d) => d.id === parsedId) ?? screen.getPrimaryDisplay())
        : screen.getPrimaryDisplay();

    const sources = await desktopCapturer.getSources({
      types: ["screen"],
      thumbnailSize: {
        width: Math.min(target.bounds.width, 1920),
        height: Math.min(target.bounds.height, 1080),
      },
    });
    const matched = sources.find((s) => s.display_id === String(target.id)) ?? sources[0];
    if (!matched || matched.thumbnail.isEmpty()) {
      return null;
    }
    return matched.thumbnail.toDataURL();
  });

  ipcMain.handle(
    IPC_CHANNELS.projectOpen,
    async (_event, requestedPath: unknown): Promise<OpenProjectResult> => {
      let targetPath = optionalPathSchema.parse(requestedPath);

      if (!targetPath) {
        const win = getMainWindow();
        const dialogOpts: Electron.OpenDialogOptions = {
          title: "Open Project Canvas file",
          properties: ["openFile"],
          filters: [{ name: "Project Canvas", extensions: ["pcanvas", "json"] }],
        };
        const result = win
          ? await dialog.showOpenDialog(win, dialogOpts)
          : await dialog.showOpenDialog(dialogOpts);
        if (result.canceled || !result.filePaths[0]) {
          return { canceled: true, filePath: null, document: null };
        }
        targetPath = result.filePaths[0];
      }

      const ext = path.extname(targetPath).toLowerCase();
      if (ext !== PROJECT_FILE_EXTENSION && ext !== ".json") {
        throw new Error("Unsupported project file extension.");
      }

      const rawBytes = await fs.readFile(targetPath);
      if (rawBytes.byteLength > MAX_IPC_PAYLOAD_BYTES) {
        throw new Error("Project file exceeds maximum allowed size.");
      }

      const document = readProjectArchive(new Uint8Array(rawBytes));
      metadataDb.upsertProject(document, targetPath);

      return { canceled: false, filePath: targetPath, document };
    },
  );

  ipcMain.handle(
    IPC_CHANNELS.projectSave,
    async (_event, rawRequest: unknown): Promise<SaveProjectResult> => {
      const request = SaveProjectRequestSchema.parse(rawRequest);
      const archiveBytes = writeProjectArchive(request.document);
      if (archiveBytes.byteLength > MAX_IPC_PAYLOAD_BYTES) {
        throw new Error("Project archive exceeds maximum IPC size limit.");
      }

      let targetPath = request.filePath;
      if (!targetPath) {
        const win = getMainWindow();
        const dialogOpts: Electron.SaveDialogOptions = {
          title: "Save Project Canvas file",
          defaultPath: `${request.document.manifest.name}${PROJECT_FILE_EXTENSION}`,
          filters: [{ name: "Project Canvas", extensions: ["pcanvas"] }],
        };
        const result = win
          ? await dialog.showSaveDialog(win, dialogOpts)
          : await dialog.showSaveDialog(dialogOpts);
        if (result.canceled || !result.filePath) {
          return { canceled: true, filePath: null };
        }
        targetPath = result.filePath;
      }

      await writeAtomicBytes(targetPath, archiveBytes);
      metadataDb.upsertProject(request.document, targetPath);
      await autosaveManager.deleteSnapshot(request.document.manifest.id);

      return { canceled: false, filePath: targetPath };
    },
  );

  ipcMain.handle(IPC_CHANNELS.projectGetRecent, () => {
    return metadataDb.getRecentProjects(12);
  });

  ipcMain.handle(IPC_CHANNELS.projectSaveAutosave, async (_event, rawRequest: unknown) => {
    const request = SaveAutosaveRequestSchema.parse(rawRequest);
    await autosaveManager.writeSnapshot(request.document, request.originalPath ?? null);
  });

  ipcMain.handle(IPC_CHANNELS.projectListRecoverable, async () => {
    return autosaveManager.listSnapshots();
  });

  ipcMain.handle(
    IPC_CHANNELS.projectRestoreRecovery,
    async (_event, rawProjectId: unknown): Promise<OpenProjectResult> => {
      const projectId = projectIdSchema.parse(rawProjectId);
      const restored = await autosaveManager.readSnapshot(projectId);
      if (!restored) {
        return { canceled: true, filePath: null, document: null };
      }
      return {
        canceled: false,
        filePath: restored.originalPath,
        document: restored.document,
      };
    },
  );

  ipcMain.handle(IPC_CHANNELS.projectDiscardRecovery, async (_event, rawProjectId: unknown) => {
    await autosaveManager.deleteSnapshot(projectIdSchema.parse(rawProjectId));
  });

  ipcMain.handle(IPC_CHANNELS.projectPickPdf, async () => {
    const win = getMainWindow();
    const dialogOpts: Electron.OpenDialogOptions = {
      title: "Select PDF document",
      properties: ["openFile"],
      filters: [{ name: "PDF Documents", extensions: ["pdf"] }],
    };
    const result = win
      ? await dialog.showOpenDialog(win, dialogOpts)
      : await dialog.showOpenDialog(dialogOpts);
    return result.canceled ? null : (result.filePaths[0] ?? null);
  });

  ipcMain.handle(IPC_CHANNELS.systemGetDisplays, () => {
    return getAllDisplaysInfo();
  });

  ipcMain.handle(IPC_CHANNELS.systemGetAppInfo, (): AppInfo => {
    const platform =
      process.platform === "win32" || process.platform === "darwin" ? process.platform : "linux";
    return {
      name: "Project Canvas",
      version: app.getVersion(),
      platform,
      arch: process.arch,
      electronVersion: process.versions.electron,
      isPackaged: app.isPackaged,
    };
  });

  ipcMain.handle(IPC_CHANNELS.themeSet, (_event, mode: unknown) => {
    const valid = ThemeModeSchema.parse(mode);
    nativeTheme.themeSource = valid;
    metadataDb.setSetting("theme", valid);
  });
}
