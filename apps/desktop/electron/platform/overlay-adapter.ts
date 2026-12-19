import type { BrowserWindow } from "electron";

export interface OverlayAdapter {
  readonly platformName: "win32" | "darwin" | "linux";
  configureOverlayWindow(win: BrowserWindow): void;
  configureToolbarWindow(win: BrowserWindow): void;
  raiseToolbar(win: BrowserWindow): void;
  setClickThrough(win: BrowserWindow, enabled: boolean): void;
}

class WindowsOverlayAdapter implements OverlayAdapter {
  readonly platformName = "win32" as const;

  configureOverlayWindow(win: BrowserWindow): void {
    // Keep the drawing canvas strictly BELOW the floating toolbar z-level
    win.setAlwaysOnTop(true, "pop-up-menu", 0);
    win.setSkipTaskbar(true);
    win.setHasShadow(false);
  }

  configureToolbarWindow(win: BrowserWindow): void {
    // Highest practical level with higher relativeLevel so it can NEVER be buried under the overlay
    win.setAlwaysOnTop(true, "screen-saver", 2);
    win.setSkipTaskbar(true);
    win.setHasShadow(false);
  }

  raiseToolbar(win: BrowserWindow): void {
    if (win.isDestroyed()) return;
    win.setAlwaysOnTop(true, "screen-saver", 2);
    win.moveTop();
  }

  setClickThrough(win: BrowserWindow, enabled: boolean): void {
    win.setIgnoreMouseEvents(enabled, { forward: true });
  }
}

class MacOSOverlayAdapter implements OverlayAdapter {
  readonly platformName = "darwin" as const;

  configureOverlayWindow(win: BrowserWindow): void {
    win.setAlwaysOnTop(true, "pop-up-menu", 0);
    win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
    win.setHasShadow(false);
  }

  configureToolbarWindow(win: BrowserWindow): void {
    win.setAlwaysOnTop(true, "screen-saver", 2);
    win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
    win.setHasShadow(false);
  }

  raiseToolbar(win: BrowserWindow): void {
    if (win.isDestroyed()) return;
    win.setAlwaysOnTop(true, "screen-saver", 2);
    win.moveTop();
  }

  setClickThrough(win: BrowserWindow, enabled: boolean): void {
    win.setIgnoreMouseEvents(enabled, { forward: true });
  }
}

class LinuxOverlayAdapter implements OverlayAdapter {
  readonly platformName = "linux" as const;

  configureOverlayWindow(win: BrowserWindow): void {
    win.setAlwaysOnTop(true, "floating", 0);
    win.setSkipTaskbar(true);
    // Note: Wayland compositors may limit always-on-top & global positioning compared to X11.
  }

  configureToolbarWindow(win: BrowserWindow): void {
    win.setAlwaysOnTop(true, "screen-saver", 2);
    win.setSkipTaskbar(true);
  }

  raiseToolbar(win: BrowserWindow): void {
    if (win.isDestroyed()) return;
    win.setAlwaysOnTop(true, "screen-saver", 2);
    win.moveTop();
  }

  setClickThrough(win: BrowserWindow, enabled: boolean): void {
    win.setIgnoreMouseEvents(enabled);
  }
}

export function createOverlayAdapter(platform: NodeJS.Platform = process.platform): OverlayAdapter {
  switch (platform) {
    case "win32":
      return new WindowsOverlayAdapter();
    case "darwin":
      return new MacOSOverlayAdapter();
    default:
      return new LinuxOverlayAdapter();
  }
}
