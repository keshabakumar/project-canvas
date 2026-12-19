import { contextBridge, ipcRenderer } from "electron";
import {
  IPC_CHANNELS,
  type DesktopAPI,
  type OverlayState,
} from "@project-canvas/shared-types";

const desktopAPI: DesktopAPI = {
  overlay: {
    activate: (displayId) => ipcRenderer.invoke(IPC_CHANNELS.overlayActivate, displayId),
    deactivate: () => ipcRenderer.invoke(IPC_CHANNELS.overlayDeactivate),
    setClickThrough: (enabled) => ipcRenderer.invoke(IPC_CHANNELS.overlaySetClickThrough, enabled),
    setFrozen: (enabled) => ipcRenderer.invoke(IPC_CHANNELS.overlaySetFrozen, enabled),
    clear: () => ipcRenderer.invoke(IPC_CHANNELS.overlayClear),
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
    onClearRequested: (callback) => {
      const handler = () => {
        callback();
      };
      ipcRenderer.on(IPC_CHANNELS.overlayClearRequested, handler);
      return () => {
        ipcRenderer.removeListener(IPC_CHANNELS.overlayClearRequested, handler);
      };
    },
  },
  screenshot: {
    captureScreen: (displayId) =>
      ipcRenderer.invoke(IPC_CHANNELS.screenshotCaptureScreen, displayId),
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
  system: {
    getDisplays: () => ipcRenderer.invoke(IPC_CHANNELS.systemGetDisplays),
    getAppInfo: () => ipcRenderer.invoke(IPC_CHANNELS.systemGetAppInfo),
  },
  theme: {
    set: (mode) => ipcRenderer.invoke(IPC_CHANNELS.themeSet, mode),
  },
};

contextBridge.exposeInMainWorld("desktopAPI", desktopAPI);
