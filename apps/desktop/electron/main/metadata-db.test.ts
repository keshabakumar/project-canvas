import { afterEach, describe, expect, it } from "vitest";
import { createEmptyPage, createEmptyProject } from "@project-canvas/project-storage";
import { MetadataDatabase } from "./metadata-db";

describe("MetadataDatabase (SQLite)", () => {
  let db: MetadataDatabase | null = null;

  afterEach(() => {
    db?.close();
    db = null;
  });

  it("persists projects, page counts, and recent order", () => {
    db = new MetadataDatabase(":memory:");
    const p1 = createEmptyProject("First Canvas");
    p1.pages.push(createEmptyPage("Page 2", 1));
    db.upsertProject(p1, "C:/projects/first.pcanvas");

    const p2 = createEmptyProject("Second Canvas");
    db.upsertProject(p2, "C:/projects/second.pcanvas");

    const recent = db.getRecentProjects(10);
    expect(recent).toHaveLength(2);
    expect(recent[0]?.name).toBe("Second Canvas");
    expect(recent[1]?.name).toBe("First Canvas");
    expect(recent[1]?.pageCount).toBe(2);
  });

  it("stores and updates settings key/value pairs", () => {
    db = new MetadataDatabase(":memory:");
    expect(db.getSetting("theme")).toBeNull();
    db.setSetting("theme", "dark");
    expect(db.getSetting("theme")).toBe("dark");
    db.setSetting("theme", "light");
    expect(db.getSetting("theme")).toBe("light");
  });
});
