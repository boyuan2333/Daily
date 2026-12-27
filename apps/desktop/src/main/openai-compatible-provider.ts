import {
  InterventionResponseSilent,
  InterventionWindow,
  type InterventionRequest,
  type InterventionResponse,
} from "@daily/core";
import { InterventionSystemPrompt } from "./intervention-prompt.js";
import {
  extractChatCompletionContent,
  parseInterventionResponseJson,
} from "./parse-intervention-response.js";

/** Default cloud call budget; injectable via options for fast tests. */
export const DefaultInterventionFetchTimeoutMs = 15_000;

export interface AsyncInterventionProvider {
  suggest(request: InterventionRequest): Promise<InterventionResponse>;
}

export interface OpenAiCompatibleProviderOptions {
  readonly getEndpoint: () => string;
  readonly getModel: () => string;
  readonly getApiKey: () => Promise<string | null>;
  readonly fetchImpl?: typeof fetch;
  /** Abort hanging fetches. Defaults to DefaultInterventionFetchTimeoutMs. */
  readonly timeoutMs?: number;
}

function schemaWindow(window: InterventionWindow): string {
  switch (window) {
    case InterventionWindow.ColdStart:
      return "cold_start";
    case InterventionWindow.Stall:
      return "stall";
    case InterventionWindow.Closure:
      return "closure";
    default:
      return "silent";
  }
}

export function toSchemaRequest(request: InterventionRequest): Record<string, unknown> {
  return {
    schemaVersion: request.schemaVersion,
    window: schemaWindow(request.window),
    telemetry: request.telemetry,
    taskContext: request.taskContext,
  };
}

function chatCompletionsUrl(endpoint: string): string {
  return endpoint.endsWith("/chat/completions") ? endpoint : `${endpoint}/chat/completions`;
}

function redact(text: string, secret: string | null): string {
  if (!secret) {
    return text;
  }
  return text.split(secret).join("[redacted]");
}

/**
 * Real cloud adapter: OpenAI-compatible chat completions.
 * Tests inject fetch + a local HTTP server; production uses global fetch.
 */
export function createOpenAiCompatibleProvider(
  options: OpenAiCompatibleProviderOptions,
): AsyncInterventionProvider {
  const fetchImpl = options.fetchImpl ?? fetch;
  const timeoutMs = options.timeoutMs ?? DefaultInterventionFetchTimeoutMs;
  return {
    async suggest(request: InterventionRequest): Promise<InterventionResponse> {
      const apiKey = await options.getApiKey();
      if (!apiKey) {
        return InterventionResponseSilent;
      }
      const endpoint = options.getEndpoint();
      const model = options.getModel();
      const abort = new AbortController();
      const timer = setTimeout(() => abort.abort(), timeoutMs);
      try {
        const response = await fetchImpl(chatCompletionsUrl(endpoint), {
          method: "POST",
          headers: {
            "content-type": "application/json",
            authorization: `Bearer ${apiKey}`,
          },
          body: JSON.stringify({
            model,
            temperature: 0,
            response_format: { type: "json_object" },
            messages: [
              { role: "system", content: InterventionSystemPrompt },
              { role: "user", content: JSON.stringify(toSchemaRequest(request)) },
            ],
          }),
          signal: abort.signal,
        });
        if (!response.ok) {
          throw new Error(redact(`provider HTTP ${response.status}`, apiKey));
        }
        const body = (await response.json()) as unknown;
        const content = extractChatCompletionContent(body);
        if (content == null) {
          return InterventionResponseSilent;
        }
        return parseInterventionResponseJson(content);
      } finally {
        clearTimeout(timer);
      }
    },
  };
}
