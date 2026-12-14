import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import initSqlJs, { type Database, type SqlJsStatic } from "sql.js";
import { AppState } from "../domain/models.js";
import { documentToState, parseStateDocument, serializeStateDocument } from "./state-document.js";
import { NodeSqliteFileBackend, type SqliteFileBackend } from "./sqlite-file-backend.js";
import type { StateStore } from "./state-store.js";

const require = createRequire(import.meta.url);

let sqlJsPromise: Promise<SqlJsStatic> | null = null;

function loadSqlJs(): Promise<SqlJsStatic> {
  if (!sqlJsPromise) {
    const wasmPath = join(dirname(require.resolve("sql.js")), "sql-wasm.wasm");
    sqlJsPromise = initSqlJs({
      locateFile: () => wasmPath,
    });
  }
  return sqlJsPromise;
}

export type SqliteStateStoreOptions = {
  beforeCommit?: () => void | Promise<void>;
};

/**
 * Single local SQLite store (sql.js) behind StateStore.
 * Fresh schema — no migration from the old C# Microsoft.Data.Sqlite files.
 */
export class SqliteStateStore implements StateStore {
  private readonly beforeCommit?: () => void | Promise<void>;

  constructor(
    private readonly backend: SqliteFileBackend,
    options?: SqliteStateStoreOptions,
  ) {
    this.beforeCommit = options?.beforeCommit;
  }

  /** Convenience for Node/Electron tests and hosts that own a file path. */
  static forPath(databasePath: string, beforeCommit?: () => void | Promise<void>): SqliteStateStore {
    return new SqliteStateStore(new NodeSqliteFileBackend(databasePath), { beforeCommit });
  }

  async save(state: AppState): Promise<void> {
    const SQL = await loadSqlJs();
    const existing = await this.backend.read();
    const db = existing ? new SQL.Database(existing) : new SQL.Database();
    try {
      this.ensureSchema(db);
      db.run("BEGIN IMMEDIATE;");
      try {
        const payload = serializeStateDocument(state);
        db.run(
          `
          INSERT INTO app_state (id, payload)
          VALUES (1, $payload)
          ON CONFLICT(id) DO UPDATE SET payload = excluded.payload;
          `,
          { $payload: payload },
        );
        if (this.beforeCommit) {
          await this.beforeCommit();
        }
        db.run("COMMIT;");
      } catch (error) {
        try {
          db.run("ROLLBACK;");
        } catch {
          // Ignore rollback errors after a failed transaction.
        }
        throw error;
      }

      const exported = db.export();
      await this.backend.write(exported);
    } finally {
      db.close();
    }
  }

  async load(): Promise<AppState> {
    const SQL = await loadSqlJs();
    const existing = await this.backend.read();
    if (!existing) {
      return AppState.create();
    }

    const db = new SQL.Database(existing);
    try {
      this.ensureSchema(db);
      const result = db.exec("SELECT payload FROM app_state WHERE id = 1;");
      if (result.length === 0 || result[0]!.values.length === 0) {
        return AppState.create();
      }
      const payload = result[0]!.values[0]![0];
      if (payload == null) {
        return AppState.create();
      }
      if (typeof payload !== "string") {
        throw new Error("The persisted application state is invalid.");
      }
      return documentToState(parseStateDocument(payload));
    } finally {
      db.close();
    }
  }

  /** Test helper: mutate the JSON document while keeping the SQLite wrapper. */
  async mutatePayload(mutate: (document: Record<string, unknown>) => void): Promise<void> {
    const SQL = await loadSqlJs();
    const existing = await this.backend.read();
    if (!existing) {
      throw new Error("Cannot mutate payload before the database exists.");
    }
    const db = new SQL.Database(existing);
    try {
      this.ensureSchema(db);
      const result = db.exec("SELECT payload FROM app_state WHERE id = 1;");
      const payload = result[0]?.values[0]?.[0];
      if (typeof payload !== "string") {
        throw new Error("The persisted application state is invalid.");
      }
      const document = JSON.parse(payload) as Record<string, unknown>;
      mutate(document);
      db.run(
        `UPDATE app_state SET payload = $payload WHERE id = 1;`,
        { $payload: JSON.stringify(document) },
      );
      await this.backend.write(db.export());
    } finally {
      db.close();
    }
  }

  private ensureSchema(db: Database): void {
    db.run(`
      PRAGMA journal_mode = WAL;
      PRAGMA synchronous = FULL;
      CREATE TABLE IF NOT EXISTS app_state (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        payload TEXT NOT NULL
      );
    `);
  }
}
