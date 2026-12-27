/**
 * OS-backed API-key storage. Plaintext never belongs in snapshots, SQLite, or logs.
 * Implementations live on the desktop boundary; `@daily/core` does not import this.
 */
export interface SecretStore {
  readonly backendName: string;
  isAvailable(): Promise<boolean>;
  hasApiKey(): Promise<boolean>;
  /** Main-process only. Never send the result to the renderer. */
  readApiKey(): Promise<string | null>;
  saveApiKey(plain: string): Promise<void>;
  clearApiKey(): Promise<void>;
}

export function normalizeApiKey(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) {
    throw new Error("API key 不能为空。");
  }
  if (trimmed.length > 4096) {
    throw new Error("API key 过长。");
  }
  return trimmed;
}

/** In-memory stand-in for unit tests. Not used by the packaged Electron main process. */
export function createMemorySecretStore(options: { available?: boolean } = {}): SecretStore {
  let stored: string | null = null;
  const available = options.available ?? true;
  return {
    backendName: "memory-test",
    async isAvailable() {
      return available;
    },
    async hasApiKey() {
      return stored != null;
    },
    async readApiKey() {
      return stored;
    },
    async saveApiKey(plain: string) {
      if (!available) {
        throw new Error("本机安全存储不可用，未保存密钥。");
      }
      stored = normalizeApiKey(plain);
    },
    async clearApiKey() {
      stored = null;
    },
  };
}
