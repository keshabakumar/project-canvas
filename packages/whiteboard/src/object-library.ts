import type { CableType } from "./engine";

export type ObjectCategory = "network" | "security" | "devices" | "general";

export interface CableLibraryItem {
  id: string;
  cableType: CableType;
  name: string;
  shortName: string;
  dataUrl: string;
}

export interface ObjectLibraryItem {
  id: string;
  name: string;
  dataUrl: string;
  category?: ObjectCategory;
  builtIn?: boolean;
}

const STORAGE_KEY = "project-canvas-object-library-v1";

/** Default max dimension (px) for labeled built-in device stamps. */
export const BUILT_IN_OBJECT_MAX_DIMENSION = 44;
/** Uploaded / unlabeled reference images keep a roomier insertion size. */
export const DEFAULT_IMAGE_MAX_WIDTH = 240;

export interface PlacedImageSize {
  width: number;
  height: number;
}

/**
 * Computes the initial world size for a placed image. Labeled built-in devices
 * are scaled down to a compact ~44px icon; uploaded images keep the larger default.
 */
export function computePlacedImageSize(
  naturalWidth: number,
  naturalHeight: number,
  withLabel: boolean,
): PlacedImageSize {
  const nw =
    Number.isFinite(naturalWidth) && naturalWidth > 0 ? naturalWidth : 120;
  const nh =
    Number.isFinite(naturalHeight) && naturalHeight > 0 ? naturalHeight : 120;
  const ratio = nh / nw;

  if (withLabel) {
    const scale = Math.min(1, BUILT_IN_OBJECT_MAX_DIMENSION / Math.max(nw, nh));
    return {
      width: Math.max(16, Math.round(nw * scale)),
      height: Math.max(16, Math.round(nh * scale)),
    };
  }

  const w = Math.min(DEFAULT_IMAGE_MAX_WIDTH, Math.max(64, nw));
  const h = Math.max(48, Math.round(w * ratio));
  return { width: w, height: h };
}

function svgDataUrl(svgBody: string, viewBox = "0 0 64 64"): string {
  const full = `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="${viewBox}" fill="none">${svgBody}</svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(full)}`;
}

function badge(
  text: string,
  x: number,
  y: number,
  w: number,
  bg: string,
  fg = "#ffffff",
): string {
  return `<rect x="${x}" y="${y}" width="${w}" height="14" rx="3" fill="${bg}"/><text x="${x + w / 2}" y="${y + 10.2}" font-family="Arial,sans-serif" font-size="8.5" font-weight="700" fill="${fg}" text-anchor="middle">${text}</text>`;
}

export const CABLE_LIBRARY_ITEMS: CableLibraryItem[] = [
  {
    id: "cable-straight",
    cableType: "straight",
    name: "Copper Straight-Through",
    shortName: "Straight",
    dataUrl: svgDataUrl(
      `<line x1="8" y1="32" x2="56" y2="32" stroke="#cbd5e1" stroke-width="5" stroke-linecap="round"/><circle cx="8" cy="32" r="4" fill="#38bdf8"/><circle cx="56" cy="32" r="4" fill="#38bdf8"/>`,
    ),
  },
  {
    id: "cable-crossover",
    cableType: "crossover",
    name: "Copper Cross-Over",
    shortName: "Cross-Over",
    dataUrl: svgDataUrl(
      `<line x1="8" y1="32" x2="56" y2="32" stroke="#cbd5e1" stroke-width="4.5" stroke-dasharray="8 6" stroke-linecap="round"/><circle cx="8" cy="32" r="4" fill="#94a3b8"/><circle cx="56" cy="32" r="4" fill="#94a3b8"/>`,
    ),
  },
  {
    id: "cable-fiber",
    cableType: "fiber",
    name: "Fiber Optic",
    shortName: "Fiber",
    dataUrl: svgDataUrl(
      `<line x1="8" y1="32" x2="56" y2="32" stroke="#fb923c" stroke-width="5.5" stroke-linecap="round"/><line x1="12" y1="32" x2="52" y2="32" stroke="#fef08a" stroke-width="1.6" stroke-linecap="round"/><circle cx="8" cy="32" r="4" fill="#ea580c"/><circle cx="56" cy="32" r="4" fill="#ea580c"/>`,
    ),
  },
  {
    id: "cable-serial",
    cableType: "serial",
    name: "Serial DCE / DTE",
    shortName: "Serial",
    dataUrl: svgDataUrl(
      `<path d="M6 34h18l6-12 4 22 6-10h18" stroke="#f87171" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="6" cy="34" r="3.5" fill="#dc2626"/><circle cx="58" cy="34" r="3.5" fill="#dc2626"/>`,
    ),
  },
  {
    id: "cable-console",
    cableType: "console",
    name: "Console (Rollover)",
    shortName: "Console",
    dataUrl: svgDataUrl(
      `<path d="M8 32h48" stroke="#38bdf8" stroke-width="5" stroke-linecap="round"/><rect x="4" y="26" width="8" height="12" rx="1.5" fill="#0284c7" stroke="#bae6fd" stroke-width="1.5"/><rect x="52" y="26" width="8" height="12" rx="1.5" fill="#0284c7" stroke="#bae6fd" stroke-width="1.5"/>`,
    ),
  },
  {
    id: "cable-coaxial",
    cableType: "coaxial",
    name: "Coaxial",
    shortName: "Coaxial",
    dataUrl: svgDataUrl(
      `<line x1="8" y1="32" x2="56" y2="32" stroke="#818cf8" stroke-width="6.5" stroke-linecap="round"/><circle cx="8" cy="32" r="4.5" fill="#4f46e5" stroke="#e0e7ff" stroke-width="1.4"/><circle cx="56" cy="32" r="4.5" fill="#4f46e5" stroke="#e0e7ff" stroke-width="1.4"/>`,
    ),
  },
  {
    id: "cable-wireless",
    cableType: "wireless",
    name: "Wireless (Dual Sine Wave)",
    shortName: "Wireless",
    dataUrl: svgDataUrl(
      `<path d="M6 32 Q12 14 18 32 T30 32 T42 32 T54 32" stroke="#2dd4bf" stroke-width="3.2" stroke-linecap="round" fill="none"/>
       <path d="M6 32 Q12 50 18 32 T30 32 T42 32 T54 32" stroke="#38bdf8" stroke-width="2.8" stroke-opacity="0.82" stroke-linecap="round" fill="none"/>
       <circle cx="6" cy="32" r="2.8" fill="#2dd4bf"/>
       <circle cx="54" cy="32" r="2.8" fill="#2dd4bf"/>`,
    ),
  },
  {
    id: "cable-vpn",
    cableType: "vpn-tunnel",
    name: "VPN / Tunnel",
    shortName: "VPN Tunnel",
    dataUrl: svgDataUrl(
      `<line x1="8" y1="32" x2="56" y2="32" stroke="#c084fc" stroke-width="4.5" stroke-dasharray="10 5" stroke-linecap="round"/><rect x="25" y="26" width="14" height="12" rx="2.5" fill="#7c3aed" stroke="#e9d5ff" stroke-width="1.5"/><path d="M28.5 26v-3a3.5 3.5 0 0 1 7 0v3" stroke="#e9d5ff" stroke-width="1.8" stroke-linecap="round"/>`,
    ),
  },
];

export const BUILT_IN_OBJECTS: ObjectLibraryItem[] = [
  // ── Network ──────────────────────────────────────────────
  {
    id: "builtin-router",
    name: "Router",
    category: "network",
    builtIn: true,
    dataUrl: svgDataUrl(
      `<ellipse cx="32" cy="39" rx="24" ry="12" fill="#0369a1" stroke="#38bdf8" stroke-width="2.2"/>
       <rect x="8" y="24" width="48" height="15" fill="#0369a1"/>
       <path d="M8 24v15M56 24v15" stroke="#38bdf8" stroke-width="2.2"/>
       <ellipse cx="32" cy="24" rx="24" ry="12" fill="#0284c7" stroke="#7dd3fc" stroke-width="2.2"/>
       <path d="M22 20l5 3-5 3M27 23h-9M42 20l-5 3 5 3M37 23h9M29 17l3-4 3 4M32 13v8M29 31l3 4 3-4M32 35v-8" stroke="#ffffff" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>`,
    ),
  },
  {
    id: "builtin-l2-switch",
    name: "L2 Switch",
    category: "network",
    builtIn: true,
    dataUrl: svgDataUrl(
      `<path d="M6 26l10-10h42L48 26H6z" fill="#0284c7" stroke="#7dd3fc" stroke-width="2" stroke-linejoin="round"/>
       <rect x="6" y="26" width="42" height="22" rx="2" fill="#0369a1" stroke="#38bdf8" stroke-width="2"/>
       <path d="M48 26l10-10v22L48 48V26z" fill="#0c4a6e" stroke="#38bdf8" stroke-width="2" stroke-linejoin="round"/>
       <path d="M12 33h18M27 29.5l4 3.5-4 3.5M42 41H24M27 37.5L23 41l4 3.5" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
       ${badge("L2", 22, 16, 20, "#0f172a", "#7dd3fc")}`,
    ),
  },
  {
    id: "builtin-l3-switch",
    name: "L3 Switch",
    category: "network",
    builtIn: true,
    dataUrl: svgDataUrl(
      `<path d="M8 22l12-10h36L44 22H8z" fill="#4f46e5" stroke="#a5b4fc" stroke-width="2" stroke-linejoin="round"/>
       <rect x="8" y="22" width="36" height="30" rx="2" fill="#4338ca" stroke="#818cf8" stroke-width="2"/>
       <path d="M44 22l12-10v30L44 52V22z" fill="#312e81" stroke="#818cf8" stroke-width="2" stroke-linejoin="round"/>
       <circle cx="26" cy="37" r="10" stroke="#e0e7ff" stroke-width="1.8" stroke-opacity="0.75"/>
       <path d="M26 24v26M13 37h26M23 27l3-3 3 3M23 47l3 3 3-3M16 34l-3 3 3 3M36 34l3 3-3 3" stroke="#ffffff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
       ${badge("L3", 36, 46, 22, "#0f172a", "#a5b4fc")}`,
    ),
  },
  {
    id: "builtin-wap",
    name: "Wireless AP",
    category: "network",
    builtIn: true,
    dataUrl: svgDataUrl(
      `<rect x="14" y="39" width="36" height="14" rx="5" fill="#0f766e" stroke="#5eead4" stroke-width="2.2"/>
       <circle cx="23" cy="46" r="2" fill="#4ade80"/>
       <circle cx="30" cy="46" r="2" fill="#38bdf8"/>
       <path d="M32 39V22" stroke="#5eead4" stroke-width="3" stroke-linecap="round"/>
       <circle cx="32" cy="20" r="3.5" fill="#2dd4bf"/>
       <path d="M23 25a12 12 0 0 1 0-10M41 25a12 12 0 0 0 0-10M16 29a20 20 0 0 1 0-18M48 29a20 20 0 0 0 0-18" stroke="#5eead4" stroke-width="2.3" stroke-linecap="round"/>`,
    ),
  },
  {
    id: "builtin-wlc",
    name: "WLC",
    category: "network",
    builtIn: true,
    dataUrl: svgDataUrl(
      `<rect x="6" y="22" width="52" height="24" rx="4" fill="#155e75" stroke="#22d3ee" stroke-width="2.2"/>
       <path d="M12 30h12M12 36h12" stroke="#67e8f9" stroke-width="2" stroke-linecap="round"/>
       <circle cx="50" cy="30" r="2" fill="#4ade80"/>
       <circle cx="50" cy="38" r="2" fill="#38bdf8"/>
       <path d="M34 38a6 6 0 0 1 8 0M31 34a10 10 0 0 1 14 0M38 41h.01" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round"/>
       ${badge("WLC", 18, 10, 28, "#083344", "#67e8f9")}`,
    ),
  },
  {
    id: "builtin-lb",
    name: "Load Bal",
    category: "network",
    builtIn: true,
    dataUrl: svgDataUrl(
      `<rect x="8" y="14" width="48" height="36" rx="6" fill="#0f766e" fill-opacity="0.25" stroke="#2dd4bf" stroke-width="2.4"/>
       <circle cx="20" cy="32" r="4.5" fill="#2dd4bf"/>
       <path d="M24.5 32H45M24 29l17-9M24 35l17 9" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round"/>
       <path d="M42 29l4 3-4 3M39 17.5l4.5 1.5-2 4M39 46.5l4.5-1.5-2-4" stroke="#5eead4" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`,
    ),
  },
  {
    id: "builtin-modem",
    name: "ISP / Modem",
    category: "network",
    builtIn: true,
    dataUrl: svgDataUrl(
      `<rect x="8" y="34" width="48" height="18" rx="4" fill="#334155" stroke="#94a3b8" stroke-width="2.2"/>
       <path d="M46 34V14" stroke="#cbd5e1" stroke-width="3" stroke-linecap="round"/>
       <circle cx="17" cy="43" r="2.5" fill="#22c55e"/>
       <circle cx="25" cy="43" r="2.5" fill="#3b82f6"/>
       <circle cx="33" cy="43" r="2.5" fill="#f59e0b"/>
       <path d="M39 20a10 10 0 0 1 14 0M36 16a15 15 0 0 1 20 0" stroke="#38bdf8" stroke-width="2" stroke-linecap="round"/>`,
    ),
  },
  {
    id: "builtin-cloud",
    name: "Cloud",
    category: "network",
    builtIn: true,
    dataUrl: svgDataUrl(
      `<path d="M18 48h28a11 11 0 0 0 1.4-21.9A15 15 0 0 0 18.6 22 12 12 0 0 0 18 48z" fill="#0ea5e9" fill-opacity="0.22" stroke="#38bdf8" stroke-width="3" stroke-linejoin="round"/>`,
    ),
  },

  // ── Security / Firewalls / ESA / WSA ─────────────────────
  {
    id: "builtin-fw",
    name: "Firewall",
    category: "security",
    builtIn: true,
    dataUrl: svgDataUrl(
      `<rect x="8" y="20" width="48" height="34" rx="2" fill="#991b1b" stroke="#f87171" stroke-width="2"/>
       <path d="M8 31h48M8 42h48M24 20v11M40 20v11M16 31v11M32 31v11M48 31v11M24 42v12M40 42v12" stroke="#fecaca" stroke-width="1.8"/>
       <path d="M32 6c3 5 8 7 8 13a8 8 0 0 1-16 0c0-4 2-6 4-8 0 3 2 4 4 2 0-2 0-5 0-7z" fill="#f97316" stroke="#fde047" stroke-width="1.8" stroke-linejoin="round"/>`,
    ),
  },
  {
    id: "builtin-ngfw",
    name: "NGFW",
    category: "security",
    builtIn: true,
    dataUrl: svgDataUrl(
      `<rect x="6" y="18" width="40" height="32" rx="2" fill="#b91c1c" stroke="#fca5a5" stroke-width="2"/>
       <path d="M6 29h40M6 39h40M20 18v11M33 18v11M13 29v10M26 29v10M20 39v11M33 39v11" stroke="#fecaca" stroke-width="1.5"/>
       <path d="M44 12l14 5v11c0 9-6 15-14 19-8-4-14-10-14-19V17l14-5z" fill="#1e293b" stroke="#fb923c" stroke-width="2.2" stroke-linejoin="round"/>
       <path d="M45 19l-5 10h5l-2 9 7-11h-5l2-8z" fill="#fde047"/>
       ${badge("NGFW", 10, 44, 34, "#7f1d1d", "#fef08a")}`,
    ),
  },
  {
    id: "builtin-stateful-fw",
    name: "Stateful FW",
    category: "security",
    builtIn: true,
    dataUrl: svgDataUrl(
      `<rect x="6" y="16" width="52" height="34" rx="2" fill="#7c2d12" stroke="#fdba74" stroke-width="2"/>
       <path d="M6 27h52M6 38h52M22 16v11M42 16v11M14 27v11M32 27v11M50 27v11" stroke="#fed7aa" stroke-width="1.6"/>
       <path d="M32 22l13 4.5v8.5c0 6.5-5 11.5-13 15-8-3.5-13-8.5-13-15v-8.5L32 22z" fill="#0f766e" stroke="#5eead4" stroke-width="2.1"/>
       <path d="M27 35l3.5 3.5 6.5-7" stroke="#ffffff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
       ${badge("SFW", 19, 6, 26, "#0f172a", "#fdba74")}`,
    ),
  },
  {
    id: "builtin-waf",
    name: "WAF",
    category: "security",
    builtIn: true,
    dataUrl: svgDataUrl(
      `<circle cx="28" cy="28" r="18" fill="#0c4a6e" fill-opacity="0.45" stroke="#38bdf8" stroke-width="2.2"/>
       <ellipse cx="28" cy="28" rx="9" ry="18" stroke="#7dd3fc" stroke-width="1.6"/>
       <path d="M10 28h36M14 19h28M14 37h28" stroke="#7dd3fc" stroke-width="1.5"/>
       <path d="M44 24l13 4v10c0 7-5 12-13 16-8-4-13-9-13-16V28l13-4z" fill="#b91c1c" stroke="#fca5a5" stroke-width="2"/>
       <path d="M32 37h24M44 29v19" stroke="#fecaca" stroke-width="1.5"/>
       ${badge("WAF", 8, 45, 28, "#7f1d1d", "#ffffff")}`,
    ),
  },
  {
    id: "builtin-cloud-fw",
    name: "Cloud FW",
    category: "security",
    builtIn: true,
    dataUrl: svgDataUrl(
      `<path d="M16 42h30a10 10 0 0 0 1-20 13 13 0 0 0-25-3 11 11 0 0 0-6 23z" fill="#0284c7" fill-opacity="0.28" stroke="#38bdf8" stroke-width="2.5" stroke-linejoin="round"/>
       <path d="M38 28l14 4.5v9c0 7.5-5.5 13-14 16.5-8.5-3.5-14-9-14-16.5v-9L38 28z" fill="#dc2626" stroke="#fecaca" stroke-width="2"/>
       <path d="M27 40h22M38 31v22" stroke="#fee2e2" stroke-width="1.5"/>`,
    ),
  },
  {
    id: "builtin-vpn",
    name: "VPN GW",
    category: "security",
    builtIn: true,
    dataUrl: svgDataUrl(
      `<rect x="10" y="20" width="44" height="28" rx="6" fill="#4c1d95" stroke="#c084fc" stroke-width="2.2"/>
       <rect x="24" y="33" width="16" height="12" rx="2.5" fill="#facc15" stroke="#fef08a" stroke-width="1.5"/>
       <path d="M28 33v-4a4 4 0 0 1 8 0v4" stroke="#fef08a" stroke-width="2.2" stroke-linecap="round"/>
       <path d="M14 27h10M40 27h10" stroke="#e9d5ff" stroke-width="2" stroke-linecap="round"/>
       ${badge("VPN", 19, 8, 26, "#2e1065", "#e9d5ff")}`,
    ),
  },
  {
    id: "builtin-ips",
    name: "IDS / IPS",
    category: "security",
    builtIn: true,
    dataUrl: svgDataUrl(
      `<path d="M32 8l22 7v17c0 12-9 20-22 25C19 52 10 44 10 32V15L32 8z" fill="#1e293b" stroke="#f59e0b" stroke-width="2.4" stroke-linejoin="round"/>
       <path d="M18 32s5.5-9 14-9 14 9 14 9-5.5 9-14 9-14-9-14-9z" fill="#f59e0b" fill-opacity="0.2" stroke="#fde047" stroke-width="2"/>
       <circle cx="32" cy="32" r="4" fill="#ef4444"/>
       ${badge("IPS", 19, 44, 26, "#78350f", "#fde047")}`,
    ),
  },
  {
    id: "builtin-esa",
    name: "ESA",
    category: "security",
    builtIn: true,
    dataUrl: svgDataUrl(
      `<rect x="6" y="18" width="44" height="30" rx="4" fill="#0f766e" stroke="#5eead4" stroke-width="2.2"/>
       <path d="M8 20l20 14 20-14" stroke="#ccfbf1" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
       <path d="M46 28l12 4v8c0 6.5-4.5 11-12 14.5-7.5-3.5-12-8-12-14.5v-8l12-4z" fill="#16a34a" stroke="#bbf7d0" stroke-width="2"/>
       <path d="M41.5 40.5l3 3 6-6" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
       ${badge("ESA", 8, 6, 26, "#134e4a", "#99f6e4")}`,
    ),
  },
  {
    id: "builtin-wsa",
    name: "WSA",
    category: "security",
    builtIn: true,
    dataUrl: svgDataUrl(
      `<rect x="6" y="16" width="44" height="34" rx="4" fill="#1d4ed8" stroke="#93c5fd" stroke-width="2.2"/>
       <path d="M6 25h44" stroke="#93c5fd" stroke-width="2"/>
       <circle cx="13" cy="20.5" r="1.6" fill="#f87171"/>
       <circle cx="19" cy="20.5" r="1.6" fill="#facc15"/>
       <circle cx="25" cy="20.5" r="1.6" fill="#4ade80"/>
       <circle cx="26" cy="37" r="8" stroke="#dbeafe" stroke-width="1.8"/>
       <path d="M18 37h16M26 29c3 3 3 13 0 16M26 29c-3 3-3 13 0 16" stroke="#dbeafe" stroke-width="1.4"/>
       <path d="M46 28l12 4v8c0 6.5-4.5 11-12 14.5-7.5-3.5-12-8-12-14.5v-8l12-4z" fill="#0284c7" stroke="#bae6fd" stroke-width="2"/>
       <rect x="42" y="39" width="8" height="7" rx="1.5" fill="#ffffff"/>
       <path d="M43.5 39v-2.2a2.5 2.5 0 0 1 5 0V39" stroke="#ffffff" stroke-width="1.8"/>
       ${badge("WSA", 8, 4, 28, "#1e3a8a", "#bfdbfe")}`,
    ),
  },

  // ── Devices / Endpoints ──────────────────────────────────
  {
    id: "builtin-pc",
    name: "PC",
    category: "devices",
    builtIn: true,
    dataUrl: svgDataUrl(
      `<rect x="6" y="12" width="38" height="27" rx="3" fill="#1e293b" stroke="#60a5fa" stroke-width="2.4"/>
       <rect x="10" y="16" width="30" height="19" rx="1.5" fill="#0284c7" fill-opacity="0.35"/>
       <path d="M25 39v8M16 47h18" stroke="#94a3b8" stroke-width="3" stroke-linecap="round"/>
       <rect x="48" y="16" width="12" height="33" rx="2" fill="#334155" stroke="#94a3b8" stroke-width="2"/>
       <line x1="51" y1="22" x2="57" y2="22" stroke="#cbd5e1" stroke-width="2" stroke-linecap="round"/>
       <circle cx="54" cy="43" r="1.8" fill="#22c55e"/>
       <rect x="8" y="51" width="34" height="5" rx="1.5" fill="#475569" stroke="#94a3b8" stroke-width="1.4"/>`,
    ),
  },
  {
    id: "builtin-laptop",
    name: "Laptop",
    category: "devices",
    builtIn: true,
    dataUrl: svgDataUrl(
      `<rect x="12" y="14" width="40" height="28" rx="4" fill="#1e293b" stroke="#60a5fa" stroke-width="2.8"/>
       <rect x="16" y="18" width="32" height="20" rx="1.5" fill="#0284c7" fill-opacity="0.32"/>
       <path d="M6 48h52" stroke="#60a5fa" stroke-width="4" stroke-linecap="round"/>`,
    ),
  },
  {
    id: "builtin-server",
    name: "Server",
    category: "devices",
    builtIn: true,
    dataUrl: svgDataUrl(
      `<rect x="12" y="8" width="40" height="14" rx="3" fill="#1e293b" stroke="#94a3b8" stroke-width="2.4"/>
       <rect x="12" y="25" width="40" height="14" rx="3" fill="#1e293b" stroke="#94a3b8" stroke-width="2.4"/>
       <rect x="12" y="42" width="40" height="14" rx="3" fill="#1e293b" stroke="#94a3b8" stroke-width="2.4"/>
       <circle cx="20" cy="15" r="2.2" fill="#22c55e"/><path d="M28 15h17" stroke="#64748b" stroke-width="2.2" stroke-linecap="round"/>
       <circle cx="20" cy="32" r="2.2" fill="#3b82f6"/><path d="M28 32h17" stroke="#64748b" stroke-width="2.2" stroke-linecap="round"/>
       <circle cx="20" cy="49" r="2.2" fill="#f59e0b"/><path d="M28 49h17" stroke="#64748b" stroke-width="2.2" stroke-linecap="round"/>`,
    ),
  },
  {
    id: "builtin-db",
    name: "Database",
    category: "devices",
    builtIn: true,
    dataUrl: svgDataUrl(
      `<ellipse cx="32" cy="16" rx="20" ry="8" fill="#2563eb" fill-opacity="0.32" stroke="#60a5fa" stroke-width="3"/>
       <path d="M12 16v32c0 4.4 9 8 20 8s20-3.6 20-8V16" fill="#2563eb" fill-opacity="0.16" stroke="#60a5fa" stroke-width="3"/>
       <path d="M12 32c0 4.4 9 8 20 8s20-3.6 20-8" stroke="#60a5fa" stroke-width="3"/>`,
    ),
  },
  {
    id: "builtin-ip-phone",
    name: "IP Phone",
    category: "devices",
    builtIn: true,
    dataUrl: svgDataUrl(
      `<rect x="12" y="18" width="40" height="34" rx="5" fill="#1e293b" stroke="#94a3b8" stroke-width="2.2"/>
       <rect x="26" y="24" width="20" height="14" rx="2" fill="#0ea5e9" fill-opacity="0.35" stroke="#38bdf8" stroke-width="1.6"/>
       <rect x="15" y="12" width="9" height="36" rx="4" fill="#334155" stroke="#cbd5e1" stroke-width="2"/>
       <circle cx="30" cy="44" r="1.6" fill="#cbd5e1"/><circle cx="36" cy="44" r="1.6" fill="#cbd5e1"/><circle cx="42" cy="44" r="1.6" fill="#cbd5e1"/>`,
    ),
  },
  {
    id: "builtin-printer",
    name: "Printer",
    category: "devices",
    builtIn: true,
    dataUrl: svgDataUrl(
      `<rect x="18" y="10" width="28" height="14" rx="2" fill="#e2e8f0" stroke="#94a3b8" stroke-width="2"/>
       <rect x="8" y="24" width="48" height="20" rx="4" fill="#334155" stroke="#94a3b8" stroke-width="2.2"/>
       <rect x="18" y="38" width="28" height="16" rx="2" fill="#f8fafc" stroke="#94a3b8" stroke-width="2"/>
       <path d="M23 44h18M23 49h12" stroke="#64748b" stroke-width="2" stroke-linecap="round"/>
       <circle cx="47" cy="31" r="2" fill="#22c55e"/>`,
    ),
  },
  {
    id: "builtin-mobile",
    name: "Mobile",
    category: "devices",
    builtIn: true,
    dataUrl: svgDataUrl(
      `<rect x="20" y="8" width="24" height="48" rx="4.5" fill="#1e293b" stroke="#60a5fa" stroke-width="2.6"/>
       <rect x="24" y="15" width="16" height="30" rx="1.5" fill="#0284c7" fill-opacity="0.32"/>
       <circle cx="32" cy="50" r="2" fill="#94a3b8"/>`,
    ),
  },

  // ── General Stamps ───────────────────────────────────────
  {
    id: "builtin-check",
    name: "Check",
    category: "general",
    builtIn: true,
    dataUrl: svgDataUrl(
      `<circle cx="32" cy="32" r="26" fill="#22c55e" fill-opacity="0.18" stroke="#22c55e" stroke-width="4"/><path d="M20 33l8 8 16-18" stroke="#22c55e" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>`,
    ),
  },
  {
    id: "builtin-warn",
    name: "Warning",
    category: "general",
    builtIn: true,
    dataUrl: svgDataUrl(
      `<path d="M32 8L58 54H6L32 8z" fill="#f59e0b" fill-opacity="0.18" stroke="#f59e0b" stroke-width="4" stroke-linejoin="round"/><path d="M32 24v14" stroke="#f59e0b" stroke-width="4.5" stroke-linecap="round"/><circle cx="32" cy="46" r="2.8" fill="#f59e0b"/>`,
    ),
  },
  {
    id: "builtin-star",
    name: "Star",
    category: "general",
    builtIn: true,
    dataUrl: svgDataUrl(
      `<path d="M32 7l7.5 15.2L56 24.6l-12 11.7 2.8 16.5L32 45l-14.8 7.8L20 36.3 8 24.6l16.5-2.4L32 7z" fill="#eab308" fill-opacity="0.22" stroke="#eab308" stroke-width="3.5" stroke-linejoin="round"/>`,
    ),
  },
  {
    id: "builtin-info",
    name: "Info",
    category: "general",
    builtIn: true,
    dataUrl: svgDataUrl(
      `<circle cx="32" cy="32" r="26" fill="#3b82f6" fill-opacity="0.18" stroke="#3b82f6" stroke-width="4"/><circle cx="32" cy="20" r="2.8" fill="#3b82f6"/><path d="M32 29v16" stroke="#3b82f6" stroke-width="4.5" stroke-linecap="round"/>`,
    ),
  },
  {
    id: "builtin-idea",
    name: "Idea",
    category: "general",
    builtIn: true,
    dataUrl: svgDataUrl(
      `<path d="M32 10a15 15 0 0 0-9 27c1.6 1.3 2.5 3.1 2.7 5H38.3c.2-1.9 1.1-3.7 2.7-5A15 15 0 0 0 32 10z" fill="#facc15" fill-opacity="0.22" stroke="#facc15" stroke-width="3.5" stroke-linejoin="round"/><path d="M26 49h12M28 55h8" stroke="#facc15" stroke-width="3.5" stroke-linecap="round"/>`,
    ),
  },
  {
    id: "builtin-flag",
    name: "Flag",
    category: "general",
    builtIn: true,
    dataUrl: svgDataUrl(
      `<path d="M16 10v44" stroke="#f87171" stroke-width="4" stroke-linecap="round"/><path d="M16 12h30l-7 10 7 10H16V12z" fill="#ef4444" fill-opacity="0.25" stroke="#ef4444" stroke-width="3.5" stroke-linejoin="round"/>`,
    ),
  },
  {
    id: "builtin-target",
    name: "Target",
    category: "general",
    builtIn: true,
    dataUrl: svgDataUrl(
      `<circle cx="32" cy="32" r="24" stroke="#ef4444" stroke-width="3.5"/><circle cx="32" cy="32" r="14" stroke="#f87171" stroke-width="3.5"/><circle cx="32" cy="32" r="5" fill="#ef4444"/>`,
    ),
  },
  {
    id: "builtin-lock",
    name: "Lock",
    category: "general",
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

export function createObjectItem(
  name: string,
  dataUrl: string,
): ObjectLibraryItem {
  const cleanName = name.replace(/\.[^.]+$/, "").slice(0, 32) || "Object";
  return {
    id: `obj-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: cleanName,
    dataUrl,
    builtIn: false,
  };
}
