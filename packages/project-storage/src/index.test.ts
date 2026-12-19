import { describe, expect, it } from "vitest";
import { strToU8, unzipSync } from "fflate";
import {
  createEmptyPage,
  createEmptyProject,
  isZipArchive,
  parseProject,
  readProjectArchive,
  serializeProject,
  writeProjectArchive,
} from "./index";

describe("project-storage", () => {
  it("creates, serializes, and parses a flat JSON snapshot round-trip", () => {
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

  it("writes and reads a valid ZIP-based .pcanvas archive matching blueprint layout", () => {
    const project = createEmptyProject("Office Network");
    project.pages.push(createEmptyPage("VLAN Layout", 1));
    project.pages[0]!.scene = { elements: [{ id: "rect-1", type: "rectangle" }] };

    const archive = writeProjectArchive(project);
    expect(isZipArchive(archive)).toBe(true);

    const entries = unzipSync(archive);
    expect(entries["manifest.json"]).toBeDefined();
    expect(entries["project.json"]).toBeDefined();
    expect(entries["pages/page-001.json"]).toBeDefined();
    expect(entries["pages/page-002.json"]).toBeDefined();
    expect(entries["metadata/history.json"]).toBeDefined();

    const restored = readProjectArchive(archive);
    expect(restored.manifest.name).toBe("Office Network");
    expect(restored.pages).toHaveLength(2);
    expect(restored.pages[0]?.scene).toEqual({
      elements: [{ id: "rect-1", type: "rectangle" }],
    });
    expect(restored.pages[1]?.name).toBe("VLAN Layout");
  });

  it("supports legacy Sprint 1 flat-JSON .pcanvas files seamlessly", () => {
    const project = createEmptyProject("Legacy Doc");
    const legacyBytes = strToU8(serializeProject(project));
    expect(isZipArchive(legacyBytes)).toBe(false);

    const restored = readProjectArchive(legacyBytes);
    expect(restored.manifest.name).toBe("Legacy Doc");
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
