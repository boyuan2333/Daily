import { randomUUID } from "node:crypto";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { deleteSqliteDatabaseFiles } from "../../src/persistence/sqlite-file-backend.js";

export function newDatabasePath(prefix = "daily-core"): string {
  return join(tmpdir(), `${prefix}-${randomUUID().replaceAll("-", "")}.db`);
}

export function cleanupDatabase(path: string): void {
  deleteSqliteDatabaseFiles(path);
}
