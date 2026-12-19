import React, { useEffect, useRef, useState } from "react";
import {
  FileText,
  FolderOpen,
  Home,
  LayoutGrid,
  Moon,
  PenTool,
  Presentation,
  Settings,
  SquareMousePointer,
  Sun,
  Video,
} from "lucide-react";
import { useAppStore, type NavRoute } from "../stores/useAppStore";
import {
  openProjectFile,
  pickPdfDocument,
  saveActiveProject,
  toggleScreenOverlay,
} from "../lib/project-actions";

interface MenuItem {
  label: string;
  shortcut?: string;
  onClick: () => void;
  dividerAfter?: boolean;
}

const NAV_TABS: Array<{
  id: NavRoute;
  label: string;
  icon: React.ComponentType<{ size?: number; strokeWidth?: number }>;
}> = [
  { id: "home", label: "Home", icon: Home },
  { id: "whiteboard", label: "Whiteboard", icon: PenTool },
  { id: "pdf", label: "PDF", icon: FileText },
  { id: "presentation", label: "Present", icon: Presentation },
  { id: "recordings", label: "Record", icon: Video },
  { id: "projects", label: "Projects", icon: FolderOpen },
  { id: "assets", label: "Templates", icon: LayoutGrid },
  { id: "settings", label: "Settings", icon: Settings },
];

export function DesktopRibbonHeader(): React.ReactElement {
  const activeRoute = useAppStore((s) => s.activeRoute);
  const setRoute = useAppStore((s) => s.setRoute);
  const theme = useAppStore((s) => s.theme);
  const toggleTheme = useAppStore((s) => s.toggleTheme);
  const project = useAppStore((s) => s.project);
  const isDirty = useAppStore((s) => s.isDirty);
  const overlayState = useAppStore((s) => s.overlayState);
  const renameProject = useAppStore((s) => s.renameProject);
  const newProject = useAppStore((s) => s.newProject);

  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const menuContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!openMenu) return;
    const onPointerDown = (e: PointerEvent) => {
      if (menuContainerRef.current?.contains(e.target as Node)) return;
      setOpenMenu(null);
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpenMenu(null);
    };
    window.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onEsc);
    return () => {
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onEsc);
    };
  }, [openMenu]);

  const menus: Record<string, MenuItem[]> = {
    File: [
      { label: "New whiteboard", shortcut: "Ctrl+N", onClick: () => newProject("Untitled Canvas") },
      { label: "Open project (.pcanvas)…", shortcut: "Ctrl+O", onClick: () => void openProjectFile() },
      { label: "Save project", shortcut: "Ctrl+S", onClick: () => void saveActiveProject(), dividerAfter: true },
      {
        label: "Export Whiteboard as PNG",
        onClick: () => {
          setRoute("whiteboard");
          window.setTimeout(() => window.dispatchEvent(new CustomEvent("project-canvas:export-png")), 60);
        },
      },
      {
        label: "Export Whiteboard as SVG",
        onClick: () => {
          setRoute("whiteboard");
          window.setTimeout(() => window.dispatchEvent(new CustomEvent("project-canvas:export-svg")), 60);
        },
        dividerAfter: true,
      },
      { label: "Open PDF document…", onClick: () => void pickPdfDocument() },
      { label: "Recent projects", onClick: () => setRoute("projects") },
    ],
    View: [
      { label: "Home", onClick: () => setRoute("home") },
      { label: "Whiteboard", onClick: () => setRoute("whiteboard") },
      { label: "PDF workspace", onClick: () => setRoute("pdf") },
      { label: "Presentation mode", onClick: () => setRoute("presentation") },
      { label: "Recordings", onClick: () => setRoute("recordings"), dividerAfter: true },
      {
        label: theme === "dark" ? "Switch to light theme" : "Switch to dark theme",
        onClick: toggleTheme,
      },
    ],
    Tools: [
      {
        label: overlayState === "inactive" ? "Start screen annotation" : "Stop screen annotation",
        shortcut: "Ctrl+Shift+A",
        onClick: () => void toggleScreenOverlay(),
      },
      {
        label: "Freeze screen",
        shortcut: "Ctrl+Shift+F",
        onClick: () => {
          if (window.desktopAPI) {
            void window.desktopAPI.overlay.activate().then(() =>
              window.desktopAPI?.overlay.setFrozen(true),
            );
          }
        },
        dividerAfter: true,
      },
      { label: "Templates & assets", onClick: () => setRoute("assets") },
      { label: "Settings", onClick: () => setRoute("settings") },
    ],
  };

  const isOverlayActive = overlayState !== "inactive";

  return (
    <header
      className="flex h-9 w-full shrink-0 items-center gap-2 border-b px-2 select-none"
      style={{
        backgroundColor: "var(--bg-sidebar)",
        borderColor: "var(--border-subtle)",
      }}
    >
      {/* Brand + Classic Desktop Menu Dropdowns (outside overflow-x container so menus never clip) */}
      <div ref={menuContainerRef} className="flex shrink-0 items-center gap-0.5">
        <div
          className="mr-1.5 flex h-5 w-5 shrink-0 items-center justify-center rounded"
          style={{ backgroundColor: "var(--accent)", color: "#ffffff" }}
          title="Project Canvas"
        >
          <svg width="11" height="11" viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <rect x="2.25" y="2.25" width="7" height="7" rx="1.5" stroke="currentColor" strokeWidth="1.6" />
            <path d="M6.75 13.75H12.25C13.0784 13.75 13.75 13.0784 13.75 12.25V6.75" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
          </svg>
        </div>

        {Object.entries(menus).map(([menuName, items]) => {
          const isOpen = openMenu === menuName;
          return (
            <div key={menuName} className="relative">
              <button
                type="button"
                onClick={() => setOpenMenu((m) => (m === menuName ? null : menuName))}
                className="h-6 rounded px-1.5 text-[11px] font-medium transition-colors"
                style={{
                  backgroundColor: isOpen ? "var(--bg-active)" : "transparent",
                  color: isOpen ? "var(--text-primary)" : "var(--text-secondary)",
                }}
              >
                {menuName}
              </button>

              {isOpen ? (
                <div
                  role="menu"
                  className="absolute top-full left-0 z-50 mt-1 w-56 rounded-lg border py-1 shadow-lg"
                  style={{
                    backgroundColor: "var(--bg-surface)",
                    borderColor: "var(--border-strong)",
                  }}
                >
                  {items.map((item) => (
                    <React.Fragment key={item.label}>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setOpenMenu(null);
                          item.onClick();
                        }}
                        className="flex h-7 w-full items-center justify-between px-3 text-left text-[12px] transition-colors hover:opacity-90"
                        style={{ color: "var(--text-primary)" }}
                      >
                        <span>{item.label}</span>
                        {item.shortcut ? (
                          <span className="font-mono text-[10px]" style={{ color: "var(--text-muted)" }}>
                            {item.shortcut}
                          </span>
                        ) : null}
                      </button>
                      {item.dividerAfter ? (
                        <div
                          className="my-1 h-px"
                          style={{ backgroundColor: "var(--border-subtle)" }}
                        />
                      ) : null}
                    </React.Fragment>
                  ))}
                </div>
              ) : null}
            </div>
          );
        })}
      </div>

      <span
        className="h-4 w-px shrink-0"
        style={{ backgroundColor: "var(--border-subtle)" }}
      />

      {/* Inline Horizontal Navigation Tabs */}
      <nav
        aria-label="Main navigation"
        className="flex h-full min-w-0 flex-1 items-center gap-0.5 overflow-x-auto"
      >
        {NAV_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeRoute === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setRoute(tab.id)}
              className="flex h-7 shrink-0 items-center gap-1 rounded px-2 text-[11px] transition-colors whitespace-nowrap"
              style={{
                backgroundColor: active ? "var(--accent-soft)" : "transparent",
                color: active ? "var(--accent-text)" : "var(--text-secondary)",
                fontWeight: active ? 500 : 400,
                border: active ? "1px solid var(--accent)" : "1px solid transparent",
              }}
            >
              <Icon size={13} strokeWidth={1.5} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>

      <span
        className="h-4 w-px shrink-0"
        style={{ backgroundColor: "var(--border-subtle)" }}
      />

      {/* Right minimal controls: optional doc name (whiteboard only), Annotate toggle, Theme */}
      <div className="flex shrink-0 items-center gap-1.5">
        {activeRoute === "whiteboard" ? (
          <div className="hidden items-center gap-1 xl:flex">
            <input
              type="text"
              value={project.manifest.name}
              onChange={(e) => renameProject(e.target.value)}
              aria-label="Project name"
              className="h-6 w-32 rounded border border-transparent bg-transparent px-1.5 text-right text-[11px] font-medium focus:outline-none"
              style={{ color: "var(--text-primary)" }}
            />
            {isDirty ? (
              <span
                className="h-1.5 w-1.5 shrink-0 rounded-full"
                title="Unsaved changes"
                style={{ backgroundColor: "var(--status-warn)" }}
              />
            ) : null}
          </div>
        ) : null}

        <button
          type="button"
          onClick={() => void toggleScreenOverlay()}
          aria-pressed={isOverlayActive}
          title={
            isOverlayActive
              ? "Disable screen annotation overlay (Ctrl+Shift+A / Esc)"
              : "Enable screen annotation overlay (Ctrl+Shift+A)"
          }
          className="flex h-6 shrink-0 items-center gap-1 rounded border px-2 text-[11px] font-medium transition-colors"
          style={{
            borderColor: isOverlayActive ? "var(--accent)" : "var(--border-subtle)",
            backgroundColor: isOverlayActive ? "var(--accent)" : "var(--bg-surface)",
            color: isOverlayActive ? "#ffffff" : "var(--text-primary)",
          }}
        >
          <span
            className="h-1.5 w-1.5 rounded-full"
            style={{
              backgroundColor: isOverlayActive ? "#ffffff" : "var(--text-muted)",
            }}
          />
          <SquareMousePointer size={12} strokeWidth={1.5} />
          <span className="leading-none whitespace-nowrap">
            {isOverlayActive ? "Annotate ON" : "Annotate"}
          </span>
        </button>

        <button
          type="button"
          onClick={toggleTheme}
          title={theme === "dark" ? "Light theme" : "Dark theme"}
          className="flex h-6 w-6 items-center justify-center rounded"
          style={{ color: "var(--text-secondary)" }}
        >
          {theme === "dark" ? <Sun size={13} strokeWidth={1.5} /> : <Moon size={13} strokeWidth={1.5} />}
        </button>
      </div>
    </header>
  );
}
