import { create } from "zustand";
import {
  createEmptyPage,
  createEmptyProject,
} from "@project-canvas/project-storage";
import type {
  AppInfo,
  DisplayInfo,
  OverlayState,
  ProjectDocument,
  ProjectSummary,
  ThemeMode,
} from "@project-canvas/shared-types";

export type NavRoute =
  | "home"
  | "whiteboard"
  | "overlay"
  | "network"
  | "pdf"
  | "presentation"
  | "recordings"
  | "projects"
  | "assets"
  | "settings";

const THEME_STORAGE_KEY = "project-canvas-theme";

function loadInitialTheme(): ThemeMode {
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    return saved === "light" ? "light" : "dark";
  } catch {
    return "dark";
  }
}

export interface AppState {
  activeRoute: NavRoute;
  theme: ThemeMode;
  overlayState: OverlayState;
  displays: DisplayInfo[];
  appInfo: AppInfo | null;
  project: ProjectDocument;
  projectFilePath: string | null;
  activePageId: string;
  isDirty: boolean;
  recentProjects: ProjectSummary[];
  statusMessage: string | null;
  lastPickedPdf: string | null;

  setRoute: (route: NavRoute) => void;
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
  setOverlayState: (state: OverlayState) => void;
  setDisplays: (displays: DisplayInfo[]) => void;
  setAppInfo: (info: AppInfo) => void;
  setRecentProjects: (items: ProjectSummary[]) => void;
  setStatusMessage: (msg: string | null) => void;
  setLastPickedPdf: (filePath: string | null) => void;

  newProject: (name?: string) => void;
  loadProject: (doc: ProjectDocument, filePath: string | null) => void;
  renameProject: (name: string) => void;
  setActivePage: (pageId: string) => void;
  addPage: () => void;
  updateActivePageScene: (scene: Record<string, unknown>) => void;
  markSaved: (filePath: string) => void;
}

const initialProject = createEmptyProject("Untitled Canvas");

export const useAppStore = create<AppState>((set, get) => ({
  activeRoute: "home",
  theme: loadInitialTheme(),
  overlayState: "inactive",
  displays: [],
  appInfo: null,
  project: initialProject,
  projectFilePath: null,
  activePageId: initialProject.pages[0]?.id ?? "",
  isDirty: false,
  recentProjects: [],
  statusMessage: null,
  lastPickedPdf: null,

  setRoute: (route) => set({ activeRoute: route }),

  setTheme: (theme) => {
    document.documentElement.setAttribute("data-theme", theme);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // ignore storage errors
    }
    void window.desktopAPI?.theme.set(theme);
    set({ theme });
  },

  toggleTheme: () => {
    const next = get().theme === "dark" ? "light" : "dark";
    get().setTheme(next);
  },

  setOverlayState: (overlayState) => set({ overlayState }),
  setDisplays: (displays) => set({ displays }),
  setAppInfo: (appInfo) => set({ appInfo }),
  setRecentProjects: (recentProjects) => set({ recentProjects }),
  setStatusMessage: (statusMessage) => set({ statusMessage }),
  setLastPickedPdf: (lastPickedPdf) => set({ lastPickedPdf }),

  newProject: (name = "Untitled Canvas") => {
    const next = createEmptyProject(name);
    set({
      project: next,
      projectFilePath: null,
      activePageId: next.pages[0]?.id ?? "",
      isDirty: false,
      activeRoute: "whiteboard",
      statusMessage: `Created "${next.manifest.name}"`,
    });
  },

  loadProject: (doc, filePath) => {
    set({
      project: doc,
      projectFilePath: filePath,
      activePageId: doc.pages[0]?.id ?? "",
      isDirty: false,
      activeRoute: "whiteboard",
      statusMessage: `Opened "${doc.manifest.name}"`,
    });
  },

  renameProject: (name) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    set((state) => ({
      project: {
        ...state.project,
        manifest: {
          ...state.project.manifest,
          name: trimmed,
          updatedAt: new Date().toISOString(),
        },
      },
      isDirty: true,
    }));
  },

  setActivePage: (activePageId) => set({ activePageId }),

  addPage: () => {
    set((state) => {
      const nextIndex = state.project.pages.length;
      const newPage = createEmptyPage(`Page ${nextIndex + 1}`, nextIndex);
      return {
        project: {
          ...state.project,
          pages: [...state.project.pages, newPage],
        },
        activePageId: newPage.id,
        isDirty: true,
      };
    });
  },

  updateActivePageScene: (scene) => {
    set((state) => {
      const pages = state.project.pages.map((page) =>
        page.id === state.activePageId ? { ...page, scene } : page,
      );
      return {
        project: {
          ...state.project,
          pages,
        },
        isDirty: true,
      };
    });
  },

  markSaved: (filePath) => {
    set((state) => ({
      projectFilePath: filePath,
      isDirty: false,
      statusMessage: `Saved to ${filePath.split(/[/\\]/).pop() ?? filePath}`,
      project: {
        ...state.project,
        manifest: {
          ...state.project.manifest,
          updatedAt: new Date().toISOString(),
        },
      },
    }));
  },
}));
