import { app, BrowserWindow, globalShortcut, session, shell } from "electron";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { registerIpcHandlers } from "./ipc";
import { OverlayManager } from "./overlay-manager";
import { MetadataDatabase } from "./metadata-db";
import { AutosaveManager } from "./autosave-manager";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const preloadPath = path.join(__dirname, "preload.cjs");
const rendererDistDir = path.resolve(__dirname, "../dist");

let mainWindow: BrowserWindow | null = null;
let overlayManager: OverlayManager | null = null;
let metadataDb: MetadataDatabase | null = null;

const isDev = Boolean(process.env.VITE_DEV_SERVER_URL);

function configureCsp(): void {
  session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
    const csp = isDev
      ? "default-src 'self' http://localhost:5173 ws://localhost:5173; script-src 'self' 'unsafe-inline' 'unsafe-eval' http://localhost:5173; worker-src 'self' blob: data: http://localhost:5173; style-src 'self' 'unsafe-inline' http://localhost:5173; img-src 'self' data: blob: http://localhost:5173; media-src 'self' blob: data:; font-src 'self' data: http://localhost:5173; connect-src 'self' blob: data: http://localhost:5173 ws://localhost:5173;"
      : "default-src 'self'; script-src 'self'; worker-src 'self' blob: data:; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' blob: data:; font-src 'self' data:; connect-src 'self' blob: data:;";

    callback({
      responseHeaders: {
        ...details.responseHeaders,
        "Content-Security-Policy": [csp],
      },
    });
  });
}

function createMainWindow(): BrowserWindow {
  const win = new BrowserWindow({
    width: 1360,
    height: 860,
    minWidth: 960,
    minHeight: 620,
    title: "Project Canvas",
    show: false,
    backgroundColor: "#111214",
    autoHideMenuBar: true,
    webPreferences: {
      preload: preloadPath,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
    },
  });

  win.once("ready-to-show", () => {
    win.show();
  });

  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith("https://") || url.startsWith("http://")) {
      void shell.openExternal(url);
    }
    return { action: "deny" };
  });

  if (process.env.VITE_DEV_SERVER_URL) {
    void win.loadURL(process.env.VITE_DEV_SERVER_URL);
  } else {
    void win.loadFile(path.join(rendererDistDir, "index.html"));
  }

  win.on("closed", () => {
    mainWindow = null;
    // Always restore normal OS mouse control when the main window is closed
    overlayManager?.deactivate();
  });

  return win;
}

function registerShortcuts(manager: OverlayManager): void {
  globalShortcut.register("CommandOrControl+Shift+A", () => {
    const current = manager.getState();
    if (current === "inactive") {
      manager.activate();
    } else {
      manager.deactivate();
    }
  });

  globalShortcut.register("CommandOrControl+Shift+X", () => {
    const current = manager.getState();
    if (current === "drawing" || current === "frozen") {
      manager.setClickThrough(true);
    } else if (current === "click-through") {
      manager.setClickThrough(false);
    }
  });

  globalShortcut.register("CommandOrControl+Shift+F", () => {
    const current = manager.getState();
    if (current === "inactive") {
      manager.activate();
      manager.setFrozen(true);
    } else if (current === "frozen") {
      manager.setFrozen(false);
    } else {
      manager.setFrozen(true);
    }
  });
}

const singleInstanceLock = app.requestSingleInstanceLock();
if (!singleInstanceLock) {
  app.quit();
} else {
  app.on("second-instance", () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  void app.whenReady().then(() => {
    configureCsp();

    overlayManager = new OverlayManager(
      preloadPath,
      () => ({
        devUrl: process.env.VITE_DEV_SERVER_URL
          ? `${process.env.VITE_DEV_SERVER_URL.replace(/\/$/, "")}/overlay.html`
          : undefined,
        filePath: path.join(rendererDistDir, "overlay.html"),
      }),
      () => ({
        devUrl: process.env.VITE_DEV_SERVER_URL
          ? `${process.env.VITE_DEV_SERVER_URL.replace(/\/$/, "")}/toolbar.html`
          : undefined,
        filePath: path.join(rendererDistDir, "toolbar.html"),
      }),
    );

    metadataDb = new MetadataDatabase(path.join(app.getPath("userData"), "project-canvas.sqlite"));
    const autosaveManager = new AutosaveManager(path.join(app.getPath("userData"), "recovery"));

    registerIpcHandlers(() => mainWindow, overlayManager, metadataDb, autosaveManager);
    registerShortcuts(overlayManager);

    mainWindow = createMainWindow();

    app.on("activate", () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        mainWindow = createMainWindow();
      }
    });
  });

  app.on("will-quit", () => {
    globalShortcut.unregisterAll();
    overlayManager?.destroy();
    metadataDb?.close();
    metadataDb = null;
  });

  app.on("window-all-closed", () => {
    if (process.platform !== "darwin") {
      app.quit();
    }
  });
}
