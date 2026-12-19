import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { createEmptyProject } from "@project-canvas/project-storage";
import { AutosaveManager } from "./autosave-manager";

describe("AutosaveManager", () => {
  let tmpDir = "";

  afterEach(async () => {
    if (tmpDir) {
      await fs.rm(tmpDir, { recursive: true, force: true });
      tmpDir = "";
    }
  });

  it("writes, lists, restores, and deletes crash-recovery snapshots", async () => {
    tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "pcanvas-autosave-"));
    const manager = new AutosaveManager(tmpDir);
    const project = createEmptyProject("Unsaved Draft");

    await manager.writeSnapshot(project, "C:/docs/draft.pcanvas");

    const list = await manager.listSnapshots();
    expect(list).toHaveLength(1);
    expect(list[0]?.projectName).toBe("Unsaved Draft");
    expect(list[0]?.originalPath).toBe("C:/docs/draft.pcanvas");

    const restored = await manager.readSnapshot(project.manifest.id);
    expect(restored?.document.manifest.name).toBe("Unsaved Draft");

    await manager.deleteSnapshot(project.manifest.id);
    expect(await manager.listSnapshots()).toHaveLength(0);
  });
});
