import { describe, expect, it } from "vitest";
import { makeRoute } from "./test-helpers.js";
import {
  AppState,
  createExecutionState,
  createRoute,
  createStep,
} from "../../src/domain/models.js";
import { RouteLifecycle } from "../../src/domain/types.js";
import { newId } from "../../src/domain/ids.js";
import type { ExecutionSnapshot } from "../../src/domain/types.js";

describe("RecoveryInvariantTests", () => {
  it("Restoring_an_active_route_without_an_active_route_id_is_rejected", () => {
    const route = {
      ...makeRoute("Route", createStep("Action", "Done", "Boundary")),
      lifecycle: RouteLifecycle.Active,
    };

    expect(() =>
      AppState.restore({
        routes: [route],
        execution: createExecutionState(null, null),
        snapshots: [],
        captures: [],
      }),
    ).toThrow();
  });

  it("An_invalid_historical_snapshot_is_retained_but_not_used_for_recovery", () => {
    const route = {
      ...makeRoute("Route", createStep("Action", "Done", "Boundary")),
      lifecycle: RouteLifecycle.Active,
    };
    const invalidSnapshot: ExecutionSnapshot = {
      id: newId(),
      routeId: route.id,
      stepId: newId(),
      currentAction: "Historical action",
      completionStandard: "Historical done",
      doNotDo: "Historical boundary",
      fallbackAction: null,
      pausedAt: new Date("2026-07-25T12:00:00.000Z"),
      note: null,
    };
    const state = AppState.restore({
      routes: [route],
      execution: createExecutionState(route.id, route.steps[0]!.id),
      snapshots: [invalidSnapshot],
      captures: [],
    });

    expect(state.snapshots).toHaveLength(1);
    expect(state.newestValidSnapshotFor(route.id)).toBeUndefined();
  });

  it("Restoring_a_completed_current_step_recalculates_to_the_next_unfinished_step", () => {
    const first = createStep("First", "First done", "First boundary");
    const second = createStep("Second", "Second done", "Second boundary");
    const draft = makeRoute("Route", first, second);
    const active = {
      ...draft,
      lifecycle: RouteLifecycle.Active,
      steps: draft.steps.map((step) =>
        step.id === first.id ? { ...step, isCompleted: true } : step,
      ),
    };

    const restored = AppState.restore({
      routes: [active],
      execution: createExecutionState(active.id, first.id),
      snapshots: [],
      captures: [],
    });

    expect(restored.execution.currentStepId).toBe(second.id);
    restored.validateInvariants();
  });
});