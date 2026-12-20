import React from "react";
import { FolderOpen, LayoutGrid, Plus } from "lucide-react";
import { useAppStore } from "../stores/useAppStore";
import { openProjectFile } from "../lib/project-actions";

export function ProjectsPage(): React.ReactElement {
  const recentProjects = useAppStore((s) => s.recentProjects);
  const newProject = useAppStore((s) => s.newProject);

  return (
    <div className="mx-auto flex w-full max-w-[1040px] flex-col gap-6 px-8 py-8">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-[20px] font-medium tracking-[-0.02em]" style={{ color: "var(--text-primary)" }}>
            Projects
          </h2>
          <p className="mt-1 text-[13px]" style={{ color: "var(--text-secondary)" }}>
            Local .pcanvas files opened or saved on this device
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void openProjectFile()}
            className="flex h-8 items-center gap-1.5 rounded-md border px-3 text-[12px] font-medium"
            style={{
              backgroundColor: "var(--bg-surface)",
              borderColor: "var(--border-subtle)",
              color: "var(--text-primary)",
            }}
          >
            <FolderOpen size={14} strokeWidth={1.5} />
            <span>Open file</span>
          </button>
          <button
            type="button"
            onClick={() => newProject("Untitled Canvas")}
            className="flex h-8 items-center gap-1.5 rounded-md px-3 text-[12px] font-medium"
            style={{ backgroundColor: "var(--accent)", color: "#ffffff" }}
          >
            <Plus size={14} strokeWidth={1.5} />
            <span>New project</span>
          </button>
        </div>
      </div>

      <div
        className="overflow-hidden rounded-xl border"
        style={{ backgroundColor: "var(--bg-surface)", borderColor: "var(--border-subtle)" }}
      >
        {recentProjects.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <p className="text-[13px] font-medium" style={{ color: "var(--text-primary)" }}>
              No recent projects
            </p>
            <p className="mt-1 text-[12px]" style={{ color: "var(--text-muted)" }}>
              Create a whiteboard and save it locally to track it here
            </p>
          </div>
        ) : (
          <table className="w-full border-collapse text-left text-[13px]">
            <thead>
              <tr
                className="border-b text-[12px]"
                style={{ borderColor: "var(--border-subtle)", color: "var(--text-muted)" }}
              >
                <th className="px-5 py-3 font-medium">Name</th>
                <th className="px-5 py-3 font-medium">Pages</th>
                <th className="px-5 py-3 font-medium">Updated</th>
              </tr>
            </thead>
            <tbody className="divide-y" style={{ borderColor: "var(--border-subtle)" }}>
              {recentProjects.map((item) => (
                <tr
                  key={item.filePath}
                  onClick={() => void openProjectFile(item.filePath)}
                  className="cursor-pointer transition-colors"
                >
                  <td className="px-5 py-3">
                    <div className="font-medium" style={{ color: "var(--text-primary)" }}>
                      {item.name}
                    </div>
                    <div className="text-[11px]" style={{ color: "var(--text-muted)" }}>
                      {item.filePath}
                    </div>
                  </td>
                  <td className="px-5 py-3 tabular-nums" style={{ color: "var(--text-secondary)" }}>
                    {item.pageCount}
                  </td>
                  <td className="px-5 py-3 tabular-nums" style={{ color: "var(--text-muted)" }}>
                    {new Date(item.updatedAt).toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

export function AssetsTemplatesPage(): React.ReactElement {
  const newProject = useAppStore((s) => s.newProject);
  const setRoute = useAppStore((s) => s.setRoute);

  const packs = [
    {
      title: "Blank whiteboard",
      detail: "Single drafting page ready for drawing",
      action: () => newProject("Untitled Canvas"),
    },
    {
      title: "Local resources directory",
      detail: "Store custom SVG/PNG stencils offline inside resources/",
      action: () => setRoute("settings"),
    },
  ];

  return (
    <div className="mx-auto flex w-full max-w-[1040px] flex-col gap-6 px-8 py-8">
      <div>
        <h2 className="text-[20px] font-medium tracking-[-0.02em]" style={{ color: "var(--text-primary)" }}>
          Assets & templates
        </h2>
        <p className="mt-1 text-[13px]" style={{ color: "var(--text-secondary)" }}>
          Offline starter layouts and reusable diagram stencils
        </p>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {packs.map((pack) => (
          <button
            key={pack.title}
            type="button"
            onClick={pack.action}
            className="flex flex-col items-start rounded-xl border p-5 text-left transition-colors"
            style={{ backgroundColor: "var(--bg-surface)", borderColor: "var(--border-subtle)" }}
          >
            <span
              className="flex h-8 w-8 items-center justify-center rounded-lg"
              style={{ backgroundColor: "var(--bg-elevated)", color: "var(--text-secondary)" }}
            >
              <LayoutGrid size={15} strokeWidth={1.5} />
            </span>
            <span className="mt-4 text-[14px] font-medium" style={{ color: "var(--text-primary)" }}>
              {pack.title}
            </span>
            <span className="mt-1 text-[12px]" style={{ color: "var(--text-muted)" }}>
              {pack.detail}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

export function SettingsPage(): React.ReactElement {
  const theme = useAppStore((s) => s.theme);
  const setTheme = useAppStore((s) => s.setTheme);
  const appInfo = useAppStore((s) => s.appInfo);
  const displays = useAppStore((s) => s.displays);

  return (
    <div className="mx-auto flex w-full max-w-[820px] flex-col gap-6 px-8 py-8">
      <div>
        <h2 className="text-[20px] font-medium tracking-[-0.02em]" style={{ color: "var(--text-primary)" }}>
          Settings
        </h2>
        <p className="mt-1 text-[13px]" style={{ color: "var(--text-secondary)" }}>
          Local-only application preferences and runtime diagnostics
        </p>
      </div>

      {/* Appearance */}
      <section
        className="flex items-center justify-between rounded-xl border p-5"
        style={{ backgroundColor: "var(--bg-surface)", borderColor: "var(--border-subtle)" }}
      >
        <div>
          <div className="text-[13px] font-medium" style={{ color: "var(--text-primary)" }}>
            Appearance
          </div>
          <div className="mt-0.5 text-[12px]" style={{ color: "var(--text-secondary)" }}>
            Default dark graphite theme or crisp light mode
          </div>
        </div>
        <div
          className="flex rounded-lg border p-0.5"
          style={{ borderColor: "var(--border-subtle)", backgroundColor: "var(--bg-elevated)" }}
        >
          {(["dark", "light"] as const).map((mode) => {
            const active = theme === mode;
            return (
              <button
                key={mode}
                type="button"
                onClick={() => setTheme(mode)}
                className="h-7 rounded-md px-3 text-[12px] font-medium capitalize transition-colors"
                style={{
                  backgroundColor: active ? "var(--bg-surface)" : "transparent",
                  color: active ? "var(--text-primary)" : "var(--text-muted)",
                }}
              >
                {mode}
              </button>
            );
          })}
        </div>
      </section>

      {/* Shortcuts */}
      <section
        className="rounded-xl border p-5"
        style={{ backgroundColor: "var(--bg-surface)", borderColor: "var(--border-subtle)" }}
      >
        <div className="mb-4 text-[13px] font-medium" style={{ color: "var(--text-primary)" }}>
          Global shortcuts
        </div>
        <div className="flex flex-col divide-y text-[13px]" style={{ borderColor: "var(--border-subtle)" }}>
          <div className="flex items-center justify-between py-2.5">
            <span style={{ color: "var(--text-secondary)" }}>Toggle screen annotation overlay</span>
            <span className="keycap">Ctrl+Shift+A</span>
          </div>
          <div className="flex items-center justify-between py-2.5">
            <span style={{ color: "var(--text-secondary)" }}>Toggle overlay click-through</span>
            <span className="keycap">Ctrl+Shift+X</span>
          </div>
          <div className="flex items-center justify-between py-2.5">
            <span style={{ color: "var(--text-secondary)" }}>Freeze / unfreeze screen</span>
            <span className="keycap">Ctrl+Shift+F</span>
          </div>
          <div className="flex items-center justify-between py-2.5">
            <span style={{ color: "var(--text-secondary)" }}>Toggle Objects Library (Whiteboard & Annotation)</span>
            <span className="keycap">Shift+O</span>
          </div>
        </div>
      </section>

      {/* LAN Collaboration */}
      <section
        className="rounded-xl border p-5"
        style={{ backgroundColor: "var(--bg-surface)", borderColor: "var(--border-subtle)" }}
      >
        <div className="mb-1 text-[13px] font-medium" style={{ color: "var(--text-primary)" }}>
          LAN collaboration host (local-only)
        </div>
        <p className="mb-3 text-[12px]" style={{ color: "var(--text-secondary)" }}>
          Start the standalone Yjs + WebSocket host on a peer device to collaborate over your local network without any cloud server.
        </p>
        <code
          className="block rounded-md border px-3 py-2 font-mono text-[11px]"
          style={{
            backgroundColor: "var(--bg-elevated)",
            borderColor: "var(--border-subtle)",
            color: "var(--text-primary)",
          }}
        >
          pnpm --filter @project-canvas/server start
        </code>
      </section>

      {/* Environment */}
      <section
        className="rounded-xl border p-5"
        style={{ backgroundColor: "var(--bg-surface)", borderColor: "var(--border-subtle)" }}
      >
        <div className="mb-4 text-[13px] font-medium" style={{ color: "var(--text-primary)" }}>
          Runtime environment
        </div>
        <dl className="grid grid-cols-2 gap-y-2.5 text-[12px]">
          <dt style={{ color: "var(--text-muted)" }}>Mode</dt>
          <dd style={{ color: "var(--text-primary)" }}>Offline local-only</dd>
          <dt style={{ color: "var(--text-muted)" }}>Project format</dt>
          <dd style={{ color: "var(--text-primary)" }}>ZIP .pcanvas (schema v1)</dd>
          <dt style={{ color: "var(--text-muted)" }}>Metadata index</dt>
          <dd style={{ color: "var(--text-primary)" }}>SQLite (node:sqlite, WAL)</dd>
          <dt style={{ color: "var(--text-muted)" }}>Shell</dt>
          <dd style={{ color: "var(--text-primary)" }}>
            {appInfo ? `Electron ${appInfo.electronVersion}` : "Browser preview"}
          </dd>
          <dt style={{ color: "var(--text-muted)" }}>Platform</dt>
          <dd style={{ color: "var(--text-primary)" }}>
            {appInfo ? `${appInfo.platform} (${appInfo.arch})` : navigator.platform}
          </dd>
          <dt style={{ color: "var(--text-muted)" }}>Detected displays</dt>
          <dd className="tabular-nums" style={{ color: "var(--text-primary)" }}>
            {displays.length || "—"}
          </dd>
        </dl>
      </section>
    </div>
  );
}
