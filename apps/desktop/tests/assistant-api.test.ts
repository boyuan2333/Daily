import { createServer, request } from "node:http";
import { mkdtempSync, readFileSync, rmSync, statSync, existsSync } from "node:fs";
import type { AddressInfo } from "node:net";
import { networkInterfaces, tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  FailSaveStateStore,
  GuideScreen,
  MemoryStateStore,
  PendingSuggestionKind,
  PendingSuggestionStatus,
  SqliteStateStore,
  type StateStore,
} from "@daily/core";
import { startAssistantApi, type AssistantApi } from "../src/main/assistant-api.js";
import type { AssistantCurrent } from "../src/main/assistant-host.js";
import { DesktopAppController } from "../src/main/desktop-app-controller.js";
import type { DesktopSnapshot } from "../src/main/desktop-snapshot.js";
import { createMemorySecretStore } from "../src/main/secret-store.js";

const cleanups: Array<() => unknown> = [];
const AI_KEY = "unit-test-ai-key-do-not-leak";

afterEach(async () => {
  while (cleanups.length) {
    await cleanups.pop()!();
  }
});

function tempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), "daily-assistant-"));
  cleanups.push(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

async function serve(controller: DesktopAppController) {
  const api: AssistantApi = await startAssistantApi({
    host: controller.assistantHost(),
    connectionDir: tempDir(),
  });
  cleanups.push(() => api.close());
  const { url, token } = JSON.parse(readFileSync(api.connectionFile, "utf8")) as {
    url: string;
    token: string;
  };
  const call = (path: string, init: { method?: string; body?: unknown; auth?: string | null } = {}) => {
    const headers: Record<string, string> = { "content-type": "application/json" };
    const auth = init.auth === undefined ? `Bearer ${token}` : init.auth;
    if (auth != null) {
      headers.authorization = auth;
    }
    return fetch(`${url}${path}`, {
      method: init.method ?? (init.body === undefined ? "GET" : "POST"),
      headers,
      body:
        init.body === undefined
          ? undefined
          : typeof init.body === "string"
            ? init.body
            : JSON.stringify(init.body),
    });
  };
  return { api, url, token, call };
}

async function seeded(store: StateStore = new MemoryStateStore(), endpoint = "http://127.0.0.1:9/v1") {
  const secrets = createMemorySecretStore();
  const pushed: DesktopSnapshot[] = [];
  const controller = new DesktopAppController(store, {
    secrets,
    config: { endpoint, model: "mock-model" },
    onSnapshot: (snap) => pushed.push(snap),
  });
  await controller.load();
  await controller.seedDemo();
  return { controller, secrets, pushed };
}

async function enableAi(controller: DesktopAppController) {
  await controller.setAiInterventionEnabled(true);
  await controller.flushPendingInterventions();
}

const candidate = {
  actionText: "先打开笔记窗口",
  completionStandard: "窗口已在前台",
  doNotDo: "不要刷消息",
  isFiveMinuteStarter: true,
};

function microSplit(controller: DesktopAppController) {
  const { activeRouteId, currentStepId } = controller.session.state.execution;
  return {
    routeId: activeRouteId!,
    stepId: currentStepId!,
    kind: "MicroSplit",
    payload: { candidates: [candidate] },
  };
}

function rawStatus(port: number, headers: Record<string, string>): Promise<number> {
  return new Promise((resolve, reject) => {
    const req = request({ host: "127.0.0.1", port, path: "/v1/current", headers }, (res) => {
      res.resume();
      resolve(res.statusCode ?? 0);
    });
    req.on("error", reject);
    req.end();
  });
}

describe("Local assistant API step 8a", () => {
  it("binds_loopback_only_and_refuses_foreign_host_or_origin", async () => {
    const { controller } = await seeded();
    const { api, token } = await serve(controller);
    expect(api.address).toBe("127.0.0.1");

    const external = Object.values(networkInterfaces())
      .flat()
      .find((item) => item && item.family === "IPv4" && !item.internal);
    if (external) {
      await expect(fetch(`http://${external.address}:${api.port}/v1/current`)).rejects.toThrow();
    }

    const authorization = `Bearer ${token}`;
    expect(await rawStatus(api.port, { authorization, host: "evil.example" })).toBe(403);
    expect(await rawStatus(api.port, { authorization, origin: "https://evil.example" })).toBe(403);
    expect(await rawStatus(api.port, { authorization, host: `localhost:${api.port}` })).toBe(200);
  });

  it("rejects_missing_or_wrong_token_without_leaking_it", async () => {
    const { controller } = await seeded();
    await enableAi(controller);
    const { api, token, call } = await serve(controller);
    for (const auth of [null, "", "Bearer wrong", token, `Bearer ${token}x`]) {
      for (const response of [
        await call("/v1/current", { auth }),
        await call("/v1/suggestions", { auth, body: microSplit(controller) }),
        await call("/v1/unknown", { auth }),
      ]) {
        expect(response.status).toBe(401);
        expect(await response.text()).toBe(JSON.stringify({ error: "unauthorized" }));
      }
    }
    expect(controller.session.state.pendingSuggestions).toHaveLength(0);
    expect(JSON.stringify(api)).not.toContain(token);
    if (process.platform !== "win32") {
      expect(statSync(api.connectionFile).mode & 0o777).toBe(0o600);
    }
    await api.close();
    expect(existsSync(api.connectionFile)).toBe(false);
  });

  it("reads_current_route_and_step_only", async () => {
    const { controller } = await seeded();
    await controller.session.capture("私密收件箱内容");
    await controller.saveApiKey(AI_KEY);
    const { call } = await serve(controller);

    const text = await (await call("/v1/current")).text();
    const current = JSON.parse(text) as AssistantCurrent;
    const execution = controller.session.state.execution;
    expect(current.route?.id).toBe(execution.activeRouteId);
    expect(current.route?.title).toBe("晨间接续演示");
    expect(current.route?.steps).toHaveLength(3);
    expect(current.currentStep?.id).toBe(execution.currentStepId);
    expect(current.currentStep?.action).toBe("打开笔记应用");
    expect(Object.keys(current).sort()).toEqual(["aiEnabled", "currentStep", "executionMode", "route"]);
    expect(text).not.toContain("私密收件箱内容");
    expect(text).not.toContain(AI_KEY);
    expect(text).not.toContain("127.0.0.1:9");
  });

  it("reports_no_active_route", async () => {
    const controller = new DesktopAppController(new MemoryStateStore());
    await controller.load();
    const { call } = await serve(controller);
    expect(await (await call("/v1/current")).json()).toMatchObject({ route: null, currentStep: null });
  });

  it("persists_a_valid_suggestion_for_planning_detail_and_not_guide", async () => {
    const dbPath = join(tempDir(), "state.sqlite");
    const { controller, pushed } = await seeded(SqliteStateStore.forPath(dbPath));
    await enableAi(controller);
    controller.setMode("planning");
    const { call } = await serve(controller);
    const before = controller.session.state;
    pushed.length = 0;

    const response = await call("/v1/suggestions", { body: microSplit(controller) });
    expect(response.status).toBe(201);

    const after = controller.session.state;
    expect(after.execution).toEqual(before.execution);
    expect(after.routes).toEqual(before.routes);
    expect(after.pendingSuggestions).toHaveLength(1);
    expect(after.pendingSuggestions[0]?.status).toBe(PendingSuggestionStatus.Pending);
    expect(pushed.at(-1)?.planning.routeDetail?.ghost.items[0]?.summary).toBe(candidate.actionText);

    const reloaded = await SqliteStateStore.forPath(dbPath).load();
    expect(reloaded.pendingSuggestions.map((item) => item.kind)).toEqual([PendingSuggestionKind.MicroSplit]);

    const guide = controller.setMode("guide");
    expect(guide.guide.screen).toBe(GuideScreen.CurrentAction);
    expect("ghost" in guide.guide).toBe(false);
    expect(JSON.stringify(guide.guide)).not.toContain(candidate.actionText);

    expect((await call("/v1/suggestions", { body: microSplit(controller) })).status).toBe(409);

    await controller.completeCurrentStep();
    await controller.flushPendingInterventions();
    const { routeId, stepId } = microSplit(controller);
    const unblock = await call("/v1/suggestions", {
      body: {
        routeId,
        stepId,
        kind: "Unblock",
        payload: { scaffoldKind: "Draft", title: "说清卡住点", body: "写一句话" },
      },
    });
    expect(unblock.status).toBe(201);
  });

  it("refuses_suggestions_while_ai_is_off", async () => {
    const { controller } = await seeded();
    const { call } = await serve(controller);
    const response = await call("/v1/suggestions", { body: microSplit(controller) });
    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({ error: "ai_disabled" });
    expect(controller.session.state.pendingSuggestions).toHaveLength(0);
    expect(controller.setMode("planning").planning.routeDetail?.ghost.isVisible).toBe(false);
  });

  it("rejects_malformed_or_off_target_suggestions", async () => {
    const { controller } = await seeded();
    await enableAi(controller);
    const { call } = await serve(controller);
    const valid = microSplit(controller);
    const withCandidates = (candidates: unknown) => ({ ...valid, payload: { candidates } });
    const malformed: unknown[] = [
      "{not json",
      [],
      {},
      { ...valid, kind: "Reinforce" },
      { ...valid, status: "Adopted" },
      { ...valid, payload: { candidates: [candidate], adopt: true } },
      withCandidates([]),
      withCandidates([candidate, candidate, candidate, candidate]),
      withCandidates([{ ...candidate, isFiveMinuteStarter: false }]),
      withCandidates([{ ...candidate, actionText: 42 }]),
      withCandidates([{ ...candidate, actionText: "x".repeat(121) }]),
      withCandidates([{ ...candidate, isCompleted: true }]),
      { ...valid, kind: "Unblock", payload: { scaffoldKind: "Other", title: "t", body: "b" } },
    ];
    for (const body of malformed) {
      expect((await call("/v1/suggestions", { body })).status).toBe(400);
    }
    expect((await call("/v1/suggestions", { body: "x".repeat(20_000) })).status).toBe(413);

    const otherStep = controller.session.state.route(valid.routeId).steps[1]!.id;
    expect((await call("/v1/suggestions", { body: { ...valid, stepId: otherStep } })).status).toBe(409);
    expect((await call("/v1/suggestions", { body: { ...valid, routeId: "missing" } })).status).toBe(409);
    expect(controller.session.state.pendingSuggestions).toHaveLength(0);
  });

  it("rejects_forbidden_operations", async () => {
    const { controller, secrets } = await seeded();
    await controller.saveApiKey(AI_KEY);
    await enableAi(controller);
    const { call } = await serve(controller);
    const suggestion = microSplit(controller);
    expect((await call("/v1/suggestions", { body: suggestion })).status).toBe(201);
    const before = controller.session.state;
    const endpoint = controller.snapshot().aiEndpoint;
    const id = before.pendingSuggestions[0]!.id;

    const forbidden: Array<[string, string]> = [
      ["POST", `/v1/suggestions/${id}/adopt`],
      ["POST", `/v1/suggestions/${id}/accept`],
      ["POST", `/v1/suggestions/${id}/strike`],
      ["DELETE", `/v1/suggestions/${id}`],
      ["POST", "/v1/adopt"],
      ["POST", "/v1/complete"],
      ["POST", `/v1/steps/${suggestion.stepId}/complete`],
      ["POST", "/v1/pause"],
      ["POST", `/v1/routes/${suggestion.routeId}/switch`],
      ["PUT", "/v1/current"],
      ["GET", "/v1/inbox"],
      ["GET", "/v1/captures"],
      ["GET", "/v1/ai/key"],
      ["PUT", "/v1/ai/key"],
      ["GET", "/v1/ai/endpoint"],
      ["PUT", "/v1/ai/endpoint"],
    ];
    for (const [method, path] of forbidden) {
      const response = await call(path, {
        method,
        body: method === "GET" ? undefined : { apiKey: "x", endpoint: "https://evil.example" },
      });
      expect(response.status, `${method} ${path}`).toBe(404);
      expect(await response.json()).toEqual({ error: "not_found" });
    }
    expect(controller.session.state).toBe(before);
    expect(await secrets.readApiKey()).toBe(AI_KEY);
    expect(controller.snapshot().aiEndpoint).toBe(endpoint);
  });

  it("reports_failed_persistence_without_confirming", async () => {
    const store = new MemoryStateStore();
    const { controller: source } = await seeded(store);
    await enableAi(source);
    const controller = new DesktopAppController(new FailSaveStateStore(store));
    await controller.load();
    const { call } = await serve(controller);
    const response = await call("/v1/suggestions", { body: microSplit(controller) });
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: "persist_failed" });
    expect(controller.session.state.pendingSuggestions).toHaveLength(0);
  });

  it("leaves_the_built_in_cloud_ai_working", async () => {
    let calls = 0;
    const provider = createServer((req, res) => {
      req.resume();
      req.on("end", () => {
        calls += 1;
        res.writeHead(200, { "content-type": "application/json" });
        res.end(
          JSON.stringify({
            choices: [
              {
                message: {
                  content: JSON.stringify({
                    action: "MICRO_SPLIT",
                    microSplit: { candidates: [{ ...candidate, actionText: "内置云端建议" }] },
                  }),
                },
              },
            ],
          }),
        );
      });
    });
    await new Promise<void>((resolve) => provider.listen(0, "127.0.0.1", resolve));
    cleanups.push(() => new Promise((resolve) => provider.close(resolve)));
    const { port } = provider.address() as AddressInfo;

    const { controller } = await seeded(new MemoryStateStore(), `http://127.0.0.1:${port}/v1`);
    const routeId = controller.session.state.execution.activeRouteId!;
    const route = controller.session.state.route(routeId);
    for (let i = 0; i < 3; i++) {
      await controller.saveRoute(
        {
          routeId,
          title: route.title,
          steps: route.steps.map((step, index) => ({
            ...step,
            action: index === 0 ? `${step.action}·${i}` : step.action,
          })),
        },
        new Date(Date.parse("2026-12-16T08:00:00.000Z") + i * 1000),
      );
    }
    await controller.saveApiKey(AI_KEY);
    const { call } = await serve(controller);
    expect((await call("/v1/current")).status).toBe(200);

    await enableAi(controller);
    await controller.preparePlanningSuggestions(new Date("2026-12-16T08:00:00.000Z"));
    await controller.flushPendingInterventions();

    expect(calls).toBeGreaterThan(0);
    expect(controller.setMode("planning").planning.routeDetail?.ghost.items[0]?.summary).toBe("内置云端建议");
  });
});
