import fs from "node:fs/promises";
import path from "node:path";

/** Configurable OpenAI-compatible defaults; not a locked vendor choice. */
export const DefaultAiEndpoint = "https://api.openai.com/v1";
export const DefaultAiModel = "gpt-4o-mini";

export interface AiProviderConfig {
  readonly endpoint: string;
  readonly model: string;
}

const CONFIG_FILE = "ai-provider-config.json";

export function defaultAiProviderConfig(): AiProviderConfig {
  return { endpoint: DefaultAiEndpoint, model: DefaultAiModel };
}

export function parseAiEndpoint(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) {
    return null;
  }
  try {
    const url = new URL(trimmed);
    if (url.protocol !== "http:" && url.protocol !== "https:") {
      return null;
    }
    if (url.username || url.password) {
      return null;
    }
    return trimmed.replace(/\/+$/, "");
  } catch {
    return null;
  }
}

export function parseAiModel(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 200) {
    return null;
  }
  return trimmed;
}

export function parseAiProviderConfig(raw: unknown): AiProviderConfig | null {
  if (raw == null || typeof raw !== "object" || Array.isArray(raw)) {
    return null;
  }
  const record = raw as Record<string, unknown>;
  if ("apiKey" in record || "key" in record || "secret" in record) {
    return null;
  }
  const endpoint = typeof record.endpoint === "string" ? parseAiEndpoint(record.endpoint) : null;
  const model = typeof record.model === "string" ? parseAiModel(record.model) : null;
  if (endpoint == null || model == null) {
    return null;
  }
  return { endpoint, model };
}

export function applyAiConfigOverrides(
  base: AiProviderConfig,
  env: NodeJS.ProcessEnv = process.env,
): AiProviderConfig {
  const endpoint = env.DAILY_AI_ENDPOINT?.trim()
    ? parseAiEndpoint(env.DAILY_AI_ENDPOINT)
    : base.endpoint;
  const model = env.DAILY_AI_MODEL?.trim() ? parseAiModel(env.DAILY_AI_MODEL) : base.model;
  return {
    endpoint: endpoint ?? base.endpoint,
    model: model ?? base.model,
  };
}

export async function loadAiProviderConfig(userDataDir: string): Promise<AiProviderConfig> {
  const filePath = path.join(userDataDir, CONFIG_FILE);
  try {
    const text = await fs.readFile(filePath, "utf8");
    const parsed = parseAiProviderConfig(JSON.parse(text) as unknown);
    return applyAiConfigOverrides(parsed ?? defaultAiProviderConfig());
  } catch {
    return applyAiConfigOverrides(defaultAiProviderConfig());
  }
}

export async function saveAiProviderConfig(
  userDataDir: string,
  config: AiProviderConfig,
): Promise<void> {
  const parsed = parseAiProviderConfig(config);
  if (parsed == null) {
    throw new Error("服务地址或模型名称无效，未保存。");
  }
  await fs.mkdir(userDataDir, { recursive: true });
  await fs.writeFile(
    path.join(userDataDir, CONFIG_FILE),
    `${JSON.stringify({ endpoint: parsed.endpoint, model: parsed.model }, null, 2)}\n`,
    "utf8",
  );
}
