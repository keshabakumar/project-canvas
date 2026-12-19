import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";
import type {
  ProjectDocument,
  ProjectSummary,
  RecordingRecord,
} from "@project-canvas/shared-types";

const SCHEMA_VERSION = 1;

const INIT_SQL = `
CREATE TABLE IF NOT EXISTS schema_migrations (
  version INTEGER PRIMARY KEY,
  applied_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS projects (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  path TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS pages (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL,
  name TEXT NOT NULL,
  order_index INTEGER NOT NULL,
  FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS layers (
  id TEXT PRIMARY KEY,
  page_id TEXT NOT NULL,
  name TEXT NOT NULL,
  visible INTEGER NOT NULL DEFAULT 1,
  locked INTEGER NOT NULL DEFAULT 0,
  FOREIGN KEY (page_id) REFERENCES pages(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS assets (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL,
  file_path TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS recordings (
  id TEXT PRIMARY KEY,
  project_id TEXT,
  file_path TEXT NOT NULL,
  duration INTEGER NOT NULL DEFAULT 0,
  FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS pdf_documents (
  id TEXT PRIMARY KEY,
  project_id TEXT,
  source_path TEXT NOT NULL,
  FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS annotations (
  id TEXT PRIMARY KEY,
  document_id TEXT NOT NULL,
  page_number INTEGER NOT NULL,
  data TEXT NOT NULL,
  FOREIGN KEY (document_id) REFERENCES pdf_documents(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS templates (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  data TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS recent_projects (
  project_id TEXT PRIMARY KEY,
  last_opened_at TEXT NOT NULL,
  FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_pages_project ON pages(project_id, order_index);
CREATE INDEX IF NOT EXISTS idx_recent_opened ON recent_projects(last_opened_at DESC);
`;

export class MetadataDatabase {
  private readonly db: DatabaseSync;

  constructor(dbPath: string) {
    if (dbPath !== ":memory:") {
      fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    }
    this.db = new DatabaseSync(dbPath);
    if (dbPath !== ":memory:") {
      this.db.exec("PRAGMA journal_mode = WAL;");
    }
    this.db.exec("PRAGMA foreign_keys = ON;");
    this.migrate();
  }

  private migrate(): void {
    this.db.exec(INIT_SQL);
    const existing = this.db
      .prepare("SELECT version FROM schema_migrations WHERE version = ?")
      .get(SCHEMA_VERSION) as { version: number } | undefined;
    if (!existing) {
      this.db
        .prepare("INSERT INTO schema_migrations (version, applied_at) VALUES (?, ?)")
        .run(SCHEMA_VERSION, new Date().toISOString());
    }
  }

  upsertProject(document: ProjectDocument, filePath: string): void {
    const now = new Date().toISOString();
    const { id, name, createdAt, updatedAt } = document.manifest;

    this.db.exec("BEGIN IMMEDIATE");
    try {
      // Remove any stale row pointing to the same path with a different id
      const existingByPath = this.db
        .prepare("SELECT id FROM projects WHERE path = ? AND id != ?")
        .get(filePath, id) as { id: string } | undefined;
      if (existingByPath) {
        this.db.prepare("DELETE FROM projects WHERE id = ?").run(existingByPath.id);
      }

      this.db
        .prepare(
          `INSERT INTO projects (id, name, path, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?)
           ON CONFLICT(id) DO UPDATE SET
             name = excluded.name,
             path = excluded.path,
             updated_at = excluded.updated_at`,
        )
        .run(id, name, filePath, createdAt, updatedAt);

      this.db.prepare("DELETE FROM pages WHERE project_id = ?").run(id);
      const insertPage = this.db.prepare(
        "INSERT INTO pages (id, project_id, name, order_index) VALUES (?, ?, ?, ?)",
      );
      for (const page of document.pages) {
        insertPage.run(page.id, id, page.name, page.orderIndex);
      }

      this.db
        .prepare(
          `INSERT INTO recent_projects (project_id, last_opened_at)
           VALUES (?, ?)
           ON CONFLICT(project_id) DO UPDATE SET last_opened_at = excluded.last_opened_at`,
        )
        .run(id, now);

      this.db.exec("COMMIT");
    } catch (err) {
      this.db.exec("ROLLBACK");
      throw err;
    }
  }

  importLegacyRecentProjects(items: ProjectSummary[]): void {
    const countRow = this.db.prepare("SELECT COUNT(*) AS count FROM projects").get() as {
      count: number;
    };
    if (countRow.count > 0 || items.length === 0) return;

    this.db.exec("BEGIN IMMEDIATE");
    try {
      const insertProject = this.db.prepare(
        `INSERT OR IGNORE INTO projects (id, name, path, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?)`,
      );
      const insertRecent = this.db.prepare(
        `INSERT OR IGNORE INTO recent_projects (project_id, last_opened_at)
         VALUES (?, ?)`,
      );
      for (const item of items) {
        insertProject.run(item.id, item.name, item.filePath, item.updatedAt, item.updatedAt);
        insertRecent.run(item.id, item.updatedAt);
      }
      this.db.exec("COMMIT");
    } catch (err) {
      this.db.exec("ROLLBACK");
      throw err;
    }
  }

  getRecentProjects(limit = 12): ProjectSummary[] {
    const rows = this.db
      .prepare(
        `SELECT
           p.id,
           p.name,
           p.path AS filePath,
           p.updated_at AS updatedAt,
           COALESCE(COUNT(pg.id), 1) AS pageCount
         FROM recent_projects r
         INNER JOIN projects p ON p.id = r.project_id
         LEFT JOIN pages pg ON pg.project_id = p.id
         GROUP BY p.id
         ORDER BY r.last_opened_at DESC, r.rowid DESC
         LIMIT ?`,
      )
      .all(limit) as Array<{
      id: string;
      name: string;
      filePath: string;
      updatedAt: string;
      pageCount: number;
    }>;

    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      filePath: row.filePath,
      updatedAt: row.updatedAt,
      pageCount: Math.max(1, Number(row.pageCount)),
    }));
  }

  getSetting(key: string): string | null {
    const row = this.db
      .prepare("SELECT value FROM settings WHERE key = ?")
      .get(key) as { value: string } | undefined;
    return row?.value ?? null;
  }

  setSetting(key: string, value: string): void {
    this.db
      .prepare(
        `INSERT INTO settings (key, value)
         VALUES (?, ?)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
      )
      .run(key, value);
  }

  insertRecording(id: string, filePath: string, durationSeconds: number): void {
    this.db
      .prepare(
        `INSERT OR REPLACE INTO recordings (id, project_id, file_path, duration)
         VALUES (?, NULL, ?, ?)`,
      )
      .run(id, filePath, Math.max(0, Math.round(durationSeconds)));
  }

  listRecordings(): Array<Pick<RecordingRecord, "id" | "filePath" | "durationSeconds">> {
    const rows = this.db
      .prepare("SELECT id, file_path AS filePath, duration AS durationSeconds FROM recordings ORDER BY rowid DESC")
      .all() as Array<{ id: string; filePath: string; durationSeconds: number }>;
    return rows;
  }

  deleteRecording(id: string): string | null {
    const row = this.db
      .prepare("SELECT file_path AS filePath FROM recordings WHERE id = ?")
      .get(id) as { filePath: string } | undefined;
    this.db.prepare("DELETE FROM recordings WHERE id = ?").run(id);
    return row?.filePath ?? null;
  }

  close(): void {
    this.db.close();
  }
}
