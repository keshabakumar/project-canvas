import type { BrowserWindow } from "electron";

export interface OverlayAdapter {
  readonly platformName: "win32" | "darwin" | "linux";
  configureWindow(win: BrowserWindow): void;
  setClickThrough(win: BrowserWindow, enabled: boolean): void;
}

class WindowsOverlayAdapter implements OverlayAdapter {
  readonly platformName = "win32" as const;

  configureWindow(win: BrowserWindow): void {
    win.setAlwaysOnTop(true, "screen-saver");
    win.setSkipTaskbar(true);
    win.setHasShadow(false);
  }

  setClickThrough(win: BrowserWindow, enabled: boolean): void {
    win.setIgnoreMouseEvents(enabled, { forward: true });
  }
}

class MacOSOverlayAdapter implements OverlayAdapter {
  readonly platformName = "darwin" as const;

  configureWindow(win: BrowserWindow): void {
    win.setAlwaysOnTop(true, "screen-saver");
    win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
    win.setHasShadow(false);
  }

  setClickThrough(win: BrowserWindow, enabled: boolean): void {
    win.setIgnoreMouseEvents(enabled, { forward: true });
  }
}

class LinuxOverlayAdapter implements OverlayAdapter {
  readonly platformName = "linux" as const;

  configureWindow(win: BrowserWindow): void {
    win.setAlwaysOnTop(true, "floating");
    win.setSkipTaskbar(true);
    // Note: Wayland compositors may limit always-on-top & global positioning compared to X11.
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
