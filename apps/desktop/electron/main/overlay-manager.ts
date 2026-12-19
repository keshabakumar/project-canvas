import { BrowserWindow, screen } from "electron";
import path from "node:path";
import {
  IPC_CHANNELS,
  transitionOverlayState,
  type OverlayAction,
  type OverlayEvent,
  type OverlayState,
  type OverlayToolState,
} from "@project-canvas/shared-types";
import { createOverlayAdapter, type OverlayAdapter } from "../platform/overlay-adapter";

const TOOLBAR_WIDTH = 660;
const TOOLBAR_HEIGHT = 60;
const TOOLBAR_BOTTOM_MARGIN = 28;

export interface WindowTarget {
  devUrl?: string;
  filePath: string;
}

export class OverlayManager {
  private overlayWindow: BrowserWindow | null = null;
  private toolbarWindow: BrowserWindow | null = null;
  private state: OverlayState = "inactive";
  private activeDisplayId: number | undefined;
  private toolState: OverlayToolState = {
    tool: "pen",
    color: "#ef4444",
    strokeWidth: 3.5,
  };
  private readonly adapter: OverlayAdapter;
  private readonly listeners = new Set<(state: OverlayState) => void>();

  constructor(
    private readonly preloadPath: string,
    private readonly getOverlayTarget: () => WindowTarget,
    private readonly getToolbarTarget: () => WindowTarget,
  ) {
    this.adapter = createOverlayAdapter();
  }

  getState(): OverlayState {
    return this.state;
  }

  getToolState(): OverlayToolState {
    return this.toolState;
  }

  getActiveDisplayId(): number | undefined {
    return this.activeDisplayId;
  }

  onStateChanged(listener: (state: OverlayState) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private emitState(next: OverlayState): void {
    this.state = next;
    for (const listener of this.listeners) {
      listener(next);
    }
    for (const win of [this.overlayWindow, this.toolbarWindow]) {
      if (win && !win.isDestroyed()) {
        win.webContents.send(IPC_CHANNELS.overlayStateChanged, next);
      }
    }
  }

  private resolveTargetDisplay(displayId?: number) {
    const requested = displayId ?? this.activeDisplayId;
    const match =
      requested !== undefined
        ? screen.getAllDisplays().find((d) => d.id === requested)
        : undefined;
    const resolved = match ?? screen.getPrimaryDisplay();
    this.activeDisplayId = resolved.id;
    return resolved;
  }

  private ensureOverlayWindow(displayId?: number): BrowserWindow {
    const targetDisplay = this.resolveTargetDisplay(displayId);

    if (this.overlayWindow && !this.overlayWindow.isDestroyed()) {
      this.overlayWindow.setBounds(targetDisplay.bounds);
      return this.overlayWindow;
    }

    const win = new BrowserWindow({
      ...targetDisplay.bounds,
      frame: false,
      transparent: true,
      resizable: false,
      movable: false,
      minimizable: false,
      maximizable: false,
      fullscreenable: false,
      focusable: true,
      show: false,
      backgroundColor: "#00000000",
      webPreferences: {
        preload: this.preloadPath,
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
        webSecurity: true,
      },
    });

    this.adapter.configureWindow(win);

    const target = this.getOverlayTarget();
    if (target.devUrl) {
      void win.loadURL(target.devUrl);
    } else {
      void win.loadFile(path.resolve(target.filePath));
    }

    win.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
    win.on("closed", () => {
      this.overlayWindow = null;
      if (this.state !== "inactive") {
        this.emitState("inactive");
      }
    });

    this.overlayWindow = win;
    return win;
  }

  private ensureToolbarWindow(displayId?: number): BrowserWindow {
    const targetDisplay = this.resolveTargetDisplay(displayId);
    const { workArea } = targetDisplay;
    const x = Math.round(workArea.x + (workArea.width - TOOLBAR_WIDTH) / 2);
    const y = Math.round(workArea.y + workArea.height - TOOLBAR_HEIGHT - TOOLBAR_BOTTOM_MARGIN);

    if (this.toolbarWindow && !this.toolbarWindow.isDestroyed()) {
      this.toolbarWindow.setPosition(x, y);
      return this.toolbarWindow;
    }

    const win = new BrowserWindow({
      x,
      y,
      width: TOOLBAR_WIDTH,
      height: TOOLBAR_HEIGHT,
      frame: false,
      transparent: true,
      resizable: false,
      movable: true,
      minimizable: false,
      maximizable: false,
      fullscreenable: false,
      alwaysOnTop: true,
      skipTaskbar: true,
      hasShadow: false,
      show: false,
      backgroundColor: "#00000000",
      webPreferences: {
        preload: this.preloadPath,
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
        webSecurity: true,
      },
    });

    this.adapter.configureWindow(win);

    const target = this.getToolbarTarget();
    if (target.devUrl) {
      void win.loadURL(target.devUrl);
    } else {
      void win.loadFile(path.resolve(target.filePath));
    }

    win.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
    win.on("closed", () => {
      this.toolbarWindow = null;
    });

    this.toolbarWindow = win;
    return win;
  }

  private applyEvent(event: OverlayEvent, displayId?: number): OverlayState {
    const next = transitionOverlayState(this.state, event);

    if (next === "inactive") {
      if (this.toolbarWindow && !this.toolbarWindow.isDestroyed()) {
        this.toolbarWindow.hide();
      }
      if (this.overlayWindow && !this.overlayWindow.isDestroyed()) {
        this.overlayWindow.hide();
      }
      this.emitState(next);
      return next;
    }

    const overlay = this.ensureOverlayWindow(displayId);
    const toolbar = this.ensureToolbarWindow(displayId);

    this.adapter.setClickThrough(overlay, next === "click-through");

    if (!overlay.isVisible()) {
      overlay.showInactive();
    }
    if (!toolbar.isVisible()) {
      toolbar.showInactive();
    }

    // Keep quick toolbar strictly above the overlay window even during drawing/freeze
    toolbar.setAlwaysOnTop(true, process.platform === "linux" ? "floating" : "screen-saver");
    toolbar.moveTop();

    if (next === "drawing" || next === "frozen") {
      overlay.focus();
      toolbar.moveTop();
    }

    this.emitState(next);
    return next;
  }

  activate(displayId?: number): OverlayState {
    return this.applyEvent("ACTIVATE", displayId);
  }

  deactivate(): OverlayState {
    return this.applyEvent("DEACTIVATE");
  }

  setClickThrough(enabled: boolean): OverlayState {
    return this.applyEvent(enabled ? "ENTER_CLICK_THROUGH" : "ENTER_DRAWING");
  }

  setFrozen(enabled: boolean): OverlayState {
    return this.applyEvent(enabled ? "FREEZE" : "UNFREEZE");
  }

  setToolState(next: OverlayToolState): OverlayToolState {
    this.toolState = next;
    for (const win of [this.overlayWindow, this.toolbarWindow]) {
      if (win && !win.isDestroyed()) {
        win.webContents.send(IPC_CHANNELS.overlayToolStateChanged, next);
      }
    }
    return next;
  }

  sendAction(action: OverlayAction): void {
    if (this.overlayWindow && !this.overlayWindow.isDestroyed()) {
      this.overlayWindow.webContents.send(IPC_CHANNELS.overlayActionRequested, action);
    }
  }

  clear(): void {
    if (this.overlayWindow && !this.overlayWindow.isDestroyed()) {
      this.overlayWindow.webContents.send(IPC_CHANNELS.overlayClearRequested);
    }
  }

  destroy(): void {
    if (this.toolbarWindow && !this.toolbarWindow.isDestroyed()) {
      this.toolbarWindow.destroy();
    }
    if (this.overlayWindow && !this.overlayWindow.isDestroyed()) {
      this.overlayWindow.destroy();
    }
    this.toolbarWindow = null;
    this.overlayWindow = null;
    this.state = "inactive";
  }
}
