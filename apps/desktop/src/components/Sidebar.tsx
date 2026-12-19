import React from "react";
import {
  FileText,
  FolderOpen,
  Home,
  LayoutGrid,
  Network,
  PenTool,
  Presentation,
  Settings,
  SquareMousePointer,
  Video,
} from "lucide-react";
import { useAppStore, type NavRoute } from "../stores/useAppStore";

interface NavItem {
  id: NavRoute;
  label: string;
  icon: React.ComponentType<{ size?: number; strokeWidth?: number }>;
  shortcut?: string;
}

const NAV_GROUPS: Array<{ label: string; items: NavItem[] }> = [
  {
    label: "Workspace",
    items: [
      { id: "home", label: "Home", icon: Home },
      { id: "whiteboard", label: "Whiteboard", icon: PenTool },
      { id: "overlay", label: "Screen annotation", icon: SquareMousePointer, shortcut: "Ctrl+Shift+A" },
    ],
  },
  {
    label: "Tools",
    items: [
      { id: "network", label: "Network designer", icon: Network },
      { id: "pdf", label: "PDF workspace", icon: FileText },
      { id: "presentation", label: "Presentation", icon: Presentation },
      { id: "recordings", label: "Recordings", icon: Video },
    ],
  },
  {
    label: "Library",
    items: [
      { id: "projects", label: "Projects", icon: FolderOpen },
      { id: "assets", label: "Assets & templates", icon: LayoutGrid },
      { id: "settings", label: "Settings", icon: Settings },
    ],
  },
];

export function Sidebar(): React.ReactElement {
  const activeRoute = useAppStore((s) => s.activeRoute);
  const setRoute = useAppStore((s) => s.setRoute);
  const overlayState = useAppStore((s) => s.overlayState);

  return (
    <aside
      className="flex h-full w-60 shrink-0 flex-col border-r"
      style={{
        backgroundColor: "var(--bg-sidebar)",
        borderColor: "var(--border-subtle)",
      }}
    >
      {/* Brand header */}
      <div
        className="flex h-12 items-center gap-2.5 border-b px-4"
        style={{ borderColor: "var(--border-subtle)" }}
      >
        <div
          className="flex h-6 w-6 items-center justify-center rounded-md"
          style={{
            backgroundColor: "var(--accent)",
            color: "#ffffff",
          }}
        >
          <svg
            width="14"
            height="14"
            viewBox="0 0 16 16"
            fill="none"
            aria-hidden="true"
          >
            <rect x="2.25" y="2.25" width="7" height="7" rx="1.5" stroke="currentColor" strokeWidth="1.5" />
            <path d="M6.75 13.75H12.25C13.0784 13.75 13.75 13.0784 13.75 12.25V6.75" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
        </div>
        <span
          className="text-[14px] font-medium tracking-[-0.01em]"
          style={{ color: "var(--text-primary)" }}
        >
          Project Canvas
        </span>
      </div>

      {/* Navigation groups */}
      <nav className="flex-1 overflow-y-auto px-3 py-4" aria-label="Main navigation">
        {NAV_GROUPS.map((group, groupIndex) => (
          <div key={group.label} className={groupIndex === 0 ? "" : "mt-6"}>
            <div
              className="mb-2 px-2 text-[11px] font-medium"
              style={{ color: "var(--text-muted)" }}
            >
              {group.label}
            </div>
            <div className="flex flex-col gap-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const isActive = activeRoute === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setRoute(item.id)}
                    className="flex h-8 w-full items-center gap-2.5 rounded-md px-2 text-left text-[13px] transition-colors"
                    style={{
                      backgroundColor: isActive ? "var(--bg-active)" : "transparent",
                      color: isActive ? "var(--text-primary)" : "var(--text-secondary)",
                      fontWeight: isActive ? 500 : 400,
                      border: isActive
                        ? "1px solid var(--border-subtle)"
                        : "1px solid transparent",
                    }}
                  >
                    <span className="flex w-4 shrink-0 items-center justify-center">
                      <Icon size={16} strokeWidth={1.5} />
                    </span>
                    <span className="min-w-0 flex-1 truncate">{item.label}</span>
                    {item.id === "overlay" && overlayState !== "inactive" ? (
                      <span
                        className="h-1.5 w-1.5 rounded-full"
                        style={{ backgroundColor: "var(--accent)" }}
                        title={`Overlay: ${overlayState}`}
                      />
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Local-only footer status */}
      <div
        className="flex h-10 items-center justify-between border-t px-4 text-[12px]"
        style={{
          borderColor: "var(--border-subtle)",
          color: "var(--text-muted)",
        }}
      >
        <div className="flex items-center gap-2">
          <span
            className="h-1.5 w-1.5 rounded-full"
            style={{ backgroundColor: "var(--status-ok)" }}
          />
          <span>Local storage</span>
        </div>
        <span className="tabular-nums text-[11px]">v0.1.0</span>
      </div>
    </aside>
  );
}
