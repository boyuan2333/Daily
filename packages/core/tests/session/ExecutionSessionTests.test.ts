import { describe, expect, it } from "vitest";
import { AppState, createExecutionState, createStep } from "../../src/domain/models.js";
import { newId } from "../../src/domain/ids.js";
import {
  ExecutionMode,
  HistoryEventKind,
  LanguagePreference,
  RouteLifecycle,
  type CaptureEntry,
} from "../../src/domain/types.js";
import { StateTransitions } from "../../src/domain/state-transitions.js";
import { FailSaveStateStore } from "../../src/persistence/fail-save-state-store.js";
import { MemoryStateStore } from "../../src/persistence/memory-state-store.js";
import { ExecutionSession } from "../../src/session/execution-session.js";
import { expectExecutionEqual, makeRoute } from "../domain/test-helpers.js";

describe("ExecutionSessionTests", () => {
  it("Fail_save_store_loads_real_state_but_rejects_every_write", async () => {
    const route = makeRoute("Archived", createStep("Action", "Done", "Boundary"));
    const initial = AppState.create(route);
    const inner = new MemoryStateStore(initial);
    const store = new FailSaveStateStore(inner);

    const loaded = await store.load();

    expect(loaded.routes.map((item) => item.id)).toEqual(initial.routes.map((item) => item.id));
    await expect(store.save(initial)).rejects.toThrow();
  });

  it("Failed_capture_keeps_the_visible_and_durable_state_unchanged", async () => {
    const route = makeRoute("Route", createStep("Action", "Done", "Boundary"));
    const initial = StateTransitions.selectActiveRoute(AppState.create(route), route.id);
    const inner = new MemoryStateStore(initial);
    const session = new ExecutionSession(new FailSaveStateStore(inner));
    await session.load();

    await expect(session.capture("interruption")).rejects.toThrow();

    expect(session.state.captures).toHaveLength(0);
    expectExecutionEqual(initial.execution, session.state.execution);
    const reloaded = await new ExecutionSession(inner).load();
    expect(reloaded.captures).toHaveLength(0);
  });

  it("Failed_final_completion_does_not_show_the_no_active_route_state", async () => {
    const route = makeRoute("Route", createStep("Action", "Done", "Boundary"));
    const initial = StateTransitions.selectActiveRoute(AppState.create(route), route.id);
    const inner = new MemoryStateStore(initial);
    const session = new ExecutionSession(new FailSaveStateStore(inner));
    await session.load();

    await expect(session.completeCurrentStep()).rejects.toThrow();

    expect(session.state.execution.activeRouteId).toBe(route.id);
    expect(session.state.route(route.id).steps[0]!.isCompleted).toBe(false);
    const reloaded = await new ExecutionSession(inner).load();
    expect(reloaded.execution.activeRouteId).toBe(route.id);
    expect(reloaded.route(route.id).steps[0]!.isCompleted).toBe(false);
  });

  it("Failed_route_switch_keeps_the_original_active_route_after_restart", async () => {
    const oldRoute = makeRoute("Old", createStep("Old action", "Done", "Boundary"));
    const newRoute = makeRoute("New", createStep("New action", "Done", "Boundary"));
    const initial = StateTransitions.selectActiveRoute(AppState.create(oldRoute, newRoute), oldRoute.id);
    const inner = new MemoryStateStore(initial);
    const session = new ExecutionSession(new FailSaveStateStore(inner));
    await session.load();

    await expect(session.activateRoute(newRoute.id)).rejects.toThrow();

    expect(session.state.execution.activeRouteId).toBe(oldRoute.id);
    const reloaded = await new ExecutionSession(inner).load();
    expect(reloaded.execution.activeRouteId).toBe(oldRoute.id);
    expect(reloaded.snapshots).toHaveLength(0);
  });

  it("Failed_archive_restore_keeps_visible_and_durable_state_unchanged", async () => {
    const activeRoute = makeRoute("Active", createStep("Active action", "Done", "Boundary"));
    const archivedRoute = makeRoute("Archived", createStep("Archived action", "Done", "Boundary"));
    let initial = StateTransitions.selectActiveRoute(AppState.create(activeRoute, archivedRoute), activeRoute.id);
    initial = StateTransitions.archiveRoute(initial, archivedRoute.id);
    initial = StateTransitions.capture(
      initial,
      "archived thought",
      new Date("2026-08-09T04:00:00.000Z"),
    );
    const captureId = initial.captures[0]!.id;
    initial = StateTransitions.archiveCapture(initial, captureId);
    const inner = new MemoryStateStore(initial);
    const session = new ExecutionSession(new FailSaveStateStore(inner));
    await session.load();

    await expect(session.restoreArchivedRoute(archivedRoute.id)).rejects.toThrow();
    await expect(session.restoreArchivedCapture(captureId)).rejects.toThrow();

    expect(session.state.route(archivedRoute.id).lifecycle).toBe(RouteLifecycle.Archived);
    expect(session.state.captures[0]!.isArchived).toBe(true);
    expectExecutionEqual(initial.execution, session.state.execution);

    const reloaded = await new ExecutionSession(inner).load();
    expect(reloaded.route(archivedRoute.id).lifecycle).toBe(RouteLifecycle.Archived);
    expect(reloaded.captures[0]!.isArchived).toBe(true);
    expectExecutionEqual(initial.execution, reloaded.execution);
  });

  it("Fallback_and_blocked_guide_states_survive_session_recreation", async () => {
    const fallbackRoute = makeRoute(
      "Fallback",
      createStep("Action", "Done", "Boundary", "Fallback action"),
    );
    const fallbackStore = new MemoryStateStore();
    const fallback = new ExecutionSession(fallbackStore);
    await fallback.load();
    await fallback.addRoute(fallbackRoute);
    await fallback.activateRoute(fallbackRoute.id);
    await fallback.startFallback();

    const recoveredFallback = await new ExecutionSession(fallbackStore).load();
    expect(recoveredFallback.execution.mode).toBe(ExecutionMode.Fallback);
    expect(recoveredFallback.execution.currentStepId).toBe(fallbackRoute.steps[0]!.id);

    const blockedRoute = makeRoute("Blocked", createStep("Action", "Done", "Boundary"));
    const blockedStore = new MemoryStateStore();
    const blocked = new ExecutionSession(blockedStore);
    await blocked.load();
    await blocked.addRoute(blockedRoute);
    await blocked.activateRoute(blockedRoute.id);
    await blocked.recordBlockAndPause("I cannot find the file");

    const recoveredBlockedSession = new ExecutionSession(blockedStore);
    await recoveredBlockedSession.load();
    expect(recoveredBlockedSession.state.execution.mode).toBe(ExecutionMode.Blocked);
    await recoveredBlockedSession.returnFromBlocked();
    expect(recoveredBlockedSession.state.execution.mode).toBe(ExecutionMode.Normal);
  });

  it("Ui006_organizing_capture_persists_without_changing_raw_text", async () => {
    const store = new MemoryStateStore();
    const session = new ExecutionSession(store);
    await session.load();
    await session.capture("原始想法：整理季度报告");
    const capture = session.state.captures[0]!;

    await session.organizeCapture(capture.id, "季度报告：先收集数据，再写提纲");

    const organized = session.state.captures[0]!;
    expect(organized.rawText).toBe("原始想法：整理季度报告");
    expect(organized.organizedText).toBe("季度报告：先收集数据，再写提纲");

    const reloaded = await new ExecutionSession(store).load();
    const persisted = reloaded.captures[0]!;
    expect(persisted.rawText).toBe(organized.rawText);
    expect(persisted.organizedText).toBe(organized.organizedText);
  });

  it("Ui006_language_preference_defaults_and_persists_without_touching_user_content", async () => {
    const store = new MemoryStateStore();
    const session = new ExecutionSession(store);
    await session.load();
    expect(session.state.languagePreference).toBe(LanguagePreference.FollowSystem);

    await session.capture("不要翻译这段原文");
    await session.setLanguagePreference(LanguagePreference.English);

    const reloaded = await new ExecutionSession(store).load();
    expect(reloaded.languagePreference).toBe(LanguagePreference.English);
    expect(reloaded.captures[0]!.rawText).toBe("不要翻译这段原文");
  });

  it("Ui006_failed_organized_capture_write_keeps_state_unchanged", async () => {
    const captureEntry: CaptureEntry = {
      id: newId(),
      rawText: "raw",
      capturedAt: new Date(),
      isArchived: false,
      organizedText: null,
    };
    const initial = AppState.restore({
      routes: [],
      execution: createExecutionState(),
      snapshots: [],
      captures: [captureEntry],
    });
    const inner = new MemoryStateStore(initial);
    const session = new ExecutionSession(new FailSaveStateStore(inner));
    await session.load();

    await expect(session.organizeCapture(captureEntry.id, "organized")).rejects.toThrow();

    expect(session.state.captures[0]!.organizedText).toBeNull();
    const reloaded = await new ExecutionSession(inner).load();
    expect(reloaded.captures[0]!.organizedText).toBeNull();
  });

  it("Project_assignment_persists_through_the_session_without_touching_execution_state", async () => {
    const store = new MemoryStateStore();
    const session = new ExecutionSession(store);
    await session.load();
    await session.addRoute(
      makeRoute("Prepare the session", createStep("Check input", "Input checked", "Do not record yet")),
      "Graduation recording",
    );
    const routeId = session.state.routes[0]!.id;
    await session.activateRoute(routeId);

    const reloaded = await new ExecutionSession(store).load();

    expect(reloaded.projects).toHaveLength(1);
    expect(reloaded.projects[0]!.name).toBe("Graduation recording");
    expect(reloaded.route(routeId).projectId).toBe(reloaded.projects[0]!.id);
    expect(reloaded.execution.activeRouteId).toBe(routeId);
  });

  it("Session_records_history_for_start_completion_and_capture_free_of_events", async () => {
    const store = new MemoryStateStore();
    const session = new ExecutionSession(store);
    await session.load();
    await session.addRoute(
      makeRoute("Prepare the session", createStep("Check input", "Input checked", "Do not record yet")),
    );
    const routeId = session.state.routes[0]!.id;

    await session.activateRoute(routeId);
    await session.capture("idea while executing");
    await session.completeCurrentStep();

    const reloaded = await new ExecutionSession(store).load();

    expect(reloaded.history.map((item) => item.kind)).toEqual([
      HistoryEventKind.RouteStarted,
      HistoryEventKind.StepCompleted,
      HistoryEventKind.RouteCompleted,
    ]);
    expect(reloaded.history.every((item) => item.routeId === routeId)).toBe(true);
  });

  it("Failed_behavioral_record_keeps_memory_and_store_unchanged", async () => {
    const step = createStep("Action", "Done", "Boundary");
    const route = makeRoute("Route", step);
    const initial = StateTransitions.selectActiveRoute(AppState.create(route), route.id);
    const inner = new MemoryStateStore(initial);
    const session = new ExecutionSession(new FailSaveStateStore(inner));
    await session.load();

    await expect(session.recordGuideStepShown(route.id, step.id)).rejects.toThrow();

    expect(session.state.behavioralEvents).toHaveLength(0);
    expectExecutionEqual(initial.execution, session.state.execution);
    const reloaded = await new ExecutionSession(inner).load();
    expect(reloaded.behavioralEvents).toHaveLength(0);
    expectExecutionEqual(initial.execution, reloaded.execution);
  });
});