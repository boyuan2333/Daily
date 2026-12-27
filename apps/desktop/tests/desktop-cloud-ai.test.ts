import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { AddressInfo } from "node:net";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  assembleIntervention,
  BehavioralEventKind,
  GuideScreen,
  InterventionActionKind,
  InterventionWindow,
  MemoryStateStore,
  PendingSuggestionKind,
  PendingSuggestionStatus,
  SqliteStateStore,
  makeInterventionResponse,
  type InterventionRequest,
  type InterventionResponse,
} from "@daily/core";
import { DesktopAppController } from "../src/main/desktop-app-controller.js";
import {
  createOpenAiCompatibleProvider,
  type AsyncInterventionProvider,
} from "../src/main/openai-compatible-provider.js";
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

/** After GuideStepShown, cold start is closed; edit enough times to open Stall. */
async function openStallWindow(
  controller: DesktopAppController,
  baseNow: Date = new Date("2026-12-16T08:00:00.000Z"),
): Promise<void> {
  const routeId = controller.snapshot().execution.activeRouteId!;
  const route = controller.session.state.route(routeId);
  for (let i = 0; i < 3; i++) {
    await controller.saveRoute(
      {
        routeId,
        title: route.title,
        steps: route.steps.map((step, index) => ({
          id: step.id,
          action: index === 0 ? `${route.steps[0]!.action}·${i}` : step.action,
          completionStandard: step.completionStandard,
          doNotDo: step.doNotDo,
          fallbackAction: step.fallbackAction,
          isCompleted: step.isCompleted,
        })),
      },
      new Date(baseNow.getTime() + (i + 1) * 1000),
    );
  }
  await controller.flushPendingInterventions();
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
    await controller.flushPendingInterventions();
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
    await openStallWindow(controller);
    await controller.saveApiKey(SECRET);
    const before = controller.snapshot().execution;
    const stepCount = controller.session.state.route(before.activeRouteId!).steps.length;
    await controller.setAiInterventionEnabled(true);
    await controller.preparePlanningSuggestions(new Date("2026-12-16T08:00:00.000Z"));
    await controller.flushPendingInterventions();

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
    expect(guide.guide.action).toContain("打开笔记应用");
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
    await openStallWindow(controller);
    await controller.saveApiKey(SECRET);
    const before = controller.snapshot().execution;
    await controller.setAiInterventionEnabled(true);
    await controller.preparePlanningSuggestions(new Date("2026-12-16T08:00:00.000Z"));
    await controller.flushPendingInterventions();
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
    await openStallWindow(controller);
    await controller.saveApiKey(SECRET);
    await controller.setAiInterventionEnabled(true);
    await controller.preparePlanningSuggestions(new Date("2026-12-16T08:00:00.000Z"));
    await controller.flushPendingInterventions();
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
    await controller.flushPendingInterventions();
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

const microSplitResponse: InterventionResponse = makeInterventionResponse(
  InterventionActionKind.MicroSplit,
  {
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
  },
);

describe("Desktop cloud AI step 6 regression bugs", () => {
  it("slow_provider_does_not_block_completeCurrentStep_and_times_out", async () => {
    const secrets = createMemorySecretStore();
    let resolveSuggest!: (value: InterventionResponse) => void;
    let suggestCalls = 0;
    const hanging: AsyncInterventionProvider = {
      suggest: () => {
        suggestCalls += 1;
        return new Promise<InterventionResponse>((resolve) => {
          resolveSuggest = resolve;
        });
      },
    };
    const snapshots: number[] = [];
    const controller = new DesktopAppController(new MemoryStateStore(), {
      secrets,
      provider: hanging,
      onSnapshot: () => {
        snapshots.push(Date.now());
      },
    });
    await controller.load();
    await controller.seedDemo();
    await controller.saveApiKey(SECRET);
    await controller.session.setAiInterventionEnabled(true);

    const started = Date.now();
    const snap = await controller.completeCurrentStep(new Date("2026-12-16T08:10:00.000Z"));
    const elapsed = Date.now() - started;
    expect(snap.statusIsError).toBe(false);
    expect(elapsed).toBeLessThan(200);

    for (let i = 0; i < 40 && suggestCalls < 1; i++) {
      await new Promise((resolve) => setTimeout(resolve, 5));
    }
    expect(suggestCalls).toBeGreaterThanOrEqual(1);
    resolveSuggest(
      makeInterventionResponse(InterventionActionKind.Reinforce, {
        reinforce: {
          completedActionSummary: "已打开笔记应用",
          progressDelta: "第 1 / 3 步",
        },
      }),
    );
    await controller.flushPendingInterventions();
    expect(snapshots.length).toBeGreaterThan(0);

    // Adapter-level AbortController timeout for a hung HTTP fetch.
    const neverFetch: typeof fetch = (_input, init) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => {
          reject(new Error("aborted"));
        });
      });
    const timed = createOpenAiCompatibleProvider({
      getEndpoint: () => "http://127.0.0.1:9/v1",
      getModel: () => "mock-model",
      getApiKey: async () => SECRET,
      fetchImpl: neverFetch,
      timeoutMs: 50,
    });
    const request: InterventionRequest = {
      schemaVersion: 1,
      window: InterventionWindow.ColdStart,
      telemetry: {
        minutesSinceLastCompletion: null,
        pauseOrDeferCountOnCurrentStep: 0,
        editsSinceLastCompletionOnCurrentStep: 0,
        recentCompletionCount: 0,
      },
      taskContext: {
        routeTitle: "R",
        stepIndex: 1,
        stepCount: 1,
        actionText: "A",
        completionStandard: "",
        doNotDo: "",
        fallbackAction: null,
        justCompletedActionText: null,
        captureRawText: null,
      },
    };
    await expect(timed.suggest(request)).rejects.toThrow();
  });

  it("concurrent_triggers_for_same_step_create_at_most_one_pending_suggestion", async () => {
    const mock = await startMockProvider();
    const secrets = createMemorySecretStore();
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    let entered = 0;
    const base = createOpenAiCompatibleProvider({
      getEndpoint: () => mock.url,
      getModel: () => "mock-model",
      getApiKey: () => secrets.readApiKey(),
    });
    const gated: AsyncInterventionProvider = {
      async suggest(request) {
        entered += 1;
        await gate;
        return base.suggest(request);
      },
    };
    const controller = new DesktopAppController(new MemoryStateStore(), {
      secrets,
      config: { endpoint: mock.url, model: "mock-model" },
      provider: gated,
    });
    await controller.load();
    await controller.seedDemo();
    await openStallWindow(controller);
    await controller.saveApiKey(SECRET);
    // Enable without awaiting flush so first schedule joins the gate.
    await controller.session.setAiInterventionEnabled(true);
    void controller.preparePlanningSuggestions(new Date("2026-12-16T08:00:00.000Z"));
    void controller.preparePlanningSuggestions(new Date("2026-12-16T08:00:00.000Z"));
    // Allow the first request to reach the provider and register in-flight.
    for (let i = 0; i < 40 && entered < 1; i++) {
      await new Promise((resolve) => setTimeout(resolve, 5));
    }
    expect(entered).toBe(1);
    release();
    await controller.flushPendingInterventions();
    const pending = controller.session.state.pendingSuggestions.filter(
      (item) => item.status === PendingSuggestionStatus.Pending,
    );
    expect(pending).toHaveLength(1);
    expect(entered).toBe(1);
  });

  it("struck_suggestion_is_not_regenerated_on_preparePlanningSuggestions", async () => {
    const mock = await startMockProvider();
    const secrets = createMemorySecretStore();
    const controller = controllerWithMock(mock.url, secrets);
    await controller.load();
    await controller.seedDemo();
    await openStallWindow(controller);
    await controller.saveApiKey(SECRET);
    await controller.setAiInterventionEnabled(true);
    await controller.preparePlanningSuggestions(new Date("2026-12-16T08:00:00.000Z"));
    await controller.flushPendingInterventions();
    const afterFirst = mock.calls.count;
    expect(afterFirst).toBeGreaterThan(0);
    const pending = controller.session.state.pendingSuggestions.filter(
      (item) => item.status === PendingSuggestionStatus.Pending,
    );
    expect(pending.length).toBeGreaterThan(0);
    for (const item of pending) {
      await controller.strikePendingSuggestion(item.id);
    }

    await controller.preparePlanningSuggestions(new Date("2026-12-16T08:05:00.000Z"));
    await controller.flushPendingInterventions();
    expect(mock.calls.count).toBe(afterFirst);
    expect(
      controller.session.state.pendingSuggestions.filter(
        (item) => item.status === PendingSuggestionStatus.Pending,
      ),
    ).toHaveLength(0);
  });

  it("ai_on_without_key_still_shows_existing_pending_and_makes_zero_outbound", async () => {
    const mock = await startMockProvider();
    const controller = controllerWithMock(mock.url);
    await controller.load();
    await controller.seedDemo();
    const routeId = controller.snapshot().execution.activeRouteId!;
    const stepId = controller.snapshot().execution.currentStepId!;
    await controller.session.setAiInterventionEnabled(true);
    await controller.session.createPendingSuggestion(
      routeId,
      stepId,
      PendingSuggestionKind.MicroSplit,
      JSON.stringify({
        candidates: [
          {
            actionText: "手工注入建议",
            completionStandard: "可见",
            doNotDo: "不要外呼",
            isFiveMinuteStarter: true,
          },
        ],
      }),
      new Date("2026-12-16T08:00:00.000Z"),
    );

    await controller.preparePlanningSuggestions(new Date("2026-12-16T08:00:00.000Z"));
    await controller.flushPendingInterventions();
    const planning = controller.setMode("planning");
    expect(planning.apiKeyConfigured).toBe(false);
    expect(planning.aiInterventionEnabled).toBe(true);
    expect(planning.planning.routeDetail?.ghost.isVisible).toBe(true);
    expect(planning.planning.routeDetail?.ghost.items[0]?.summary).toContain("手工注入建议");
    expect(mock.calls.count).toBe(0);
  });

  it("recordGuideStepShown_enables_stall_and_keeps_recent_progress_silent", async () => {
    const controller = new DesktopAppController(new MemoryStateStore());
    await controller.load();
    const seedAt = new Date("2026-12-16T08:00:00.000Z");
    await controller.seedDemo(seedAt);
    const stepId = controller.snapshot().execution.currentStepId!;
    expect(
      controller.session.state.behavioralEvents.some(
        (item) =>
          item.kind === BehavioralEventKind.GuideStepShown && item.stepId === stepId,
      ),
    ).toBe(true);

    const completedAt = new Date("2026-12-16T08:05:00.000Z");
    await controller.completeCurrentStep(completedAt);
    const nextStepId = controller.snapshot().execution.currentStepId!;
    expect(
      controller.session.state.behavioralEvents.some(
        (item) =>
          item.kind === BehavioralEventKind.GuideStepShown && item.stepId === nextStepId,
      ),
    ).toBe(true);

    const tenMinutesLater = new Date(completedAt.getTime() + 10 * 60_000);
    expect(assembleIntervention(controller.session.state, tenMinutesLater).window).toBe(
      InterventionWindow.Silent,
    );

    const hourLater = new Date(completedAt.getTime() + 60 * 60_000);
    expect(assembleIntervention(controller.session.state, hourLater).window).toBe(
      InterventionWindow.Stall,
    );
  });
});
