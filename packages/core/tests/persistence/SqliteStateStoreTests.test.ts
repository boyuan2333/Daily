import { describe, expect, it } from "vitest";
import { newId } from "../../src/domain/ids.js";
import { AppState, createExecutionState, createStep } from "../../src/domain/models.js";
import { RouteLifecycle, type ExecutionSnapshot } from "../../src/domain/types.js";
import { StateTransitions } from "../../src/domain/state-transitions.js";
import { SqliteStateStore } from "../../src/persistence/sqlite-state-store.js";
import { expectExecutionEqual, makeRoute } from "../domain/test-helpers.js";
import { cleanupDatabase, newDatabasePath } from "./test-helpers.js";

describe("SqliteStateStoreTests", () => {
  it("Restart_after_final_step_completion_keeps_other_routes_inactive", async () => {
    const path = newDatabasePath();
    try {
      const completedRoute = makeRoute("Completed", createStep("Action", "Done", "Boundary"));
      const otherRoute = makeRoute("Other", createStep("Other action", "Other done", "Other boundary"));
      let state = StateTransitions.selectActiveRoute(AppState.create(completedRoute, otherRoute), completedRoute.id);
      state = StateTransitions.completeCurrentStep(state, new Date("2026-07-25T12:00:00.000Z"));

      await SqliteStateStore.forPath(path).save(state);
      const recovered = await SqliteStateStore.forPath(path).load();

      expect(recovered.execution.activeRouteId).toBeNull();
      expect(recovered.route(completedRoute.id).lifecycle).toBe(RouteLifecycle.Completed);
      expect(recovered.route(otherRoute.id).lifecycle).toBe(RouteLifecycle.Draft);
      expect(recovered.execution.currentStepId).toBeNull();
    } finally {
      cleanupDatabase(path);
    }
  });

  it("Restart_after_route_switch_recovers_only_the_new_active_route", async () => {
    const path = newDatabasePath();
    try {
      const oldRoute = makeRoute("Old", createStep("Old action", "Old done", "Old boundary"));
      const newRoute = makeRoute("New", createStep("New action", "New done", "New boundary"));
      let state = StateTransitions.selectActiveRoute(AppState.create(oldRoute, newRoute), oldRoute.id);
      state = StateTransitions.selectActiveRouteAt(state, newRoute.id, new Date("2026-07-25T12:00:00.000Z"));

      await SqliteStateStore.forPath(path).save(state);
      const recovered = await SqliteStateStore.forPath(path).load();

      expect(recovered.execution.activeRouteId).toBe(newRoute.id);
      expect(recovered.execution.currentStepId).toBe(newRoute.steps[0]!.id);
      expect(recovered.route(oldRoute.id).lifecycle).toBe(RouteLifecycle.Paused);
      expect(recovered.snapshots).toHaveLength(1);
      expect(recovered.snapshots[0]!.routeId).toBe(oldRoute.id);
    } finally {
      cleanupDatabase(path);
    }
  });

  it("Restart_recovery_uses_the_latest_valid_snapshot_of_the_active_route", async () => {
    const path = newDatabasePath();
    try {
      const first = createStep("First", "First done", "First boundary");
      const second = createStep("Second", "Second done", "Second boundary");
      const route = { ...makeRoute("Route", first, second), lifecycle: RouteLifecycle.Active };
      const snapshot: ExecutionSnapshot = {
        id: newId(),
        routeId: route.id,
        stepId: first.id,
        currentAction: first.action,
        completionStandard: first.completionStandard,
        doNotDo: first.doNotDo,
        fallbackAction: first.fallbackAction,
        pausedAt: new Date("2026-07-25T12:00:00.000Z"),
        note: null,
      };
      const state = AppState.restore({
        routes: [route],
        execution: createExecutionState(route.id, second.id),
        snapshots: [snapshot],
        captures: [],
      });

      await SqliteStateStore.forPath(path).save(state);
      const recovered = await SqliteStateStore.forPath(path).load();

      expect(recovered.execution.currentStepId).toBe(first.id);
    } finally {
      cleanupDatabase(path);
    }
  });

  it("Saved_capture_and_pause_anchor_survive_store_recreation", async () => {
    const path = newDatabasePath();
    try {
      const step = createStep("Action", "Done", "Boundary", "Fallback");
      const route = makeRoute("Route", step);
      let state = StateTransitions.selectActiveRoute(AppState.create(route), route.id);
      state = StateTransitions.capture(state, "raw idea", new Date("2026-07-25T12:00:00.000Z"));
      state = StateTransitions.pause(state, new Date("2026-07-25T12:01:00.000Z"));

      await SqliteStateStore.forPath(path).save(state);
      const recovered = await SqliteStateStore.forPath(path).load();

      expect(recovered.routes.map((item) => item.id)).toEqual(state.routes.map((item) => item.id));
      expect(recovered.route(route.id).title).toBe(state.route(route.id).title);
      expect(recovered.route(route.id).steps).toEqual(state.route(route.id).steps);
      expectExecutionEqual(state.execution, recovered.execution);
      expect(recovered.captures).toEqual(state.captures);
      expect(recovered.snapshots).toEqual(state.snapshots);
    } finally {
      cleanupDatabase(path);
    }
  });

  it("Failed_write_does_not_replace_the_previous_durable_state", async () => {
    const path = newDatabasePath();
    try {
      const route = makeRoute("Route", createStep("Action", "Done", "Boundary"));
      const initial = AppState.create(route);
      await SqliteStateStore.forPath(path).save(initial);
      const changed = StateTransitions.capture(
        initial,
        "must not commit",
        new Date("2026-07-25T12:00:00.000Z"),
      );

      const failingStore = SqliteStateStore.forPath(path, () => {
        throw new Error("injected write failure");
      });
      await expect(failingStore.save(changed)).rejects.toThrow("injected write failure");

      const recovered = await SqliteStateStore.forPath(path).load();
      expect(recovered.routes.map((item) => item.id)).toEqual(initial.routes.map((item) => item.id));
      expect(recovered.route(route.id).title).toBe(initial.route(route.id).title);
      expect(recovered.captures).toHaveLength(0);
    } finally {
      cleanupDatabase(path);
    }
  });

  it("Restored_archived_route_and_capture_survive_store_recreation_without_changing_execution_state", async () => {
    const path = newDatabasePath();
    try {
      const activeRoute = makeRoute("Active", createStep("Active action", "Done", "Boundary"));
      const archivedRoute = makeRoute(
        "Archived",
        createStep("Archived action", "Archived done", "Archived boundary"),
      );
      let state = StateTransitions.selectActiveRoute(AppState.create(activeRoute, archivedRoute), activeRoute.id);
      state = StateTransitions.pause(state, new Date("2026-08-09T03:55:00.000+08:00"));
      state = StateTransitions.archiveRoute(state, archivedRoute.id);
      state = StateTransitions.capture(
        state,
        "archived raw idea",
        new Date("2026-08-09T03:56:00.000+08:00"),
      );
      const captureId = state.captures[0]!.id;
      state = StateTransitions.archiveCapture(state, captureId);
      const archivedExecution = state.execution;
      const archivedSnapshots = state.snapshots;

      state = StateTransitions.restoreArchivedRoute(state, archivedRoute.id);
      state = StateTransitions.restoreArchivedCapture(state, captureId);

      await SqliteStateStore.forPath(path).save(state);
      const recovered = await SqliteStateStore.forPath(path).load();

      expectExecutionEqual(archivedExecution, recovered.execution);
      expect(recovered.snapshots).toEqual(archivedSnapshots);
      expect(recovered.route(archivedRoute.id).lifecycle).toBe(RouteLifecycle.Draft);
      expect(recovered.route(archivedRoute.id).title).toBe("Archived");
      expect(recovered.captures).toHaveLength(1);
      const capture = recovered.captures[0]!;
      expect(capture.isArchived).toBe(false);
      expect(capture.rawText).toBe("archived raw idea");
      expect(capture.capturedAt.getTime()).toBe(new Date("2026-08-09T03:56:00.000+08:00").getTime());
    } finally {
      cleanupDatabase(path);
    }
  });
});
