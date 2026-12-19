import fs from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import {
  ProjectDocumentSchema,
  type ProjectDocument,
  type RecoverySnapshotSummary,
} from "@project-canvas/shared-types";

const StoredSnapshotSchema = z.object({
  projectId: z.string().min(1),
  originalPath: z.string().nullable(),
  savedAt: z.string(),
  document: ProjectDocumentSchema,
});

function sanitizeId(projectId: string): string {
  const safe = projectId.replace(/[^a-zA-Z0-9_-]/g, "_");
  if (!safe || safe.length > 120) {
    throw new Error("Invalid project ID for recovery snapshot.");
  }
  return safe;
}

export class AutosaveManager {
  constructor(private readonly recoveryDir: string) {}

  private snapshotPath(projectId: string): string {
    return path.join(this.recoveryDir, `${sanitizeId(projectId)}.json`);
  }

  async writeSnapshot(document: ProjectDocument, originalPath: string | null): Promise<void> {
    await fs.mkdir(this.recoveryDir, { recursive: true });
    const targetPath = this.snapshotPath(document.manifest.id);
    const payload = JSON.stringify({
      projectId: document.manifest.id,
      originalPath,
      savedAt: new Date().toISOString(),
      document,
    });

    const tempPath = `${targetPath}.tmp-${process.pid}-${Date.now()}`;
    await fs.writeFile(tempPath, payload, "utf8");
    await fs.rename(tempPath, targetPath);
  }

  async listSnapshots(): Promise<RecoverySnapshotSummary[]> {
    let entries: string[];
    try {
      entries = await fs.readdir(this.recoveryDir);
    } catch {
      return [];
    }

    const summaries: RecoverySnapshotSummary[] = [];
    for (const file of entries) {
      if (!file.endsWith(".json")) continue;
      try {
        const raw = await fs.readFile(path.join(this.recoveryDir, file), "utf8");
        const parsed = StoredSnapshotSchema.parse(JSON.parse(raw));
        summaries.push({
          projectId: parsed.projectId,
          projectName: parsed.document.manifest.name,
          originalPath: parsed.originalPath,
          savedAt: parsed.savedAt,
          pageCount: parsed.document.pages.length,
        });
      } catch {
        // Ignore corrupted or incomplete recovery files
      }
    }

    return summaries.sort((a, b) => b.savedAt.localeCompare(a.savedAt));
  }

  async readSnapshot(
    projectId: string,
  ): Promise<{ originalPath: string | null; document: ProjectDocument } | null> {
    try {
      const raw = await fs.readFile(this.snapshotPath(projectId), "utf8");
      const parsed = StoredSnapshotSchema.parse(JSON.parse(raw));
      return {
        originalPath: parsed.originalPath,
        document: parsed.document,
      };
    } catch {
      return null;
    }
  }

  async deleteSnapshot(projectId: string): Promise<void> {
    try {
      await fs.unlink(this.snapshotPath(projectId));
    } catch {
      // Missing snapshot is fine
    }
  }
}
