import { BrowserWindow, screen } from "electron";
import path from "node:path";
import {
  IPC_CHANNELS,
  transitionOverlayState,
  type OverlayEvent,
  type OverlayState,
} from "@project-canvas/shared-types";
import { createOverlayAdapter, type OverlayAdapter } from "../platform/overlay-adapter";

export class OverlayManager {
  private overlayWindow: BrowserWindow | null = null;
  private state: OverlayState = "inactive";
  private readonly adapter: OverlayAdapter;
  private readonly listeners = new Set<(state: OverlayState) => void>();

  constructor(
    private readonly preloadPath: string,
    private readonly getOverlayUrl: () => { devUrl?: string; filePath: string },
  ) {
    this.adapter = createOverlayAdapter();
  }

  getState(): OverlayState {
    return this.state;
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
    if (this.overlayWindow && !this.overlayWindow.isDestroyed()) {
      this.overlayWindow.webContents.send(IPC_CHANNELS.overlayStateChanged, next);
    }
  }

  private ensureWindow(displayId?: number): BrowserWindow {
    const targetDisplay =
      displayId !== undefined
        ? (screen.getAllDisplays().find((d) => d.id === displayId) ?? screen.getPrimaryDisplay())
        : screen.getPrimaryDisplay();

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

    const target = this.getOverlayUrl();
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

  private applyEvent(event: OverlayEvent, displayId?: number): OverlayState {
    const next = transitionOverlayState(this.state, event);

    if (next === "inactive") {
      if (this.overlayWindow && !this.overlayWindow.isDestroyed()) {
        this.overlayWindow.hide();
      }
      this.emitState(next);
      return next;
    }

    const win = this.ensureWindow(displayId);
    this.adapter.setClickThrough(win, next === "click-through");
    if (!win.isVisible()) {
      win.showInactive();
      if (next === "drawing" || next === "frozen") {
        win.focus();
      }
    } else if (next === "drawing" || next === "frozen") {
      win.focus();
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

  clear(): void {
    if (this.overlayWindow && !this.overlayWindow.isDestroyed()) {
      this.overlayWindow.webContents.send(IPC_CHANNELS.overlayClearRequested);
    }
  }

  destroy(): void {
    if (this.overlayWindow && !this.overlayWindow.isDestroyed()) {
      this.overlayWindow.destroy();
    }
    this.overlayWindow = null;
    this.state = "inactive";
  }
}
