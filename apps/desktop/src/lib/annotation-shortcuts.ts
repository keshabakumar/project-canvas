import type {
  OverlayAction,
  OverlayTool,
  OverlayToolState,
  ToolbarPopover,
} from "@project-canvas/shared-types";

export const ANNOTATION_TOOL_KEYMAP: Record<
  string,
  { tool: OverlayTool; borderRadius?: number }
> = {
  m: { tool: "select" },
  c: { tool: "circle-select" },
  q: { tool: "marquee" },
  h: { tool: "pan" },
  b: { tool: "pen" },
  p: { tool: "pen" },
  k: { tool: "highlighter" },
  e: { tool: "eraser" },
  i: { tool: "eyedropper" },
  l: { tool: "line" },
  a: { tool: "arrow" },
  w: { tool: "cable" },
  r: { tool: "rect", borderRadius: 0 },
  u: { tool: "rect", borderRadius: 16 },
  o: { tool: "ellipse" },
  n: { tool: "diamond" },
  t: { tool: "text" },
  s: { tool: "sticky" },
};

export interface AnnotationShortcutCallbacks {
  getToolState: () => OverlayToolState;
  updateTool: (patch: Partial<OverlayToolState>) => void;
  sendAction: (action: OverlayAction) => void;
  togglePopover: (popover: Exclude<ToolbarPopover, "none">) => void;
  triggerUploadImage: () => void;
  onEscape: () => void;
  onDesktopCursor: () => void;
}

export function isTypingTarget(target: EventTarget | null): boolean {
  if (!target || !(target instanceof HTMLElement)) return false;
  return (
    target.tagName === "INPUT" ||
    target.tagName === "TEXTAREA" ||
    target.isContentEditable
  );
}

/**
 * Unified keyboard shortcut handler shared by both the floating annotation
 * toolbar window and the transparent overlay canvas window so shortcuts work
 * regardless of which annotation window currently holds focus.
 */
export function handleAnnotationKeyDown(
  e: KeyboardEvent,
  cb: AnnotationShortcutCallbacks,
): boolean {
  if (isTypingTarget(e.target)) return false;

  const key = e.key.toLowerCase();

  if (key === "v") {
    e.preventDefault();
    cb.onDesktopCursor();
    return true;
  }

  if (e.key === "Escape") {
    e.preventDefault();
    cb.onEscape();
    return true;
  }

  if (e.ctrlKey || e.metaKey) {
    if (key === "z") {
      e.preventDefault();
      cb.sendAction(e.shiftKey ? "redo" : "undo");
      return true;
    }
    if (key === "y") {
      e.preventDefault();
      cb.sendAction("redo");
      return true;
    }
    if (key === "=" || key === "+") {
      e.preventDefault();
      cb.sendAction("zoom-in");
      return true;
    }
    if (key === "-") {
      e.preventDefault();
      cb.sendAction("zoom-out");
      return true;
    }
    if (key === "0") {
      e.preventDefault();
      cb.sendAction("zoom-reset");
      return true;
    }
    return false;
  }

  if (e.altKey) return false;

  // Shift+O toggles the Objects Library popover on the floating toolbar
  if (e.shiftKey && key === "o") {
    e.preventDefault();
    cb.togglePopover("objects");
    return true;
  }

  if (e.shiftKey && key !== "+" && key !== "?") return false;

  if (key === "g") {
    e.preventDefault();
    cb.triggerUploadImage();
    return true;
  }
  if (key === "x") {
    e.preventDefault();
    const cur = cb.getToolState();
    cb.updateTool({ color: cur.fill ?? "transparent", fill: cur.color });
    return true;
  }
  if (key === "d") {
    e.preventDefault();
    cb.updateTool({ color: "#ef4444", fill: "transparent" });
    return true;
  }
  if (key === "[") {
    e.preventDefault();
    const cur = cb.getToolState();
    cb.updateTool({
      strokeWidth: Math.max(1, Number((cur.strokeWidth - 1).toFixed(1))),
    });
    return true;
  }
  if (key === "]") {
    e.preventDefault();
    const cur = cb.getToolState();
    cb.updateTool({
      strokeWidth: Math.min(32, Number((cur.strokeWidth + 1).toFixed(1))),
    });
    return true;
  }
  if (key === "+" || key === "=") {
    e.preventDefault();
    cb.sendAction("zoom-in");
    return true;
  }
  if (key === "-") {
    e.preventDefault();
    cb.sendAction("zoom-out");
    return true;
  }

  const mapped = ANNOTATION_TOOL_KEYMAP[key];
  if (mapped) {
    e.preventDefault();
    cb.updateTool(mapped);
    return true;
  }

  return false;
}
