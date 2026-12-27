import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { AddressInfo } from "node:net";
import { afterEach, describe, expect, it } from "vitest";
import { InterventionActionKind, InterventionWindow, type InterventionRequest } from "@daily/core";
import { parseAiProviderConfig } from "../src/main/ai-provider-config.js";
import {
  createOpenAiCompatibleProvider,
  toSchemaRequest,
} from "../src/main/openai-compatible-provider.js";
import { parseInterventionResponseJson } from "../src/main/parse-intervention-response.js";
import { createMemorySecretStore } from "../src/main/secret-store.js";

const servers: Array<{ close: () => Promise<void> }> = [];

afterEach(async () => {
  while (servers.length) {
    const server = servers.pop();
    if (server) {
      await server.close();
    }
  }
});

function sampleRequest(): InterventionRequest {
  return {
    schemaVersion: 1,
    window: InterventionWindow.ColdStart,
    telemetry: {
      minutesSinceLastCompletion: null,
      pauseOrDeferCountOnCurrentStep: 0,
      editsSinceLastCompletionOnCurrentStep: 0,
      recentCompletionCount: 0,
    },
    taskContext: {
      routeTitle: "晨间接续演示",
      stepIndex: 1,
      stepCount: 3,
      actionText: "打开笔记应用",
      completionStandard: "笔记窗口可见",
      doNotDo: "不要打开聊天",
      fallbackAction: null,
      justCompletedActionText: null,
      captureRawText: null,
    },
  };
}

async function listen(
  handler: (req: IncomingMessage, res: ServerResponse, body: string) => void,
): Promise<{ url: string; calls: { count: number; auth: string | null; body: string | null } }> {
  const calls = { count: 0, auth: null as string | null, body: null as string | null };
  const server = createServer((req, res) => {
    const chunks: Buffer[] = [];
    req.on("data", (chunk) => chunks.push(chunk as Buffer));
    req.on("end", () => {
      calls.count += 1;
      calls.auth = typeof req.headers.authorization === "string" ? req.headers.authorization : null;
      calls.body = Buffer.concat(chunks).toString("utf8");
      handler(req, res, calls.body);
    });
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address() as AddressInfo;
  servers.push({
    close: () =>
      new Promise((resolve, reject) => server.close((error) => (error ? reject(error) : resolve()))),
  });
  return { url: `http://127.0.0.1:${address.port}/v1`, calls };
}

describe("OpenAI-compatible provider adapter", () => {
  it("schema_request_uses_snake_case_window_and_omits_secrets", () => {
    const payload = toSchemaRequest(sampleRequest());
    expect(payload.window).toBe("cold_start");
    expect(JSON.stringify(payload)).not.toMatch(/apiKey|Bearer|secret/i);
  });

  it("parses_schema_micro_split_json", () => {
    const parsed = parseInterventionResponseJson({
      action: "MICRO_SPLIT",
      microSplit: {
        candidates: [
          {
            actionText: "先打开笔记窗口",
            completionStandard: "窗口已在前台",
            doNotDo: "不要刷消息",
            isFiveMinuteStarter: true,
          },
        ],
      },
    });
    expect(parsed.action).toBe(InterventionActionKind.MicroSplit);
    expect(parsed.microSplit?.candidates).toHaveLength(1);
  });

  it("rejects_config_that_tries_to_embed_a_key", () => {
    expect(
      parseAiProviderConfig({
        endpoint: "https://api.openai.com/v1",
        model: "gpt-4o-mini",
        apiKey: "should-not-be-here",
      }),
    ).toBeNull();
  });

  it("mock_http_returns_micro_split_through_real_adapter", async () => {
    const secrets = createMemorySecretStore();
    await secrets.saveApiKey("test-local-key");
    const mock = await listen((_req, res) => {
      res.writeHead(200, { "content-type": "application/json" });
      res.end(
        JSON.stringify({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  action: "MICRO_SPLIT",
                  microSplit: {
                    candidates: [
                      {
                        actionText: "先打开笔记窗口",
                        completionStandard: "窗口已在前台",
                        doNotDo: "不要刷消息",
                        isFiveMinuteStarter: true,
                      },
                    ],
                  },
                }),
              },
            },
          ],
        }),
      );
    });

    const provider = createOpenAiCompatibleProvider({
      getEndpoint: () => mock.url,
      getModel: () => "mock-model",
      getApiKey: () => secrets.readApiKey(),
    });
    const response = await provider.suggest(sampleRequest());
    expect(mock.calls.count).toBe(1);
    expect(mock.calls.auth).toBe("Bearer test-local-key");
    expect(mock.calls.body).toContain("cold_start");
    expect(mock.calls.body).not.toContain("test-local-key");
    expect(response.action).toBe(InterventionActionKind.MicroSplit);
  });

  it("missing_key_does_not_call_http", async () => {
    const secrets = createMemorySecretStore();
    const mock = await listen((_req, res) => {
      res.writeHead(500);
      res.end();
    });
    const provider = createOpenAiCompatibleProvider({
      getEndpoint: () => mock.url,
      getModel: () => "mock-model",
      getApiKey: () => secrets.readApiKey(),
    });
    const response = await provider.suggest(sampleRequest());
    expect(mock.calls.count).toBe(0);
    expect(response.action).toBe(InterventionActionKind.Silent);
  });
});
