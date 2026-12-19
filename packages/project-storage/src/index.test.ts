import { describe, expect, it } from "vitest";
import {
  createEmptyPage,
  createEmptyProject,
  parseProject,
  serializeProject,
} from "./index";

describe("project-storage", () => {
  it("creates, serializes, and parses a .pcanvas document round-trip", () => {
    const project = createEmptyProject("Sprint Planning");
    const page2 = createEmptyPage("Architecture", 1);
    project.pages.push(page2);

    const json = serializeProject(project);
    const restored = parseProject(json);

    expect(restored.manifest.name).toBe("Sprint Planning");
    expect(restored.manifest.schemaVersion).toBe(1);
    expect(restored.pages).toHaveLength(2);
    expect(restored.pages[1]?.name).toBe("Architecture");
  });

  it("throws on malformed JSON payloads", () => {
    expect(() => parseProject("{ not valid json")).toThrow();
  });

  it("rejects documents with invalid schemaVersion", () => {
    expect(() =>
      parseProject(
        JSON.stringify({
          manifest: {
            schemaVersion: 99,
            appVersion: "0.1.0",
            id: "p1",
            name: "Bad",
            createdAt: "2026-12-19T00:00:00.000Z",
            updatedAt: "2026-12-19T00:00:00.000Z",
          },
          pages: [{ id: "pg1", name: "P1", orderIndex: 0, engine: "excalidraw", scene: {} }],
        }),
      ),
    ).toThrow();
  });
});
