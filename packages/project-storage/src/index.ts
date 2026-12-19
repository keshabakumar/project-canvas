import { strFromU8, strToU8, unzipSync, zipSync, type Zippable } from "fflate";
import { z } from "zod";
import {
  ProjectDocumentSchema,
  ProjectManifestSchema,
  ProjectPageSchema,
  type ProjectDocument,
  type ProjectPage,
} from "@project-canvas/shared-types";

export const PROJECT_FILE_EXTENSION = ".pcanvas";

const ProjectIndexSchema = z.object({
  pages: z
    .array(
      z.object({
        id: z.string().min(1),
        name: z.string().min(1),
        orderIndex: z.number().int().min(0),
        engine: z.enum(["excalidraw", "canvas"]).default("excalidraw"),
        file: z.string().min(1),
      }),
    )
    .min(1),
});

function pageFileName(orderIndex: number): string {
  const padded = String(orderIndex + 1).padStart(3, "0");
  return `pages/page-${padded}.json`;
}

export function isZipArchive(bytes: Uint8Array): boolean {
  return (
    bytes.length >= 4 &&
    bytes[0] === 0x50 &&
    bytes[1] === 0x4b &&
    (bytes[2] === 0x03 || bytes[2] === 0x05 || bytes[2] === 0x07)
  );
}

export function createEmptyProject(name = "Untitled Canvas", appVersion = "0.1.0"): ProjectDocument {
  const now = new Date().toISOString();
  const id = `proj-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  return {
    manifest: {
      schemaVersion: 1,
      appVersion,
      id,
      name,
      createdAt: now,
      updatedAt: now,
    },
    pages: [createEmptyPage("Page 1", 0)],
  };
}

export function createEmptyPage(name: string, orderIndex: number): ProjectPage {
  return {
    id: `page-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    name,
    orderIndex,
    engine: "canvas",
    scene: {
      elements: [],
      gridStyle: "none",
      zoom: 1,
      offsetX: 0,
      offsetY: 0,
    },
  };
}

/**
 * Serializes a ProjectDocument as a flat JSON string (used for lightweight
 * crash-recovery snapshots).
 */
export function serializeProject(document: ProjectDocument): string {
  const validated = ProjectDocumentSchema.parse({
    ...document,
    manifest: {
      ...document.manifest,
      updatedAt: new Date().toISOString(),
    },
  });
  return JSON.stringify(validated, null, 2);
}

export function parseProject(raw: string): ProjectDocument {
  const parsed: unknown = JSON.parse(raw);
  return ProjectDocumentSchema.parse(parsed);
}

/**
 * Writes a portable ZIP-based `.pcanvas` archive matching the blueprint layout:
 * manifest.json, project.json, pages/page-001.json, metadata/history.json, and asset folders.
 */
export function writeProjectArchive(document: ProjectDocument): Uint8Array {
  const now = new Date().toISOString();
  const validated = ProjectDocumentSchema.parse({
    ...document,
    manifest: {
      ...document.manifest,
      updatedAt: now,
    },
  });

  const sortedPages = [...validated.pages]
    .sort((a, b) => a.orderIndex - b.orderIndex)
    .map((page, index) => ({ ...page, orderIndex: index }));

  const pageIndexEntries = sortedPages.map((page) => ({
    id: page.id,
    name: page.name,
    orderIndex: page.orderIndex,
    engine: page.engine,
    file: pageFileName(page.orderIndex),
  }));

  const files: Zippable = {
    "manifest.json": strToU8(JSON.stringify(validated.manifest, null, 2)),
    "project.json": strToU8(JSON.stringify({ pages: pageIndexEntries }, null, 2)),
    "metadata/history.json": strToU8(
      JSON.stringify(
        {
          lastSavedAt: now,
          appVersion: validated.manifest.appVersion,
          pageCount: sortedPages.length,
        },
        null,
        2,
      ),
    ),
    "assets/images/.keep": new Uint8Array(0),
    "assets/icons/.keep": new Uint8Array(0),
    "assets/attachments/.keep": new Uint8Array(0),
    "thumbnails/.keep": new Uint8Array(0),
  };

  for (const page of sortedPages) {
    files[pageFileName(page.orderIndex)] = strToU8(JSON.stringify(page, null, 2));
  }

  return zipSync(files, { level: 6 });
}

/**
 * Reads a `.pcanvas` archive (ZIP format), with backwards-compatible fallback
 * for legacy Sprint 1 flat-JSON `.pcanvas` files.
 */
export function readProjectArchive(bytes: Uint8Array): ProjectDocument {
  if (!isZipArchive(bytes)) {
    return parseProject(strFromU8(bytes));
  }

  const entries = unzipSync(bytes);
  const manifestRaw = entries["manifest.json"];
  const projectRaw = entries["project.json"];

  if (!manifestRaw || !projectRaw) {
    throw new Error("Invalid .pcanvas archive: missing manifest.json or project.json.");
  }

  const manifest = ProjectManifestSchema.parse(JSON.parse(strFromU8(manifestRaw)));
  const index = ProjectIndexSchema.parse(JSON.parse(strFromU8(projectRaw)));

  const pages: ProjectPage[] = index.pages
    .sort((a, b) => a.orderIndex - b.orderIndex)
    .map((entry) => {
      const pageRaw = entries[entry.file];
      if (!pageRaw) {
        throw new Error(`Invalid .pcanvas archive: missing page entry ${entry.file}.`);
      }
      return ProjectPageSchema.parse(JSON.parse(strFromU8(pageRaw)));
    });

  return ProjectDocumentSchema.parse({ manifest, pages });
}
