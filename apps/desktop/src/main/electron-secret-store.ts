import { safeStorage } from "electron";
import fs from "node:fs/promises";
import path from "node:path";
import { normalizeApiKey, type SecretStore } from "./secret-store.js";

const KEY_FILE = "ai-api-key.safe";

/**
 * Electron `safeStorage` (OS keychain / DPAPI / libsecret).
 * Writes an encrypted blob beside userData; never a plaintext config file.
 */
export function createElectronSafeStorageSecretStore(userDataDir: string): SecretStore {
  const filePath = path.join(userDataDir, KEY_FILE);

  const encryptionReady = (): boolean => {
    try {
      return safeStorage.isEncryptionAvailable();
    } catch {
      return false;
    }
  };

  return {
    backendName: "electron-safeStorage",
    async isAvailable() {
      return encryptionReady();
    },
    async hasApiKey() {
      if (!encryptionReady()) {
        return false;
      }
      try {
        const blob = await fs.readFile(filePath);
        if (blob.byteLength === 0) {
          return false;
        }
        const plain = safeStorage.decryptString(blob);
        return plain.trim().length > 0;
      } catch {
        return false;
      }
    },
    async readApiKey() {
      if (!encryptionReady()) {
        return null;
      }
      try {
        const blob = await fs.readFile(filePath);
        const plain = safeStorage.decryptString(blob).trim();
        return plain.length > 0 ? plain : null;
      } catch {
        return null;
      }
    },
    async saveApiKey(plain: string) {
      if (!encryptionReady()) {
        throw new Error("本机安全存储不可用，未保存密钥。");
      }
      const key = normalizeApiKey(plain);
      const encrypted = safeStorage.encryptString(key);
      await fs.mkdir(userDataDir, { recursive: true });
      await fs.writeFile(filePath, encrypted);
    },
    async clearApiKey() {
      try {
        await fs.unlink(filePath);
      } catch (error) {
        const code = (error as NodeJS.ErrnoException).code;
        if (code !== "ENOENT") {
          throw error;
        }
      }
    },
  };
}
