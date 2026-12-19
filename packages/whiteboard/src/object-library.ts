export interface ObjectLibraryItem {
  id: string;
  name: string;
  dataUrl: string;
  builtIn?: boolean;
}

const STORAGE_KEY = "project-canvas-object-library-v1";

function svgDataUrl(svgBody: string, viewBox = "0 0 64 64"): string {
  const full = `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="${viewBox}" fill="none">${svgBody}</svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(full)}`;
}

export const BUILT_IN_OBJECTS: ObjectLibraryItem[] = [
  {
    id: "builtin-check",
    name: "Check",
    builtIn: true,
    dataUrl: svgDataUrl(
      `<circle cx="32" cy="32" r="26" fill="#22c55e" fill-opacity="0.18" stroke="#22c55e" stroke-width="4"/><path d="M20 33l8 8 16-18" stroke="#22c55e" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>`,
    ),
  },
  {
    id: "builtin-warn",
    name: "Warning",
    builtIn: true,
    dataUrl: svgDataUrl(
      `<path d="M32 8L58 54H6L32 8z" fill="#f59e0b" fill-opacity="0.18" stroke="#f59e0b" stroke-width="4" stroke-linejoin="round"/><path d="M32 24v14" stroke="#f59e0b" stroke-width="4.5" stroke-linecap="round"/><circle cx="32" cy="46" r="2.8" fill="#f59e0b"/>`,
    ),
  },
  {
    id: "builtin-star",
    name: "Star",
    builtIn: true,
    dataUrl: svgDataUrl(
      `<path d="M32 7l7.5 15.2L56 24.6l-12 11.7 2.8 16.5L32 45l-14.8 7.8L20 36.3 8 24.6l16.5-2.4L32 7z" fill="#eab308" fill-opacity="0.22" stroke="#eab308" stroke-width="3.5" stroke-linejoin="round"/>`,
    ),
  },
  {
    id: "builtin-info",
    name: "Info",
    builtIn: true,
    dataUrl: svgDataUrl(
      `<circle cx="32" cy="32" r="26" fill="#3b82f6" fill-opacity="0.18" stroke="#3b82f6" stroke-width="4"/><circle cx="32" cy="20" r="2.8" fill="#3b82f6"/><path d="M32 29v16" stroke="#3b82f6" stroke-width="4.5" stroke-linecap="round"/>`,
    ),
  },
  {
    id: "builtin-laptop",
    name: "Laptop",
    builtIn: true,
    dataUrl: svgDataUrl(
      `<rect x="12" y="14" width="40" height="28" rx="4" fill="#64748b" fill-opacity="0.18" stroke="#60a5fa" stroke-width="3.5"/><path d="M6 48h52" stroke="#60a5fa" stroke-width="4" stroke-linecap="round"/>`,
    ),
  },
  {
    id: "builtin-server",
    name: "Server",
    builtIn: true,
    dataUrl: svgDataUrl(
      `<rect x="12" y="10" width="40" height="18" rx="4" fill="#64748b" fill-opacity="0.2" stroke="#94a3b8" stroke-width="3.5"/><rect x="12" y="36" width="40" height="18" rx="4" fill="#64748b" fill-opacity="0.2" stroke="#94a3b8" stroke-width="3.5"/><circle cx="22" cy="19" r="2.5" fill="#22c55e"/><circle cx="22" cy="45" r="2.5" fill="#3b82f6"/>`,
    ),
  },
  {
    id: "builtin-db",
    name: "Database",
    builtIn: true,
    dataUrl: svgDataUrl(
      `<ellipse cx="32" cy="16" rx="20" ry="8" fill="#3b82f6" fill-opacity="0.2" stroke="#60a5fa" stroke-width="3.5"/><path d="M12 16v32c0 4.4 9 8 20 8s20-3.6 20-8V16" fill="#3b82f6" fill-opacity="0.1" stroke="#60a5fa" stroke-width="3.5"/><path d="M12 32c0 4.4 9 8 20 8s20-3.6 20-8" stroke="#60a5fa" stroke-width="3.5"/>`,
    ),
  },
  {
    id: "builtin-cloud",
    name: "Cloud",
    builtIn: true,
    dataUrl: svgDataUrl(
      `<path d="M18 48h28a11 11 0 0 0 1.4-21.9A15 15 0 0 0 18.6 22 12 12 0 0 0 18 48z" fill="#38bdf8" fill-opacity="0.18" stroke="#38bdf8" stroke-width="3.5" stroke-linejoin="round"/>`,
    ),
  },
  {
    id: "builtin-idea",
    name: "Idea",
    builtIn: true,
    dataUrl: svgDataUrl(
      `<path d="M32 10a15 15 0 0 0-9 27c1.6 1.3 2.5 3.1 2.7 5H38.3c.2-1.9 1.1-3.7 2.7-5A15 15 0 0 0 32 10z" fill="#facc15" fill-opacity="0.22" stroke="#facc15" stroke-width="3.5" stroke-linejoin="round"/><path d="M26 49h12M28 55h8" stroke="#facc15" stroke-width="3.5" stroke-linecap="round"/>`,
    ),
  },
  {
    id: "builtin-flag",
    name: "Flag",
    builtIn: true,
    dataUrl: svgDataUrl(
      `<path d="M16 10v44" stroke="#f87171" stroke-width="4" stroke-linecap="round"/><path d="M16 12h30l-7 10 7 10H16V12z" fill="#ef4444" fill-opacity="0.25" stroke="#ef4444" stroke-width="3.5" stroke-linejoin="round"/>`,
    ),
  },
  {
    id: "builtin-target",
    name: "Target",
    builtIn: true,
    dataUrl: svgDataUrl(
      `<circle cx="32" cy="32" r="24" stroke="#ef4444" stroke-width="3.5"/><circle cx="32" cy="32" r="14" stroke="#f87171" stroke-width="3.5"/><circle cx="32" cy="32" r="5" fill="#ef4444"/>`,
    ),
  },
  {
    id: "builtin-lock",
    name: "Lock",
    builtIn: true,
    dataUrl: svgDataUrl(
      `<rect x="14" y="28" width="36" height="26" rx="5" fill="#a855f7" fill-opacity="0.2" stroke="#c084fc" stroke-width="3.5"/><path d="M22 28v-8a10 10 0 0 1 20 0v8" stroke="#c084fc" stroke-width="3.5" stroke-linecap="round"/>`,
    ),
  },
];

export function loadStoredObjects(): ObjectLibraryItem[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is ObjectLibraryItem =>
        !!item &&
        typeof item === "object" &&
        typeof (item as ObjectLibraryItem).id === "string" &&
        typeof (item as ObjectLibraryItem).name === "string" &&
        typeof (item as ObjectLibraryItem).dataUrl === "string",
    );
  } catch {
    return [];
  }
}

export function saveStoredObjects(items: ObjectLibraryItem[]): boolean {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    return true;
  } catch {
    return false;
  }
}

export function createObjectItem(name: string, dataUrl: string): ObjectLibraryItem {
  const cleanName = name.replace(/\.[^.]+$/, "").slice(0, 32) || "Object";
  return {
    id: `obj-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: cleanName,
    dataUrl,
    builtIn: false,
  };
}
