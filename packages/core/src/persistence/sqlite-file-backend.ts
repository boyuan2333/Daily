import { mkdirSync, readFileSync, renameSync, unlinkSync, writeFileSync, existsSync } from "node:fs";
import { dirname } from "node:path";

/**
 * Pluggable durable bytes backend so the same SQLite store can run on
 * Node/Electron (filesystem) and later mobile (secure/filesystem plugins).
 */
export interface SqliteFileBackend {
  read(): Promise<Uint8Array | null>;
  /** Must fully replace previous bytes only after the new payload is durable. */
  write(data: Uint8Array): Promise<void>;
}

/** Node / Electron-main filesystem backend with temp-file + rename replacement. */
export class NodeSqliteFileBackend implements SqliteFileBackend {
  constructor(readonly path: string) {}

  async read(): Promise<Uint8Array | null> {
    if (!existsSync(this.path)) {
      return null;
    }
    return new Uint8Array(readFileSync(this.path));
  }

  async write(data: Uint8Array): Promise<void> {
    const directory = dirname(this.path);
    mkdirSync(directory, { recursive: true });
    const temporary = `${this.path}.tmp-${process.pid}-${Date.now()}`;
    writeFileSync(temporary, data);
    renameSync(temporary, this.path);
  }
}

export function deleteSqliteDatabaseFiles(path: string): void {
  for (const candidate of [path, `${path}-wal`, `${path}-shm`, `${path}.tmp`]) {
    if (existsSync(candidate)) {
      unlinkSync(candidate);
    }
  }
}
