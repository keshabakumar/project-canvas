/**
 * Returns crisp, dual-contrast (dark outer stroke + light fill/highlight) SVG data-URL
 * CSS cursors matched to the active drawing/annotation tool, anchored at each tool's tip.
 */

function svgCursor(svgBody: string, hotX: number, hotY: number, fallback: string, size = 24): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" fill="none">${svgBody}</svg>`;
  return `url("data:image/svg+xml;utf8,${encodeURIComponent(svg)}") ${hotX} ${hotY}, ${fallback}`;
}

function safeHex(color: string | undefined, fallback: string): string {
  if (!color || color === "transparent") return fallback;
  return /^#[0-9a-f]{3,8}$/i.test(color) ? color : fallback;
}

export function getToolCursor(tool: string, color?: string): string {
  switch (tool) {
    case "select":
      return "default";
    case "pan":
      return "grab";
    case "zoom":
      return "zoom-in";
    case "text":
      return "text";

    case "pen": {
      const tip = safeHex(color, "#3b82f6");
      return svgCursor(
        `<path d="M4 20l1.6-5.2L16.4 4a2.1 2.1 0 0 1 3 3L8.6 17.8 4 20z" fill="#ffffff" stroke="#0f172a" stroke-width="1.8" stroke-linejoin="round"/>
         <path d="M14.2 6.2l3 3" stroke="#0f172a" stroke-width="1.6"/>
         <path d="M4 20l1.4-4.2 2.8 2.8L4 20z" fill="${tip}" stroke="#0f172a" stroke-width="1.2" stroke-linejoin="round"/>`,
        3,
        20,
        "crosshair",
      );
    }

    case "marker":
    case "highlighter": {
      const tip = safeHex(color, "#facc15");
      return svgCursor(
        `<path d="M5 19l-1-4 11-11 5 5-11 11-4-1z" fill="#fef9c3" stroke="#0f172a" stroke-width="1.7" stroke-linejoin="round"/>
         <path d="M4 15l5 5-4 1.5-2-2L4 15z" fill="${tip}" stroke="#0f172a" stroke-width="1.3" stroke-linejoin="round"/>
         <path d="M12.5 6.5l5 5" stroke="#0f172a" stroke-width="1.5"/>`,
        3,
        21,
        "crosshair",
      );
    }

    case "eraser":
      return svgCursor(
        `<path d="M4.2 14.8l8.8-8.8a2 2 0 0 1 2.8 0l4.2 4.2a2 2 0 0 1 0 2.8l-7.2 7.2H7.6l-3.4-3.4a1.4 1.4 0 0 1 0-2z" fill="#ffffff" stroke="#0f172a" stroke-width="1.8" stroke-linejoin="round"/>
         <path d="M10.4 8.6l6.2 6.2-3.8 3.8H7.6l-3.2-3.2 6-6.8z" fill="#fda4af" stroke="#0f172a" stroke-width="1.3" stroke-linejoin="round"/>
         <path d="M12.8 20.2h7.6" stroke="#0f172a" stroke-width="2" stroke-linecap="round"/>
         <path d="M12.8 20.2h7.6" stroke="#f8fafc" stroke-width="0.9" stroke-linecap="round"/>`,
        5,
        20,
        "cell",
      );

    case "eyedropper":
      return svgCursor(
        `<path d="M4 20l2-5 9.5-9.5a2.5 2.5 0 0 1 3.5 3.5L9.5 18.5 4 20z" fill="#ffffff" stroke="#0f172a" stroke-width="1.7" stroke-linejoin="round"/>
         <path d="M12.5 7l4.5 4.5" stroke="#0f172a" stroke-width="2" stroke-linecap="round"/>
         <circle cx="4.5" cy="19.5" r="1.4" fill="#3b82f6"/>`,
        3,
        20,
        "crosshair",
      );

    case "marquee":
      return svgCursor(
        `<path d="M9 3v12M3 9h12" stroke="#0f172a" stroke-width="3" stroke-linecap="round"/>
         <path d="M9 3v12M3 9h12" stroke="#ffffff" stroke-width="1.4" stroke-linecap="round"/>
         <rect x="13" y="13" width="8" height="8" rx="1" fill="rgba(255,255,255,0.65)" stroke="#0f172a" stroke-width="1.4" stroke-dasharray="2.2 1.8"/>`,
        9,
        9,
        "crosshair",
      );

    case "circle-select":
      return svgCursor(
        `<path d="M9 3v12M3 9h12" stroke="#0f172a" stroke-width="3" stroke-linecap="round"/>
         <path d="M9 3v12M3 9h12" stroke="#ffffff" stroke-width="1.4" stroke-linecap="round"/>
         <circle cx="17" cy="17" r="4.5" fill="rgba(255,255,255,0.65)" stroke="#0f172a" stroke-width="1.4" stroke-dasharray="2.2 1.8"/>`,
        9,
        9,
        "crosshair",
      );

    case "line":
      return svgCursor(
        `<path d="M9 3v12M3 9h12" stroke="#0f172a" stroke-width="3" stroke-linecap="round"/>
         <path d="M9 3v12M3 9h12" stroke="#ffffff" stroke-width="1.4" stroke-linecap="round"/>
         <path d="M13 21l8-8" stroke="#0f172a" stroke-width="3" stroke-linecap="round"/>
         <path d="M13 21l8-8" stroke="#ffffff" stroke-width="1.4" stroke-linecap="round"/>`,
        9,
        9,
        "crosshair",
      );

    case "arrow":
      return svgCursor(
        `<path d="M9 3v12M3 9h12" stroke="#0f172a" stroke-width="3" stroke-linecap="round"/>
         <path d="M9 3v12M3 9h12" stroke="#ffffff" stroke-width="1.4" stroke-linecap="round"/>
         <path d="M13 21l8-8M16 13h5v5" stroke="#0f172a" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
         <path d="M13 21l8-8M16 13h5v5" stroke="#ffffff" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/>`,
        9,
        9,
        "crosshair",
      );

    case "cable":
      return svgCursor(
        `<path d="M9 3v12M3 9h12" stroke="#0f172a" stroke-width="3" stroke-linecap="round"/>
         <path d="M9 3v12M3 9h12" stroke="#ffffff" stroke-width="1.4" stroke-linecap="round"/>
         <path d="M12 20c3-5 6-2 9-7" stroke="#0f172a" stroke-width="3" stroke-linecap="round"/>
         <path d="M12 20c3-5 6-2 9-7" stroke="#38bdf8" stroke-width="1.6" stroke-linecap="round"/>
         <circle cx="12" cy="20" r="1.8" fill="#ffffff" stroke="#0f172a" stroke-width="1"/>
         <circle cx="21" cy="13" r="1.8" fill="#ffffff" stroke="#0f172a" stroke-width="1"/>`,
        9,
        9,
        "crosshair",
      );

    case "rect":
    case "round-rect":
      return svgCursor(
        `<path d="M9 3v12M3 9h12" stroke="#0f172a" stroke-width="3" stroke-linecap="round"/>
         <path d="M9 3v12M3 9h12" stroke="#ffffff" stroke-width="1.4" stroke-linecap="round"/>
         <rect x="13" y="13" width="8" height="8" rx="${tool === "round-rect" ? 2.5 : 0.8}" fill="rgba(255,255,255,0.75)" stroke="#0f172a" stroke-width="1.5"/>`,
        9,
        9,
        "crosshair",
      );

    case "ellipse":
      return svgCursor(
        `<path d="M9 3v12M3 9h12" stroke="#0f172a" stroke-width="3" stroke-linecap="round"/>
         <path d="M9 3v12M3 9h12" stroke="#ffffff" stroke-width="1.4" stroke-linecap="round"/>
         <circle cx="17" cy="17" r="4.3" fill="rgba(255,255,255,0.75)" stroke="#0f172a" stroke-width="1.5"/>`,
        9,
        9,
        "crosshair",
      );

    case "diamond":
      return svgCursor(
        `<path d="M9 3v12M3 9h12" stroke="#0f172a" stroke-width="3" stroke-linecap="round"/>
         <path d="M9 3v12M3 9h12" stroke="#ffffff" stroke-width="1.4" stroke-linecap="round"/>
         <path d="M17 12.5L21.5 17 17 21.5 12.5 17z" fill="rgba(255,255,255,0.75)" stroke="#0f172a" stroke-width="1.5" stroke-linejoin="round"/>`,
        9,
        9,
        "crosshair",
      );

    case "sticky":
      return svgCursor(
        `<path d="M4 4h14v10l-4 4H4V4z" fill="#fef08a" stroke="#0f172a" stroke-width="1.6" stroke-linejoin="round"/>
         <path d="M14 14h4l-4 4v-4z" fill="#f59e0b" stroke="#0f172a" stroke-width="1.2" stroke-linejoin="round"/>`,
        4,
        4,
        "copy",
      );

    default:
      return "crosshair";
  }
}
