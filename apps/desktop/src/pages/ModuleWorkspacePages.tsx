import React from "react";
import {
  FileText,
  FolderOpen,
  LayoutGrid,
  Network,
  Plus,
  Presentation,
  Video,
} from "lucide-react";
import { useAppStore } from "../stores/useAppStore";
import { openProjectFile, pickPdfDocument } from "../lib/project-actions";

function MilestonePlaceholder({
  icon: Icon,
  title,
  milestone,
  description,
  items,
  action,
}: {
  icon: React.ComponentType<{ size?: number; strokeWidth?: number }>;
  title: string;
  milestone: string;
  description: string;
  items: string[];
  action?: React.ReactNode;
}): React.ReactElement {
  return (
    <div className="mx-auto flex w-full max-w-[920px] flex-col gap-6 px-8 py-10">
      <div
        className="rounded-xl border p-8"
        style={{ backgroundColor: "var(--bg-surface)", borderColor: "var(--border-subtle)" }}
      >
        <div className="flex items-center justify-between gap-4">
          <span
            className="flex h-10 w-10 items-center justify-center rounded-lg"
            style={{ backgroundColor: "var(--bg-elevated)", color: "var(--text-secondary)" }}
          >
            <Icon size={18} strokeWidth={1.5} />
          </span>
          <span className="text-[12px]" style={{ color: "var(--text-muted)" }}>
            {milestone}
          </span>
        </div>

        <h2 className="mt-5 text-[20px] font-medium tracking-[-0.02em]" style={{ color: "var(--text-primary)" }}>
          {title}
        </h2>
        <p className="mt-2 max-w-xl text-[13px]" style={{ color: "var(--text-secondary)" }}>
          {description}
        </p>

        <ul className="mt-6 grid grid-cols-1 gap-2 sm:grid-cols-2">
          {items.map((item) => (
            <li
              key={item}
              className="flex items-center gap-2 rounded-md border px-3 py-2 text-[12px]"
              style={{ borderColor: "var(--border-subtle)", color: "var(--text-secondary)" }}
            >
              <span
                className="h-1.5 w-1.5 shrink-0 rounded-full"
                style={{ backgroundColor: "var(--border-strong)" }}
              />
              <span>{item}</span>
            </li>
          ))}
        </ul>

        {action ? <div className="mt-6">{action}</div> : null}
      </div>
    </div>
  );
}

export function NetworkDesignerPage(): React.ReactElement {
  return (
    <MilestonePlaceholder
      icon={Network}
      title="Network topology designer"
      milestone="Scheduled: Milestone 6"
      description="Dedicated diagramming toolkit backed by @project-canvas/network-toolkit with vendor-aware devices, VLAN labels, and reusable subnet templates."
      items={[
        "Router, switch, firewall, and endpoint symbol library",
        "Interface metadata (IP address, VLAN, description)",
        "Smart connectors with automatic label placement",
        "Local topology templates stored offline",
      ]}
    />
  );
}

export function PdfWorkspacePage(): React.ReactElement {
  const lastPickedPdf = useAppStore((s) => s.lastPickedPdf);

  return (
    <MilestonePlaceholder
      icon={FileText}
      title="PDF workspace"
      milestone="Scheduled: Milestone 5"
      description="Local PDF rendering via pdfjs-dist paired with an independent annotation layer so original PDF files stay untouched."
      items={[
        "Multi-page rendering and thumbnail sidebar",
        "Separate coordinate system for page annotations",
        "Save editable annotations in .pcanvas",
        "Flattened annotated PDF export",
      ]}
      action={
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => void pickPdfDocument()}
            className="flex h-9 items-center gap-2 rounded-md px-3 text-[12px] font-medium"
            style={{ backgroundColor: "var(--accent)", color: "#ffffff" }}
          >
            <FolderOpen size={14} strokeWidth={1.5} />
            <span>Select PDF file</span>
          </button>
          {lastPickedPdf ? (
            <span className="truncate text-[12px]" style={{ color: "var(--text-muted)" }}>
              Last selected: {lastPickedPdf}
            </span>
          ) : null}
        </div>
      }
    />
  );
}

export function PresentationPage(): React.ReactElement {
  return (
    <MilestonePlaceholder
      icon={Presentation}
      title="Presentation mode"
      milestone="Scheduled: Milestone 7"
      description="Full-screen frame navigation with laser pointer and spotlight overlays built for live walkthroughs."
      items={[
        "Ordered presentation frames from whiteboard pages",
        "Dedicated presentation BrowserWindow",
        "Pointer and spotlight emphasis overlays",
        "Keyboard-driven slide navigation",
      ]}
    />
  );
}

export function RecordingsPage(): React.ReactElement {
  return (
    <MilestonePlaceholder
      icon={Video}
      title="Screen & audio recordings"
      milestone="Scheduled: Milestone 8"
      description="Capture screen and microphone directly to local disk with FFmpeg post-processing and crash-safe chunk writing."
      items={[
        "Display and region capture with mic sync",
        "Disk-backed incremental recording pipeline",
        "Trimming and MP4/WebM export via FFmpeg",
        "Local library index stored in SQLite",
      ]}
    />
  );
}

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
  return (
    <MilestonePlaceholder
      icon={LayoutGrid}
      title="Assets & templates"
      milestone="Scheduled: Milestones 2 & 6"
      description="Manage local SVG/PNG icons, reusable diagram blocks, and page templates packaged offline inside resources/."
      items={[
        "Local custom icon packs",
        "Network device SVG stencils",
        "Starter whiteboard layouts",
        "No external CDN required",
      ]}
    />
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
        </div>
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
