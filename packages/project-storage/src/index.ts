import {
  ProjectDocumentSchema,
  type ProjectDocument,
  type ProjectPage,
} from "@project-canvas/shared-types";

export const PROJECT_FILE_EXTENSION = ".pcanvas";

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
    engine: "excalidraw",
    scene: {
      elements: [],
      appState: {},
      files: {},
    },
  };
}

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
