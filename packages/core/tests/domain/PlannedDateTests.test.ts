import { describe, expect, it } from "vitest";
import { AppState, createRoute, createStep } from "../../src/domain/models.js";
import { StateTransitions } from "../../src/domain/state-transitions.js";
import {expectExecutionEqual, makeRoute} from "./test-helpers.js";

describe("PlannedDateTests", () => {
  it("Setting_a_planned_date_never_changes_execution_state_steps_or_snapshots", () => {
    const step = createStep("Action", "Done", "Boundary");
    const route = makeRoute("Route", step);
    const active = StateTransitions.selectActiveRouteAt(
      AppState.create(route),
      route.id,
      new Date("2026-09-21T08:00:00.000Z"),
    );
    const paused = StateTransitions.pause(active, new Date("2026-09-21T08:05:00.000Z"));

    const scheduled = StateTransitions.setStepDate(paused, route.id, step.id, "2026-09-22", "09:30:00");

    expectExecutionEqual(paused.execution, scheduled.execution);
    expect(scheduled.snapshots).toEqual(paused.snapshots);
    expect(scheduled.history).toEqual(paused.history);
    const updated = scheduled.route(route.id).steps[0]!;
    expect(updated.plannedDate).toBe("2026-09-22");
    expect(updated.plannedTime).toBe("09:30:00");
    expect(updated.action).toBe(step.action);
    expect(updated.isCompleted).toBe(step.isCompleted);
  });

  it("A_planned_time_requires_a_planned_date", () => {
    const step = createStep("Action", "Done", "Boundary");
    const route = makeRoute("Route", step);
    const state = AppState.create(route);

    expect(() => StateTransitions.setStepDate(state, route.id, step.id, null, "09:00:00")).toThrow();
  });

  it("A_step_without_a_date_stays_unscheduled", () => {
    const step = createStep("Action", "Done", "Boundary");
    const route = makeRoute("Route", step);

    expect(StateTransitions.addRoute(AppState.create(), route).route(route.id).steps[0]!.plannedDate).toBeNull();
  });

  it("A_step_can_be_created_with_a_planned_date_and_time", () => {
    const step = createStep("Action", "Done", "Boundary", null, "2026-09-22");

    expect(step.plannedDate).toBe("2026-09-22");
    expect(step.plannedTime).toBeNull();
  });
});