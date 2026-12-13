import { describe, expect, it } from "vitest";
import { AppState, createRoute, createStep } from "../../src/domain/models.js";
import { StateTransitions } from "../../src/domain/state-transitions.js";
import { ExecutionMode, RouteLifecycle } from "../../src/domain/types.js";
import {expectExecutionEqual, makeRoute} from "./test-helpers.js";

describe("ExecutionTransitionTests", () => {
  it("Capture_adds_only_an_inbox_entry_and_preserves_execution_state", () => {
    const route = makeRoute("Route", createStep("Action", "Done", "Boundary"));
    const state = StateTransitions.selectActiveRoute(AppState.create(route), route.id);
    const capturedAt = new Date("2026-07-25T12:00:00.000Z");

    const captured = StateTransitions.capture(state, "raw interruption", capturedAt);

    const entry = captured.captures[0]!;
    expect(captured.captures).toHaveLength(1);
    expect(entry.rawText).toBe("raw interruption");
    expect(entry.capturedAt.getTime()).toBe(capturedAt.getTime());
    expectExecutionEqual(state.execution, captured.execution);
    expect(captured.routes).toEqual(state.routes);
    expect(captured.snapshots).toHaveLength(0);
  });

  it("Capture_after_a_pause_preserves_the_existing_snapshot", () => {
    const route = makeRoute("Route", createStep("Action", "Done", "Boundary"));
    const state = StateTransitions.selectActiveRoute(AppState.create(route), route.id);
    const paused = StateTransitions.pause(state, new Date("2026-07-25T12:00:00.000Z"));

    const captured = StateTransitions.capture(
      paused,
      "second thought",
      new Date("2026-07-25T12:01:00.000Z"),
    );

    expect(captured.snapshots).toEqual(paused.snapshots);
    expect(captured.captures).toHaveLength(1);
  });

  it("Pause_without_a_note_persists_a_complete_return_anchor", () => {
    const step = createStep("Action", "Done", "Boundary", "Fallback");
    const route = makeRoute("Route", step);
    const state = StateTransitions.selectActiveRoute(AppState.create(route), route.id);
    const pausedAt = new Date("2026-07-25T12:00:00.000Z");

    const paused = StateTransitions.pause(state, pausedAt);

    const snapshot = paused.snapshots[0]!;
    expect(paused.snapshots).toHaveLength(1);
    expect(snapshot.routeId).toBe(route.id);
    expect(snapshot.stepId).toBe(step.id);
    expect(snapshot.currentAction).toBe(step.action);
    expect(snapshot.completionStandard).toBe(step.completionStandard);
    expect(snapshot.doNotDo).toBe(step.doNotDo);
    expect(snapshot.fallbackAction).toBe(step.fallbackAction);
    expect(snapshot.pausedAt.getTime()).toBe(pausedAt.getTime());
    expect(snapshot.note).toBeNull();
    expect(paused.execution.activeRouteId).toBe(route.id);
    expect(paused.execution.currentStepId).toBe(step.id);
    expect(paused.route(route.id).lifecycle).toBe(RouteLifecycle.Active);
  });

  it("Completing_the_final_step_completes_the_route_and_clears_active_state", () => {
    const route = makeRoute("Route", createStep("Action", "Done", "Boundary"));
    const state = StateTransitions.selectActiveRoute(AppState.create(route), route.id);

    const completed = StateTransitions.completeCurrentStep(state, new Date("2026-07-25T12:00:00.000Z"));

    expect(completed.route(route.id).steps[0]!.isCompleted).toBe(true);
    expect(completed.route(route.id).lifecycle).toBe(RouteLifecycle.Completed);
    expect(completed.execution.activeRouteId).toBeNull();
    expect(completed.execution.currentStepId).toBeNull();
    completed.validateInvariants();
  });

  it("Completing_a_fallback_returns_to_the_original_unfinished_step", () => {
    const route = makeRoute("Route", createStep("Action", "Done", "Boundary", "Fallback"));
    const state = StateTransitions.selectActiveRoute(AppState.create(route), route.id);

    const fallback = StateTransitions.startFallback(state);
    const returned = StateTransitions.completeFallback(fallback);

    expect(fallback.execution.mode).toBe(ExecutionMode.Fallback);
    expect(returned.execution.mode).toBe(ExecutionMode.Normal);
    expect(returned.execution.currentStepId).toBe(state.execution.currentStepId);
    expect(returned.route(route.id).steps[0]!.isCompleted).toBe(false);
  });

  it("Restoring_an_archived_route_only_changes_its_lifecycle", () => {
    const activeRoute = makeRoute("Active", createStep("Active action", "Done", "Boundary"));
    const archivedRoute = makeRoute("Archived", createStep("Archived action", "Archived done", "Archived boundary"));
    let state = StateTransitions.selectActiveRoute(AppState.create(activeRoute, archivedRoute), activeRoute.id);
    state = StateTransitions.archiveRoute(state, archivedRoute.id);
    const beforeRestore = state;

    const restored = StateTransitions.restoreArchivedRoute(state, archivedRoute.id);

    expect(restored.route(archivedRoute.id).lifecycle).toBe(RouteLifecycle.Draft);
    expectExecutionEqual(beforeRestore.execution, restored.execution);
    expect(restored.snapshots).toEqual(beforeRestore.snapshots);
    expect(restored.route(archivedRoute.id).steps).toEqual(beforeRestore.route(archivedRoute.id).steps);
    expect(restored.route(activeRoute.id).lifecycle).toBe(RouteLifecycle.Active);
    restored.validateInvariants();
  });

  it("Restoring_an_archived_capture_only_clears_the_archive_flag", () => {
    const route = makeRoute("Route", createStep("Action", "Done", "Boundary"));
    const capturedAt = new Date("2026-08-09T03:50:00.000Z");
    let state = StateTransitions.selectActiveRoute(AppState.create(route), route.id);
    state = StateTransitions.capture(state, "raw archived thought", capturedAt);
    const captureId = state.captures[0]!.id;
    state = StateTransitions.archiveCapture(state, captureId);
    const beforeRestore = state;

    const restored = StateTransitions.restoreArchivedCapture(state, captureId);

    const capture = restored.captures[0]!;
    expect(restored.captures).toHaveLength(1);
    expect(capture.isArchived).toBe(false);
    expect(capture.rawText).toBe("raw archived thought");
    expect(capture.capturedAt.getTime()).toBe(capturedAt.getTime());
    expectExecutionEqual(beforeRestore.execution, restored.execution);
    expect(restored.routes).toEqual(beforeRestore.routes);
    expect(restored.snapshots).toEqual(beforeRestore.snapshots);
  });
});