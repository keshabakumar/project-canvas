import { describe, expect, it } from "vitest";
import {
  ProjectDocumentSchema,
  transitionOverlayState,
  DisplayInfoSchema,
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
