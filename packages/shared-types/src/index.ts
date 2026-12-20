import { z } from "zod";

export const MAX_IPC_PAYLOAD_BYTES = 25 * 1024 * 1024; // 25 MiB cap for local project/image payloads

export const ThemeModeSchema = z.enum(["dark", "light"]);
export type ThemeMode = z.infer<typeof ThemeModeSchema>;

export const OVERLAY_STATES = ["inactive", "drawing", "click-through", "frozen"] as const;
export const OverlayStateSchema = z.enum(OVERLAY_STATES);
export type OverlayState = z.infer<typeof OverlayStateSchema>;

export const OVERLAY_EVENTS = [
  "ACTIVATE",
  "DEACTIVATE",
  "ENTER_CLICK_THROUGH",
  "ENTER_DRAWING",
  "FREEZE",
  "UNFREEZE",
] as const;
export const OverlayEventSchema = z.enum(OVERLAY_EVENTS);
export type OverlayEvent = z.infer<typeof OverlayEventSchema>;

export const OVERLAY_TRANSITIONS: Record<OverlayState, Partial<Record<OverlayEvent, OverlayState>>> = {
  inactive: {
    ACTIVATE: "drawing",
    ENTER_DRAWING: "drawing",
    FREEZE: "frozen",
  },
  drawing: {
    DEACTIVATE: "inactive",
    ENTER_CLICK_THROUGH: "click-through",
    FREEZE: "frozen",
  },
  "click-through": {
    DEACTIVATE: "inactive",
    ENTER_DRAWING: "drawing",
    FREEZE: "frozen",
  },
  frozen: {
    DEACTIVATE: "inactive",
    UNFREEZE: "drawing",
    ENTER_DRAWING: "drawing",
    ENTER_CLICK_THROUGH: "click-through",
  },
};

export function transitionOverlayState(current: OverlayState, event: OverlayEvent): OverlayState {
  return OVERLAY_TRANSITIONS[current][event] ?? current;
}

export const DisplayInfoSchema = z.object({
  id: z.number(),
  label: z.string(),
  bounds: z.object({
    x: z.number(),
    y: z.number(),
    width: z.number(),
    height: z.number(),
  }),
  workArea: z.object({
    x: z.number(),
    y: z.number(),
    width: z.number(),
    height: z.number(),
  }),
  scaleFactor: z.number().positive(),
  primary: z.boolean(),
});
export type DisplayInfo = z.infer<typeof DisplayInfoSchema>;

export const AppInfoSchema = z.object({
  name: z.string(),
  version: z.string(),
  platform: z.enum(["win32", "darwin", "linux"]),
  arch: z.string(),
  electronVersion: z.string(),
  isPackaged: z.boolean(),
});
export type AppInfo = z.infer<typeof AppInfoSchema>;

export const NetworkInterfaceSchema = z.object({
  name: z.string(),
  ipAddress: z.string().optional(),
  vlan: z.number().int().min(1).max(4094).optional(),
  description: z.string().optional(),
});

export const NetworkDeviceMetadataSchema = z.object({
  vendor: z.string().optional(),
  model: z.string().optional(),
  hostname: z.string().optional(),
  deviceType: z.string(),
  interfaces: z.array(NetworkInterfaceSchema).optional(),
});
export type NetworkDeviceMetadata = z.infer<typeof NetworkDeviceMetadataSchema>;

export const DrawingObjectTypeSchema = z.enum([
  "freehand",
  "rectangle",
  "ellipse",
  "line",
  "arrow",
  "text",
  "image",
  "network-device",
]);

export const DrawingObjectSchema = z.object({
  id: z.string().min(1),
  type: DrawingObjectTypeSchema,
  position: z.object({
    x: z.number(),
    y: z.number(),
  }),
  rotation: z.number(),
  style: z.object({
    stroke: z.string(),
    fill: z.string().optional(),
    strokeWidth: z.number().positive(),
    opacity: z.number().min(0).max(1),
  }),
  layerId: z.string().min(1),
  metadata: z.record(z.unknown()).optional(),
});
export type DrawingObject = z.infer<typeof DrawingObjectSchema>;

export const ProjectPageSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  orderIndex: z.number().int().min(0),
  engine: z.enum(["excalidraw", "canvas"]).default("excalidraw"),
  scene: z.record(z.unknown()),
});
export type ProjectPage = z.infer<typeof ProjectPageSchema>;

export const ProjectManifestSchema = z.object({
  schemaVersion: z.literal(1),
  appVersion: z.string(),
  id: z.string().min(1),
  name: z.string().min(1).max(120),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type ProjectManifest = z.infer<typeof ProjectManifestSchema>;

export const ProjectDocumentSchema = z.object({
  manifest: ProjectManifestSchema,
  pages: z.array(ProjectPageSchema).min(1),
});
export type ProjectDocument = z.infer<typeof ProjectDocumentSchema>;

export const ProjectSummarySchema = z.object({
  id: z.string(),
  name: z.string(),
  filePath: z.string(),
  updatedAt: z.string(),
  pageCount: z.number().int().min(1),
});
export type ProjectSummary = z.infer<typeof ProjectSummarySchema>;

export const SaveProjectRequestSchema = z.object({
  filePath: z.string().optional(),
  document: ProjectDocumentSchema,
});
export type SaveProjectRequest = z.infer<typeof SaveProjectRequestSchema>;

export const SaveProjectResultSchema = z.object({
  canceled: z.boolean(),
  filePath: z.string().nullable(),
});
export type SaveProjectResult = z.infer<typeof SaveProjectResultSchema>;

export const OpenProjectResultSchema = z.object({
  canceled: z.boolean(),
  filePath: z.string().nullable(),
  document: ProjectDocumentSchema.nullable(),
});
export type OpenProjectResult = z.infer<typeof OpenProjectResultSchema>;

export const RecoverySnapshotSummarySchema = z.object({
  projectId: z.string().min(1),
  projectName: z.string().min(1),
  originalPath: z.string().nullable(),
  savedAt: z.string(),
  pageCount: z.number().int().min(1),
});
export type RecoverySnapshotSummary = z.infer<typeof RecoverySnapshotSummarySchema>;

export const SaveAutosaveRequestSchema = z.object({
  originalPath: z.string().nullable().optional(),
  document: ProjectDocumentSchema,
});
export type SaveAutosaveRequest = z.infer<typeof SaveAutosaveRequestSchema>;

export const OverlayToolSchema = z.enum([
  "select",
  "marquee",
  "circle-select",
  "pan",
  "pen",
  "highlighter",
  "eyedropper",
  "line",
  "arrow",
  "cable",
  "rect",
  "round-rect",
  "ellipse",
  "diamond",
  "text",
  "sticky",
  "eraser",
]);
export type OverlayTool = z.infer<typeof OverlayToolSchema>;

export const OverlayToolStateSchema = z.object({
  tool: OverlayToolSchema,
  color: z.string().min(4).max(32),
  fill: z.string().min(4).max(32).optional(),
  strokeWidth: z.number().min(1).max(32),
  autoShape: z.boolean().optional(),
  borderRadius: z.number().min(0).max(64).optional(),
  cableType: z.string().min(1).max(32).optional(),
  brushStyle: z.string().min(1).max(32).optional(),
});
export type OverlayToolState = z.infer<typeof OverlayToolStateSchema>;

export const OverlayActionSchema = z.enum([
  "undo",
  "redo",
  "clear",
  "zoom-in",
  "zoom-out",
  "zoom-reset",
  "delete-selected",
]);
export type OverlayAction = z.infer<typeof OverlayActionSchema>;

export const ToolbarOrientationSchema = z.enum(["horizontal", "vertical"]);
export type ToolbarOrientation = z.infer<typeof ToolbarOrientationSchema>;

export const ToolbarDockEdgeSchema = z.enum(["top", "bottom", "left", "right"]);
export type ToolbarDockEdge = z.infer<typeof ToolbarDockEdgeSchema>;

export const ToolbarPopoverSchema = z.enum([
  "none",
  "select",
  "draw",
  "shapes",
  "cable",
  "objects",
  "color",
  "actions",
  "displays",
]);
export type ToolbarPopover = z.infer<typeof ToolbarPopoverSchema>;

export const ToolbarPopoverSizeSchema = z.object({
  width: z.number().finite().min(0).max(640),
  height: z.number().finite().min(0).max(640),
});
export type ToolbarPopoverSize = z.infer<typeof ToolbarPopoverSizeSchema>;

export function resolveToolbarDockState(
  bounds: { x: number; y: number; width: number; height: number },
  workArea: { x: number; y: number; width: number; height: number },
  currentOrientation: ToolbarOrientation,
  currentEdge: ToolbarDockEdge,
  edgeThreshold = 84,
): { orientation: ToolbarOrientation; edge: ToolbarDockEdge } {
  // Measure distance from the bar's OUTER edges to the display workArea edges
  // (using center fails when a wide horizontal bar touches the left/right edge).
  const distLeft = Math.max(0, bounds.x - workArea.x);
  const distRight = Math.max(0, workArea.x + workArea.width - (bounds.x + bounds.width));
  const distTop = Math.max(0, bounds.y - workArea.y);
  const distBottom = Math.max(0, workArea.y + workArea.height - (bounds.y + bounds.height));

  const minHoriz = Math.min(distLeft, distRight);
  const minVert = Math.min(distTop, distBottom);

  if (minHoriz <= edgeThreshold && minHoriz < minVert) {
    return {
      orientation: "vertical",
      edge: distLeft <= distRight ? "left" : "right",
    };
  }

  if (minVert <= edgeThreshold && minVert <= minHoriz) {
    return {
      orientation: "horizontal",
      edge: distTop <= distBottom ? "top" : "bottom",
    };
  }

  // Floating in the middle: keep current orientation, update nearest edge for popover direction
  const cx = bounds.x + bounds.width / 2;
  const cy = bounds.y + bounds.height / 2;
  return {
    orientation: currentOrientation,
    edge:
      currentOrientation === "vertical"
        ? cx - workArea.x <= workArea.width / 2
          ? "left"
          : "right"
        : cy - workArea.y <= workArea.height / 2
          ? "top"
          : "bottom",
  };
}

export const RegionRectSchema = z.object({
  x: z.number(),
  y: z.number(),
  width: z.number().positive(),
  height: z.number().positive(),
});
export type RegionRect = z.infer<typeof RegionRectSchema>;

export const SaveScreenshotResultSchema = z.object({
  canceled: z.boolean(),
  filePath: z.string().nullable(),
});
export type SaveScreenshotResult = z.infer<typeof SaveScreenshotResultSchema>;

export const CaptureSourceInfoSchema = z.object({
  id: z.string(),
  name: z.string(),
  kind: z.enum(["screen", "window"]),
});
export type CaptureSourceInfo = z.infer<typeof CaptureSourceInfoSchema>;

export const RecordingRecordSchema = z.object({
  id: z.string(),
  filePath: z.string(),
  durationSeconds: z.number().min(0),
  sizeBytes: z.number().min(0),
  createdAt: z.string(),
});
export type RecordingRecord = z.infer<typeof RecordingRecordSchema>;

export const IPC_CHANNELS = {
  overlayActivate: "overlay:activate",
  overlayDeactivate: "overlay:deactivate",
  overlaySetClickThrough: "overlay:set-click-through",
  overlaySetFrozen: "overlay:set-frozen",
  overlaySetDisplay: "overlay:set-display",
  overlayGetActiveDisplayId: "overlay:get-active-display-id",
  overlayActiveDisplayChanged: "overlay:active-display-changed",
  overlayGetToolbarDock: "overlay:get-toolbar-dock",
  overlayToolbarDockChanged: "overlay:toolbar-dock-changed",
  overlaySetToolbarPopover: "overlay:set-toolbar-popover",
  overlayToggleToolbarPopover: "overlay:toggle-toolbar-popover",
  overlayToggleToolbarPopoverRequested: "overlay:toggle-toolbar-popover-requested",
  overlayTriggerUploadImage: "overlay:trigger-upload-image",
  overlayUploadImageRequested: "overlay:upload-image-requested",
  overlayOpenWhiteboard: "overlay:open-whiteboard",
  overlayNavigateWhiteboard: "overlay:navigate-whiteboard",
  overlayOpenDashboard: "overlay:open-dashboard",
  overlayNavigateDashboard: "overlay:navigate-dashboard",
  overlayPlaceObject: "overlay:place-object",
  overlayPlaceObjectRequested: "overlay:place-object-requested",
  overlayClear: "overlay:clear",
  overlayAction: "overlay:action",
  overlayActionRequested: "overlay:action-requested",
  overlaySetToolState: "overlay:set-tool-state",
  overlayGetToolState: "overlay:get-tool-state",
  overlayToolStateChanged: "overlay:tool-state-changed",
  overlayGetState: "overlay:get-state",
  overlayStateChanged: "overlay:state-changed",
  overlayClearRequested: "overlay:clear-requested",
  overlayMouseGesture: "overlay:mouse-gesture",
  screenshotCaptureScreen: "screenshot:capture-screen",
  screenshotSaveScreen: "screenshot:save-screen",
  screenshotSaveRegion: "screenshot:save-region",
  projectOpen: "project:open",
  projectSave: "project:save",
  projectGetRecent: "project:get-recent",
  projectPickPdf: "project:pick-pdf",
  projectSaveAutosave: "project:save-autosave",
  projectListRecoverable: "project:list-recoverable",
  projectRestoreRecovery: "project:restore-recovery",
  projectDiscardRecovery: "project:discard-recovery",
  pdfReadBytes: "pdf:read-bytes",
  pdfSaveAnnotated: "pdf:save-annotated",
  recordingListSources: "recording:list-sources",
  recordingStart: "recording:start",
  recordingAppendChunk: "recording:append-chunk",
  recordingStop: "recording:stop",
  recordingList: "recording:list",
  recordingDelete: "recording:delete",
  recordingReveal: "recording:reveal",
  systemGetDisplays: "system:get-displays",
  systemGetAppInfo: "system:get-app-info",
  systemCheckFfmpeg: "system:check-ffmpeg",
  themeSet: "theme:set",
} as const;

export const OverlayPlaceObjectSchema = z.object({
  name: z.string().min(1).max(120),
  dataUrl: z.string().min(1).max(MAX_IPC_PAYLOAD_BYTES),
  width: z.number().positive().max(2048).optional(),
  height: z.number().positive().max(2048).optional(),
});
export type OverlayPlaceObjectPayload = z.infer<typeof OverlayPlaceObjectSchema>;

export interface OverlayMouseGesturePayload {
  type: "pan-start" | "pan-move" | "marquee-start" | "marquee-move" | "gesture-end";
  x: number;
  y: number;
}

export interface ToolbarDockState {
  orientation: ToolbarOrientation;
  edge: ToolbarDockEdge;
}

export interface DesktopAPI {
  overlay: {
    activate(displayId?: number): Promise<OverlayState>;
    deactivate(): Promise<OverlayState>;
    setClickThrough(enabled: boolean): Promise<OverlayState>;
    setFrozen(enabled: boolean): Promise<OverlayState>;
    setDisplay(displayId: number): Promise<OverlayState>;
    getActiveDisplayId(): Promise<number | null>;
    getToolbarDock(): Promise<ToolbarDockState>;
    setToolbarPopover(popover: ToolbarPopover, size?: ToolbarPopoverSize): Promise<void>;
    toggleToolbarPopover(popover: Exclude<ToolbarPopover, "none">): Promise<void>;
    onToggleToolbarPopoverRequested(
      callback: (popover: ToolbarPopover) => void,
    ): () => void;
    triggerUploadImage(): Promise<void>;
    onUploadImageRequested(callback: () => void): () => void;
    openWhiteboard(): Promise<void>;
    onNavigateWhiteboard(callback: () => void): () => void;
    openDashboard(): Promise<void>;
    onNavigateDashboard(callback: () => void): () => void;
    placeObject(object: OverlayPlaceObjectPayload): Promise<void>;
    onPlaceObjectRequested(callback: (object: OverlayPlaceObjectPayload) => void): () => void;
    clear(): Promise<void>;
    sendAction(action: OverlayAction): Promise<void>;
    setToolState(state: OverlayToolState): Promise<OverlayToolState>;
    getToolState(): Promise<OverlayToolState>;
    getState(): Promise<OverlayState>;
    onStateChanged(callback: (state: OverlayState) => void): () => void;
    onActiveDisplayChanged(callback: (displayId: number) => void): () => void;
    onToolbarDockChanged(callback: (dock: ToolbarDockState) => void): () => void;
    onClearRequested(callback: () => void): () => void;
    onActionRequested(callback: (action: OverlayAction) => void): () => void;
    onToolStateChanged(callback: (state: OverlayToolState) => void): () => void;
    onMouseGesture(callback: (payload: OverlayMouseGesturePayload) => void): () => void;
  };
  screenshot: {
    captureScreen(displayId?: number): Promise<string | null>;
    saveScreen(displayId?: number): Promise<SaveScreenshotResult>;
    saveRegion(region: RegionRect, displayId?: number): Promise<SaveScreenshotResult>;
  };
  project: {
    open(filePath?: string): Promise<OpenProjectResult>;
    save(request: SaveProjectRequest): Promise<SaveProjectResult>;
    getRecent(): Promise<ProjectSummary[]>;
    pickPdf(): Promise<string | null>;
    saveAutosave(request: SaveAutosaveRequest): Promise<void>;
    listRecoverable(): Promise<RecoverySnapshotSummary[]>;
    restoreRecovery(projectId: string): Promise<OpenProjectResult>;
    discardRecovery(projectId: string): Promise<void>;
  };
  pdf: {
    readBytes(filePath: string): Promise<Uint8Array>;
    saveAnnotated(defaultName: string, bytes: Uint8Array): Promise<SaveScreenshotResult>;
  };
  recording: {
    listSources(): Promise<CaptureSourceInfo[]>;
    start(): Promise<{ id: string; filePath: string }>;
    appendChunk(id: string, chunk: Uint8Array): Promise<void>;
    stop(id: string, durationSeconds: number): Promise<RecordingRecord>;
    list(): Promise<RecordingRecord[]>;
    delete(id: string): Promise<void>;
    reveal(filePath: string): Promise<void>;
  };
  system: {
    getDisplays(): Promise<DisplayInfo[]>;
    getAppInfo(): Promise<AppInfo>;
    checkFfmpeg(): Promise<boolean>;
  };
  theme: {
    set(mode: ThemeMode): Promise<void>;
  };
}
