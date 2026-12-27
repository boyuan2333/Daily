import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import {
  GuideScreen,
  MemoryStateStore,
  PendingSuggestionKind,
  PendingSuggestionStatus,
  PlanningDestination,
  SqliteStateStore,
} from "@daily/core";
import { DesktopAppController } from "../src/main/desktop-app-controller.js";

const desktopRoot = join(dirname(fileURLToPath(import.meta.url)), "..");

const tempDirs: string[] = [];

afterEach(() => {
  while (tempDirs.length) {
    const dir = tempDirs.pop();
    if (dir) {
      rmSync(dir, { recursive: true, force: true });
    }
  }
});

function memoryController(): DesktopAppController {
  return new DesktopAppController(new MemoryStateStore());
}

describe("DesktopAppController step-4 wiring", () => {
  it("guide_shows_only_one_current_action_after_seed", async () => {
    const controller = memoryController();
    await controller.load();
    const snap = await controller.seedDemo();

    expect(snap.mode).toBe("guide");
    expect(snap.guide.screen).toBe(GuideScreen.CurrentAction);
    expect(snap.guide.action).toBe("打开笔记应用");
    expect(snap.execution.activeRouteId).not.toBeNull();
    expect(snap.execution.currentStepId).not.toBeNull();
  });

  it("pause_persists_return_anchor_and_keeps_same_current_action", async () => {
    const controller = memoryController();
    await controller.load();
    await controller.seedDemo();
    const before = controller.snapshot();
    const stepId = before.execution.currentStepId;
    const routeId = before.execution.activeRouteId;
    const action = before.guide.action;

    await controller.pause("离开一下", new Date("2026-12-14T09:00:00.000Z"));
    expect(controller.session.state.snapshots).toHaveLength(1);
    expect(controller.session.state.snapshots[0]!.stepId).toBe(stepId);
    expect(controller.session.state.snapshots[0]!.currentAction).toBe(action);
    expect(controller.session.state.snapshots[0]!.note).toBe("离开一下");

    // Switch away then back — unfinished current step (anchor) must remain.
    await controller.createRoute({
      title: "另一条",
      steps: [
        {
          action: "别的动作",
          completionStandard: "做完",
          doNotDo: "不要回来前改锚点",
        },
      ],
    });
    const otherId = controller.snapshot().planning.selectedRouteId!;
    await controller.activateSelectedRoute(null, new Date("2026-12-14T09:05:00.000Z"));
    expect(controller.snapshot().execution.activeRouteId).toBe(otherId);

    await controller.selectRoute(routeId!);
    await controller.activateSelectedRoute(null, new Date("2026-12-14T09:10:00.000Z"));
    const after = controller.snapshot();
    expect(after.execution.activeRouteId).toBe(routeId);
    expect(after.execution.currentStepId).toBe(stepId);
    expect(after.guide.action).toBe(action);
  });

  it("split_and_reorder_preserve_activeRouteId_and_current_step", async () => {
    const controller = memoryController();
    await controller.load();
    await controller.seedDemo();
    const before = controller.snapshot();
    const routeId = before.execution.activeRouteId!;
    const currentStepId = before.execution.currentStepId!;
    const route = controller.session.state.route(routeId);
    const secondId = route.steps[1]!.id;

    controller.setMode("planning");
    controller.selectRoute(routeId);
    controller.beginEditRoute();

    const afterSplit = await controller.splitStep(
      routeId,
      currentStepId,
      new Date("2026-12-14T10:00:00.000Z"),
    );
    expect(afterSplit.statusIsError).toBe(false);
    expect(afterSplit.execution.activeRouteId).toBe(routeId);
    expect(afterSplit.execution.currentStepId).toBe(currentStepId);
    expect(controller.session.state.route(routeId).steps).toHaveLength(4);

    const afterMove = await controller.moveStep(
      routeId,
      secondId,
      "down",
      new Date("2026-12-14T10:01:00.000Z"),
    );
    expect(afterMove.statusIsError).toBe(false);
    expect(afterMove.execution.activeRouteId).toBe(routeId);
    expect(afterMove.execution.currentStepId).toBe(currentStepId);
    const actions = controller.session.state.route(routeId).steps.map((s) => s.action);
    expect(actions[0]).toBe("打开笔记应用");
    expect(actions).toContain("打开笔记应用（拆分）");
  });

  it("reorder_step_to_index_preserves_active_route_and_current_step", async () => {
    const controller = memoryController();
    await controller.load();
    await controller.seedDemo();
    const before = controller.snapshot();
    const routeId = before.execution.activeRouteId!;
    const currentStepId = before.execution.currentStepId!;
    const lastId = controller.session.state.route(routeId).steps[2]!.id;

    controller.setMode("planning");
    controller.selectRoute(routeId);
    controller.beginEditRoute();

    const after = await controller.reorderStep(
      routeId,
      lastId,
      0,
      new Date("2026-12-14T10:02:00.000Z"),
    );
    expect(after.statusIsError).toBe(false);
    expect(after.execution.activeRouteId).toBe(routeId);
    expect(after.execution.currentStepId).toBe(currentStepId);
    expect(controller.session.state.route(routeId).steps.map((step) => step.id)[0]).toBe(lastId);
  });

  it("capture_does_not_change_execution_state_and_returns_to_same_mode", async () => {
    const controller = memoryController();
    await controller.load();
    await controller.seedDemo();
    const before = controller.snapshot().execution;

    controller.openCapture();
    const after = await controller.submitCapture(
      "突然想到买牛奶",
      new Date("2026-12-14T11:00:00.000Z"),
    );

    expect(after.statusIsError).toBe(false);
    expect(after.captureOpen).toBe(false);
    expect(after.mode).toBe("guide");
    expect(after.execution).toEqual(before);
    expect(controller.session.state.captures).toHaveLength(1);
    expect(controller.session.state.captures[0]!.rawText).toBe("突然想到买牛奶");
  });

  it("planning_route_detail_and_inbox_basic_path", async () => {
    const controller = memoryController();
    await controller.load();
    await controller.seedDemo();
    await controller.openCapture();
    await controller.submitCapture("inbox item", new Date("2026-12-14T12:00:00.000Z"));

    const planning = controller.setMode("planning");
    expect(planning.mode).toBe("planning");
    expect(planning.planning.routeDetail?.title).toBe("晨间接续演示");
    expect(planning.planning.routeDetail?.steps.length).toBeGreaterThan(0);

    const inbox = controller.setPlanningDestination(PlanningDestination.Inbox);
    expect(inbox.planning.destination).toBe(PlanningDestination.Inbox);
    expect(inbox.planning.inbox).toHaveLength(1);
    expect(inbox.planning.inbox[0]!.displayText).toBe("inbox item");
  });

  it("sqlite_backed_controller_survives_reload", async () => {
    const dir = mkdtempSync(join(tmpdir(), "daily-desktop-step4-"));
    tempDirs.push(dir);
    const dbPath = join(dir, "state.sqlite");

    const first = new DesktopAppController(SqliteStateStore.forPath(dbPath));
    await first.load();
    await first.seedDemo();
    await first.pause("anchor", new Date("2026-12-14T13:00:00.000Z"));
    const stepId = first.snapshot().execution.currentStepId;

    const second = new DesktopAppController(SqliteStateStore.forPath(dbPath));
    const snap = await second.load();
    expect(snap.execution.currentStepId).toBe(stepId);
    expect(second.session.state.snapshots[0]!.note).toBe("anchor");
  });

  it("ui_surface_double_only_receives_session_methods_never_store", async () => {
    const controller = memoryController();
    await controller.load();

    type UiSurface = {
      capture: DesktopAppController["session"]["capture"];
      pause: DesktopAppController["session"]["pause"];
      updateRoute: DesktopAppController["session"]["updateRoute"];
    };
    const ui: UiSurface = {
      capture: (...args) => controller.session.capture(...args),
      pause: (...args) => controller.session.pause(...args),
      updateRoute: (...args) => controller.session.updateRoute(...args),
    };

    expect(Object.keys(ui).sort()).toEqual(["capture", "pause", "updateRoute"]);
    // Controller itself must not expose a public store field for the renderer to grab.
    expect(Object.prototype.hasOwnProperty.call(controller, "store")).toBe(false);
    expect(
      Object.getOwnPropertyNames(controller).filter((name) => name.toLowerCase().includes("store")),
    ).toEqual([]);
  });
});

describe("DesktopAppController step-5 ghosts (§6)", () => {
  it("ai_off_hides_ghost_even_when_pending_suggestions_exist", async () => {
    const controller = memoryController();
    await controller.load();
    await controller.seedGhostDemo();
    expect(controller.snapshot().aiInterventionEnabled).toBe(true);
    expect(controller.snapshot().planning.routeDetail?.ghost.isVisible).toBe(true);

    await controller.setAiInterventionEnabled(false);
    const snap = controller.snapshot();
    expect(snap.aiInterventionEnabled).toBe(false);
    expect(snap.planning.routeDetail?.ghost.isVisible).toBe(false);
    expect(snap.planning.routeDetail?.ghost.items).toHaveLength(0);
    expect(
      controller.session.state.pendingSuggestions.some(
        (s) => s.status === PendingSuggestionStatus.Pending,
      ),
    ).toBe(true);
  });

  it("ghosts_only_on_planning_route_detail_never_on_guide_snapshot_shape", async () => {
    const controller = memoryController();
    await controller.load();
    await controller.seedGhostDemo();

    const planning = controller.setMode("planning");
    expect(planning.mode).toBe("planning");
    expect(planning.planning.routeDetail?.ghost.isVisible).toBe(true);
    expect(planning.planning.routeDetail?.ghost.items.length).toBeGreaterThan(0);

    const guide = controller.setMode("guide");
    expect(guide.mode).toBe("guide");
    expect(guide.guide.screen).toBe(GuideScreen.CurrentAction);
    // Guide DTO has no ghost field; only one executable current action remains.
    expect("ghost" in guide.guide).toBe(false);
    expect(guide.guide.action).toBe("打开笔记应用");
  });

  it("adopt_micro_split_inserts_all_candidates_without_changing_current_step", async () => {
    const controller = memoryController();
    await controller.load();
    await controller.seedGhostDemo();
    const before = controller.snapshot();
    const routeId = before.execution.activeRouteId!;
    const currentStepId = before.execution.currentStepId!;
    const stepCountBefore = controller.session.state.route(routeId).steps.length;
    const micro = controller.session.state.pendingSuggestions.find(
      (s) =>
        s.kind === PendingSuggestionKind.MicroSplit &&
        s.status === PendingSuggestionStatus.Pending,
    )!;

    const after = await controller.adoptPendingSuggestion(micro.id);
    expect(after.statusIsError).toBe(false);
    expect(after.execution.activeRouteId).toBe(routeId);
    expect(after.execution.currentStepId).toBe(currentStepId);
    expect(controller.session.state.route(routeId).steps).toHaveLength(stepCountBefore + 2);
    const actions = controller.session.state.route(routeId).steps.map((s) => s.action);
    expect(actions).toContain("先打开笔记窗口");
    expect(actions).toContain("写下标题一行");
    expect(
      controller.session.state.route(routeId).steps.find((s) => s.action === "先打开笔记窗口")!
        .isCompleted,
    ).toBe(false);
    expect(micro.id);
    expect(
      controller.session.state.pendingSuggestions.find((s) => s.id === micro.id)!.status,
    ).toBe(PendingSuggestionStatus.Adopted);
  });

  it("unblock_cannot_be_adopted_but_can_be_struck_without_changing_execution", async () => {
    const controller = memoryController();
    await controller.load();
    await controller.seedGhostDemo();
    const before = controller.snapshot().execution;
    const unblock = controller.session.state.pendingSuggestions.find(
      (s) =>
        s.kind === PendingSuggestionKind.Unblock &&
        s.status === PendingSuggestionStatus.Pending,
    )!;

    const adoptAttempt = await controller.adoptPendingSuggestion(unblock.id);
    expect(adoptAttempt.statusIsError).toBe(true);
    expect(controller.snapshot().execution).toEqual(before);

    const struck = await controller.strikePendingSuggestion(unblock.id);
    expect(struck.statusIsError).toBe(false);
    expect(struck.execution).toEqual(before);
    expect(
      controller.session.state.pendingSuggestions.find((s) => s.id === unblock.id)!.status,
    ).toBe(PendingSuggestionStatus.Struck);

    const completed = await controller.completeCurrentStep(
      new Date("2026-12-16T09:00:00.000Z"),
    );
    expect(completed.statusIsError).toBe(false);
    expect(completed.guide.action).toBe("写下今日第一句");
  });

  it("renderer_hosts_single_ghost_region_only_in_planning_path", () => {
    const appJs = readFileSync(join(desktopRoot, "src/renderer/app.js"), "utf8");
    const guideFnStart = appJs.indexOf("function renderGuide");
    const planningFnStart = appJs.indexOf("function renderPlanning");
    expect(guideFnStart).toBeGreaterThanOrEqual(0);
    expect(planningFnStart).toBeGreaterThan(guideFnStart);
    const guideSlice = appJs.slice(guideFnStart, planningFnStart);
    expect(guideSlice).not.toContain("PendingSuggestionGhostRegion");
    expect(guideSlice).not.toContain("待采纳建议");
    expect(guideSlice).not.toContain("renderGhostRegion");
    expect(guideSlice).not.toContain("ai-settings");
    expect(guideSlice).not.toContain("ai-key-input");
    expect(guideSlice).toContain("Guide must never render ghost");

    expect(appJs).toContain('id="PendingSuggestionGhostRegion"');
    expect(appJs).toContain("function renderGhostRegion");
    expect(appJs).toContain("adoptPendingSuggestion");
    expect(appJs).toContain("strikePendingSuggestion");
    expect(appJs).not.toContain("ContentDialog");
    expect(appJs).not.toContain("confirm(");
    expect(appJs).not.toContain("alert(");
  });

  it("default_ai_is_off_until_explicitly_enabled", async () => {
    const controller = memoryController();
    await controller.load();
    await controller.seedDemo();
    expect(controller.snapshot().aiInterventionEnabled).toBe(false);
    expect(controller.snapshot().planning.routeDetail?.ghost.isVisible).toBe(false);
  });
});
