import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { AddressInfo } from "node:net";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  GuideScreen,
  MemoryStateStore,
  PendingSuggestionKind,
  PendingSuggestionStatus,
  SqliteStateStore,
} from "@daily/core";
import { DesktopAppController } from "../src/main/desktop-app-controller.js";
import { createOpenAiCompatibleProvider } from "../src/main/openai-compatible-provider.js";
import { createMemorySecretStore } from "../src/main/secret-store.js";

const tempDirs: string[] = [];
const servers: Array<{ close: () => Promise<void> }> = [];
const SECRET = "unit-test-secret-key-do-not-leak";

afterEach(async () => {
  while (servers.length) {
    const server = servers.pop();
    if (server) {
      await server.close();
    }
  }
  while (tempDirs.length) {
    const dir = tempDirs.pop();
    if (dir) {
      rmSync(dir, { recursive: true, force: true });
    }
  }
});

async function startMockProvider(): Promise<{
  url: string;
  calls: { count: number };
}> {
  const calls = { count: 0 };
  const server = createServer((req: IncomingMessage, res: ServerResponse) => {
    const chunks: Buffer[] = [];
    req.on("data", (chunk) => chunks.push(chunk as Buffer));
    req.on("end", () => {
      calls.count += 1;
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
                      {
                        actionText: "写下标题一行",
                        completionStandard: "标题已落笔",
                        doNotDo: "不要扩成大纲",
                        isFiveMinuteStarter: false,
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
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address() as AddressInfo;
  servers.push({
    close: () =>
      new Promise((resolve, reject) => server.close((error) => (error ? reject(error) : resolve()))),
  });
  return { url: `http://127.0.0.1:${address.port}/v1`, calls };
}

function controllerWithMock(url: string, secrets = createMemorySecretStore()) {
  return new DesktopAppController(new MemoryStateStore(), {
    secrets,
    config: { endpoint: url, model: "mock-model" },
    provider: createOpenAiCompatibleProvider({
      getEndpoint: () => url,
      getModel: () => "mock-model",
      getApiKey: () => secrets.readApiKey(),
    }),
  });
}

describe("Desktop cloud AI step 6", () => {
  it("default_off_makes_zero_outbound_calls_and_shows_no_ghosts", async () => {
    const mock = await startMockProvider();
    const controller = controllerWithMock(mock.url);
    await controller.load();
    await controller.seedDemo();
    await controller.preparePlanningSuggestions(new Date("2026-12-16T08:00:00.000Z"));
    const snap = controller.setMode("planning");
    expect(snap.aiInterventionEnabled).toBe(false);
    expect(mock.calls.count).toBe(0);
    expect(snap.planning.routeDetail?.ghost.isVisible).toBe(false);
  });

  it("enabled_without_key_makes_zero_outbound_calls_and_shows_no_ghosts", async () => {
    const mock = await startMockProvider();
    const controller = controllerWithMock(mock.url);
    await controller.load();
    await controller.seedDemo();
    await controller.setAiInterventionEnabled(true);
    await controller.preparePlanningSuggestions(new Date("2026-12-16T08:00:00.000Z"));
    const snap = controller.setMode("planning");
    expect(snap.apiKeyConfigured).toBe(false);
    expect(mock.calls.count).toBe(0);
    expect(snap.planning.routeDetail?.ghost.isVisible).toBe(false);
  });

  it("enabled_with_key_creates_planning_ghost_from_real_adapter_not_guide", async () => {
    const mock = await startMockProvider();
    const secrets = createMemorySecretStore();
    const controller = controllerWithMock(mock.url, secrets);
    await controller.load();
    await controller.seedDemo();
    await controller.saveApiKey(SECRET);
    const before = controller.snapshot().execution;
    const stepCount = controller.session.state.route(before.activeRouteId!).steps.length;
    await controller.setAiInterventionEnabled(true);
    await controller.preparePlanningSuggestions(new Date("2026-12-16T08:00:00.000Z"));

    expect(mock.calls.count).toBeGreaterThan(0);
    const planning = controller.setMode("planning");
    expect(planning.planning.routeDetail?.ghost.isVisible).toBe(true);
    expect(planning.planning.routeDetail?.ghost.items[0]?.kind).toBe(
      PendingSuggestionKind.MicroSplit,
    );
    expect(controller.session.state.route(before.activeRouteId!).steps).toHaveLength(stepCount);
    expect(controller.snapshot().execution).toEqual(before);

    const guide = controller.setMode("guide");
    expect(guide.guide.screen).toBe(GuideScreen.CurrentAction);
    expect("ghost" in guide.guide).toBe(false);
    expect(guide.guide.action).toBe("打开笔记应用");
    expect(JSON.stringify(guide)).not.toContain(SECRET);
    expect(JSON.stringify(planning)).not.toContain(SECRET);
  });

  it("provider_failure_does_not_change_execution_state", async () => {
    const calls = { count: 0 };
    const server = createServer((_req, res) => {
      calls.count += 1;
      res.writeHead(500);
      res.end("nope");
    });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    const address = server.address() as AddressInfo;
    servers.push({
      close: () =>
        new Promise((resolve, reject) =>
          server.close((error) => (error ? reject(error) : resolve())),
        ),
    });
    const url = `http://127.0.0.1:${address.port}/v1`;
    const secrets = createMemorySecretStore();
    const controller = controllerWithMock(url, secrets);
    await controller.load();
    await controller.seedDemo();
    await controller.saveApiKey(SECRET);
    const before = controller.snapshot().execution;
    await controller.setAiInterventionEnabled(true);
    await controller.preparePlanningSuggestions(new Date("2026-12-16T08:00:00.000Z"));
    expect(calls.count).toBeGreaterThan(0);
    expect(controller.snapshot().execution).toEqual(before);
    expect(controller.session.state.pendingSuggestions).toHaveLength(0);
  });

  it("clearing_key_stops_further_outbound_calls", async () => {
    const mock = await startMockProvider();
    const secrets = createMemorySecretStore();
    const controller = controllerWithMock(mock.url, secrets);
    await controller.load();
    await controller.seedDemo();
    await controller.saveApiKey(SECRET);
    await controller.setAiInterventionEnabled(true);
    await controller.preparePlanningSuggestions(new Date("2026-12-16T08:00:00.000Z"));
    const afterFirst = mock.calls.count;
    expect(afterFirst).toBeGreaterThan(0);

    await controller.clearApiKey();
    const pending = controller.session.state.pendingSuggestions.filter(
      (item) => item.status === PendingSuggestionStatus.Pending,
    );
    for (const item of pending) {
      await controller.strikePendingSuggestion(item.id);
    }
    await controller.preparePlanningSuggestions(new Date("2026-12-16T08:05:00.000Z"));
    expect(mock.calls.count).toBe(afterFirst);
    expect(controller.snapshot().apiKeyConfigured).toBe(false);
    expect(controller.setMode("planning").planning.routeDetail?.ghost.isVisible).toBe(false);
  });

  it("saved_key_is_absent_from_sqlite_snapshot_and_status", async () => {
    const dir = mkdtempSync(join(tmpdir(), "daily-desktop-step6-"));
    tempDirs.push(dir);
    const dbPath = join(dir, "state.sqlite");
    const mock = await startMockProvider();
    const secrets = createMemorySecretStore();
    const controller = new DesktopAppController(SqliteStateStore.forPath(dbPath), {
      secrets,
      config: { endpoint: mock.url, model: "mock-model" },
      provider: createOpenAiCompatibleProvider({
        getEndpoint: () => mock.url,
        getModel: () => "mock-model",
        getApiKey: () => secrets.readApiKey(),
      }),
    });
    await controller.load();
    await controller.seedDemo();
    const snap = await controller.saveApiKey(SECRET);
    expect(JSON.stringify(snap)).not.toContain(SECRET);
    expect(snap.apiKeyConfigured).toBe(true);
    expect(snap.statusMessage ?? "").not.toContain(SECRET);

    const dbBytes = readFileSync(dbPath);
    expect(dbBytes.includes(Buffer.from(SECRET, "utf8"))).toBe(false);
    expect(dbBytes.toString("utf8")).not.toContain(SECRET);
  });
});
