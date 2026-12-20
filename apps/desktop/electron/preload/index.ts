import { contextBridge, ipcRenderer } from "electron";
import {
  IPC_CHANNELS,
  type DesktopAPI,
  type OverlayAction,
  type OverlayPlaceObjectPayload,
  type OverlayMouseGesturePayload,
  type OverlayState,
  type OverlayToolState,
  type ToolbarDockState,
  type ToolbarPopover,
} from "@project-canvas/shared-types";

const desktopAPI: DesktopAPI = {
  overlay: {
    activate: (displayId) => ipcRenderer.invoke(IPC_CHANNELS.overlayActivate, displayId),
    deactivate: () => ipcRenderer.invoke(IPC_CHANNELS.overlayDeactivate),
    setClickThrough: (enabled) => ipcRenderer.invoke(IPC_CHANNELS.overlaySetClickThrough, enabled),
    setFrozen: (enabled) => ipcRenderer.invoke(IPC_CHANNELS.overlaySetFrozen, enabled),
    setDisplay: (displayId) => ipcRenderer.invoke(IPC_CHANNELS.overlaySetDisplay, displayId),
    getActiveDisplayId: () => ipcRenderer.invoke(IPC_CHANNELS.overlayGetActiveDisplayId),
    getToolbarDock: () => ipcRenderer.invoke(IPC_CHANNELS.overlayGetToolbarDock),
    setToolbarPopover: (popover, size) =>
      ipcRenderer.invoke(IPC_CHANNELS.overlaySetToolbarPopover, popover, size),
    toggleToolbarPopover: (popover) =>
      ipcRenderer.invoke(IPC_CHANNELS.overlayToggleToolbarPopover, popover),
    onToggleToolbarPopoverRequested: (callback) => {
      const handler = (
        _event: Electron.IpcRendererEvent,
        popover: ToolbarPopover,
      ) => {
        callback(popover);
      };
      ipcRenderer.on(IPC_CHANNELS.overlayToggleToolbarPopoverRequested, handler);
      return () => {
        ipcRenderer.removeListener(
          IPC_CHANNELS.overlayToggleToolbarPopoverRequested,
          handler,
        );
      };
    },
    triggerUploadImage: () =>
      ipcRenderer.invoke(IPC_CHANNELS.overlayTriggerUploadImage),
    onUploadImageRequested: (callback) => {
      const handler = () => {
        callback();
      };
      ipcRenderer.on(IPC_CHANNELS.overlayUploadImageRequested, handler);
      return () => {
        ipcRenderer.removeListener(IPC_CHANNELS.overlayUploadImageRequested, handler);
      };
    },
    openWhiteboard: () => ipcRenderer.invoke(IPC_CHANNELS.overlayOpenWhiteboard),
    onNavigateWhiteboard: (callback) => {
      const handler = () => {
        callback();
      };
      ipcRenderer.on(IPC_CHANNELS.overlayNavigateWhiteboard, handler);
      return () => {
        ipcRenderer.removeListener(IPC_CHANNELS.overlayNavigateWhiteboard, handler);
      };
    },
    openDashboard: () => ipcRenderer.invoke(IPC_CHANNELS.overlayOpenDashboard),
    onNavigateDashboard: (callback) => {
      const handler = () => {
        callback();
      };
      ipcRenderer.on(IPC_CHANNELS.overlayNavigateDashboard, handler);
      return () => {
        ipcRenderer.removeListener(IPC_CHANNELS.overlayNavigateDashboard, handler);
      };
    },
    placeObject: (object) => ipcRenderer.invoke(IPC_CHANNELS.overlayPlaceObject, object),
    onPlaceObjectRequested: (callback) => {
      const handler = (
        _event: Electron.IpcRendererEvent,
        object: OverlayPlaceObjectPayload,
      ) => {
        callback(object);
      };
      ipcRenderer.on(IPC_CHANNELS.overlayPlaceObjectRequested, handler);
      return () => {
        ipcRenderer.removeListener(IPC_CHANNELS.overlayPlaceObjectRequested, handler);
      };
    },
    clear: () => ipcRenderer.invoke(IPC_CHANNELS.overlayClear),
    sendAction: (action) => ipcRenderer.invoke(IPC_CHANNELS.overlayAction, action),
    setToolState: (state) => ipcRenderer.invoke(IPC_CHANNELS.overlaySetToolState, state),
    getToolState: () => ipcRenderer.invoke(IPC_CHANNELS.overlayGetToolState),
    getState: () => ipcRenderer.invoke(IPC_CHANNELS.overlayGetState),
    onStateChanged: (callback) => {
      const handler = (_event: Electron.IpcRendererEvent, state: OverlayState) => {
        callback(state);
      };
      ipcRenderer.on(IPC_CHANNELS.overlayStateChanged, handler);
      return () => {
        ipcRenderer.removeListener(IPC_CHANNELS.overlayStateChanged, handler);
      };
    },
    onActiveDisplayChanged: (callback) => {
      const handler = (_event: Electron.IpcRendererEvent, displayId: number) => {
        callback(displayId);
      };
      ipcRenderer.on(IPC_CHANNELS.overlayActiveDisplayChanged, handler);
      return () => {
        ipcRenderer.removeListener(IPC_CHANNELS.overlayActiveDisplayChanged, handler);
      };
    },
    onToolbarDockChanged: (callback) => {
      const handler = (_event: Electron.IpcRendererEvent, dock: ToolbarDockState) => {
        callback(dock);
      };
      ipcRenderer.on(IPC_CHANNELS.overlayToolbarDockChanged, handler);
      return () => {
        ipcRenderer.removeListener(IPC_CHANNELS.overlayToolbarDockChanged, handler);
      };
    },
    onClearRequested: (callback) => {
      const handler = () => {
        callback();
      };
      ipcRenderer.on(IPC_CHANNELS.overlayClearRequested, handler);
      return () => {
        ipcRenderer.removeListener(IPC_CHANNELS.overlayClearRequested, handler);
      };
    },
    onActionRequested: (callback) => {
      const handler = (_event: Electron.IpcRendererEvent, action: OverlayAction) => {
        callback(action);
      };
      ipcRenderer.on(IPC_CHANNELS.overlayActionRequested, handler);
      return () => {
        ipcRenderer.removeListener(IPC_CHANNELS.overlayActionRequested, handler);
      };
    },
    onMouseGesture: (callback) => {
      const handler = (
        _event: Electron.IpcRendererEvent,
        payload: OverlayMouseGesturePayload,
      ) => callback(payload);
      ipcRenderer.on(IPC_CHANNELS.overlayMouseGesture, handler);
      return () => {
        ipcRenderer.removeListener(IPC_CHANNELS.overlayMouseGesture, handler);
      };
    },
    onToolStateChanged: (callback) => {
      const handler = (_event: Electron.IpcRendererEvent, state: OverlayToolState) => {
        callback(state);
      };
      ipcRenderer.on(IPC_CHANNELS.overlayToolStateChanged, handler);
      return () => {
        ipcRenderer.removeListener(IPC_CHANNELS.overlayToolStateChanged, handler);
      };
    },
  },
  screenshot: {
    captureScreen: (displayId) =>
      ipcRenderer.invoke(IPC_CHANNELS.screenshotCaptureScreen, displayId),
    saveScreen: (displayId) => ipcRenderer.invoke(IPC_CHANNELS.screenshotSaveScreen, displayId),
    saveRegion: (region, displayId) =>
      ipcRenderer.invoke(IPC_CHANNELS.screenshotSaveRegion, region, displayId),
  },
  project: {
    open: (filePath) => ipcRenderer.invoke(IPC_CHANNELS.projectOpen, filePath),
    save: (request) => ipcRenderer.invoke(IPC_CHANNELS.projectSave, request),
    getRecent: () => ipcRenderer.invoke(IPC_CHANNELS.projectGetRecent),
    pickPdf: () => ipcRenderer.invoke(IPC_CHANNELS.projectPickPdf),
    saveAutosave: (request) => ipcRenderer.invoke(IPC_CHANNELS.projectSaveAutosave, request),
    listRecoverable: () => ipcRenderer.invoke(IPC_CHANNELS.projectListRecoverable),
    restoreRecovery: (projectId) =>
      ipcRenderer.invoke(IPC_CHANNELS.projectRestoreRecovery, projectId),
    discardRecovery: (projectId) =>
      ipcRenderer.invoke(IPC_CHANNELS.projectDiscardRecovery, projectId),
  },
  pdf: {
    readBytes: (filePath) => ipcRenderer.invoke(IPC_CHANNELS.pdfReadBytes, filePath),
    saveAnnotated: (defaultName, bytes) =>
      ipcRenderer.invoke(IPC_CHANNELS.pdfSaveAnnotated, defaultName, bytes),
  },
  recording: {
    listSources: () => ipcRenderer.invoke(IPC_CHANNELS.recordingListSources),
    start: () => ipcRenderer.invoke(IPC_CHANNELS.recordingStart),
    appendChunk: (id, chunk) => ipcRenderer.invoke(IPC_CHANNELS.recordingAppendChunk, id, chunk),
    stop: (id, durationSeconds) =>
      ipcRenderer.invoke(IPC_CHANNELS.recordingStop, id, durationSeconds),
    list: () => ipcRenderer.invoke(IPC_CHANNELS.recordingList),
    delete: (id) => ipcRenderer.invoke(IPC_CHANNELS.recordingDelete, id),
    reveal: (filePath) => ipcRenderer.invoke(IPC_CHANNELS.recordingReveal, filePath),
  },
  system: {
    getDisplays: () => ipcRenderer.invoke(IPC_CHANNELS.systemGetDisplays),
    getAppInfo: () => ipcRenderer.invoke(IPC_CHANNELS.systemGetAppInfo),
    checkFfmpeg: () => ipcRenderer.invoke(IPC_CHANNELS.systemCheckFfmpeg),
  },
  theme: {
    set: (mode) => ipcRenderer.invoke(IPC_CHANNELS.themeSet, mode),
  },
};

contextBridge.exposeInMainWorld("desktopAPI", desktopAPI);
