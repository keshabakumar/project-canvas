import { describe, expect, it } from "vitest";
import {
  ProjectDocumentSchema,
  transitionOverlayState,
  DisplayInfoSchema,
  resolveToolbarDockState,
} from "./index";

describe("overlay state machine", () => {
  it("transitions from inactive to drawing on ACTIVATE", () => {
    expect(transitionOverlayState("inactive", "ACTIVATE")).toBe("drawing");
  });

  it("toggles between drawing and click-through", () => {
    expect(transitionOverlayState("drawing", "ENTER_CLICK_THROUGH")).toBe("click-through");
    expect(transitionOverlayState("click-through", "ENTER_DRAWING")).toBe("drawing");
  });

  it("supports freezing from active modes and unfreezing to drawing", () => {
    expect(transitionOverlayState("drawing", "FREEZE")).toBe("frozen");
    expect(transitionOverlayState("click-through", "FREEZE")).toBe("frozen");
    expect(transitionOverlayState("frozen", "UNFREEZE")).toBe("drawing");
  });

  it("ignores invalid transitions without throwing", () => {
    expect(transitionOverlayState("inactive", "ENTER_CLICK_THROUGH")).toBe("inactive");
    expect(transitionOverlayState("inactive", "DEACTIVATE")).toBe("inactive");
  });

  it("deactivates from any active state", () => {
    expect(transitionOverlayState("drawing", "DEACTIVATE")).toBe("inactive");
    expect(transitionOverlayState("click-through", "DEACTIVATE")).toBe("inactive");
    expect(transitionOverlayState("frozen", "DEACTIVATE")).toBe("inactive");
  });
});

describe("shared schemas", () => {
  it("validates a minimal ProjectDocument", () => {
    const parsed = ProjectDocumentSchema.safeParse({
      manifest: {
        schemaVersion: 1,
        appVersion: "0.1.0",
        id: "proj-1",
        name: "Network Architecture",
        createdAt: "2026-12-19T00:00:00.000Z",
        updatedAt: "2026-12-19T00:00:00.000Z",
      },
      pages: [
        {
          id: "page-1",
          name: "Page 1",
          orderIndex: 0,
          engine: "excalidraw",
          scene: { elements: [] },
        },
      ],
    });
    expect(parsed.success).toBe(true);
  });

  it("rejects empty pages array", () => {
    const parsed = ProjectDocumentSchema.safeParse({
      manifest: {
        schemaVersion: 1,
        appVersion: "0.1.0",
        id: "proj-1",
        name: "Empty",
        createdAt: "2026-12-19T00:00:00.000Z",
        updatedAt: "2026-12-19T00:00:00.000Z",
      },
      pages: [],
    });
    expect(parsed.success).toBe(false);
  });

  it("requires positive display scaleFactor", () => {
    const parsed = DisplayInfoSchema.safeParse({
      id: 1,
      label: "Primary",
      bounds: { x: 0, y: 0, width: 1920, height: 1080 },
      workArea: { x: 0, y: 0, width: 1920, height: 1040 },
      scaleFactor: 0,
      primary: true,
    });
    expect(parsed.success).toBe(false);
  });
});

describe("resolveToolbarDockState", () => {
  const workArea = { x: 0, y: 0, width: 1920, height: 1040 };

  it("switches to vertical left when placed near the left edge", () => {
    expect(
      resolveToolbarDockState(
        { x: 10, y: 400, width: 42, height: 420 },
        workArea,
        "horizontal",
        "bottom",
      ),
    ).toEqual({ orientation: "vertical", edge: "left" });
  });

  it("switches to vertical right when placed near the right edge", () => {
    expect(
      resolveToolbarDockState(
        { x: 1860, y: 420, width: 42, height: 420 },
        workArea,
        "horizontal",
        "bottom",
      ),
    ).toEqual({ orientation: "vertical", edge: "right" });
  });

  it("switches to horizontal top when placed near the top edge", () => {
    expect(
      resolveToolbarDockState(
        { x: 700, y: 12, width: 480, height: 42 },
        workArea,
        "vertical",
        "right",
      ),
    ).toEqual({ orientation: "horizontal", edge: "top" });
  });

  it("switches to horizontal bottom when placed near the bottom edge", () => {
    expect(
      resolveToolbarDockState(
        { x: 700, y: 980, width: 480, height: 42 },
        workArea,
        "vertical",
        "left",
      ),
    ).toEqual({ orientation: "horizontal", edge: "bottom" });
  });

  it("switches a wide horizontal bar touching the left edge to vertical left (regression)", () => {
    expect(
      resolveToolbarDockState(
        { x: 0, y: 330, width: 468, height: 42 },
        { x: 0, y: 0, width: 1280, height: 720 },
        "horizontal",
        "bottom",
      ),
    ).toEqual({ orientation: "vertical", edge: "left" });
  });

  it("switches a wide horizontal bar touching the right edge to vertical right", () => {
    expect(
      resolveToolbarDockState(
        { x: 812, y: 330, width: 468, height: 42 },
        { x: 0, y: 0, width: 1280, height: 720 },
        "horizontal",
        "bottom",
      ),
    ).toEqual({ orientation: "vertical", edge: "right" });
  });

  it("switches a tall vertical bar touching the top edge to horizontal top", () => {
    expect(
      resolveToolbarDockState(
        { x: 500, y: 0, width: 42, height: 468 },
        { x: 0, y: 0, width: 1280, height: 720 },
        "vertical",
        "left",
      ),
    ).toEqual({ orientation: "horizontal", edge: "top" });
  });

  it("preserves current orientation when floating in the center", () => {
    expect(
      resolveToolbarDockState(
        { x: 720, y: 480, width: 480, height: 42 },
        workArea,
        "vertical",
        "left",
      ),
    ).toEqual({ orientation: "vertical", edge: "left" });
  });
});
