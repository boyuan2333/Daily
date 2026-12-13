import { describe, expect, it } from "vitest";
import { AppState, createRoute, createStep } from "../../src/domain/models.js";
import { StateTransitions } from "../../src/domain/state-transitions.js";
import { HistoryEventKind } from "../../src/domain/types.js";
import {expectExecutionEqual, expectHistoryEventEqual, makeRoute} from "./test-helpers.js";

const startedAt = new Date("2026-09-21T08:00:00.000Z");

describe("HistoryEventTests", () => {
  it("Starting_a_route_records_a_start_event_without_a_snapshot", () => {
    const route = makeRoute("Prepare the session", createStep("Check input", "Done", "Boundary"));

    const state = StateTransitions.selectActiveRouteAt(AppState.create(route), route.id, startedAt);

    expect(state.snapshots).toHaveLength(0);
    const recorded = state.history[0]!;
    expect(state.history).toHaveLength(1);
    expect(recorded.kind).toBe(HistoryEventKind.RouteStarted);
    expect(recorded.routeId).toBe(route.id);
    expect(recorded.stepId).toBe(route.steps[0]!.id);
    expect(recorded.summary).toBe("Prepare the session");
    expect(recorded.occurredAt.getTime()).toBe(startedAt.getTime());
  });

  it("Completing_a_step_records_the_step_as_a_fact", () => {
    const step = createStep("Check input", "Input checked", "Do not record yet");
    const route = makeRoute("Prepare the session", step);
    const state = StateTransitions.selectActiveRouteAt(AppState.create(route), route.id, startedAt);

    const completed = StateTransitions.completeCurrentStep(state, new Date(startedAt.getTime() + 5 * 60_000));

    const recorded = completed.history.find((item) => item.kind === HistoryEventKind.StepCompleted)!;
    expect(recorded).toBeDefined();
    expect(recorded.summary).toBe(step.action);
    expect(recorded.stepId).toBe(step.id);
    expect(recorded.occurredAt.getTime()).toBe(startedAt.getTime() + 5 * 60_000);
  });

  it("Completing_the_final_step_records_the_step_then_the_route_completion", () => {
    const route = makeRoute("Prepare the session", createStep("Check input", "Done", "Boundary"));
    const state = StateTransitions.selectActiveRouteAt(AppState.create(route), route.id, startedAt);

    const completed = StateTransitions.completeCurrentStep(state, new Date(startedAt.getTime() + 5 * 60_000));

    expect(completed.history.map((item) => item.kind)).toEqual([
      HistoryEventKind.RouteStarted,
      HistoryEventKind.StepCompleted,
      HistoryEventKind.RouteCompleted,
    ]);
    expect(completed.history[completed.history.length - 1]!.summary).toBe("Prepare the session");
    expect(completed.history[completed.history.length - 1]!.routeId).toBe(route.id);
  });

  it("Pausing_records_the_pause_without_rewriting_earlier_history", () => {
    const route = makeRoute("Prepare the session", createStep("Check input", "Done", "Boundary"));
    const state = StateTransitions.selectActiveRouteAt(AppState.create(route), route.id, startedAt);

    const paused = StateTransitions.pause(state, new Date(startedAt.getTime() + 60_000), "note");

    expect(paused.history.map((item) => item.kind)).toEqual([
      HistoryEventKind.RouteStarted,
      HistoryEventKind.Paused,
    ]);
    expectHistoryEventEqual(state.history[0]!, paused.history[0]!);
  });

  it("Switching_routes_records_the_pause_then_the_new_start", () => {
    const oldRoute = makeRoute("Old", createStep("Old action", "Done", "Boundary"));
    const newRoute = makeRoute("New", createStep("New action", "Done", "Boundary"));
    const started = StateTransitions.selectActiveRouteAt(
      AppState.create(oldRoute, newRoute),
      oldRoute.id,
      startedAt,
    );

    const switched = StateTransitions.selectActiveRouteAt(
      started,
      newRoute.id,
      new Date(startedAt.getTime() + 10 * 60_000),
    );

    expect(switched.history.map((item) => item.kind)).toEqual([
      HistoryEventKind.RouteStarted,
      HistoryEventKind.Paused,
      HistoryEventKind.RouteStarted,
    ]);
    expect(switched.history[switched.history.length - 2]!.routeId).toBe(oldRoute.id);
    expect(switched.history[switched.history.length - 1]!.routeId).toBe(newRoute.id);
  });

  it("Returning_to_a_previously_switched_route_is_recorded_as_a_resume", () => {
    const oldRoute = makeRoute("Old", createStep("Old action", "Done", "Boundary"));
    const newRoute = makeRoute("New", createStep("New action", "Done", "Boundary"));
    const started = StateTransitions.selectActiveRouteAt(
      AppState.create(oldRoute, newRoute),
      oldRoute.id,
      startedAt,
    );
    const switched = StateTransitions.selectActiveRouteAt(
      started,
      newRoute.id,
      new Date(startedAt.getTime() + 10 * 60_000),
    );

    const resumed = StateTransitions.selectActiveRouteAt(
      switched,
      oldRoute.id,
      new Date(startedAt.getTime() + 20 * 60_000),
    );

    expect(resumed.history[resumed.history.length - 1]!.kind).toBe(HistoryEventKind.RouteResumed);
    expect(resumed.history[resumed.history.length - 1]!.routeId).toBe(oldRoute.id);
  });

  it("Capture_never_records_history_or_touches_execution_state", () => {
    const route = makeRoute("Route", createStep("Action", "Done", "Boundary"));
    const state = StateTransitions.selectActiveRouteAt(AppState.create(route), route.id, startedAt);
    const baseline = state.history;

    const captured = StateTransitions.capture(state, "idea", new Date(startedAt.getTime() + 3 * 60_000));

    expect(captured.history).toEqual(baseline);
    expectExecutionEqual(state.execution, captured.execution);
    expect(captured.snapshots).toHaveLength(0);
  });
});