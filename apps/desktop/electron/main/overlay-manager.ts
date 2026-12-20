import { BrowserWindow, globalShortcut, screen } from "electron";
import path from "node:path";
import {
  IPC_CHANNELS,
  resolveToolbarDockState,
  transitionOverlayState,
  type OverlayAction,
  type OverlayEvent,
  type OverlayPlaceObjectPayload,
  type OverlayState,
  type OverlayToolState,
  type ToolbarDockState,
  type ToolbarPopover,
  type ToolbarPopoverSize,
} from "@project-canvas/shared-types";
import { createOverlayAdapter, type OverlayAdapter } from "../platform/overlay-adapter";
import {
  WindowsMouseGestureDetector,
  type WindowsMouseGestureEvent,
} from "./windows-mouse-gesture";

const TOOLBAR_THICKNESS = 44;
// Sized generously so the compact pill (all categorized tools + Zoom + Objects +
// Upload + FG/BG swatches + Undo/Redo + Dashboard + Whiteboard + Exit) never clips.
const TOOLBAR_LENGTH_SINGLE = 548;
const TOOLBAR_LENGTH_MULTI = 578;
const TOOLBAR_EDGE_MARGIN = 14;

export interface WindowTarget {
  devUrl?: string;
  filePath: string;
}

export class OverlayManager {
  private overlayWindow: BrowserWindow | null = null;
  private toolbarWindow: BrowserWindow | null = null;
  private state: OverlayState = "inactive";
  private activeDisplayId: number | undefined;
  private escapeRegistered = false;
  private toolbarDock: ToolbarDockState = { orientation: "horizontal", edge: "bottom" };
  private toolbarPopover: ToolbarPopover = "none";
  private toolbarBaseBounds: Electron.Rectangle | null = null;
  private isResizingToolbarInternally = false;
  private dragSettleTimer: ReturnType<typeof setTimeout> | null = null;
  private toolState: OverlayToolState = {
    tool: "pen",
    color: "#ef4444",
    fill: "transparent",
    strokeWidth: 3.5,
    autoShape: true,
    borderRadius: 0,
    cableType: "straight",
    brushStyle: "ballpoint",
  };
  private escapeHandler: (() => void) | null = null;
  private readonly adapter: OverlayAdapter;
  private readonly mouseGestureDetector: WindowsMouseGestureDetector;
  private gestureActive = false;
  private gestureType: "pan" | "marquee" | null = null;
  private gestureStartX = 0;
  private gestureStartY = 0;
  private pendingMarquee = false;
  private readonly listeners = new Set<(state: OverlayState) => void>();

  constructor(
    private readonly preloadPath: string,
    private readonly getOverlayTarget: () => WindowTarget,
    private readonly getToolbarTarget: () => WindowTarget,
  ) {
    this.adapter = createOverlayAdapter();
    this.mouseGestureDetector = new WindowsMouseGestureDetector((event) => {
      this.handleMouseGestureEvent(event);
    });
  }

  getState(): OverlayState {
    return this.state;
  }

  getToolState(): OverlayToolState {
    return this.toolState;
  }

  getActiveDisplayId(): number | null {
    return this.activeDisplayId ?? screen.getPrimaryDisplay().id;
  }

  getToolbarDock(): ToolbarDockState {
    return this.toolbarDock;
  }

  hasOpenToolbar(): boolean {
    return Boolean(
      this.toolbarWindow &&
        !this.toolbarWindow.isDestroyed() &&
        this.toolbarWindow.isVisible(),
    );
  }

  setEscapeHandler(handler: () => void): void {
    this.escapeHandler = handler;
  }

  onStateChanged(listener: (state: OverlayState) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private syncEscapeShortcut(state: OverlayState): void {
    const shouldTrapEscape = state === "drawing" || state === "frozen";
    if (shouldTrapEscape && !this.escapeRegistered) {
      this.escapeRegistered = globalShortcut.register("Escape", () => {
        if (this.toolbarPopover !== "none") {
          this.setToolbarPopover("none");
          if (this.toolbarWindow && !this.toolbarWindow.isDestroyed()) {
            this.toolbarWindow.webContents.send(
              IPC_CHANNELS.overlayToggleToolbarPopoverRequested,
              this.toolbarPopover,
            );
          }
          return;
        }
        if (this.escapeHandler) {
          this.escapeHandler();
        } else {
          this.deactivate();
        }
      });
    } else if (!shouldTrapEscape && this.escapeRegistered) {
      globalShortcut.unregister("Escape");
      this.escapeRegistered = false;
    }
  }

  private syncMouseGestureState(next: OverlayState): void {
    if (next === "click-through") {
      this.mouseGestureDetector.start();
    } else if (next === "inactive" || !this.gestureActive) {
      this.mouseGestureDetector.stop();
    }
  }

  private getOverlayLocalPoint(x: number, y: number): { x: number; y: number } {
    const bounds = this.overlayWindow?.getBounds();
    return {
      x: x - (bounds?.x ?? 0),
      y: y - (bounds?.y ?? 0),
    };
  }

  private sendMouseGesture(type: "pan-start" | "pan-move" | "marquee-start" | "marquee-move" | "gesture-end", x: number, y: number): void {
    if (!this.overlayWindow || this.overlayWindow.isDestroyed()) return;
    const point = this.getOverlayLocalPoint(x, y);
    this.overlayWindow.webContents.send(IPC_CHANNELS.overlayMouseGesture, { type, x: point.x, y: point.y });
  }

  private handleMouseGestureEvent(event: WindowsMouseGestureEvent): void {
    if (event.type === "down") {
      this.gestureStartX = event.x;
      this.gestureStartY = event.y;
      this.pendingMarquee = event.double;
      return;
    }

    if (event.type === "up") {
      if (this.gestureActive) {
        this.sendMouseGesture("gesture-end", event.x, event.y);
        this.gestureActive = false;
        this.gestureType = null;
        this.setClickThrough(true);
      }
      this.pendingMarquee = false;
      return;
    }

    if (!this.gestureActive) {
      const distance = Math.hypot(event.x - this.gestureStartX, event.y - this.gestureStartY);
      if (distance < 8) return;
      this.gestureType = this.pendingMarquee ? "marquee" : "pan";
      this.gestureActive = true;
      this.sendMouseGesture(this.gestureType === "marquee" ? "marquee-start" : "pan-start", this.gestureStartX, this.gestureStartY);
      this.setClickThrough(false);
      return;
    }

    this.sendMouseGesture(this.gestureType === "marquee" ? "marquee-move" : "pan-move", event.x, event.y);
  }

  private emitState(next: OverlayState): void {
    this.state = next;
    this.syncEscapeShortcut(next);
    for (const listener of this.listeners) {
      listener(next);
    }
    for (const win of [this.overlayWindow, this.toolbarWindow]) {
      if (win && !win.isDestroyed()) {
        win.webContents.send(IPC_CHANNELS.overlayStateChanged, next);
      }
    }
    this.syncMouseGestureState(next);
  }

  private emitActiveDisplay(displayId: number): void {
    for (const win of [this.overlayWindow, this.toolbarWindow]) {
      if (win && !win.isDestroyed()) {
        win.webContents.send(IPC_CHANNELS.overlayActiveDisplayChanged, displayId);
      }
    }
  }

  private emitToolbarDock(dock: ToolbarDockState): void {
    if (this.toolbarWindow && !this.toolbarWindow.isDestroyed()) {
      this.toolbarWindow.webContents.send(IPC_CHANNELS.overlayToolbarDockChanged, dock);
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

  private getToolbarBaseSize(workArea: Electron.Rectangle): { width: number; height: number } {
    const hasMultiDisplay = screen.getAllDisplays().length > 1;
    const targetLength = hasMultiDisplay ? TOOLBAR_LENGTH_MULTI : TOOLBAR_LENGTH_SINGLE;
    if (this.toolbarDock.orientation === "vertical") {
      return {
        width: TOOLBAR_THICKNESS,
        height: Math.min(targetLength, Math.max(260, workArea.height - 24)),
      };
    }
    return {
      width: Math.min(targetLength, Math.max(260, workArea.width - 24)),
      height: TOOLBAR_THICKNESS,
    };
  }

  private computeDockedBounds(
    workArea: Electron.Rectangle,
    dock: ToolbarDockState,
    centerPoint?: { x: number; y: number },
  ): Electron.Rectangle {
    const size = this.getToolbarBaseSize(workArea);
    if (dock.orientation === "vertical") {
      const x =
        dock.edge === "left"
          ? workArea.x + TOOLBAR_EDGE_MARGIN
          : workArea.x + workArea.width - size.width - TOOLBAR_EDGE_MARGIN;
      const desiredCenterY = centerPoint ? centerPoint.y : workArea.y + workArea.height / 2;
      const y = Math.max(
        workArea.y + TOOLBAR_EDGE_MARGIN,
        Math.min(
          Math.round(desiredCenterY - size.height / 2),
          workArea.y + workArea.height - size.height - TOOLBAR_EDGE_MARGIN,
        ),
      );
      return { x: Math.round(x), y, width: size.width, height: size.height };
    }

    const y =
      dock.edge === "top"
        ? workArea.y + TOOLBAR_EDGE_MARGIN
        : workArea.y + workArea.height - size.height - TOOLBAR_EDGE_MARGIN;
    const desiredCenterX = centerPoint ? centerPoint.x : workArea.x + workArea.width / 2;
    const x = Math.max(
      workArea.x + TOOLBAR_EDGE_MARGIN,
      Math.min(
        Math.round(desiredCenterX - size.width / 2),
        workArea.x + workArea.width - size.width - TOOLBAR_EDGE_MARGIN,
      ),
    );
    return { x, y: Math.round(y), width: size.width, height: size.height };
  }

  private setToolbarBoundsInternal(win: BrowserWindow, bounds: Electron.Rectangle): void {
    this.isResizingToolbarInternally = true;
    win.setBounds(bounds);
    setTimeout(() => {
      this.isResizingToolbarInternally = false;
    }, 60);
  }

  private keepToolbarAboveOverlay(): void {
    if (this.toolbarWindow && !this.toolbarWindow.isDestroyed() && this.toolbarWindow.isVisible()) {
      this.adapter.raiseToolbar(this.toolbarWindow);
    }
  }

  private handleToolbarDragged(): void {
    const win = this.toolbarWindow;
    if (!win || win.isDestroyed() || !win.isVisible() || this.isResizingToolbarInternally) {
      return;
    }

    // If a popover was open when dragged, collapse back to base bounds first
    if (this.toolbarPopover !== "none") {
      this.toolbarPopover = "none";
    }

    const bounds = win.getBounds();
    const display = screen.getDisplayMatching(bounds);
    const nextDock = resolveToolbarDockState(
      bounds,
      display.workArea,
      this.toolbarDock.orientation,
      this.toolbarDock.edge,
    );

    const orientationChanged = nextDock.orientation !== this.toolbarDock.orientation;
    const edgeChanged = nextDock.edge !== this.toolbarDock.edge;

    if (orientationChanged) {
      const center = {
        x: bounds.x + bounds.width / 2,
        y: bounds.y + bounds.height / 2,
      };
      this.toolbarDock = nextDock;
      const pivoted = this.computeDockedBounds(display.workArea, nextDock, center);
      this.toolbarBaseBounds = pivoted;
      this.setToolbarBoundsInternal(win, pivoted);
      this.emitToolbarDock(nextDock);
      return;
    }

    this.toolbarBaseBounds = bounds;
    if (edgeChanged) {
      this.toolbarDock = nextDock;
      this.emitToolbarDock(nextDock);
    }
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

    this.adapter.configureOverlayWindow(win);

    // Every time the user clicks/focuses the overlay to draw, immediately re-raise
    // the floating toolbar above it so Windows can never bury the controls.
    win.on("focus", () => {
      this.keepToolbarAboveOverlay();
    });

    const target = this.getOverlayTarget();
    if (target.devUrl) {
      void win.loadURL(target.devUrl);
    } else {
      void win.loadFile(path.resolve(target.filePath));
    }

    win.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
    win.on("closed", () => {
      this.overlayWindow = null;
      if (this.toolbarWindow && !this.toolbarWindow.isDestroyed()) {
        this.toolbarWindow.hide();
      }
      if (this.state !== "inactive") {
        this.emitState("inactive");
      }
    });

    this.overlayWindow = win;
    return win;
  }

  private ensureToolbarWindow(
    overlayWin: BrowserWindow,
    displayId?: number,
    reposition = false,
  ): BrowserWindow {
    const targetDisplay = this.resolveTargetDisplay(displayId);
    const { workArea } = targetDisplay;

    if (this.toolbarWindow && !this.toolbarWindow.isDestroyed()) {
      if (reposition || !this.toolbarBaseBounds) {
        this.toolbarPopover = "none";
        const bounds = this.computeDockedBounds(workArea, this.toolbarDock);
        this.toolbarBaseBounds = bounds;
        this.setToolbarBoundsInternal(this.toolbarWindow, bounds);
      }
      this.adapter.configureToolbarWindow(this.toolbarWindow);
      return this.toolbarWindow;
    }

    const bounds = this.computeDockedBounds(workArea, this.toolbarDock);
    this.toolbarBaseBounds = bounds;

    const win = new BrowserWindow({
      ...bounds,
      // Owned by overlayWin so the OS window manager guarantees it stays strictly above the canvas
      parent: overlayWin,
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

    this.adapter.configureToolbarWindow(win);

    // Detect drag completion across single or multiple displays to auto-switch orientation
    win.on("move", () => {
      if (this.isResizingToolbarInternally) return;
      if (this.dragSettleTimer) clearTimeout(this.dragSettleTimer);
      this.dragSettleTimer = setTimeout(() => {
        this.dragSettleTimer = null;
        this.handleToolbarDragged();
      }, 450);
    });
    win.on("moved", () => {
      if (this.dragSettleTimer) {
        clearTimeout(this.dragSettleTimer);
        this.dragSettleTimer = null;
      }
      this.handleToolbarDragged();
    });

    const target = this.getToolbarTarget();
    if (target.devUrl) {
      void win.loadURL(target.devUrl);
    } else {
      void win.loadFile(path.resolve(target.filePath));
    }

    win.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
    win.on("closed", () => {
      if (this.dragSettleTimer) {
        clearTimeout(this.dragSettleTimer);
        this.dragSettleTimer = null;
      }
      this.toolbarWindow = null;
    });

    this.toolbarWindow = win;
    return win;
  }

  private applyEvent(event: OverlayEvent, displayId?: number): OverlayState {
    const next = transitionOverlayState(this.state, event);

    if (next === "inactive") {
      this.toolbarPopover = "none";
      if (this.toolbarWindow && !this.toolbarWindow.isDestroyed()) {
        this.toolbarWindow.hide();
      }
      if (this.overlayWindow && !this.overlayWindow.isDestroyed()) {
        // Always restore ignore-mouse-events=true before hiding so nothing ever blocks clicks
        this.adapter.setClickThrough(this.overlayWindow, true);
        this.overlayWindow.hide();
      }
      this.emitState(next);
      return next;
    }

    const displayChanged = displayId !== undefined && displayId !== this.activeDisplayId;
    const overlay = this.ensureOverlayWindow(displayId);
    const toolbar = this.ensureToolbarWindow(overlay, displayId, displayChanged || event === "ACTIVATE");

    this.adapter.configureOverlayWindow(overlay);
    this.adapter.setClickThrough(overlay, next === "click-through");

    if (!overlay.isVisible()) {
      overlay.showInactive();
    }
    if (!toolbar.isVisible()) {
      toolbar.show();
    }

    // Re-assert toolbar strictly above overlay after any visibility/state change
    this.adapter.raiseToolbar(toolbar);
    if (this.activeDisplayId !== undefined) {
      this.emitActiveDisplay(this.activeDisplayId);
    }
    this.emitToolbarDock(this.toolbarDock);
    this.emitState(next);
    return next;
  }

  activate(displayId?: number): OverlayState {
    return this.applyEvent("ACTIVATE", displayId);
  }

  activateClickThrough(displayId?: number): OverlayState {
    this.applyEvent("ACTIVATE", displayId);
    return this.applyEvent("ENTER_CLICK_THROUGH", displayId);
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

  setDisplay(displayId: number): OverlayState {
    const targetDisplay = this.resolveTargetDisplay(displayId);
    if (this.state === "inactive") {
      this.emitActiveDisplay(targetDisplay.id);
      return this.state;
    }

    const overlay = this.ensureOverlayWindow(targetDisplay.id);
    const toolbar = this.ensureToolbarWindow(overlay, targetDisplay.id, true);

    this.adapter.configureOverlayWindow(overlay);
    this.adapter.setClickThrough(overlay, this.state === "click-through");
    this.adapter.raiseToolbar(toolbar);
    this.emitActiveDisplay(targetDisplay.id);
    this.emitToolbarDock(this.toolbarDock);
    return this.state;
  }

  setToolbarPopover(popover: ToolbarPopover, size?: ToolbarPopoverSize): void {
    const win = this.toolbarWindow;
    if (!win || win.isDestroyed()) return;

    const base = this.toolbarBaseBounds ?? win.getBounds();
    this.toolbarPopover = popover;

    if (popover === "none") {
      this.setToolbarBoundsInternal(win, base);
      return;
    }

    const display = screen.getDisplayMatching(base);
    const displayCount = Math.max(2, screen.getAllDisplays().length);
    // Conservative fallbacks are used until the renderer reports the actual
    // measured popover size, so content is never clipped at the window edge.
    const fallbackHeight =
      popover === "color"
        ? 216
        : popover === "select"
          ? 142
          : popover === "draw"
            ? 248
            : popover === "shapes"
              ? 152
              : popover === "cable"
                ? 258
                : popover === "objects"
                  ? 288
                  : popover === "actions"
                    ? 210
                    : Math.min(220, displayCount * 34 + 24);
    const fallbackWidth =
      popover === "color"
        ? 212
        : popover === "select"
          ? 188
          : popover === "draw"
            ? 228
            : popover === "shapes"
              ? 180
              : popover === "cable"
                ? 216
                : popover === "objects"
                  ? 280
                  : popover === "actions"
                    ? 178
                    : 186;
    const popoverHeight =
      size && size.height > 0 ? Math.ceil(size.height) : fallbackHeight;
    const popoverWidth = size && size.width > 0 ? Math.ceil(size.width) : fallbackWidth;

    const next: Electron.Rectangle = { ...base };
    if (this.toolbarDock.orientation === "horizontal") {
      next.height = base.height + popoverHeight;
      if (this.toolbarDock.edge === "bottom") {
        next.y = Math.max(display.workArea.y + 4, base.y - popoverHeight);
      }
      const requiredWidth = popoverWidth + 4;
      if (requiredWidth > base.width) {
        next.width = requiredWidth;
        const centerX = base.x + base.width / 2;
        next.x = Math.round(
          Math.max(
            display.workArea.x + 4,
            Math.min(
              centerX - requiredWidth / 2,
              display.workArea.x + display.workArea.width - requiredWidth - 4,
            ),
          ),
        );
      }
    } else {
      next.width = base.width + popoverWidth;
      if (this.toolbarDock.edge === "right") {
        next.x = Math.max(display.workArea.x + 4, base.x - popoverWidth);
      }
      const requiredHeight = popoverHeight + 4;
      if (requiredHeight > base.height) {
        next.height = requiredHeight;
        const centerY = base.y + base.height / 2;
        next.y = Math.round(
          Math.max(
            display.workArea.y + 4,
            Math.min(
              centerY - requiredHeight / 2,
              display.workArea.y + display.workArea.height - requiredHeight - 4,
            ),
          ),
        );
      }
    }

    this.setToolbarBoundsInternal(win, next);
    this.adapter.raiseToolbar(win);
  }

  setToolState(next: OverlayToolState, senderWebContentsId?: number): OverlayToolState {
    this.toolState = next;
    for (const win of [this.overlayWindow, this.toolbarWindow]) {
      if (win && !win.isDestroyed() && win.webContents.id !== senderWebContentsId) {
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

  sendPlaceObject(object: OverlayPlaceObjectPayload): void {
    if (this.overlayWindow && !this.overlayWindow.isDestroyed()) {
      this.overlayWindow.webContents.send(IPC_CHANNELS.overlayPlaceObjectRequested, object);
    }
  }

  toggleToolbarPopover(popover: Exclude<ToolbarPopover, "none">): void {
    if (!this.toolbarWindow || this.toolbarWindow.isDestroyed()) return;
    this.adapter.raiseToolbar(this.toolbarWindow);
    this.toolbarWindow.webContents.send(
      IPC_CHANNELS.overlayToggleToolbarPopoverRequested,
      popover,
    );
  }

  triggerUploadImage(): void {
    if (!this.toolbarWindow || this.toolbarWindow.isDestroyed()) return;
    this.adapter.raiseToolbar(this.toolbarWindow);
    this.toolbarWindow.webContents.send(IPC_CHANNELS.overlayUploadImageRequested);
  }

  getToolbarPopover(): ToolbarPopover {
    return this.toolbarPopover;
  }

  clear(): void {
    if (this.overlayWindow && !this.overlayWindow.isDestroyed()) {
      this.overlayWindow.webContents.send(IPC_CHANNELS.overlayClearRequested);
    }
  }

  destroy(): void {
    if (this.dragSettleTimer) {
      clearTimeout(this.dragSettleTimer);
      this.dragSettleTimer = null;
    }
    this.syncEscapeShortcut("inactive");
    if (this.toolbarWindow && !this.toolbarWindow.isDestroyed()) {
      this.toolbarWindow.destroy();
    }
    if (this.overlayWindow && !this.overlayWindow.isDestroyed()) {
      this.overlayWindow.destroy();
    }
    this.toolbarWindow = null;
    this.overlayWindow = null;
    this.toolbarBaseBounds = null;
    this.state = "inactive";
  }
}
